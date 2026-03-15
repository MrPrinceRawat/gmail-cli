import chalk from 'chalk';
import ora from 'ora';
import { listMessages, getMessage, sendMessage, modifyMessage, trashMessage } from '../lib/gmail.js';
import { formatInboxRow } from '../lib/format.js';
import { startInteractiveInbox } from '../lib/tui.js';
import { openEditor, buildReplyTemplate, extractReplyBody } from '../lib/editor.js';
import { input, confirm, search } from '@inquirer/prompts';
import { getContacts, fuzzyMatch } from '../lib/contacts.js';
import { multilineInput } from '../lib/multiline.js';

export async function inbox(options: { limit?: number; json?: boolean }) {
  const limit = options.limit || 50;
  const spinner = ora('Fetching inbox...').start();

  try {
    const emails = await listMessages(limit);
    spinner.stop();

    if (options.json) {
      console.log(JSON.stringify(emails, null, 2));
      return;
    }

    if (emails.length === 0) {
      console.log(chalk.dim('  No emails'));
      return;
    }

    // Enter interactive mode
    await startInteractiveInbox(emails, {
      onCompose: async () => {
        process.stdout.write('\x1B[2J\x1B[H');
        console.log();
        console.log(chalk.bold(' Compose'));
        console.log(chalk.dim(' ─'.repeat(20)));
        console.log();

        let contacts: string[] = [];
        const contactsPromise = getContacts().then(c => { contacts = c; }).catch(() => {});

        const to = await search({
          message: 'To:',
          source: async (term) => {
            await contactsPromise;
            if (!term) return contacts.slice(0, 8).map(e => ({ name: e, value: e }));
            const matches = fuzzyMatch(term, contacts);
            const results = matches.map(e => ({ name: e, value: e }));
            if (term.includes('@') && !matches.includes(term)) {
              results.push({ name: term, value: term });
            }
            if (results.length === 0 && term) {
              results.push({ name: term, value: term });
            }
            return results;
          },
        });

        const subject = await input({ message: 'Subject:' });

        const body = await multilineInput('Body');

        if (!body) {
          console.log(chalk.yellow('  Cancelled'));
          return;
        }

        const bodyPreview = body.replace(/\n/g, ' ').slice(0, 50) + (body.length > 50 ? '...' : '');
        console.log();
        console.log(chalk.dim('  ┌─────────────────────────────────'));
        console.log(chalk.dim('  │ To:      ') + chalk.white(to));
        console.log(chalk.dim('  │ Subject: ') + chalk.white(subject));
        console.log(chalk.dim('  │ Body:    ') + chalk.white(bodyPreview));
        console.log(chalk.dim('  └─────────────────────────────────'));
        console.log();

        const ok = await confirm({ message: 'Send?', default: true });
        if (!ok) {
          console.log(chalk.yellow('  Cancelled'));
          return;
        }

        const spinner = ora('Sending...').start();
        await sendMessage(to, subject, body);
        spinner.succeed(`Sent to ${chalk.bold(to)}`);
        await new Promise(r => setTimeout(r, 1000));
      },
      onReply: async (email) => {
        process.stdout.write('\x1B[2J\x1B[H');
        console.log();
        console.log(chalk.bold(' Reply'));
        console.log(chalk.dim(' ─'.repeat(20)));
        console.log(chalk.dim(`  To: ${email.fromName} — ${email.subject}`));
        console.log();

        const body = await multilineInput('Reply');

        if (!body) {
          console.log(chalk.yellow('  Cancelled'));
          return;
        }

        const ok = await confirm({ message: 'Send reply?', default: true });
        if (!ok) {
          console.log(chalk.yellow('  Cancelled'));
          return;
        }

        const spinner = ora('Sending...').start();
        await sendMessage(email.from, `Re: ${email.subject}`, body, email.threadId, email.id, email.id);
        spinner.succeed(`Reply sent to ${chalk.bold(email.fromName)}`);
        await new Promise(r => setTimeout(r, 1000));
      },
      onArchive: async (email) => {
        await modifyMessage(email.id, [], ['INBOX']);
        console.log(chalk.green('✓') + ` Archived — ${chalk.dim(email.subject)}`);
        await new Promise(r => setTimeout(r, 800));
      },
      onStar: async (email) => {
        if (email.isStarred) {
          await modifyMessage(email.id, [], ['STARRED']);
          console.log(chalk.green('✓') + ` Unstarred`);
        } else {
          await modifyMessage(email.id, ['STARRED'], []);
          console.log(chalk.yellow('★') + ` Starred`);
        }
        email.isStarred = !email.isStarred;
        await new Promise(r => setTimeout(r, 800));
      },
      onTrash: async (email) => {
        await trashMessage(email.id);
        console.log(chalk.green('✓') + ` Trashed — ${chalk.dim(email.subject)}`);
        await new Promise(r => setTimeout(r, 800));
      },
      onFetchBody: async (email) => {
        const full = await getMessage(email.id);
        return full?.body || '(no content)';
      },
    });
  } catch (err: any) {
    spinner.fail(err.message);
  }
}
