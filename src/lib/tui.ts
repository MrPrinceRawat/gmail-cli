import chalk from 'chalk';
import type { Email } from '../types/index.js';
import { formatEmail } from './format.js';

type View = 'list' | 'read';

interface TUIState {
  emails: Email[];
  selectedIndex: number;
  scrollOffset: number;
  readScrollOffset: number;
  view: View;
  running: boolean;
}

function getVisibleRows(): number {
  return (process.stdout.rows || 24) - 4; // reserve for header + footer
}

function clearScreen() {
  process.stdout.write('\x1B[2J\x1B[H');
}

function hideCursor() {
  process.stdout.write('\x1B[?25l');
}

function showCursor() {
  process.stdout.write('\x1B[?25h');
}

function truncate(str: string, len: number): string {
  if (str.length <= len) return str;
  return str.slice(0, len - 1) + '…';
}

function relativeTime(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    const diffMs = Date.now() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    const diffHr = Math.floor(diffMs / 3600000);
    const diffDay = Math.floor(diffMs / 86400000);
    if (diffMin < 1) return 'now';
    if (diffMin < 60) return `${diffMin}m`;
    if (diffHr < 24) return `${diffHr}h`;
    if (diffDay < 7) return `${diffDay}d`;
    return `${Math.floor(diffDay / 7)}w`;
  } catch { return ''; }
}

function renderList(state: TUIState) {
  const rows = process.stdout.rows || 24;
  const cols = process.stdout.columns || 80;
  const headerLines = 2; // title + divider
  const footerLines = 2; // divider + help
  const contentRows = rows - headerLines - footerLines;

  // Build full frame as array of lines
  const lines: string[] = [];

  // Header (line 1-2)
  lines.push(chalk.bold(' Inbox') + chalk.dim(` — ${state.emails.length} emails`));
  lines.push(chalk.dim('─'.repeat(cols)));

  // Email rows
  const end = Math.min(state.scrollOffset + contentRows, state.emails.length);
  for (let i = state.scrollOffset; i < end; i++) {
    const email = state.emails[i];
    const isSelected = i === state.selectedIndex;
    const dot = email.isUnread ? chalk.blue('●') : ' ';
    const star = email.isStarred ? chalk.yellow('★') : ' ';
    const idx = String(i + 1).padStart(2) + '.';
    const time = relativeTime(email.date).padEnd(4);

    const senderWidth = 20;
    const metaWidth = idx.length + 1 + time.length + 2 + 2 + 2;
    const subjectWidth = Math.max(cols - metaWidth - senderWidth - 6, 10);

    if (isSelected) {
      lines.push(chalk.bgHex('#EDEDEB').hex('#1A1A1A')(
        `  ${email.isUnread ? '●' : ' '} ${email.isStarred ? '★' : ' '} ${idx} ${time}  ${truncate(email.fromName, senderWidth).padEnd(senderWidth)}  ${truncate(email.subject, subjectWidth)}`.padEnd(cols)
      ));
    } else {
      const senderStyled = email.isUnread
        ? chalk.bold.white(truncate(email.fromName, senderWidth).padEnd(senderWidth))
        : chalk.gray(truncate(email.fromName, senderWidth).padEnd(senderWidth));
      const subjectStyled = email.isUnread
        ? chalk.white(truncate(email.subject, subjectWidth))
        : chalk.dim(truncate(email.subject, subjectWidth));
      lines.push(`  ${dot} ${star} ${chalk.dim(idx)} ${chalk.dim(time)}  ${senderStyled}  ${subjectStyled}`);
    }
  }

  // Pad empty rows to push footer to bottom
  const rendered = end - state.scrollOffset;
  for (let i = rendered; i < contentRows; i++) {
    lines.push('');
  }

  // Footer
  lines.push(chalk.dim('─'.repeat(cols)));
  lines.push(chalk.dim(' ↑↓ navigate  enter read  c compose  r reply  a archive  s star  d trash  q quit'));

  // Write entire frame at once
  process.stdout.write('\x1B[H'); // cursor to top-left (no clear — reduces flicker)
  process.stdout.write(lines.map(l => l + '\x1B[K').join('\n')); // \x1B[K clears rest of each line
}

function renderRead(state: TUIState) {
  const rows = process.stdout.rows || 24;
  const cols = process.stdout.columns || 80;
  const email = state.emails[state.selectedIndex];
  const maxHeader = cols - 12;
  const maxWidth = cols - 2;

  const headerCount = 6; // from, to, date, subject, divider, blank
  const footerCount = 2; // divider, help
  const bodyRows = rows - headerCount - footerCount;

  const lines: string[] = [];

  // Header
  lines.push(chalk.dim(' From:    ') + chalk.white(email.from.slice(0, maxHeader)));
  lines.push(chalk.dim(' To:      ') + chalk.white(email.to.slice(0, maxHeader)));
  lines.push(chalk.dim(' Date:    ') + chalk.white(email.date.slice(0, maxHeader)));
  lines.push(chalk.dim(' Subject: ') + chalk.bold.white(email.subject.slice(0, maxHeader)));
  lines.push(chalk.dim('─'.repeat(cols)));
  lines.push('');

  // Body — hard wrap long lines to terminal width
  const rawBodyLines = email.body.split('\n');
  const wrappedBodyLines: string[] = [];
  for (const raw of rawBodyLines) {
    if (raw.length <= maxWidth) {
      wrappedBodyLines.push(raw);
    } else {
      // Break into chunks of maxWidth
      for (let i = 0; i < raw.length; i += maxWidth) {
        wrappedBodyLines.push(raw.slice(i, i + maxWidth));
      }
    }
  }
  const totalBodyLines = wrappedBodyLines.length;
  const scrolled = wrappedBodyLines.slice(state.readScrollOffset, state.readScrollOffset + bodyRows);

  for (const line of scrolled) {
    lines.push(' ' + line);
  }

  // Pad
  for (let i = scrolled.length; i < bodyRows; i++) {
    lines.push('');
  }

  // Scroll hint
  let scrollHint = '';
  if (totalBodyLines > bodyRows) {
    const pct = Math.round(((state.readScrollOffset + bodyRows) / totalBodyLines) * 100);
    scrollHint = chalk.dim(` (${Math.min(pct, 100)}%)`);
  }

  // Footer
  lines.push(chalk.dim('─'.repeat(cols)));
  lines.push(chalk.dim(' ↑↓ scroll  esc/x back  r reply  a archive  s star  d trash  q quit') + scrollHint);

  // Write entire frame
  process.stdout.write('\x1B[H');
  process.stdout.write(lines.map(l => l + '\x1B[K').join('\n'));
}

export function startInteractiveInbox(
  emails: Email[],
  callbacks: {
    onReply: (email: Email) => Promise<void>;
    onArchive: (email: Email) => Promise<void>;
    onStar: (email: Email) => Promise<void>;
    onTrash: (email: Email) => Promise<void>;
    onFetchBody: (email: Email) => Promise<string>;
    onCompose: () => Promise<void>;
  }
): Promise<void> {
  return new Promise((resolve) => {
    const state: TUIState = {
      emails,
      selectedIndex: 0,
      scrollOffset: 0,
      readScrollOffset: 0,
      view: 'list',
      running: true,
    };

    let renderTimer: ReturnType<typeof setTimeout> | null = null;

    function render() {
      if (renderTimer) clearTimeout(renderTimer);
      renderTimer = setTimeout(() => {
        if (state.view === 'list') {
          renderList(state);
        } else {
          renderRead(state);
        }
      }, 16); // ~60fps cap
    }

    function renderImmediate() {
      if (renderTimer) clearTimeout(renderTimer);
      if (state.view === 'list') {
        renderList(state);
      } else {
        renderRead(state);
      }
    }

    function ensureVisible() {
      const visibleRows = getVisibleRows();
      if (state.selectedIndex < state.scrollOffset) {
        state.scrollOffset = state.selectedIndex;
      } else if (state.selectedIndex >= state.scrollOffset + visibleRows) {
        state.scrollOffset = state.selectedIndex - visibleRows + 1;
      }
    }

    function cleanup() {
      state.running = false;
      showCursor();
      process.stdin.setRawMode(false);
      process.stdin.removeAllListeners('data');
      process.stdin.pause();
      clearScreen();
      resolve();
    }

    async function handleAction(action: string) {
      const email = state.emails[state.selectedIndex];
      // Temporarily exit raw mode for interactive prompts
      showCursor();
      process.stdin.setRawMode(false);
      process.stdin.removeAllListeners('data');

      try {
        if (action === 'compose') await callbacks.onCompose();
        else if (action === 'reply') await callbacks.onReply(email);
        else if (action === 'archive') await callbacks.onArchive(email);
        else if (action === 'star') await callbacks.onStar(email);
        else if (action === 'trash') await callbacks.onTrash(email);
      } catch (err: any) {
        console.log(chalk.red(err.message));
      }

      // Re-enter raw mode
      hideCursor();
      process.stdin.setRawMode(true);
      process.stdin.resume();
      process.stdin.on('data', onKey);
      render();
    }

    function onKey(data: Buffer) {
      const key = data.toString();

      // Ctrl+C
      if (key === '\x03') {
        cleanup();
        process.exit(0);
      }

      if (state.view === 'list') {
        // Arrow up / k
        if (key === '\x1B[A' || key === 'k') {
          if (state.selectedIndex > 0) {
            state.selectedIndex--;
            ensureVisible();
          }
          render();
        }
        // Arrow down / j
        else if (key === '\x1B[B' || key === 'j') {
          if (state.selectedIndex < state.emails.length - 1) {
            state.selectedIndex++;
            ensureVisible();
          }
          render();
        }
        // Enter — open email (fetch body if needed)
        else if (key === '\r' || key === '\n') {
          const email = state.emails[state.selectedIndex];
          if (!email.body) {
            // Show loading on a clean screen
            process.stdout.write('\x1B[2J\x1B[H');
            process.stdout.write(chalk.dim(' Loading...'));
            callbacks.onFetchBody(email).then(body => {
              email.body = body || email.snippet || '(no content)';
              state.readScrollOffset = 0;
              state.view = 'read';
              process.stdout.write('\x1B[2J');
              renderImmediate();
            });
          } else {
            state.readScrollOffset = 0;
            state.view = 'read';
            process.stdout.write('\x1B[2J');
            renderImmediate();
          }
        }
        // q — quit
        else if (key === 'q') {
          cleanup();
        }
        // c — compose
        else if (key === 'c') {
          handleAction('compose');
        }
        // r — reply
        else if (key === 'r') {
          handleAction('reply');
        }
        // a — archive
        else if (key === 'a') {
          handleAction('archive');
        }
        // s — star
        else if (key === 's') {
          handleAction('star');
        }
        // d — trash
        else if (key === 'd') {
          handleAction('trash');
        }
      } else if (state.view === 'read') {
        const email = state.emails[state.selectedIndex];
        const totalBodyLines = email.body.split('\n').length;
        const maxLines = (process.stdout.rows || 24) - 10;

        // Arrow up / k — scroll up
        if (key === '\x1B[A' || key === 'k') {
          if (state.readScrollOffset > 0) {
            state.readScrollOffset--;
            renderImmediate();
          }
        }
        // Arrow down / j — scroll down
        else if (key === '\x1B[B' || key === 'j') {
          if (state.readScrollOffset + maxLines < totalBodyLines) {
            state.readScrollOffset++;
            renderImmediate();
          }
        }
        // x — back to list (esc handled by not matching arrow sequences)
        else if (key === 'x' || (key === '\x1B' && key.length === 1)) {
          state.view = 'list';
          process.stdout.write('\x1B[2J');
          renderImmediate();
        }
        // q — quit
        else if (key === 'q') {
          cleanup();
        }
        // r — reply
        else if (key === 'r') {
          handleAction('reply');
        }
        // a — archive
        else if (key === 'a') {
          handleAction('archive');
        }
        // s — star
        else if (key === 's') {
          handleAction('star');
        }
        // d — trash
        else if (key === 'd') {
          handleAction('trash');
        }
      }
    }

    // Setup
    hideCursor();
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', onKey);

    render();
  });
}
