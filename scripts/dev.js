const { spawn } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const backend = spawn(process.execPath, ['backend/server.js'], {
  cwd: root,
  stdio: 'inherit',
});
const expoCli = require.resolve('expo/bin/cli', { paths: [root] });
const expo = spawn(process.execPath, [expoCli, 'start'], {
  cwd: root,
  stdio: 'inherit',
});

let stopping = false;

function stop(exitCode = 0) {
  if (stopping) return;
  stopping = true;
  if (backend.exitCode === null) backend.kill();
  if (expo.exitCode === null) expo.kill();
  process.exitCode = exitCode;
}

backend.on('error', (error) => {
  console.error('Unable to start the BU Move backend:', error.message);
  stop(1);
});
expo.on('error', (error) => {
  console.error('Unable to start Expo:', error.message);
  stop(1);
});

backend.on('exit', (code) => {
  if (!stopping) {
    console.error(`BU Move backend exited (${code ?? 'unknown status'}).`);
    stop(code || 1);
  }
});
expo.on('exit', (code) => {
  if (!stopping) stop(code || 0);
});

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
