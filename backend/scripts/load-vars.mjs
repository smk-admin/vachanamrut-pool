import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(__dirname, '..');

/**
 * Load environment variables for CLI scripts.
 *   --prod -> loads backend/.prod.vars (overrides existing env vars)
 *   default -> loads backend/.env
 */
export function loadVarsForCli() {
  if (process.argv.includes('--prod')) {
    const prodVarsPath = path.join(backendDir, '.prod.vars');
    if (!fs.existsSync(prodVarsPath)) {
      throw new Error('backend/.prod.vars is missing. Copy backend/.prod.vars.example to .prod.vars');
    }
    dotenv.config({ path: prodVarsPath, override: true });
    return 'prod';
  }

  dotenv.config({ path: path.join(backendDir, '.env') });
  return 'dev';
}
