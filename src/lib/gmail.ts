import { google, gmail_v1 } from 'googleapis';
import { getAuthenticatedClient } from './auth.js';
import type { Email } from '../types/index.js';

let _gmail: gmail_v1.Gmail | null = null;

async function getGmail(): Promise<gmail_v1.Gmail> {
  if (!_gmail) {
    const auth = await getAuthenticatedClient();
    _gmail = google.gmail({ version: 'v1', auth });
  }
  return _gmail;
}

export async function listMessages(limit: number = 20, query?: string): Promise<Email[]> {
  const gmail = await getGmail();
  const res = await gmail.users.messages.list({
    userId: 'me',
    maxResults: limit,
    q: query || 'in:inbox',
  });

  const messages = res.data.messages || [];

  // Fetch all in parallel with metadata only (fast)
  const results = await Promise.all(
    messages.map(msg =>
      gmail.users.messages.get({
        userId: 'me',
        id: msg.id!,
        format: 'metadata',
        metadataHeaders: ['From', 'To', 'Subject', 'Date'],
      })
    )
  );

  const emails: Email[] = [];
  for (const res of results) {
    const msg = res.data;
    if (!msg.id || !msg.payload) continue;

    const headers = msg.payload.headers || [];
    const getHeader = (name: string) =>
      headers.find(h => h.name?.toLowerCase() === name.toLowerCase())?.value || '';

    const from = getHeader('from');
    const fromName = from.includes('<')
      ? from.split('<')[0].trim().replace(/"/g, '')
      : from.split('@')[0];

    const labels = msg.labelIds || [];

    emails.push({
      id: msg.id,
      threadId: msg.threadId || '',
      from,
      fromName,
      to: getHeader('to'),
      subject: getHeader('subject'),
      body: '', // not fetched in list — only on read
      date: getHeader('date'),
      isUnread: labels.includes('UNREAD'),
      isStarred: labels.includes('STARRED'),
      labels,
      snippet: msg.snippet || '',
    });
  }

  return emails;
}

export async function getMessage(id: string): Promise<Email | null> {
  const gmail = await getGmail();
  const res = await gmail.users.messages.get({
    userId: 'me',
    id,
    format: 'full',
  });

  return parseMessage(res.data);
}

export async function sendMessage(
  to: string,
  subject: string,
  body: string,
  threadId?: string,
  inReplyTo?: string,
  references?: string,
): Promise<string> {
  const gmail = await getGmail();

  const html = textToHtml(body);

  const headers = [
    `To: ${to}`,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=utf-8',
  ];

  if (inReplyTo) headers.push(`In-Reply-To: ${inReplyTo}`);
  if (references) headers.push(`References: ${references}`);

  const raw = Buffer.from(
    headers.join('\r\n') + '\r\n\r\n' + html
  ).toString('base64url');

  const res = await gmail.users.messages.send({
    userId: 'me',
    requestBody: {
      raw,
      threadId: threadId || undefined,
    },
  });

  return res.data.id || '';
}

export async function modifyMessage(
  id: string,
  addLabels: string[] = [],
  removeLabels: string[] = [],
) {
  const gmail = await getGmail();
  await gmail.users.messages.modify({
    userId: 'me',
    id,
    requestBody: {
      addLabelIds: addLabels,
      removeLabelIds: removeLabels,
    },
  });
}

export async function trashMessage(id: string) {
  const gmail = await getGmail();
  await gmail.users.messages.trash({ userId: 'me', id });
}

export async function listLabels(): Promise<{ name: string; id: string; count: number }[]> {
  const gmail = await getGmail();
  const res = await gmail.users.labels.list({ userId: 'me' });
  const labels = res.data.labels || [];

  const results: { name: string; id: string; count: number }[] = [];
  for (const label of labels) {
    if (label.type === 'system' && !['INBOX', 'SENT', 'DRAFT', 'TRASH', 'SPAM', 'STARRED'].includes(label.id || '')) {
      continue;
    }
    results.push({
      name: label.name || '',
      id: label.id || '',
      count: label.messagesTotal || 0,
    });
  }

  return results;
}

export async function getRecentContacts(limit: number = 50): Promise<string[]> {
  const gmail = await getGmail();
  const res = await gmail.users.messages.list({
    userId: 'me',
    maxResults: limit,
    q: 'in:sent',
  });

  const messages = res.data.messages || [];
  const emails = new Set<string>();

  for (const msg of messages.slice(0, 30)) {
    try {
      const full = await gmail.users.messages.get({
        userId: 'me',
        id: msg.id!,
        format: 'metadata',
        metadataHeaders: ['To'],
      });
      const toHeader = full.data.payload?.headers?.find(h => h.name?.toLowerCase() === 'to');
      if (toHeader?.value) {
        const matches = toHeader.value.match(/[\w.-]+@[\w.-]+/g);
        if (matches) matches.forEach(e => emails.add(e.toLowerCase()));
      }
    } catch {}
  }

  return [...emails];
}

function textToHtml(text: string): string {
  // Escape HTML entities
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // Convert newlines to <br> — simple, matches how Gmail itself composes
  const withBreaks = escaped.replace(/\n/g, '<br>');

  return `<div dir="ltr" style="font-family:Arial,Helvetica,sans-serif;font-size:small;color:#222222">${withBreaks}</div>`;
}

function parseMessage(msg: gmail_v1.Schema$Message): Email | null {
  if (!msg.id || !msg.payload) return null;

  const headers = msg.payload.headers || [];
  const getHeader = (name: string) =>
    headers.find(h => h.name?.toLowerCase() === name.toLowerCase())?.value || '';

  const from = getHeader('from');
  const fromName = from.includes('<')
    ? from.split('<')[0].trim().replace(/"/g, '')
    : from.split('@')[0];

  const labels = msg.labelIds || [];

  const body = extractBody(msg.payload) || msg.snippet || '';

  return {
    id: msg.id,
    threadId: msg.threadId || '',
    from,
    fromName,
    to: getHeader('to'),
    subject: getHeader('subject'),
    body,
    date: getHeader('date'),
    isUnread: labels.includes('UNREAD'),
    isStarred: labels.includes('STARRED'),
    labels,
    snippet: msg.snippet || '',
  };
}

function extractBody(payload: gmail_v1.Schema$MessagePart): string {
  // Collect all text/plain and text/html parts recursively
  const plainParts: string[] = [];
  const htmlParts: string[] = [];

  function walk(part: gmail_v1.Schema$MessagePart) {
    if (part.mimeType === 'text/plain' && part.body?.data) {
      plainParts.push(Buffer.from(part.body.data, 'base64url').toString('utf-8'));
    }
    if (part.mimeType === 'text/html' && part.body?.data) {
      htmlParts.push(Buffer.from(part.body.data, 'base64url').toString('utf-8'));
    }
    if (part.parts) {
      for (const child of part.parts) {
        walk(child);
      }
    }
  }

  walk(payload);

  // Prefer plain text
  if (plainParts.length > 0) {
    return plainParts.join('\n');
  }

  // Fallback: strip HTML
  if (htmlParts.length > 0) {
    return htmlParts[0]
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n\n')
      .replace(/<\/div>/gi, '\n')
      .replace(/<\/tr>/gi, '\n')
      .replace(/<\/li>/gi, '\n')
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  return '';
}
