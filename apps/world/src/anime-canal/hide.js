/**
 * Takes a render component off every layer without touching its enabled state,
 * which other systems own. Returns the layers to put back later: a copy,
 * because the engine empties and refills one and the same array.
 */
export function hideFromCamera(render) {
  const layers = [...render.layers];
  render.layers = [];
  return layers;
}
