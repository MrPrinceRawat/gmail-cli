import chalk from 'chalk';
import ora from 'ora';
import { input, confirm } from '@inquirer/prompts';
import { sendMessage } from '../lib/gmail.js';
import { getContacts, fuzzyMatch } from '../lib/contacts.js';
import { openEditor } from '../lib/editor.js';

export async function compose(to?: string, options: { subject?: string; body?: string } = {}) {
  let toAddr = to || '';
  let subject = options.subject || '';
  let body = options.body || '';

  // If all args provided, send directly
  if (toAddr && subject && body) {
    const spinner = ora('Sending...').start();
    try {
      await sendMessage(toAddr, subject, body);
      spinner.succeed(`Sent to ${chalk.bold(toAddr)}`);
    } catch (err: any) {
      spinner.fail(err.message);
    }
    return;
  }

  // Interactive wizard
  if (!toAddr) {
    const contacts = await getContacts().catch(() => [] as string[]);

    toAddr = await input({
      message: 'To:',
      validate: (v) => v.includes('@') || 'Enter a valid email',
      transformer: (v) => {
        const matches = fuzzyMatch(v, contacts);
        if (matches.length > 0 && v.length > 1) {
          return v + chalk.dim(` (${matches[0]})`);
        }
        return v;
      },
    });
  }

  if (!subject) {
    subject = await input({ message: 'Subject:' });
  }

  if (!body) {
    console.log(chalk.dim('  Opening editor for body...'));
    const content = openEditor('');
    if (!content) {
      console.log(chalk.yellow('  Cancelled'));
      return;
    }
    body = content;
  }

  // Preview
  console.log();
  console.log(chalk.dim('  ┌─────────────────────────────────────'));
  console.log(chalk.dim('  │ To:      ') + chalk.white(toAddr));
  console.log(chalk.dim('  │ Subject: ') + chalk.white(subject));
  console.log(chalk.dim('  │ Body:    ') + chalk.white(body.split('\n')[0].slice(0, 40) + (body.length > 40 ? '...' : '')));
  console.log(chalk.dim('  └─────────────────────────────────────'));
  console.log();

  const ok = await confirm({ message: 'Send?', default: true });
  if (!ok) {
    console.log(chalk.yellow('  Cancelled'));
    return;
  }

  const spinner = ora('Sending...').start();
  try {
    await sendMessage(toAddr, subject, body);
    spinner.succeed(`Sent to ${chalk.bold(toAddr)}`);
  } catch (err: any) {
    spinner.fail(err.message);
  }
}
