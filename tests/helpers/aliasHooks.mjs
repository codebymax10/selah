// Resolves the app's `@/` path alias for node's test runner, so tests can load
// modules that import through it (constants/StarterJourneys → @/constants/…).
// Import this helper BEFORE the module under test. Only bare `@/` specifiers
// are rewritten; everything else falls through to node's own resolution.
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { existsSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (!specifier.startsWith('@/')) return nextResolve(specifier, context);
    const base = path.join(root, specifier.slice(2));
    const candidates = [base, `${base}.ts`, `${base}.tsx`, `${base}.mjs`, `${base}.js`, path.join(base, 'index.ts')];
    const found = candidates.find(candidate => existsSync(candidate) && !candidate.endsWith(path.sep));
    return nextResolve(found ? pathToFileURL(found).href : specifier, context);
  },
});
