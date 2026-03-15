import { getRecentContacts } from './gmail.js';
import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';

const CACHE_FILE = join(homedir(), '.gmail-cli', 'contacts.json');
const CACHE_TTL = 3600000; // 1 hour

interface ContactCache {
  emails: string[];
  updatedAt: number;
}

export async function getContacts(): Promise<string[]> {
  // Check cache
  try {
    const data = JSON.parse(readFileSync(CACHE_FILE, 'utf-8')) as ContactCache;
    if (Date.now() - data.updatedAt < CACHE_TTL) {
      return data.emails;
    }
  } catch {}

  // Fetch fresh
  const emails = await getRecentContacts();

  // Cache
  try {
    writeFileSync(CACHE_FILE, JSON.stringify({ emails, updatedAt: Date.now() }));
  } catch {}

  return emails;
}

export function fuzzyMatch(query: string, emails: string[]): string[] {
  const q = query.toLowerCase();
  return emails
    .filter(e => e.toLowerCase().includes(q))
    .slice(0, 8);
}
