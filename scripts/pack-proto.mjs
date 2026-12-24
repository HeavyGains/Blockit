// Packs proto/mayhem.html and its modules into one page, for sharing a rough
// version without putting it in the live game: node scripts/pack-proto.mjs out.html
import { readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const js = execSync('npx --yes esbuild@0.24.0 proto/mayhem.js --bundle --format=iife --charset=utf8', { maxBuffer: 1e8 }).toString();
const page = readFileSync('proto/mayhem.html', 'utf8')
  .replace('<script type="module" src="./mayhem.js"></script>', () => `<script>\n${js.replaceAll('</script', '<\\/script')}</script>`);
writeFileSync(process.argv[2], page);
