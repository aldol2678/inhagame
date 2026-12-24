// The look is made behind the loading screen, or beside a world that is already
// open: the long jobs are written as generators that pause often, so they can take
// as much or as little of each frame as the moment allows.

/** What a job yields when the rest has to wait for the next frame, whatever time is left. */
export const NEXT_FRAME = Symbol('next frame');

const SHARE = .4, LEAST_MS = 8, MOST_MS = 48;      // what a job may take of the time between two frames
const COVERED_MS = 64;                             // and of each frame while the loading screen covers everything

/** Runs a job to its end at once and gives back its result. */
export function finish(job) {
  let step;
  do step = job.next(); while (!step.done);
  return step.value;
}

/**
 * Runs a job a little per frame and resolves with its result. `mayGo()` lets it
 * rest, and while `covered()` nobody plays, so it takes nearly all the time there
 * is. When the world is torn down the job is closed, its `finally` blocks clean
 * up, and the answer is null. `spent` collects what it cost, and `tell` hears
 * after every frame how many steps are done.
 */
export function runBeside(app, job, { mayGo = () => true, covered = () => false, tell = () => {}, spent = {}, clock = performance } = {}) {
  Object.assign(spent, { frames: 0, steps: 0, totalMs: 0, longestStepMs: 0, longestFrameMs: 0 });
  return new Promise((resolve, reject) => {
    let last = clock.now();
    const end = () => { app.off('update', work); app.off('destroy', leave); };
    function leave() {
      end();
      try { job.return(); resolve(null); } catch (error) { reject(error); }
    }
    function work() {
      const started = clock.now(), budget = covered() ? COVERED_MS : Math.min(MOST_MS, Math.max(LEAST_MS, (started - last) * SHARE));
      last = started;
      if (!mayGo()) return;
      spent.frames++;
      try {
        for (let now = started; now - started < budget;) {
          const { done, value } = job.next(), after = clock.now();
          spent.steps++;
          spent.totalMs += after - now;
          spent.longestStepMs = Math.max(spent.longestStepMs, after - now);
          spent.longestFrameMs = Math.max(spent.longestFrameMs, after - started);
          now = after;
          if (done) { end(); resolve(value); return; }
          if (value === NEXT_FRAME) break;
        }
        tell(spent.steps);
      } catch (error) {
        end();
        try { job.return(); } catch { /* the first trouble is the one to tell */ }
        reject(error);
      }
    }
    app.on('update', work);
    app.on('destroy', leave);
  });
}
