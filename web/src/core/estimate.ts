/*
 * Back-of-the-envelope estimation: from "how many users and what do they do" to requests per second, storage,
 * bandwidth, and how many of each component the design needs. Pure functions; the Playground's «تقدير» tab shows
 * them and can apply the result as the board's load.
 *
 * The method is the usual one (ByteByteGo, Grokking, Mission Compile's calculator):
 *   requests/day = DAU × actions per user;  avg/s = per day ÷ 86,400;  peak = avg × peak multiplier
 *   storage = what is written × its size × days (× replication);  bandwidth = peak/s × size
 *   instances = peak load ÷ (one instance's capacity × target utilization), rounded up (AWS target tracking)
 * Two things go further than a generic calculator: traffic is split by kind (reads, writes, static files, uploads),
 * so only writes and uploads are stored; and sizing uses the engine's own capacities and hit rates, so the numbers
 * match what the simulation then shows. Storage and bandwidth use base 10 (1 KB = 1,000 bytes), as is the convention.
 */
import { ALL_COMP } from './data.ts';
import { HIT } from './engine.ts';
import type { ComponentCatalog, Traffic } from './types.ts';

export const SECONDS_PER_DAY = 86_400;
/** One database that holds more than this (~2 TB) gets slow to back up, restore and index: time to split it. */
export const DB_LIMIT_BYTES = 2e12;

export interface EstimateInput {
  /** daily active users */
  dau: number;
  /** pages / reads each user opens a day */
  readsPerUser: number;
  /** writes (posts, orders, edits) each user makes a day */
  writesPerUser: number;
  /** heavy uploads (photos, videos) each user makes a day */
  uploadsPerUser: number;
  /** peak ÷ average (2–3 is common for consumer apps) */
  peak: number;
  /** static files (images, CSS, JS) each page loads */
  staticPerRead: number;
  /** size of one written record, KB */
  writeKB: number;
  /** size of one read response, KB */
  readKB: number;
  /** size of one static file, KB */
  staticKB: number;
  /** size of one upload, MB */
  uploadMB: number;
  /** how long data is kept, years */
  years: number;
  /** copies of every record (durability) */
  replication: number;
  /** utilization to plan for (0.5–0.7 leaves room for spikes) */
  target: number;
}

export const DEFAULT_ESTIMATE: EstimateInput = {
  dau: 100_000, readsPerUser: 20, writesPerUser: 2, uploadsPerUser: 0.1, peak: 2,
  staticPerRead: 2, writeKB: 1, readKB: 10, staticKB: 200, uploadMB: 5, years: 1, replication: 3, target: 0.7,
};

/**
 * A saved estimate (A2: each board keeps its own) → a full input. Unknown fields are dropped and a field that is not
 * a finite number falls back to the default, so an old or hand-edited save always opens.
 */
export function readEstimate(saved: unknown): EstimateInput {
  const out: EstimateInput = { ...DEFAULT_ESTIMATE };
  if (!saved || typeof saved !== 'object') return out;
  for (const k of Object.keys(DEFAULT_ESTIMATE) as (keyof EstimateInput)[]) {
    const v = (saved as Record<string, unknown>)[k];
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
  }
  return out;
}

/** Ready-made starting points (the student changes the numbers from there). */
export const ESTIMATE_PRESETS: { id: string; label: string; input: Partial<EstimateInput> }[] = [
  { id: 'blog', label: 'مدونة صغيرة', input: { dau: 5_000, readsPerUser: 5, writesPerUser: 0.05, uploadsPerUser: 0, peak: 2, staticPerRead: 3 } },
  { id: 'shortener', label: 'تقصير لينكات', input: { dau: 1_000_000, readsPerUser: 3, writesPerUser: 0.1, uploadsPerUser: 0, peak: 2, staticPerRead: 0, readKB: 0.5, writeKB: 0.5 } },
  { id: 'social', label: 'سوشيال ميديا', input: { dau: 300_000, readsPerUser: 30, writesPerUser: 3, uploadsPerUser: 0.3, peak: 3, staticPerRead: 4, uploadMB: 3 } },
  { id: 'shop', label: 'متجر وقت العروض', input: { dau: 200_000, readsPerUser: 15, writesPerUser: 1, uploadsPerUser: 0, peak: 5, staticPerRead: 5 } },
];

export interface SizingRow {
  /** component type in the catalog */
  type: string;
  /** how many the design needs at the peak, at the target utilization */
  need: number;
  /** the load (units/s) that component carries at the peak */
  load: number;
  /** one instance's capacity (units/s) */
  cap: number;
  /** why, in words (shown under the row) */
  why: string;
  /** how `need` was worked out, step by step: where the load comes from, ÷ (capacity × target), rounded up */
  calc: string;
}

/**
 * The working behind every number of an Estimate (A1), built in estimate() from the very values it returns, so the
 * formula and the number can never disagree. Plain math in Latin script, shown left to right under each number.
 */
export interface EstimateMath {
  /** per kind: what a day adds up to, then per second (e.g. "100K users × 20 = 2M/day ÷ 86,400 = 23/s") */
  kinds: Record<keyof Traffic, string>;
  /** all requests a day ÷ seconds in a day */
  avg: string;
  /** the average × the peak multiplier */
  peak: string;
  /** reads ÷ writes (empty when nothing is written) */
  readWrite: string;
  dbPerDay: string;
  filesPerDay: string;
  storageTotal: string;
  cacheBytes: string;
  /** A3: the day's database writes with all the copies (the "12 GB a day with 3 copies") */
  dbPerDayCopies: string;
  /** A3: a year of that, database and uploads each */
  dbPerYear: string;
  filesPerYear: string;
  /** A3: what ONE database holds at the end (one copy of the records, no replicas) */
  dbSingle: string;
  /** A3: when one database reaches the ~2 TB line (empty when it never does) */
  dbLimit: string;
  bwOut: string;
  bwIn: string;
}

export interface Estimate {
  input: EstimateInput;
  perDay: Traffic & { total: number };
  /** average requests per second, by kind (the load the board simulates) */
  avg: Traffic;
  avgTotal: number;
  peakTotal: number;
  /** reads ÷ writes (Infinity when nothing is written) */
  readWrite: number;
  storage: {
    /** database records written a day, bytes */
    dbPerDay: number;
    /** files uploaded a day, bytes */
    filesPerDay: number;
    /** everything kept for `years`, with `replication` copies of the database, bytes */
    total: number;
    /** database records a day with all `replication` copies, bytes */
    dbPerDayCopies: number;
    /** a year of the database (with copies) and a year of uploads, bytes: uploads live in Object Storage, kept once */
    dbPerYear: number;
    filesPerYear: number;
    /** the Database part of `total` (with copies) and the Object Storage part, bytes */
    dbTotal: number;
    filesTotal: number;
    /** what one Database holds at the end: one copy of the records, bytes */
    dbSingle: number;
    /** end of each year: the Database (with copies), Object Storage, and one Database alone, bytes */
    byYear: { year: number; db: number; files: number; single: number }[];
    /** one Database passes ~2 TB within `years` */
    dbOverLimit: boolean;
    /** the year one Database reaches ~2 TB (null when it never does at this rate) */
    dbLimitYear: number | null;
  };
  /** at the peak, bits per second */
  bandwidth: { out: number; in: number };
  /** memory for the 20% of the day's reads that get read most (the 80/20 rule), bytes */
  cacheBytes: number;
  sizing: SizingRow[];
  /** the writes alone outgrow one Database: it has to be split (sharding) */
  needsSharding: boolean;
  /** how each number above was worked out */
  math: EstimateMath;
}

const KB = 1_000;
const MB = 1_000_000;
const up = (load: number, cap: number, target: number) => (load > 0 ? Math.max(1, Math.ceil(load / (cap * target))) : 0);
const clean = (v: number, min = 0) => (Number.isFinite(v) ? Math.max(min, v) : min);
/** An input as typed (0.05 stays 0.05; big counts read 100K). Results use fmtCount, like the UI shows them. */
const num = (v: number) => (v >= 1000 ? fmtCount(v) : String(+v.toFixed(2)));
const DAY = SECONDS_PER_DAY.toLocaleString('en-US');

/** Run the estimate. Inputs are clamped to sensible ranges, so a half-typed field never breaks it. */
export function estimate(raw: EstimateInput, comp: ComponentCatalog = ALL_COMP): Estimate {
  const i: EstimateInput = {
    ...raw,
    dau: clean(raw.dau), readsPerUser: clean(raw.readsPerUser), writesPerUser: clean(raw.writesPerUser),
    uploadsPerUser: clean(raw.uploadsPerUser), peak: clean(raw.peak, 1), staticPerRead: clean(raw.staticPerRead),
    writeKB: clean(raw.writeKB), readKB: clean(raw.readKB), staticKB: clean(raw.staticKB), uploadMB: clean(raw.uploadMB),
    years: clean(raw.years), replication: clean(raw.replication, 1), target: Math.min(1, clean(raw.target, 0.1)),
  };
  const read = i.dau * i.readsPerUser;
  const perDay = { read, write: i.dau * i.writesPerUser, static: read * i.staticPerRead, upload: i.dau * i.uploadsPerUser, total: 0 };
  perDay.total = perDay.read + perDay.write + perDay.static + perDay.upload;
  const avg: Traffic = {
    static: perDay.static / SECONDS_PER_DAY, read: perDay.read / SECONDS_PER_DAY,
    write: perDay.write / SECONDS_PER_DAY, upload: perDay.upload / SECONDS_PER_DAY,
  };
  const avgTotal = perDay.total / SECONDS_PER_DAY;
  const pk = (t: keyof Traffic) => avg[t] * i.peak;

  const dbPerDay = perDay.write * i.writeKB * KB;
  const filesPerDay = perDay.upload * i.uploadMB * MB;
  const days = i.years * 365;

  // sizing for the usual shape of the design: a CDN serves static files, a Cache in front of the Database serves
  // most reads, uploads go through a Queue to Workers (each line says it, so the student sees the assumption)
  const cap = (t: string) => comp[t]?.cap || 1;
  const appLoad = pk('read') + pk('write') + pk('upload');
  const missReads = pk('read') * (1 - HIT.cache);
  const writeUnits = pk('write') * 2; // a write costs the Database twice a read (engine weight)
  const pct = (f: number) => Math.round(f * 100) + '%';
  const perS = (v: number) => fmtCount(v) + '/s';
  // where each component's load comes from, in the same order as the rows
  const from: Record<string, string> = {
    cdn: 'peak static ' + perS(pk('static')),
    lb: 'peak (read ' + fmtCount(pk('read')) + ' + write ' + fmtCount(pk('write')) + ' + upload ' + fmtCount(pk('upload')) + ')',
    app: 'peak (read ' + fmtCount(pk('read')) + ' + write ' + fmtCount(pk('write')) + ' + upload ' + fmtCount(pk('upload')) + ')',
    cache: 'peak reads ' + perS(pk('read')),
    db: 'peak writes ' + fmtCount(pk('write')) + ' × 2',
    replica: 'peak reads ' + fmtCount(pk('read')) + ' × ' + pct(1 - HIT.cache) + ' miss',
    queue: 'peak uploads ' + perS(pk('upload')),
    worker: 'peak uploads ' + perS(pk('upload')),
  };
  const rows: SizingRow[] = ([
    { type: 'cdn', load: pk('static'), why: 'الملفات الثابتة (' + i.staticPerRead + ' لكل صفحة) بتتخدم من الـ CDN' },
    { type: 'lb', load: appLoad, why: 'كل الطلبات اللي رايحة للسيرفرات. خلّي منه 2 علشان ميبقاش SPOF' },
    { type: 'app', load: appLoad, why: 'القراءة والكتابة والرفع (الرفع بيعدّي بس ويروح Queue)' },
    { type: 'cache', load: pk('read'), why: 'كل القراءات بتسأل الـ Cache الأول' },
    { type: 'db', load: writeUnits, why: 'كل الكتابة لازم تروح للـ Database الأساسية (الكتابة بضعف القراءة)' },
    { type: 'replica', load: missReads, why: Math.round((1 - HIT.cache) * 100) + '% من القراءة مش في الـ Cache، والـ Replicas بتخدمها' },
    { type: 'queue', load: pk('upload'), why: 'الرفع بيستنى في الـ Queue لحد ما Worker ياخده' },
    { type: 'worker', load: pk('upload'), why: 'كل Worker بيخلّص ' + cap('worker') + ' رفع في الثانية' },
  ] as const).map((r) => {
    const c = cap(r.type);
    const need = up(r.load, c, i.target);
    const head = from[r.type] + (from[r.type].endsWith('/s') ? '' : ' = ' + perS(r.load));
    return { ...r, cap: c, need, calc: head + ' ÷ (' + c.toLocaleString('en-US') + ' × ' + pct(i.target) + ') → ' + need };
  });

  const storageTotal = days * (dbPerDay * i.replication + filesPerDay);
  // A3: storage over the years. Uploads sit in Object Storage once (the service keeps its own copies); the database
  // holds `replication` copies, and one Database server holds just one of them, so it is the one that hits ~2 TB.
  const dbPerDayCopies = dbPerDay * i.replication;
  const dbPerYear = dbPerDayCopies * 365;
  const filesPerYear = filesPerDay * 365;
  const dbSingle = dbPerDay * days;
  const dbSingleYear = dbPerDay * 365;
  const dbLimitYear = dbSingleYear > 0 ? Math.ceil(DB_LIMIT_BYTES / dbSingleYear) : null;
  const dbOverLimit = dbSingle > DB_LIMIT_BYTES;
  const byYear = Array.from({ length: Math.min(10, Math.ceil(i.years)) }, (_, k) => {
    const y = k + 1;
    return { year: y, db: dbPerYear * y, files: filesPerYear * y, single: dbSingleYear * y };
  });
  const bwOut = (pk('read') * i.readKB * KB + pk('static') * i.staticKB * KB) * 8;
  const bwIn = (pk('write') * i.writeKB * KB + pk('upload') * i.uploadMB * MB) * 8;
  const cacheBytes = perDay.read * i.readKB * KB * 0.2;
  const readWrite = perDay.write ? perDay.read / perDay.write : Infinity;
  const kind = (t: keyof Traffic, of: string) => of + ' = ' + fmtCount(perDay[t]) + '/day ÷ ' + DAY + ' = ' + perS(avg[t]);
  const math: EstimateMath = {
    kinds: {
      read: kind('read', num(i.dau) + ' users × ' + num(i.readsPerUser)),
      write: kind('write', num(i.dau) + ' users × ' + num(i.writesPerUser)),
      static: kind('static', fmtCount(perDay.read) + ' reads × ' + num(i.staticPerRead)),
      upload: kind('upload', num(i.dau) + ' users × ' + num(i.uploadsPerUser)),
    },
    avg: fmtCount(perDay.total) + ' req/day ÷ ' + DAY + ' = ' + perS(avgTotal),
    peak: perS(avgTotal) + ' × ' + num(i.peak) + ' = ' + perS(avgTotal * i.peak),
    readWrite: Number.isFinite(readWrite) ? fmtCount(perDay.read) + ' reads ÷ ' + fmtCount(perDay.write) + ' writes = ' + fmtCount(readWrite) : '',
    dbPerDay: fmtCount(perDay.write) + ' writes/day × ' + num(i.writeKB) + ' KB = ' + fmtBytes(dbPerDay),
    filesPerDay: fmtCount(perDay.upload) + ' uploads/day × ' + num(i.uploadMB) + ' MB = ' + fmtBytes(filesPerDay),
    storageTotal: num(days) + ' days × (' + fmtBytes(dbPerDay) + ' × ' + num(i.replication) + ' copies + ' + fmtBytes(filesPerDay) + ') = ' + fmtBytes(storageTotal),
    cacheBytes: fmtCount(perDay.read) + ' reads/day × ' + num(i.readKB) + ' KB × 20% = ' + fmtBytes(cacheBytes),
    dbPerDayCopies: fmtBytes(dbPerDay) + '/day × ' + num(i.replication) + ' copies = ' + fmtBytes(dbPerDayCopies) + '/day',
    dbPerYear: fmtBytes(dbPerDayCopies) + '/day × 365 = ' + fmtBytes(dbPerYear) + '/year',
    filesPerYear: fmtBytes(filesPerDay) + '/day × 365 = ' + fmtBytes(filesPerYear) + '/year',
    dbSingle: fmtBytes(dbPerDay) + '/day × ' + num(days) + ' days = ' + fmtBytes(dbSingle),
    dbLimit: dbLimitYear ? fmtBytes(DB_LIMIT_BYTES) + ' ÷ (' + fmtBytes(dbSingleYear) + '/year) = ' + num(+(DB_LIMIT_BYTES / dbSingleYear).toFixed(1)) + ' years' : '',
    bwOut: '(' + fmtCount(pk('read')) + ' reads/s × ' + num(i.readKB) + ' KB + ' + fmtCount(pk('static')) + ' files/s × ' + num(i.staticKB) + ' KB) × 8 bits = ' + fmtBits(bwOut),
    bwIn: '(' + fmtCount(pk('write')) + ' writes/s × ' + num(i.writeKB) + ' KB + ' + fmtCount(pk('upload')) + ' uploads/s × ' + num(i.uploadMB) + ' MB) × 8 bits = ' + fmtBits(bwIn),
  };

  return {
    input: i,
    perDay,
    avg,
    avgTotal,
    peakTotal: avgTotal * i.peak,
    readWrite,
    storage: {
      dbPerDay, filesPerDay, total: storageTotal, dbPerDayCopies, dbPerYear, filesPerYear,
      dbTotal: days * dbPerDayCopies, filesTotal: days * filesPerDay, dbSingle, byYear, dbOverLimit, dbLimitYear,
    },
    bandwidth: { out: bwOut, in: bwIn },
    cacheBytes,
    sizing: rows,
    needsSharding: writeUnits > cap('db') * i.target,
    math,
  };
}

/** Bytes in words: 3.4 TB, 120 GB, 800 MB (base 10). */
export function fmtBytes(b: number): string {
  const u = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let k = 0;
  while (b >= 1000 && k < u.length - 1) {
    b /= 1000;
    k++;
  }
  return (b >= 100 || k === 0 ? Math.round(b) : Math.round(b * 10) / 10) + ' ' + u[k];
}

/** Bits per second in words: 2.7 Mbps, 1.2 Gbps. */
export function fmtBits(bps: number): string {
  const u = ['bps', 'Kbps', 'Mbps', 'Gbps', 'Tbps'];
  let k = 0;
  while (bps >= 1000 && k < u.length - 1) {
    bps /= 1000;
    k++;
  }
  return (bps >= 100 || k === 0 ? Math.round(bps) : Math.round(bps * 10) / 10) + ' ' + u[k];
}

/** A count in words: 2.3M, 15K, 116, 0.4. */
export function fmtCount(n: number): string {
  if (n >= 1e9) return Math.round(n / 1e8) / 10 + 'B';
  if (n >= 1e6) return Math.round(n / 1e5) / 10 + 'M';
  if (n >= 1e4) return Math.round(n / 1e3) + 'K';
  if (n >= 1e3) return Math.round(n / 100) / 10 + 'K';
  if (n >= 10) return String(Math.round(n));
  return String(Math.round(n * 10) / 10);
}
