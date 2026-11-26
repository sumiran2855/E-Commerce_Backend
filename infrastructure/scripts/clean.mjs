import fs from 'node:fs';
import path from 'node:path';

for (const dir of ['node_modules', '.turbo']) {
  const full = path.join(process.cwd(), dir);
  if (fs.existsSync(full)) {
    fs.rmSync(full, { recursive: true, force: true });
  }
}
