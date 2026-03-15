import ora from 'ora';
import chalk from 'chalk';
import { listMessages, getMessage } from '../lib/gmail.js';
import { formatEmail } from '../lib/format.js';

export async function read(idOrIndex: string, options: { json?: boolean }) {
  const spinner = ora('Fetching email...').start();

  try {
    const index = parseInt(idOrIndex) - 1;

    let email;
    if (!isNaN(index) && index >= 0) {
      // Fetch by index — need to list first
      const emails = await listMessages(index + 1);
      if (index >= emails.length) {
        spinner.fail('Email not found');
        return;
      }
      email = emails[index];
    } else {
      // Fetch by ID
      email = await getMessage(idOrIndex);
    }

    spinner.stop();

    if (!email) {
      console.log(chalk.red('Email not found'));
      return;
    }

    if (options.json) {
      console.log(JSON.stringify(email, null, 2));
      return;
    }

    console.log(formatEmail(email));
  } catch (err: any) {
    spinner.fail(err.message);
  }
}
