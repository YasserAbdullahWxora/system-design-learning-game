/* Framework-free game core: data, Build levels, use cases and the analysis engine. No React, no DOM, no globals. */
export * from './types.ts';
export { BUILTIN_COMP, PALETTE, CATS, builtinCatalog, catOf } from './data.ts';
export { CUSTOM_KEY, createCustomRegistry, customDef } from './custom.ts';
export type { CustomRegistry, CustomRegistryOptions } from './custom.ts';
export { LEVELS } from './levels.ts';
export { USECASES } from './usecases.ts';
export { TYPES, analyze, chaosVictim, findSpofs, evaluate, fullRun, practiceCtx } from './engine.ts';
export type { PracticeCtx } from './engine.ts';
export * from './work.ts';
