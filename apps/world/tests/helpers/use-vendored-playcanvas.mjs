import { registerHooks } from 'node:module';

// Match the engine in the browser import map. Source-only CI deliberately
// runs before npm install, so do not resolve this through node_modules.
const engine = new URL('../../vendor/playcanvas/2.22.4/playcanvas.min.mjs', import.meta.url);
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'playcanvas') return { url: engine.href, shortCircuit: true };
    return nextResolve(specifier, context);
  }
});
