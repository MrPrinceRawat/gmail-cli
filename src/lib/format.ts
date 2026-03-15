import chalk from 'chalk';
import type { Email } from '../types/index.js';

export function formatInboxRow(email: Email, index: number): string {
  const dot = email.isUnread ? chalk.blue('●') : ' ';
  const star = email.isStarred ? chalk.yellow('★') : ' ';
  const time = chalk.dim(relativeTime(email.date).padEnd(5));
  const sender = email.isUnread
    ? chalk.bold.white(truncate(email.fromName, 20).padEnd(20))
    : chalk.gray(truncate(email.fromName, 20).padEnd(20));
  const subject = email.isUnread
    ? chalk.white(truncate(email.subject, 50))
    : chalk.dim(truncate(email.subject, 50));
  const idx = chalk.dim(String(index + 1).padStart(2) + '.');

  return `  ${dot} ${star} ${idx} ${time}  ${sender}  ${subject}`;
}

export function formatEmail(email: Email): string {
  const lines: string[] = [];

  lines.push('');
  lines.push(chalk.dim('From:    ') + chalk.white(email.from));
  lines.push(chalk.dim('To:      ') + chalk.white(email.to));
  lines.push(chalk.dim('Date:    ') + chalk.white(email.date));
  lines.push(chalk.dim('Subject: ') + chalk.bold.white(email.subject));
  lines.push(chalk.dim('─'.repeat(50)));
  lines.push('');
  lines.push(email.body);
  lines.push('');

  return lines.join('\n');
}

export function formatLabels(labels: { name: string; count: number }[]): string {
  return labels
    .map(l => `  ${chalk.white(l.name.padEnd(20))} ${chalk.dim(String(l.count))}`)
    .join('\n');
}

export function formatEmailSelectItem(email: Email): string {
  const sender = truncate(email.fromName, 18).padEnd(18);
  const subject = truncate(email.subject, 40);
  return `${sender}  ${subject}`;
}

function truncate(str: string, len: number): string {
  if (str.length <= len) return str;
  return str.slice(0, len - 1) + '…';
}

function relativeTime(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    const diffHr = Math.floor(diffMs / 3600000);
    const diffDay = Math.floor(diffMs / 86400000);

    if (diffMin < 1) return 'now';
    if (diffMin < 60) return `${diffMin}m`;
    if (diffHr < 24) return `${diffHr}h`;
    if (diffDay < 7) return `${diffDay}d`;
    if (diffDay < 30) return `${Math.floor(diffDay / 7)}w`;
    return `${Math.floor(diffDay / 30)}mo`;
  } catch {
    return '';
  }
}
