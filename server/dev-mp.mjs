import { spawn } from 'node:child_process';

const relay = spawn(process.execPath, ['server/relay.mjs'], { stdio: 'inherit' });
const viteCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const vite = spawn(viteCmd, ['run', 'dev'], { stdio: 'inherit', shell: process.platform === 'win32' });

function stopAll() {
  relay.kill();
  vite.kill();
  process.exit(0);
}

process.on('SIGINT', stopAll);
process.on('SIGTERM', stopAll);
relay.on('exit', (code) => {
  if (code) console.error(`[AOT Relay] exited with code ${code}`);
});
vite.on('exit', () => stopAll());
