#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import { isAuthenticated } from './lib/config.js';

const program = new Command();

function requireAuth() {
  if (!isAuthenticated()) {
    console.log(chalk.red('Not logged in.') + ' Run ' + chalk.bold('gmail setup') + ' first.');
    process.exit(1);
  }
}

program
  .name('gmail')
  .description('A modern Gmail CLI — read, send, and manage email from the terminal')
  .version('0.1.0');

program
  .command('setup')
  .description('Connect your Gmail account')
  .action(async () => {
    const { setup } = await import('./commands/setup.js');
    await setup();
  });

program
  .command('logout')
  .description('Disconnect your Gmail account')
  .action(async () => {
    const { logout } = await import('./commands/logout.js');
    await logout();
  });

program
  .command('inbox')
  .description('List recent emails')
  .option('-l, --limit <n>', 'Number of emails to show', '50')
  .option('--json', 'Output as JSON')
  .action(async (options) => {
    requireAuth();
    const { inbox } = await import('./commands/inbox.js');
    await inbox({ limit: parseInt(options.limit), json: options.json });
  });

program
  .command('read <id>')
  .description('Read an email by number')
  .option('--json', 'Output as JSON')
  .action(async (id, options) => {
    requireAuth();
    const { read } = await import('./commands/read.js');
    await read(id, options);
  });

program
  .command('search <query>')
  .description('Search emails')
  .option('-l, --limit <n>', 'Max results', '20')
  .option('--json', 'Output as JSON')
  .action(async (query, options) => {
    requireAuth();
    const { search } = await import('./commands/search.js');
    await search(query, { limit: parseInt(options.limit), json: options.json });
  });

program
  .command('compose [to]')
  .description('Compose a new email')
  .option('-s, --subject <subject>', 'Subject line')
  .option('-b, --body <body>', 'Email body')
  .action(async (to, options) => {
    requireAuth();
    const { compose } = await import('./commands/compose.js');
    await compose(to, options);
  });

program
  .command('reply [id]')
  .description('Reply to an email')
  .action(async (id) => {
    requireAuth();
    const { reply } = await import('./commands/reply.js');
    await reply(id);
  });

program
  .command('forward [id] [to]')
  .description('Forward an email')
  .action(async (id, to) => {
    requireAuth();
    const { forward } = await import('./commands/forward.js');
    await forward(id, to);
  });

program
  .command('archive [id]')
  .description('Archive an email')
  .action(async (id) => {
    requireAuth();
    const { archive } = await import('./commands/archive.js');
    await archive(id);
  });

program
  .command('star [id]')
  .description('Star or unstar an email')
  .action(async (id) => {
    requireAuth();
    const { star } = await import('./commands/star.js');
    await star(id);
  });

program
  .command('trash [id]')
  .description('Move an email to trash')
  .action(async (id) => {
    requireAuth();
    const { trash } = await import('./commands/trash.js');
    await trash(id);
  });

program
  .command('labels')
  .description('List all labels')
  .action(async () => {
    requireAuth();
    const { labels } = await import('./commands/labels.js');
    await labels();
  });

program.parse();
