import chalk from 'chalk';
import ora from 'ora';
import { input, select, confirm } from '@inquirer/prompts';
import { listMessages, sendMessage } from '../lib/gmail.js';
import { getContacts, fuzzyMatch } from '../lib/contacts.js';
import { formatEmailSelectItem } from '../lib/format.js';

export async function forward(idOrIndex?: string, to?: string) {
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
        message: 'Forward which email?',
        choices: emails.map((e, i) => ({
          name: formatEmailSelectItem(e),
          value: i,
        })),
      });
      email = emails[choice];
    }

    if (!to) {
      const contacts = await getContacts().catch(() => [] as string[]);
      to = await input({
        message: 'Forward to:',
        validate: (v) => v.includes('@') || 'Enter a valid email',
      });
    }

    const ok = await confirm({ message: `Forward to ${to}?`, default: true });
    if (!ok) {
      console.log(chalk.yellow('  Cancelled'));
      return;
    }

    const fwdBody = `---------- Forwarded message ----------\nFrom: ${email.from}\nDate: ${email.date}\nSubject: ${email.subject}\n\n${email.body}`;

    const sendSpinner = ora('Forwarding...').start();
    await sendMessage(to!, `Fwd: ${email.subject}`, fwdBody);
    sendSpinner.succeed(`Forwarded to ${chalk.bold(to)}`);
  } catch (err: any) {
    spinner.fail(err.message);
  }
}
