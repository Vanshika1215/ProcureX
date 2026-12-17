const { spawn } = require('child_process');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');

function startProcess(name, args) {
  const isWin = process.platform === 'win32';
  const child = spawn(isWin ? 'npm.cmd' : 'npm', args, {
    cwd: rootDir,
    stdio: 'inherit',
    shell: isWin
  });
  child.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });
  return child;
}

const backend = startProcess('backend', ['run', 'dev', '--prefix', 'backend']);
const frontend = startProcess('frontend', ['run', 'dev', '--prefix', 'frontend']);

function shutdown() {
  backend.kill('SIGINT');
  frontend.kill('SIGINT');
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
