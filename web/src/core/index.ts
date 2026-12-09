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
export { DECISION_DEFAULT, DECISION_PROTOCOLS, EDGE_KINDS, behaviorOf, ruleFor, ruleForBehaviors } from './edgeRules.ts';
export type { Behavior, EdgeKind, EdgeRule } from './edgeRules.ts';
export { DESIGN_SCHEMA, DESIGN_VERSION, fromBoard, fromJSON, isDesignFile, migrate, missingCustom, toBoard, toJSON, validate } from './schema.ts';
export type { BoardLike, Design, DesignEdge, DesignFrame, DesignNode, DesignNote, Parsed } from './schema.ts';
export { BUSY_AT, OVER_AT, formatRps, liveLine, nodeLive } from './live.ts';
export type { LiveState, NodeLive } from './live.ts';
export { depthFromClient, tidyLayout } from './layout.ts';
export type { LayoutEdge, LayoutNode, TidyOptions } from './layout.ts';
