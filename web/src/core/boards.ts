/*
 * Many boards and their versions (Real tool, R5). Pure logic over the `KeyValueStorage` interface: localStorage
 * today, the Yehia Tech platform later. Core never reads `window`; the UI hands in the storage and a clock.
 *
 *   sd3:boards                 the list: { v: 1, current, boards: [{ id, name, created, updated }] }
 *   sd3:board:<id>             one board, as the Playground saves it (nodes, edges, stickies, load, use case)
 *   sd3:board:<id>:versions    its versions, newest first: saved on their own every AUTO_EVERY of editing, or named
 *
 * The first time there is no list, `openBoards` makes one board out of `first()` (the Playground passes the old
 * `sd2:playground` save, so a returning student keeps their board).
 */
import type { KeyValueStorage } from './types.ts';

export const BOARDS_KEY = 'sd3:boards';
export const boardKey = (id: string) => 'sd3:board:' + id;
export const versionsKey = (id: string) => 'sd3:board:' + id + ':versions';
/** A version is saved on its own when the board changes and the last one is at least this old (ms). */
export const AUTO_EVERY = 10 * 60 * 1000;
/** Versions saved on their own that a board keeps (named ones are always kept). */
export const MAX_AUTO = 20;
/** The name of a board nobody named. */
export const BOARD_NAME = 'بورد';

/** One board as the UI saves it. Core only stores it, compares it and copies it. */
export type BoardData = Record<string, unknown>;
export interface BoardMeta { id: string; name: string; created: number; updated: number }
interface BoardsIndex { v: 1; current: string; boards: BoardMeta[] }
export interface Version { id: string; at: number; name?: string; data: BoardData }

/** Storage that can also forget a key (localStorage can). */
export type BoardStorage = KeyValueStorage & { removeItem?(key: string): void };

export interface BoardsOptions {
  now?: () => number;
  genId?: () => string;
  /** Called after every write to the storage: `false` when the browser refused it (storage full / private mode). */
  onWrite?: (ok: boolean, key: string) => void;
}

export interface Boards {
  /** Every board, the one edited last first. */
  list(): BoardMeta[];
  readonly current: BoardMeta;
  /** The board's saved data (a copy). */
  load(id?: string): BoardData;
  /** Save the current board. Returns false when nothing changed. May save a version on its own. */
  save(data: BoardData): boolean;
  /**
   * D6: has another tab changed the current board since this tab read or wrote it? While it has, `save` writes
   * nothing (it would erase the other tab's work), so the student picks: `adopt` theirs or `overwrite` with ours.
   */
  conflicted(): boolean;
  /** Take what the other tab saved (the list and the board); returns the current board's data. */
  adopt(): BoardData;
  /** Keep what is on screen: save it over what the other tab wrote. */
  overwrite(data: BoardData): boolean;
  /** A new board (it becomes the current one). */
  create(data: BoardData, name?: string): BoardMeta;
  /** A copy of a board, without its versions (it becomes the current one). */
  duplicate(id: string): BoardMeta;
  /** Returns false for an empty name or an unknown board. */
  rename(id: string, name: string): boolean;
  /** Delete a board and its versions. The last board can't be deleted (returns false). */
  remove(id: string): boolean;
  /** Make a board the current one; returns its data. */
  switchTo(id: string): BoardData;
  /** The board's versions, newest first. */
  versions(id?: string): Version[];
  /** Save the current board as a named version. */
  nameVersion(name: string): Version | null;
  /**
   * The data of one of the current board's versions, to open on the board (the caller then saves it).
   * What is on the board now is kept as a version first, so going back is never a loss.
   */
  restore(versionId: string): BoardData | null;
}

/* ---------- small pure helpers ---------- */

const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const randomId = () => Math.random().toString(36).slice(2, 10);

/** `base`, or `base 2`, `base 3`… whichever is not taken yet. */
export function uniqueName(base: string, taken: string[]): string {
  const t = new Set(taken.map((n) => n.trim()));
  if (!t.has(base)) return base;
  for (let i = 2; ; i++) if (!t.has(`${base} ${i}`)) return `${base} ${i}`;
}

const pad = (n: number) => String(n).padStart(2, '0');
/** 15:40 → "3:40م", 9:05 → "9:05ص". */
export function clock(d: Date): string {
  const h = d.getHours();
  return `${h % 12 || 12}:${pad(d.getMinutes())}${h < 12 ? 'ص' : 'م'}`;
}
const startOfDay = (t: number) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};
const DAY = 24 * 60 * 60 * 1000;

/** When something was saved, the way the boards menu says it: "دلوقتي", "من 5 دقايق", "النهارده 3:40م", "امبارح"… */
export function whenLabel(at: number, now: number): string {
  const min = Math.floor((now - at) / 60000);
  if (min < 1) return 'دلوقتي';
  if (min < 60) return min === 1 ? 'من دقيقة' : min === 2 ? 'من دقيقتين' : min <= 10 ? `من ${min} دقايق` : `من ${min} دقيقة`;
  const days = Math.round((startOfDay(now) - startOfDay(at)) / DAY);
  if (days <= 0) return 'النهارده ' + clock(new Date(at));
  if (days === 1) return 'امبارح';
  if (days === 2) return 'من يومين';
  if (days < 7) return `من ${days} أيام`;
  const d = new Date(at);
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

/** A file name out of a board name: "Shop v2" → "shop-v2". Arabic letters stay; nothing left → `fallback`. */
export function fileSlug(name: string, fallback = 'system-design'): string {
  const s = name.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
  return s || fallback;
}

/** The file an export writes: the board's slug plus the format ("بورد 2", png → "بورد-2.png"). */
export function exportFileName(boardName: string, format: string): string {
  return fileSlug(boardName) + '.' + format;
}

/** The toast after a download finished, naming the file. */
export function exportToastText(file: string): string {
  return 'اتنزّل ' + file;
}

/* ---------- the store ---------- */

function readJSON<T>(storage: BoardStorage, key: string): T | null {
  try {
    return JSON.parse(storage.getItem(key) as string) as T | null;
  } catch {
    return null;
  }
}
/** Writes `v`; returns the text written, or null when the storage refused (full, or private mode). */
function writeJSON(storage: BoardStorage, key: string, v: unknown, report?: (ok: boolean, key: string) => void): string | null {
  try {
    const text = JSON.stringify(v);
    storage.setItem(key, text);
    report?.(true, key);
    return text;
  } catch {
    report?.(false, key);
    return null;
  }
}
const isMeta = (b: unknown): b is BoardMeta => {
  const m = b as BoardMeta;
  return !!m && typeof m.id === 'string' && !!m.id && typeof m.name === 'string' && typeof m.updated === 'number';
};

/** In-memory storage, for tests and when the browser gives none. */
export function memoryStorage(): BoardStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => (data.has(k) ? data.get(k)! : null), setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

/**
 * Open the boards in `storage`. With no list yet, one board is made from `first()` (named `firstName`).
 */
export function openBoards(storage: BoardStorage | null, first: () => BoardData, opts: BoardsOptions & { firstName?: string } = {}): Boards {
  const st = storage || memoryStorage();
  const now = opts.now || Date.now;
  const genId = opts.genId || randomId;

  const w = (key: string, v: unknown) => writeJSON(st, key, v, opts.onWrite);
  /** The raw text of each key as this tab last read or wrote it: if storage differs, another tab wrote it. */
  const seen = new Map<string, string | null>();
  const touch = (key: string) => void seen.set(key, st.getItem(key));
  const newId = () => {
    let id = genId();
    while (index.boards.some((b) => b.id === id)) id = genId();
    return id;
  };
  const parseIndex = (): BoardsIndex => {
    const raw = readJSON<BoardsIndex>(st, BOARDS_KEY);
    const list = raw && Array.isArray(raw.boards) ? raw.boards.filter(isMeta) : [];
    return { v: 1, current: raw && list.some((b) => b.id === raw.current) ? raw.current : list[0]?.id || '', boards: list };
  };
  let index = parseIndex();
  if (!index.boards.length) {
    const t = now();
    const b: BoardMeta = { id: newId(), name: opts.firstName || BOARD_NAME + ' 1', created: t, updated: t };
    index.boards.push(b);
    index.current = b.id;
    w(boardKey(b.id), first());
  }
  /** Write the list. Boards another tab added since we read it are kept (a board whose data is gone is not). */
  const persist = () => {
    if (st.getItem(BOARDS_KEY) !== (seen.get(BOARDS_KEY) ?? null)) {
      const other = parseIndex().boards;
      for (const b of other) if (!index.boards.some((x) => x.id === b.id) && !removed.has(b.id)) index.boards.push(b);
    }
    const text = w(BOARDS_KEY, index);
    if (text !== null) seen.set(BOARDS_KEY, text);
  };
  const removed = new Set<string>();
  persist();
  touch(boardKey(index.current));

  const meta = (id: string) => index.boards.find((b) => b.id === id);
  const readData = (id: string) => readJSON<BoardData>(st, boardKey(id)) || {};
  const mine = () => st.getItem(boardKey(index.current)) === (seen.get(boardKey(index.current)) ?? null);
  const readVersions = (id: string) => {
    const v = readJSON<Version[]>(st, versionsKey(id));
    return Array.isArray(v) ? v.filter((x) => x && typeof x.id === 'string' && typeof x.at === 'number' && x.data) : [];
  };
  const writeVersions = (id: string, v: Version[]) => {
    // keep every named version and the newest MAX_AUTO saved on their own
    let autos = 0;
    w(versionsKey(id), v.filter((x) => x.name || ++autos <= MAX_AUTO));
  };
  const forget = (key: string) => (st.removeItem ? st.removeItem(key) : st.setItem(key, 'null'));
  const add = (data: BoardData, name: string): BoardMeta => {
    const t = now();
    const b: BoardMeta = { id: newId(), name, created: t, updated: t };
    index.boards.push(b);
    index.current = b.id;
    const text = w(boardKey(b.id), copy(data));
    if (text !== null) seen.set(boardKey(b.id), text);
    persist();
    return { ...b };
  };
  const names = () => index.boards.map((b) => b.name);

  const api: Boards = {
    list: () => [...index.boards].sort((a, b) => b.updated - a.updated).map((b) => ({ ...b })),
    get current() {
      return { ...meta(index.current)! };
    },
    load: (id = index.current) => copy(readData(id)),
    save(data) {
      const id = index.current;
      if (!mine()) return false;
      if (same(readData(id), data)) return false;
      const t = now();
      const text = w(boardKey(id), copy(data));
      if (text === null) return false;
      seen.set(boardKey(id), text);
      meta(id)!.updated = t;
      persist();
      const v = readVersions(id);
      const lastAuto = v.find((x) => !x.name);
      if (!lastAuto || t - lastAuto.at >= AUTO_EVERY) writeVersions(id, [{ id: genId(), at: t, data: copy(data) }, ...v]);
      return true;
    },
    create: (data, name) => add(data, uniqueName(name?.trim() || BOARD_NAME + ' ' + (index.boards.length + 1), names())),
    duplicate(id) {
      const src = meta(id) || meta(index.current)!;
      return add(readData(src.id), uniqueName(src.name + ' (نسخة)', names()));
    },
    rename(id, name) {
      const b = meta(id);
      const n = name.trim();
      if (!b || !n) return false;
      b.name = n;
      persist();
      return true;
    },
    remove(id) {
      if (index.boards.length <= 1 || !meta(id)) return false;
      index.boards = index.boards.filter((b) => b.id !== id);
      if (index.current === id) index.current = api.list()[0].id;
      removed.add(id);
      forget(boardKey(id));
      forget(versionsKey(id));
      persist();
      return true;
    },
    switchTo(id) {
      if (meta(id)) {
        index.current = id;
        touch(boardKey(id));
        persist();
      }
      return api.load();
    },
    conflicted: () => !mine(),
    adopt() {
      index = parseIndex();
      if (!index.boards.length) {
        const t = now();
        index.boards.push({ id: newId(), name: BOARD_NAME + ' 1', created: t, updated: t });
        index.current = index.boards[0].id;
        w(boardKey(index.current), first());
      }
      touch(BOARDS_KEY);
      touch(boardKey(index.current));
      return api.load();
    },
    overwrite(data) {
      touch(boardKey(index.current));
      if (!meta(index.current)) {
        index.boards.push({ id: index.current, name: BOARD_NAME, created: now(), updated: now() });
        persist();
      }
      return api.save(data);
    },
    versions: (id = index.current) => readVersions(id).map((v) => ({ ...v, data: copy(v.data) })),
    nameVersion(name) {
      const n = name.trim();
      if (!n) return null;
      const id = index.current;
      const v: Version = { id: genId(), at: now(), name: n, data: copy(readData(id)) };
      writeVersions(id, [v, ...readVersions(id)]);
      return { ...v, data: copy(v.data) };
    },
    restore(versionId) {
      const id = index.current;
      const list = readVersions(id);
      const v = list.find((x) => x.id === versionId);
      if (!v) return null;
      const cur = readData(id);
      if (!list.some((x) => same(x.data, cur))) writeVersions(id, [{ id: genId(), at: now(), data: cur }, ...list]);
      return copy(v.data);
    },
  };
  return api;
}
