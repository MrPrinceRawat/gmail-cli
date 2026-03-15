import chalk from 'chalk';
import ora from 'ora';
import { select } from '@inquirer/prompts';
import { listMessages, modifyMessage } from '../lib/gmail.js';
import { formatEmailSelectItem } from '../lib/format.js';

export async function archive(idOrIndex?: string) {
  const spinner = ora('Fetching emails...').start();

  try {
    const emails = await listMessages(10);
    spinner.stop();

    let email;

    if (idOrIndex) {
      const index = parseInt(idOrIndex) - 1;
      if (!isNaN(index) && index >= 0 && index < emails.length) {
        email = emails[index];
      } else {
        console.log(chalk.red('Email not found'));
        return;
      }
    } else {
      const choice = await select({
        message: 'Archive which email?',
        choices: emails.map((e, i) => ({
          name: formatEmailSelectItem(e),
          value: i,
        })),
      });
      email = emails[choice];
    }

    const archiveSpinner = ora('Archiving...').start();
    await modifyMessage(email.id, [], ['INBOX']);
    archiveSpinner.succeed(`Archived — ${chalk.dim(email.subject)}`);
  } catch (err: any) {
    spinner.fail(err.message);
  }
}
