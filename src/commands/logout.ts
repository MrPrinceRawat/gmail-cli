import chalk from 'chalk';
import { clearAll } from '../lib/config.js';

export async function logout() {
  clearAll();
  console.log(chalk.green('✓') + ' Logged out');
}
