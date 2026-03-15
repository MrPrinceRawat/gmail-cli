import chalk from 'chalk';

export function multilineInput(prompt: string = 'Body'): Promise<string | null> {
  return new Promise((resolve) => {
    const lines: string[] = [''];
    let cursorLine = 0;
    let cursorCol = 0;

    function render() {
      // Move cursor to prompt start and clear below
      process.stdout.write('\x1B[s'); // save cursor

      // Clear from prompt area down
      const startRow = 2; // after the prompt label
      process.stdout.write(`\x1B[${startRow};0H\x1B[J`);

      // Draw lines
      for (let i = 0; i < lines.length; i++) {
        const lineNum = chalk.dim(String(i + 1).padStart(3) + ' │ ');
        const content = lines[i];
        if (i === cursorLine) {
          // Show cursor position
          const before = content.slice(0, cursorCol);
          const after = content.slice(cursorCol);
          process.stdout.write(lineNum + before + '\x1B[7m \x1B[0m' + after + '\n');
        } else {
          process.stdout.write(lineNum + content + '\n');
        }
      }

      // Help text
      process.stdout.write('\n');
      process.stdout.write(chalk.dim('  ctrl+d finish  esc cancel\n'));
    }

    function cleanup() {
      process.stdin.setRawMode(false);
      process.stdin.removeAllListeners('data');
      process.stdin.pause();
    }

    // Header
    process.stdout.write('\n');
    process.stdout.write(chalk.dim(`  ${prompt}: `) + chalk.dim('(ctrl+d to finish)') + '\n');

    // Setup
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.setEncoding('utf8');

    render();

    process.stdin.on('data', (data: string) => {
      const key = data;

      // Ctrl+C
      if (key === '\x03') {
        cleanup();
        process.exit(0);
      }

      // Ctrl+D — finish
      if (key === '\x04') {
        cleanup();
        const result = lines.join('\n').trim();
        resolve(result || null);
        return;
      }

      // Esc — cancel
      if (key === '\x1B' && key.length === 1) {
        cleanup();
        resolve(null);
        return;
      }

      // Enter — new line
      if (key === '\r' || key === '\n') {
        const currentLine = lines[cursorLine];
        const before = currentLine.slice(0, cursorCol);
        const after = currentLine.slice(cursorCol);
        lines[cursorLine] = before;
        lines.splice(cursorLine + 1, 0, after);
        cursorLine++;
        cursorCol = 0;
        render();
        return;
      }

      // Backspace
      if (key === '\x7F' || key === '\b') {
        if (cursorCol > 0) {
          const line = lines[cursorLine];
          lines[cursorLine] = line.slice(0, cursorCol - 1) + line.slice(cursorCol);
          cursorCol--;
        } else if (cursorLine > 0) {
          // Merge with previous line
          cursorCol = lines[cursorLine - 1].length;
          lines[cursorLine - 1] += lines[cursorLine];
          lines.splice(cursorLine, 1);
          cursorLine--;
        }
        render();
        return;
      }

      // Arrow keys
      if (key === '\x1B[A') { // up
        if (cursorLine > 0) {
          cursorLine--;
          cursorCol = Math.min(cursorCol, lines[cursorLine].length);
        }
        render();
        return;
      }
      if (key === '\x1B[B') { // down
        if (cursorLine < lines.length - 1) {
          cursorLine++;
          cursorCol = Math.min(cursorCol, lines[cursorLine].length);
        }
        render();
        return;
      }
      if (key === '\x1B[C') { // right
        if (cursorCol < lines[cursorLine].length) {
          cursorCol++;
        } else if (cursorLine < lines.length - 1) {
          cursorLine++;
          cursorCol = 0;
        }
        render();
        return;
      }
      if (key === '\x1B[D') { // left
        if (cursorCol > 0) {
          cursorCol--;
        } else if (cursorLine > 0) {
          cursorLine--;
          cursorCol = lines[cursorLine].length;
        }
        render();
        return;
      }

      // Ignore other escape sequences
      if (key.startsWith('\x1B')) return;

      // Regular character — insert at cursor
      const line = lines[cursorLine];
      lines[cursorLine] = line.slice(0, cursorCol) + key + line.slice(cursorCol);
      cursorCol += key.length;
      render();
    });
  });
}
