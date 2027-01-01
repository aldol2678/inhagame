import test from 'node:test';
import assert from 'node:assert/strict';
import { counted } from './helpers/counted-work.mjs';

// The other half of world-entry-budget.test.mjs, where it says what to do when this fails: what the people
// of the campus take between START and the first of them standing there. Work that leaves the loading screen
// only to come back here has not become less: the visitor wants to walk by then, and every stall is seen.
const BUDGET = 74;                    // million blocks of code for the ways and meetings of everybody on a whole day; 62 when this was written

test('the people of the campus find their ways with no more work than today', async () => {
  // Nothing of this has run in this process before. A visit needs one period of the day; here are all of them.
  const { value: seen, millions, most } = await counted(async () => {
    const { peopleOfTheCampus, DAY_MS } = await import('./helpers/people-day.mjs'), ids = new Set();
    (await peopleOfTheCampus()).day(DAY_MS / 20, id => ids.add(id));
    return ids.size;
  });
  const text = `${millions.toFixed(1)} million blocks of code for the people; the most in: ${most.join(', ')}`;
  console.log(text);
  assert.ok(seen > 20 && millions > BUDGET / 4, `the count still sees the work: ${seen} people, ${text}`);
  assert.ok(millions <= BUDGET, `A slow phone computes it while the visitor already walks or wants to. ${text}`);
});
