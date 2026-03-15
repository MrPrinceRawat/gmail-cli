import chalk from 'chalk';
import ora from 'ora';
import { select, confirm } from '@inquirer/prompts';
import { listMessages, sendMessage } from '../lib/gmail.js';
import { openEditor, buildReplyTemplate, extractReplyBody } from '../lib/editor.js';
import { formatEmailSelectItem } from '../lib/format.js';

export async function reply(idOrIndex?: string) {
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
      // Select from list
      const choice = await select({
        message: 'Reply to which email?',
        choices: emails.map((e, i) => ({
          name: formatEmailSelectItem(e),
          value: i,
        })),
      });
      email = emails[choice];
    }

    console.log(chalk.dim(`  Replying to: ${email.fromName} — ${email.subject}`));

    // Open editor with quoted original
    const template = buildReplyTemplate(email.from, email.date, email.body);
    const content = openEditor(template);

    if (!content) {
      console.log(chalk.yellow('  Cancelled'));
      return;
    }

    const replyBody = extractReplyBody(content);
    if (!replyBody) {
      console.log(chalk.yellow('  Empty reply — cancelled'));
      return;
    }

    const ok = await confirm({ message: 'Send reply?', default: true });
    if (!ok) {
      console.log(chalk.yellow('  Cancelled'));
      return;
    }

    const sendSpinner = ora('Sending reply...').start();
    await sendMessage(
      email.from,
      `Re: ${email.subject}`,
      replyBody,
      email.threadId,
      email.id,
      email.id,
    );
    sendSpinner.succeed(`Reply sent to ${chalk.bold(email.fromName)}`);
  } catch (err: any) {
    spinner.fail(err.message);
  }
}
