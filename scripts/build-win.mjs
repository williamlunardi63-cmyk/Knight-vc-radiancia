import { spawnSync } from 'node:child_process';

const run = (cmd, args, env = {}) => {
  const res = spawnSync(cmd, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, ...env },
  });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
};

run('npm', ['run', 'build'], { ELECTRON_BUILD: 'true' });
run('npx', ['electron-builder', '--win', '--x64', '--publish', 'never']);
