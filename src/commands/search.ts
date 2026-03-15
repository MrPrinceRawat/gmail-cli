import chalk from 'chalk';
import ora from 'ora';
import { listMessages } from '../lib/gmail.js';
import { formatInboxRow } from '../lib/format.js';

export async function search(query: string, options: { limit?: number; json?: boolean }) {
  if (!query) {
    console.log(chalk.red('Usage: gmail search "query"'));
    return;
  }

  const spinner = ora(`Searching "${query}"...`).start();

  try {
    const emails = await listMessages(options.limit || 20, query);
    spinner.stop();

    if (options.json) {
      console.log(JSON.stringify(emails, null, 2));
      return;
    }

    if (emails.length === 0) {
      console.log(chalk.dim('  No results found'));
      return;
    }

    console.log();
    console.log(chalk.dim(`  ${emails.length} results for "${query}":`));
    console.log();
    for (let i = 0; i < emails.length; i++) {
      console.log(formatInboxRow(emails[i], i));
    }
    console.log();
  } catch (err: any) {
    spinner.fail(err.message);
  }
}
