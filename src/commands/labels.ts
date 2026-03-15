import chalk from 'chalk';
import ora from 'ora';
import { listLabels } from '../lib/gmail.js';
import { formatLabels } from '../lib/format.js';

export async function labels() {
  const spinner = ora('Fetching labels...').start();

  try {
    const allLabels = await listLabels();
    spinner.stop();

    if (allLabels.length === 0) {
      console.log(chalk.dim('  No labels'));
      return;
    }

    console.log();
    console.log(formatLabels(allLabels));
    console.log();
  } catch (err: any) {
    spinner.fail(err.message);
  }
}
