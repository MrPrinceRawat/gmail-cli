import { readFileSync, writeFileSync, mkdirSync, existsSync, unlinkSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';
import type { StoredConfig, StoredTokens } from '../types/index.js';

const CONFIG_DIR = join(homedir(), '.gmail-cli');
const CONFIG_FILE = join(CONFIG_DIR, 'config.json');
const TOKENS_FILE = join(CONFIG_DIR, 'tokens.json');

function ensureDir() {
  if (!existsSync(CONFIG_DIR)) {
    mkdirSync(CONFIG_DIR, { recursive: true });
  }
}

export function getConfig(): StoredConfig | null {
  try {
    const data = readFileSync(CONFIG_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    return null;
  }
}

export function saveConfig(config: StoredConfig) {
  ensureDir();
  writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
}

export function getTokens(): StoredTokens | null {
  try {
    const data = readFileSync(TOKENS_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    return null;
  }
}

export function saveTokens(tokens: StoredTokens) {
  ensureDir();
  writeFileSync(TOKENS_FILE, JSON.stringify(tokens, null, 2));
}

export function clearAll() {
  try { unlinkSync(CONFIG_FILE); } catch {}
  try { unlinkSync(TOKENS_FILE); } catch {}
}

export function isAuthenticated(): boolean {
  return getConfig() !== null && getTokens() !== null;
}
