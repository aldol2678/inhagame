// CI-GROUP-02: what each World browser suite must react to and run, as plain data.
// suite-contract.json is language-neutral and does not depend on the standalone
// workflow files, so those files can later be retired without losing the record.
// This module only reads that data and extracts the same shape from workflow YAML.
import { readFileSync } from 'node:fs';
import { inheritedSuitePaths } from './world-path-contract.mjs';

export function loadContract() {
  const contract = JSON.parse(readFileSync(new URL('./suite-contract.json', import.meta.url), 'utf8'));
  return { ...contract, suites: Object.fromEntries(Object.entries(contract.suites).map(([suite, entry]) =>
    [suite, { ...entry, paths: inheritedSuitePaths(suite, entry.paths) }])) };
}
// Trigger paths by workflow display name; null for anything unknown or malformed.
export function contractPaths(contract, workflowName) {
  const entry = Object.values(contract?.suites ?? {}).find(suite => suite.name === workflowName);
  const { paths, groupPaths = [] } = entry ?? {};
  return Array.isArray(paths) && paths.length && Array.isArray(groupPaths) && [...paths, ...groupPaths].every(path => typeof path === 'string' && path)
    ? [...paths, ...groupPaths] : null;
}

// A suite's standalone workflow is either still running next to its group, or retired: file
// and `legacy` entry gone, and the contract entry says since when and why. The entry and the
// group's jobs stay. Anything in between throws, so a check cannot disappear by accident.
export function standaloneState({ workflow, retired }, legacyFile, exists) {
  if (retired === undefined && legacyFile === workflow && exists) return 'active';
  if (/^\d{4}-\d{2}-\d{2} \S/.test(retired ?? '') && legacyFile === undefined && !exists) return 'retired';
  throw new Error(workflow + ': delete the file and its `legacy` entry together and record `retired`, or keep all of it');
}

const unquote = value => value.replace(/^(['"])(.*)\1$/, '$2');
const indent = line => line.length - line.trimStart().length;
const reject = (what, line) => { throw new Error('unsupported ' + what + ': ' + line.trim()); };

function block(lines, start) {
  const depth = indent(lines[start]);
  let end = start + 1;
  while (end < lines.length && (!lines[end].trim() || indent(lines[end]) > depth)) end++;
  return lines.slice(start + 1, end).filter(line => line.trim());
}
// `key: value` rows at exactly one depth. Anything else at that depth, a repeated key or a
// key outside `allowed` is an error: an ignored line could switch a check off unnoticed.
function keys(lines, depth, allowed, what) {
  const found = new Map();
  lines.forEach((line, i) => {
    if (indent(line) > depth + 1) return;
    const match = indent(line) === depth && line.trimStart().match(/^([A-Za-z_][A-Za-z0-9_-]*):(?: (.*))?$/);
    if (!match || (allowed && !allowed.includes(match[1])) || found.has(match[1])) reject(what, line);
    found.set(match[1], { value: match[2] ?? '', rows: block(lines, i) });
  });
  return found;
}
const map = (rows, depth, what) => Object.fromEntries([...keys(rows, depth, null, what)].map(([key, { value, rows: nested }]) =>
  [key, /^[>|]/.test(value) ? nested.map(row => row.trim()) : value ? unquote(value) : reject(what, key)]));

const STEP_KEYS = ['name', 'id', 'if', 'uses', 'with', 'run', 'env', 'shell', 'working-directory', 'continue-on-error', 'timeout-minutes'];
function parseStep(lines) {
  // `      - key: value` and `        key: value` are the same depth once the dash is gone.
  const step = {};
  for (const [key, { value, rows }] of keys([lines[0].replace('- ', '  '), ...lines.slice(1)], 8, STEP_KEYS, 'step line')) {
    if (key === 'name') continue;
    if (key === 'env' || key === 'with') step[key] = map(rows, 10, key + ' line');
    else if (key === 'run') {
      if (/^[>|]/.test(value) && !['|', '>-'].includes(value)) reject('run style', value);
      const script = rows.map(row => row.slice(10));
      step.run = value === '|' ? script : [value === '>-' ? script.join(' ') : unquote(value)];
    } else step[key] = unquote(value);
  }
  if (Boolean(step.run) === Boolean(step.uses)) reject('step', lines[0]);
  return step;
}
// A job that calls a reusable workflow has `uses` and inputs instead of steps. There is no
// job-level `continue-on-error`, `permissions` or `defaults` today, so they are rejected.
const JOB_KEYS = ['name', 'needs', 'if', 'runs-on', 'timeout-minutes', 'outputs', 'env', 'strategy', 'steps', 'uses', 'with'];
function parseJob(lines) {
  const job = { steps: [] };
  for (const [key, { value, rows }] of keys(lines, 4, JOB_KEYS, 'job line')) {
    if (key === 'steps') {
      let step = [];
      for (const row of [...rows, '      - ']) {
        if (row.startsWith('      - ') && step.length) { job.steps.push(parseStep(step)); step = []; }
        step.push(row);
      }
    } else if (['env', 'strategy', 'with', 'outputs'].includes(key)) job[key] = rows.map(row => row.slice(6));
    else if (key === 'needs') job.needs = value ? value.replace(/^\[(.*)\]$/, '$1').split(',').map(name => name.trim())
      : rows.map(row => row.match(/^ {6}- ([a-z0-9-]+)$/)?.[1] ?? reject('needs', row));
    else if (key !== 'name') job[key] = unquote(value);
  }
  if (!job.uses && !job.steps.length) reject('job without steps', lines[0] ?? '');
  return job;
}
export function parseWorkflow(yaml) {
  // Whole-line comments never reach a check; a `#` line inside a script is one too.
  const lines = yaml.split(/\r?\n/).filter(line => line.trim() && !/^\s*#/.test(line));
  const top = keys(lines, 0, ['name', 'on', 'permissions', 'concurrency', 'jobs'], 'workflow line');
  const rows = key => top.get(key)?.rows ?? [];
  const events = keys(rows('on'), 2, ['pull_request', 'workflow_dispatch'], 'trigger');
  // `branches`, `types` or `paths-ignore` would narrow the recorded paths.
  if (events.has('pull_request')) keys(events.get('pull_request').rows, 4, ['paths'], 'pull_request filter');
  const jobs = Object.fromEntries([...keys(rows('jobs'), 2, null, 'job')].map(([id, { value, rows: body }]) =>
    [id, value ? reject('job', id) : parseJob(body)]));
  if (!Object.keys(jobs).length) throw new Error('no jobs block');
  return { events: [...events.keys()], permissions: rows('permissions').map(row => row.trim()),
    concurrency: map(rows('concurrency'), 2, 'concurrency line'), jobs };
}
export const parseJobs = yaml => parseWorkflow(yaml).jobs;

// Dependency installs moved into .github/actions/setup-world-browser. They are not checks,
// but which Node, browser and fonts a check gets still decides what it proves.
const SETUP_LINE = [
  [/^cd apps\/world\/tests\/browser$/, () => ({})],
  [/^npm ci( --[a-z-]+| apps\/world\/tests\/browser)*$/, () => ({ packages: true })],
  [/^(?:cd apps\/world\/tests\/browser && )?npx (?:--no-install )?playwright install((?: --[a-z-]+)*) (chromium|webkit)$/,
    ([, flags, browser]) => ({ browser, browserFlags: flags.trim() })],
  // Only downloads what the next line installs, so it provides nothing by itself.
  [/^bash "\$GITHUB_WORKSPACE\/\.github\/actions\/setup-world-browser\/prefetch-playwright-deps\.sh" (?:chromium|webkit)$/, () => ({})],
  [/^sudo apt-get update( -qq)?$/, () => ({})],
  [/^sudo apt-get install -y( --no-install-recommends)? fonts-noto-cjk$/, () => ({ koreanFonts: true })],
  [/^bash "\$GITHUB_WORKSPACE\/\.github\/actions\/setup-world-browser\/install-fonts-noto-cjk\.sh"( --no-install-recommends)?$/, () => ({ koreanFonts: true })]
];
const SETUP_ACTION = './.github/actions/setup-world-browser';
// Merging must not hide a second Node version or browser behind the last one.
const merge = parts => parts.reduce((all, part) => {
  for (const [key, value] of Object.entries(part)) {
    if (key in all && JSON.stringify(all[key]) !== JSON.stringify(value)) throw new Error('unsupported setup: two values for ' + key);
    all[key] = value;
  }
  return all;
}, {});
const installs = line => SETUP_LINE.map(([pattern, read]) => [line.match(pattern), read]).find(([match]) => match);
function setupOf({ uses, run, with: input = {}, ...step }) {
  const conditions = Object.fromEntries(['if', 'continue-on-error', 'timeout-minutes'].filter(key => step[key]).map(key => [key, step[key]]));
  let provides;
  if (uses === SETUP_ACTION) {
    const { 'node-version': node = '24.19.0', 'playwright-browser': browser, 'playwright-install-args': flags = '--with-deps', 'korean-fonts': fonts, ...rest } = input;
    if (Object.keys(rest).length) reject('setup input', Object.keys(rest).join());
    provides = { node, packages: true, ...(browser && { browser, browserFlags: flags }), ...(fonts && fonts !== 'false' && { koreanFonts: fonts === 'true' || fonts }) };
  } else if (uses?.startsWith('actions/setup-node@')) provides = { node: input['node-version'] };
  else if (run) {
    provides = merge(run.map(installs).filter(Boolean).map(([match, read]) => read(match)));
    if (!Object.keys(provides).length) return null;
  } else return null;
  return Object.keys(conditions).length ? { ...provides, conditions } : provides;
}

const GUARD_SCRIPT = '.github/ci/phone-surface-scope.mjs';
export const GUARD = Object.freeze({
  id: 'phone_scope',
  env: { CI_BASE_SHA: '${{ github.event.pull_request.base.sha }}', CI_HEAD_SHA: '${{ github.event.pull_request.head.sha }}', CI_PR_TITLE: '${{ github.event.pull_request.title }}' },
  run: ['node ' + GUARD_SCRIPT + ' >> "$GITHUB_OUTPUT"']
});
// Everything that decides what a suite verifies: commands, their environment and the
// conditions around them. The phone-scope guard is reported separately.
export function describeChecks(jobs) {
  const checks = [], guards = [];
  for (const job of jobs) {
    const shared = Object.fromEntries(['uses', 'with', 'env', 'strategy'].filter(key => job[key]).map(key => [key, job[key]]));
    if (Object.keys(shared).length) checks.push({ job: shared });
    for (const step of job.steps) {
      if (!step.run) continue;
      if (step.run.some(line => line.includes(GUARD_SCRIPT + ' >>'))) { guards.push(step); continue; }
      const run = step.run.filter(line => !installs(line) || line.startsWith('cd '));
      if (run.every(line => installs(line))) continue;
      checks.push({ ...step, run });
    }
  }
  return { checks, guards };
}
// How the same jobs are run: limits, dependencies, installs and the actions around the
// checks. Step order is not recorded; a check that runs too early fails loudly.
export function describeExecution(jobs) {
  return jobs.map(({ 'runs-on': runner, 'timeout-minutes': timeout, needs, if: condition, steps }) => {
    const setups = steps.map(setupOf).filter(Boolean);
    const conditions = [...new Set(setups.map(setup => JSON.stringify(setup.conditions ?? null)))];
    // One shared condition is stored once; mixed ones stay visible step by step.
    const setup = conditions.length > 1 ? setups : merge(setups);
    const actions = steps.filter(step => step.uses && !setupOf(step));
    return Object.fromEntries(Object.entries({ runner, timeout, needs: needs?.length ? needs : undefined, if: condition,
      setup: setups.length ? setup : undefined, actions }).filter(([, value]) => value !== undefined));
  });
}
// A suite's jobs in its group workflow are named after the suite, optionally with a suffix.
export function suiteJobs(jobs, suite, suites) {
  const owner = id => suites.filter(name => id === name || id.startsWith(name + '-'))
    .sort((a, b) => b.length - a.length)[0];
  return Object.entries(jobs).filter(([id]) => owner(id) === suite).map(([, job]) => job);
}
