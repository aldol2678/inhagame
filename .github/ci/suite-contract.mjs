// CI-GROUP-02: what each World browser suite must react to and run, as plain data.
// suite-contract.json is language-neutral and does not depend on the standalone
// workflow files, so those files can later be retired without losing the record.
// This module only reads that data and extracts the same shape from workflow YAML.
import { readFileSync } from 'node:fs';

export const loadContract = () =>
  JSON.parse(readFileSync(new URL('./suite-contract.json', import.meta.url), 'utf8'));
// Trigger paths by workflow display name; null for anything unknown or malformed.
export function contractPaths(contract, workflowName) {
  const entry = Object.values(contract?.suites ?? {}).find(suite => suite.name === workflowName);
  const paths = entry?.paths;
  return Array.isArray(paths) && paths.length && paths.every(path => typeof path === 'string' && path)
    ? paths : null;
}

// Dependency installs moved into .github/actions/setup-world-browser; they are not checks.
const SETUP_LINE = [
  /^npm ci( --[a-z-]+| apps\/world\/tests\/browser)*$/,
  /^(cd apps\/world\/tests\/browser && )?npx (--no-install )?playwright install( --[a-z-]+)* (chromium|webkit)$/,
  /^sudo apt-get update( -qq)?$/,
  /^sudo apt-get install -y( --no-install-recommends)? fonts-noto-cjk$/
];
const unquote = value => value.replace(/^(['"])(.*)\1$/, '$2');
const indent = line => line.length - line.trimStart().length;

function block(lines, start) {
  const depth = indent(lines[start]);
  let end = start + 1;
  while (end < lines.length && (!lines[end].trim() || indent(lines[end]) > depth)) end++;
  return lines.slice(start + 1, end).filter(line => line.trim());
}
function parseStep(lines) {
  // `      - key: value` and `        key: value` are the same depth once the dash is gone.
  const body = [lines[0].replace('- ', '  '), ...lines.slice(1)];
  const step = {};
  body.forEach((line, i) => {
    const match = indent(line) === 8 && line.match(/^ {8}([a-z-]+):(?: (.*))?$/);
    if (!match) return;
    const [, key, value = ''] = match;
    if (key === 'env')
      step.env = Object.fromEntries(block(body, i).map(row => {
        const pair = row.match(/^ {10}([A-Za-z_][A-Za-z0-9_]*): (.+)$/);
        if (!pair) throw new Error('unsupported env line: ' + row);
        return [pair[1], unquote(pair[2])];
      }));
    else if (key === 'run') {
      if (/^[>|]/.test(value) && !['|', '>-'].includes(value)) throw new Error('unsupported run style: ' + value);
      const script = block(body, i).map(row => row.slice(10));
      step.run = value === '|' ? script : [value === '>-' ? script.join(' ') : unquote(value)];
    } else if (['if', 'uses', 'working-directory', 'continue-on-error', 'timeout-minutes'].includes(key))
      step[key] = unquote(value);
  });
  return step;
}
function parseJob(lines) {
  const job = { steps: [] };
  lines.forEach((line, i) => {
    // A job that calls a reusable workflow has inputs instead of steps.
    const called = line.match(/^ {4}uses: (.+)$/);
    if (called) job.uses = called[1];
    const key = line.match(/^ {4}(env|strategy|with|steps):$/)?.[1];
    if (key === 'steps') {
      let step = [];
      for (const row of [...block(lines, i), '      - ']) {
        if (row.startsWith('      - ') && step.length) { job.steps.push(parseStep(step)); step = []; }
        step.push(row);
      }
    } else if (key) job[key] = block(lines, i).map(row => row.slice(6));
  });
  return job;
}
export function parseJobs(yaml) {
  // Whole-line comments never reach a check; a `#` line inside a script is one too.
  const lines = yaml.split(/\r?\n/).filter(line => !/^\s*#/.test(line));
  const start = lines.indexOf('jobs:');
  if (start < 0) throw new Error('no jobs block');
  const jobs = {};
  const body = block(lines, start);
  body.forEach((line, i) => {
    const id = line.match(/^ {2}([a-z0-9-]+):$/)?.[1];
    if (id) jobs[id] = parseJob(block(body, i));
  });
  const declared = body.filter(line => /^ {6}(- | {2})run:/.test(line)).length;
  const parsed = Object.values(jobs).flatMap(job => job.steps).filter(step => step.run).length;
  if (declared !== parsed || !Object.values(jobs).every(job => job.uses || job.steps.length)) throw new Error('parsed ' + parsed + ' of ' + declared + ' run steps, or a job without steps');
  return jobs;
}

// Everything that decides what a suite verifies: commands, their environment and the
// conditions around them. Setup steps and the phone-scope guard are reported separately.
export function describeChecks(jobs) {
  const checks = [], guards = [];
  for (const job of jobs) {
    const shared = Object.fromEntries(['uses', 'with', 'env', 'strategy'].filter(key => job[key]).map(key => [key, job[key]]));
    if (Object.keys(shared).length) checks.push({ job: shared });
    for (const { uses, ...step } of job.steps) {
      if (!step.run) continue;
      if (step.run.some(line => line.includes('.github/ci/phone-surface-scope.mjs'))) {
        guards.push(step.env?.CI_WORKFLOW_NAME ?? null);
        continue;
      }
      const run = step.run.filter(line => !SETUP_LINE.some(pattern => pattern.test(line)));
      if (!run.length || (run.length < step.run.length && run.every(line => line === 'cd apps/world/tests/browser'))) continue;
      checks.push({ ...step, run });
    }
  }
  return { checks, guards };
}
// A suite's jobs in its group workflow are named after the suite, optionally with a suffix.
export function suiteJobs(jobs, suite, suites) {
  const owner = id => suites.filter(name => id === name || id.startsWith(name + '-'))
    .sort((a, b) => b.length - a.length)[0];
  return Object.entries(jobs).filter(([id]) => owner(id) === suite).map(([, job]) => job);
}
