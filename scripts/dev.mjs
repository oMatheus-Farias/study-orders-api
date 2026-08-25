import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const children = new Map();

function log(message) {
  process.stdout.write(`[dev] ${message}\n`);
}

function startProcess(name, args) {
  const child = spawn('pnpm', args, {
    cwd: root,
    env: process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  children.set(name, child);

  child.stdout?.on('data', (chunk) => {
    process.stdout.write(`[${name}] ${chunk.toString()}`);
  });

  child.stderr?.on('data', (chunk) => {
    process.stderr.write(`[${name}] ${chunk.toString()}`);
  });

  child.on('exit', (code, signal) => {
    children.delete(name);

    if (signal) {
      log(`${name} exited with signal ${signal}`);
      return;
    }

    if (typeof code === 'number' && code !== 0) {
      log(`${name} exited with code ${code}`);
      shutdown(code);
    }
  });

  return child;
}

function shutdown(exitCode = 0) {
  for (const [name, child] of children.entries()) {
    if (!child.killed) {
      log(`stopping ${name}`);
      child.kill('SIGINT');
    }
  }

  if (process.exitCode === undefined) {
    process.exitCode = exitCode;
  }
}

async function main() {
  log('running RabbitMQ topology setup');

  const setup = await runOnce(['mq:setup']);

  if (setup !== 0) {
    process.exitCode = setup;
    return;
  }

  log('starting api, outbox publisher and worker');
  startProcess('api', ['start:api:dev']);
  startProcess('outbox', ['start:outbox:dev']);
  startProcess('worker', ['start:worker:dev']);
}

function runOnce(args) {
  return new Promise((resolve) => {
    const child = spawn('pnpm', args, {
      cwd: root,
      env: process.env,
      stdio: 'inherit',
    });

    child.on('exit', (code, signal) => {
      if (signal) {
        resolve(1);
        return;
      }

      resolve(code ?? 1);
    });
  });
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

await main();
