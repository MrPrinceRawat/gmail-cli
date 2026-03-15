import chalk from 'chalk';
import { input, confirm } from '@inquirer/prompts';
import ora from 'ora';
import { getConfig, saveConfig, saveTokens, isAuthenticated } from '../lib/config.js';
import { startOAuthFlow } from '../lib/auth.js';

export async function setup() {
  const existing = getConfig();
  if (existing && isAuthenticated()) {
    const reauth = await confirm({
      message: `Already logged in as ${existing.email || 'unknown'}. Re-authenticate?`,
      default: false,
    });
    if (!reauth) return;
  }

  console.log();
  console.log(chalk.bold('Gmail CLI Setup'));
  console.log(chalk.dim('─'.repeat(40)));
  console.log();
  console.log(chalk.dim('1. Go to console.cloud.google.com'));
  console.log(chalk.dim('2. Create a project (or use existing)'));
  console.log(chalk.dim('3. Enable "Gmail API"'));
  console.log(chalk.dim('4. Create OAuth credentials (Desktop app)'));
  console.log(chalk.dim('5. Copy your Client ID and Client Secret'));
  console.log();

  const clientId = await input({
    message: 'Client ID:',
    validate: (v) => v.includes('.apps.googleusercontent.com') || 'Must be a valid Google Client ID',
  });

  const clientSecret = await input({
    message: 'Client Secret:',
    validate: (v) => v.length > 0 || 'Required',
  });

  const spinner = ora('Opening browser for sign-in...').start();

  try {
    const result = await startOAuthFlow(clientId, clientSecret);

    saveConfig({ clientId, clientSecret, email: result.email });
    saveTokens({
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      expiry: result.expiry,
    });

    spinner.succeed(`Logged in as ${chalk.bold(result.email)}`);
  } catch (err: any) {
    spinner.fail(`Setup failed: ${err.message}`);
  }
}
