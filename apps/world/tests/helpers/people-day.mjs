// The 48 people of the campus on a whole day of the world, as every player sees them:
// their timetable and their meetings, from the published data. Nothing here draws.
import { readFileSync } from 'node:fs';
import { loadNpcPopulation } from '../../npc-factory/npc-population-loader.mjs';
import { createNpcNavigator } from '../../npc-factory/dev-navigation.mjs';
import { createPurposefulRoster } from '../../npc-factory/purposeful-roster.mjs';
import { bindSharedSchedule } from '../../npc-factory/npc-shared-schedule.mjs';
import { createSharedMeetings } from '../../npc-factory/npc-shared-meetings.mjs';
import { NPC_WORLD_EPOCH_MS, NPC_WORLD_PERIOD_MS, NPC_WORLD_PERIODS } from '../../npc-factory/npc-world-time-contract.mjs';

const app = new URL('../../', import.meta.url);
async function fromDisk(url) {
  const bytes = readFileSync(new URL(url.replace(/^\//, ''), app));
  return { ok: true, status: 200, json: async () => JSON.parse(bytes.toString('utf8')), arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) };
}

export const DAY_MS = NPC_WORLD_PERIOD_MS * NPC_WORLD_PERIODS.length;

/** `day(step, see)` calls see(id, state, ms since the day began) for everybody who can be seen, every `step` ms. */
export async function peopleOfTheCampus() {
  const { batch, roster: profiles } = await loadNpcPopulation({ fetcher: fromDisk }), navigator = createNpcNavigator(batch), roster = createPurposefulRoster(batch, navigator), now = () => NPC_WORLD_EPOCH_MS;
  bindSharedSchedule(roster, navigator, now);
  createSharedMeetings({ batch, profiles, roster, navigator, now });
  return {
    ids: [...roster.keys()],
    at: (id, ms) => roster.get(id).controller.sample(NPC_WORLD_EPOCH_MS + ms),
    day(step, see) {
      for (const [id, { controller }] of roster) for (let ms = 0; ms < DAY_MS; ms += step) {
        const state = controller.sample(NPC_WORLD_EPOCH_MS + ms);
        if (state.visible && !state.transfer) see(id, state, ms);
      }
    }
  };
}
