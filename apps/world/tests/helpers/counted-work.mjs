// Counts work instead of timing it: a clock answers differently on every machine, a count does not.
import { Session } from 'node:inspector/promises';

/**
 * Runs `work` and counts how often V8 enters a block of the world's own code: in all, in millions, and the functions with the most.
 * What ran in this process before is counted by its calls only. So give each budget a file of its own, or the same order every time.
 */
export async function counted(work) {
  const session = new Session(), counts = new Map();
  session.connect();
  await session.post('Profiler.enable');
  await session.post('Profiler.startPreciseCoverage', { callCount: true, detailed: true });
  const value = await work();
  const { result } = await session.post('Profiler.takePreciseCoverage');
  await session.post('Profiler.stopPreciseCoverage');
  session.disconnect();
  let total = 0;
  for (const { url, functions } of result) {
    const file = /\/apps\/world\/((?:src|npc-factory|data)\/.+)$/.exec(url)?.[1];
    if (file) for (const { functionName, ranges } of functions) {
      const times = ranges.reduce((sum, { count }) => sum + count, 0), name = `${functionName || '(unnamed)'} in ${file}`;
      total += times; counts.set(name, (counts.get(name) ?? 0) + times);
    }
  }
  const most = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, times]) => `${(times / 1e6).toFixed(1)} ${name}`);
  return { value, millions: total / 1e6, most };
}
