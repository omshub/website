const { spawnSync } = require('node:child_process');
const { existsSync, realpathSync } = require('node:fs');
const { parseEnv } = require('node:util');

const network = 'omshub-website-local';
const binding = 'com.docker.network.bridge.host_binding_ipv4';
const configured = Object.keys(process.env).some((name) =>
  /^(VERCEL|NEXT_PUBLIC_|SUPABASE_|COURSE_DATA_|DATABASE_|PGHOST|PGSERVICE|DOCKER_HOST|DOCKER_CONTEXT|OMSHUB_LOCAL_DATA)/.test(
    name,
  ),
);
const envFiles = [
  '.env',
  '.env.local',
  '.env.development',
  '.env.development.local',
  'local/.env',
  'local/supabase/.env',
];
if (
  configured ||
  (process.env.NODE_ENV && process.env.NODE_ENV !== 'development') ||
  envFiles.some((file) => existsSync(file))
) {
  throw new Error(
    'Use a clean development shell and checkout without .env files.',
  );
}
if (
  realpathSync('local/supabase/migrations') !==
  realpathSync('supabase/migrations')
) {
  throw new Error('Check out the local migrations link with symlinks enabled.');
}

function run(command, ...args) {
  const result = spawnSync(command, args, { encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(
      `${command} ${args[0]} failed. Check Docker and local ports.`,
    );
  }
  return result.stdout.trim();
}

const endpoint = run(
  'docker',
  'context',
  'inspect',
  '--format',
  '{{.Endpoints.docker.Host}}',
);
if (!/^(unix|npipe):\/\//.test(endpoint)) {
  throw new Error('Select a local Docker engine.');
}
if (!run('docker', 'network', 'ls', '--filter', `name=^${network}$`, '-q')) {
  run('docker', 'network', 'create', '--opt', `${binding}=127.0.0.1`, network);
}
const [bridge] = JSON.parse(run('docker', 'network', 'inspect', network));
if (bridge.Driver !== 'bridge' || bridge.Options[binding] !== '127.0.0.1') {
  throw new Error(`Expected a loopback-only Docker bridge named ${network}.`);
}

function supabase(...args) {
  return run(
    'supabase',
    ...args,
    '--workdir',
    'local',
    '--network-id',
    network,
  );
}

console.info('Starting local Supabase. The first run downloads Docker images.');
supabase('start');
const { API_URL, PUBLISHABLE_KEY } = parseEnv(supabase('status', '-o', 'env'));
if (
  API_URL !== 'http://127.0.0.1:55421' ||
  !PUBLISHABLE_KEY?.startsWith('sb_publishable_')
) {
  throw new Error('Expected the local OMSHub API and a publishable key.');
}
supabase('migration', 'up', '--local');
console.info(`Local Supabase is ready at ${API_URL}.`);

if (process.argv[2] === 'dev') {
  const app = spawnSync('pnpm', ['dev', '--hostname', '127.0.0.1'], {
    shell: process.platform === 'win32',
    stdio: 'inherit',
    env: {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: API_URL,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
      OMSHUB_LOCAL_DATA: '1',
    },
  });
  if (app.error) throw app.error;
  process.exitCode = app.status ?? 1;
}
