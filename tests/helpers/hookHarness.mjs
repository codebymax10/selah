import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
// Metro's build flag. Modules load as a release bundle would see them.
globalThis.__DEV__ ??= false;
export const flush = () => new Promise(resolve => setImmediate(resolve));
export function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

// Executes real hooks and TypeScript modules against isolated lifecycle/storage
// fixtures. UI/native behavior is intentionally outside this harness.
export function createHarness(extraMocks = {}) {
  let active;
  let scope = 'account-a';
  let generation = 0;
  const disk = new Map();
  const storage = {
    getItem: async key => disk.get(key) ?? null,
    setItem: async (key, value) => { disk.set(key, value); },
    removeItem: async key => { disk.delete(key); },
  };
  const same = (a, b) => a && b && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  const react = {
    createContext(value) {
      const context = { value };
      context.Provider = context;
      return context;
    },
    useContext(context) { return context.value; },
    useState(initial) {
      const instance = active, i = instance.cursor++;
      if (!instance.slots[i]) instance.slots[i] = { value: typeof initial === 'function' ? initial() : initial };
      return [instance.slots[i].value, value => {
        instance.slots[i].value = typeof value === 'function' ? value(instance.slots[i].value) : value;
      }];
    },
    useRef(initial) {
      const i = active.cursor++;
      return active.slots[i] ??= { current: initial };
    },
    useCallback(fn, deps) { return react.useMemo(() => fn, deps); },
    useMemo(fn, deps) {
      const i = active.cursor++;
      if (!active.slots[i] || !same(active.slots[i].deps, deps)) active.slots[i] = { value: fn(), deps };
      return active.slots[i].value;
    },
    useEffect(fn, deps) {
      const instance = active, i = instance.cursor++;
      if (!instance.slots[i] || !same(instance.slots[i].deps, deps)) {
        instance.effects.push(() => {
          instance.slots[i]?.cleanup?.();
          instance.slots[i] = { deps, cleanup: fn() };
        });
      }
    },
    useSyncExternalStore(subscribe, getSnapshot) {
      react.useEffect(() => subscribe(() => {}), [subscribe]);
      return getSnapshot();
    },
  };
  const mocks = {
    react,
    '@react-native-async-storage/async-storage': storage,
    '@/lib/localDataScope': {
      getActiveLocalDataScope: () => scope,
      scopedStorageKey: key => `${scope}:${key}`,
      captureLocalDataOwner: () => {
        const originalScope = scope, originalGeneration = generation;
        return () => scope === originalScope && generation === originalGeneration;
      },
    },
    '@/lib/AuthContext': { useAuth: () => ({ user: { id: scope }, isSignedIn: false }) },
    '@/lib/userDataSync': new Proxy({}, { get: () => () => {} }),
    // Analytics is fire-and-forget; tests that assert on events pass their own mock.
    '@/lib/analytics': new Proxy({}, { get: () => () => {} }),
    ...extraMocks,
  };
  const loaded = new Map();
  function load(relative) {
    const filename = path.resolve(root, relative);
    if (loaded.has(filename)) return loaded.get(filename).exports;
    const module = { exports: {} };
    loaded.set(filename, module);
    const compiled = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
    }).outputText;
    const req = spec => {
      if (Object.hasOwn(mocks, spec)) return mocks[spec];
      let file = spec.startsWith('@/') ? path.resolve(root, spec.slice(2)) : path.resolve(path.dirname(filename), spec);
      if (!path.extname(file)) file += '.ts';
      return load(file);
    };
    vm.runInThisContext(`(function(require,module,exports){${compiled}\n})`, { filename })(req, module, module.exports);
    return module.exports;
  }
  function mount(fn) {
    const instance = { cursor: 0, slots: [], effects: [], result: null };
    instance.render = () => {
      active = instance;
      instance.cursor = 0;
      instance.effects = [];
      instance.result = fn();
      active = undefined;
      instance.effects.forEach(effect => effect());
      return instance.result;
    };
    instance.unmount = () => instance.slots.forEach(slot => slot?.cleanup?.());
    instance.render();
    return instance;
  }
  return { load, mount, disk, storage, setScope: next => { scope = next; generation += 1; } };
}
