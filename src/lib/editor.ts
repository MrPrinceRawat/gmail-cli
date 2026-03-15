import { writeFileSync, readFileSync, unlinkSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { execSync } from 'child_process';
import { randomBytes } from 'crypto';

export function openEditor(initialContent: string = ''): string | null {
  const editor = process.env.EDITOR || process.env.VISUAL || 'vi';
  const tmpFile = join(tmpdir(), `gmail-cli-${randomBytes(4).toString('hex')}.txt`);

  writeFileSync(tmpFile, initialContent);

  try {
    execSync(`${editor} "${tmpFile}"`, { stdio: 'inherit' });
    const content = readFileSync(tmpFile, 'utf-8');
    unlinkSync(tmpFile);

    // If content unchanged from initial, treat as cancel
    if (content.trim() === initialContent.trim()) {
      return null;
    }

    return content;
  } catch {
    try { unlinkSync(tmpFile); } catch {}
    return null;
  }
}

export function buildReplyTemplate(originalFrom: string, originalDate: string, originalBody: string): string {
  const quoted = originalBody
    .split('\n')
    .map(line => `> ${line}`)
    .join('\n');

  return `\n\n── Write your reply above this line ──\n\nOn ${originalDate}, ${originalFrom} wrote:\n${quoted}\n`;
}

export function extractReplyBody(content: string): string {
  const separator = '── Write your reply above this line ──';
  const idx = content.indexOf(separator);
  if (idx > -1) {
    return content.slice(0, idx).trim();
  }
  return content.trim();
}
