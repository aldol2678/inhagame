/**
 * Tells whether a streamed building layer came or went since the last call, or
 * whether what a `lean` campus left out was added to all of them. It compares
 * the layers themselves, not how many there are: one chunk may leave and
 * another arrive in the same frame. Cheap enough for every frame.
 */
export function createLayerWatch(streamed, lean = () => false) {
  const seen = [];
  let wasLean = lean();
  return {
    changed() {
      let count = 0, changed = wasLean !== lean();
      wasLean = lean();
      for (const chunk of streamed.children) {
        if (!chunk.name?.startsWith('RC_')) continue;
        for (const layer of chunk.children) {
          if (seen[count] !== layer) { seen[count] = layer; changed = true; }
          count++;
        }
      }
      if (seen.length !== count) { seen.length = count; changed = true; }
      return changed;
    },
    /** The next call reports every layer that is there as new. */
    forget() { seen.length = 0; }
  };
}
