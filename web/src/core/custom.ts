/*
 * Custom components (Playground), port of the `SD.custom` / `saveCustom` / `deleteCustom` logic in js/data.js.
 * Storage is injected: pass `window.localStorage` (or any KeyValueStorage) from the UI layer, or null for none.
 */
import { BUILTIN_COMP, CATS, builtinCatalog } from './data.ts';
import type { ComponentCatalog, CustomComponent, KeyValueStorage } from './types.ts';

/** Storage key. Must stay exactly this so saved components survive the switch from the legacy game. */
export const CUSTOM_KEY = 'sd:custom';

export interface CustomRegistryOptions {
  /** Id generator for new components. Defaults to the legacy scheme ('x' + base36 time + base36 random). */
  genId?: () => string;
}

export interface CustomRegistry {
  /** Built-in components plus every registered custom component. Pass it to the engine. */
  readonly comp: ComponentCatalog;
  /** Saved custom components, in insertion order. */
  readonly custom: CustomComponent[];
  /** Create or update a custom component. Assigns `c.id` when missing and returns it. */
  saveCustom(c: CustomComponent): string;
  deleteCustom(id: string): void;
}

const legacyId = () => 'x' + Date.now().toString(36) + Math.floor(Math.random() * 1e3).toString(36);

/** Turn a saved custom component into a catalog entry (legacy `register`). */
export function customDef(c: CustomComponent, comp: ComponentCatalog = BUILTIN_COMP): ComponentCatalog[string] {
  const base = comp[c.base];
  const cat = CATS.find((k) => k.id === c.catId)!;
  return {
    label: c.label, en: c.label, cost: c.cost, cap: c.cap, icon: base.icon, cat: cat.cat, unlock: null,
    base: c.base, catId: c.catId, custom: true,
    desc: c.desc || ('Component خاص بيك. بيتصرف زي ' + base.label + ' في الـ simulation.'),
  };
}

function readSaved(storage: KeyValueStorage | null): CustomComponent[] {
  if (!storage) return [];
  try {
    return JSON.parse(storage.getItem(CUSTOM_KEY) as string) || [];
  } catch {
    return [];
  }
}

export function createCustomRegistry(storage: KeyValueStorage | null, opts: CustomRegistryOptions = {}): CustomRegistry {
  const genId = opts.genId || legacyId;
  const comp = builtinCatalog();
  const register = (c: CustomComponent) => { comp[c.id as string] = customDef(c, comp); };
  const persist = () => {
    if (!storage) return;
    try { storage.setItem(CUSTOM_KEY, JSON.stringify(registry.custom)); } catch { /* quota / private mode */ }
  };

  const registry = {
    comp,
    custom: readSaved(storage).filter((c) => comp[c.base] && CATS.some((k) => k.id === c.catId)),
    saveCustom(c: CustomComponent) {
      if (!c.id) c.id = genId();
      const i = registry.custom.findIndex((x) => x.id === c.id);
      if (i >= 0) registry.custom[i] = c; else registry.custom.push(c);
      register(c);
      persist();
      return c.id;
    },
    deleteCustom(id: string) {
      registry.custom = registry.custom.filter((x) => x.id !== id);
      delete comp[id];
      persist();
    },
  };
  registry.custom.forEach(register);
  return registry;
}
