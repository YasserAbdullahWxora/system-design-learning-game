/*
 * Templates (Track B): a use case is a full template: the drawing, what it has to meet (requirements), and its own
 * «تقدير» numbers (B1); a short brief (B2); ten built-in ones and the student's own (B3, B5); and a gallery that
 * searches and filters them (B7). Pure data and functions; the Playground's Use cases tab shows them.
 *
 * Built-in templates are the five legacy use cases (usecases.ts, kept equal to the legacy game) and five more
 * (templateCases.ts), each with the extra fields below. The student's own live in storage (`sd3:templates`).
 * Opening a template fills the board, the requirements the panel checks, and the board's «تقدير» numbers.
 */
import { estimate, fmtCount, readEstimate, type EstimateInput } from './estimate.ts';
import { USECASE_REQUIREMENTS, DEFAULT_REQUIREMENTS, requirementLabel, type Requirement } from './requirements.ts';
import { EXTRA_USECASES } from './templateCases.ts';
import type { GraphEdge, GraphNode, KeyValueStorage, Traffic, UseCase } from './types.ts';
import { INCIDENTS, SOLUTIONS } from './templateStories.ts';
import { USECASES } from './usecases.ts';

/** The kind of design a template teaches. */
export type PatternId = 'simple' | 'read-heavy' | 'write-heavy' | 'media' | 'async' | 'realtime' | 'spike';
export const PATTERNS: { id: PatternId; label: string }[] = [
  { id: 'simple', label: 'بسيط' },
  { id: 'read-heavy', label: 'قراءة كتير' },
  { id: 'write-heavy', label: 'كتابة كتير' },
  { id: 'media', label: 'ميديا وملفات' },
  { id: 'async', label: 'شغل في الخلفية' },
  { id: 'realtime', label: 'لحظي' },
  { id: 'spike', label: 'ذروة مفاجئة' },
];
export const patternLabel = (id: string) => PATTERNS.find((p) => p.id === id)?.label ?? id;

export type SizeId = 'small' | 'medium' | 'large';
export const SIZES: { id: SizeId; label: string }[] = [
  { id: 'small', label: 'صغير' },
  { id: 'medium', label: 'متوسط' },
  { id: 'large', label: 'كبير' },
];
export const sizeLabel = (id: SizeId) => SIZES.find((s) => s.id === id)?.label ?? id;
/** How big a system is, by its daily active users: under 100K small, under 1M medium, then large. */
export const sizeOf = (dau: number): SizeId => (dau < 100_000 ? 'small' : dau < 1_000_000 ? 'medium' : 'large');

/** What a template is: a use case, another solution of one (B4), or a broken board to fix (B6). */
export type KindId = 'usecase' | 'solution' | 'incident';
export const KINDS: { id: KindId; label: string }[] = [
  { id: 'usecase', label: 'Use case' },
  { id: 'solution', label: 'حل بديل' },
  { id: 'incident', label: 'Incident' },
];
export const kindLabel = (id: KindId) => KINDS.find((k) => k.id === id)?.label ?? id;

export const LEVEL_IDS = ['سهل', 'متوسط', 'صعب'];

/** What the system does and how well it has to do it (B2). Scale and read/write come from the estimate (briefNumbers). */
export interface Brief {
  functional: string[];
  nonFunctional: string[];
}

export interface Template extends UseCase {
  pattern: PatternId;
  brief: Brief;
  /** the board's «تقدير» numbers when the template opens */
  estimate: EstimateInput;
  /** what the design has to meet */
  requirements: Requirement[];
  /** made by the student (not shipped) */
  custom?: boolean;
  /** missing = a use case */
  kind?: KindId;
  /** solutions: the use case it is another solution of, and its name («حل رخيص») */
  family?: string;
  variant?: string;
  /** incidents: what happened and the real outage it comes from */
  story?: string;
  source?: string;
}

export const kindOf = (t: Template): KindId => t.kind ?? 'usecase';

const META: Record<string, { pattern: PatternId; brief: Brief; estimate: Partial<EstimateInput> }> = {
  blog: {
    pattern: 'simple',
    brief: {
      functional: ['القارئ يفتح المقالات', 'الكاتب ينشر مقالة وبيعدّلها'],
      nonFunctional: ['بسيط ورخيص: MVP', 'الصفحة تفتح في أقل من 150ms', 'مقبول إن السيرفر الواحد SPOF'],
    },
    estimate: { dau: 5_000, readsPerUser: 5, writesPerUser: 0.05, uploadsPerUser: 0, peak: 2, staticPerRead: 3 },
  },
  shortener: {
    pattern: 'read-heavy',
    brief: {
      functional: ['المستخدم يحوّل لينك طويل للينك قصير', 'اللينك القصير يوديك للأصلي'],
      nonFunctional: ['القراءة أكتر بكتير من الكتابة', 'متاح 99.9% ومفيش SPOF', 'التحويل في أقل من 150ms'],
    },
    estimate: { dau: 1_000_000, readsPerUser: 3, writesPerUser: 0.1, uploadsPerUser: 0, peak: 2, staticPerRead: 0, readKB: 0.5, writeKB: 0.5 },
  },
  feed: {
    pattern: 'media',
    brief: {
      functional: ['المستخدم ينشر بوست وصورة', 'يشوف الـ feed بتاعه', 'الصور تتصغّر في الخلفية'],
      nonFunctional: ['الـ feed يفتح بسرعة', 'الصور متخدمة من CDN', 'الـ Database متتخنقش'],
    },
    estimate: { dau: 300_000, readsPerUser: 30, writesPerUser: 3, uploadsPerUser: 0.3, peak: 3, staticPerRead: 4, uploadMB: 3 },
  },
  video: {
    pattern: 'media',
    brief: {
      functional: ['المستخدم يرفع فيديو', 'النظام يحوّله لجودات مختلفة (transcoding)', 'المشاهد يشغّل الفيديو'],
      nonFunctional: ['أغلب الـ traffic ملفات تقيلة من الـ CDN', 'الـ transcoding في الخلفية', 'الـ Workers عندهم مساحة للزيادة'],
    },
    estimate: { dau: 500_000, readsPerUser: 10, writesPerUser: 0.1, uploadsPerUser: 0.05, peak: 3, staticPerRead: 8, staticKB: 500, uploadMB: 100, years: 2 },
  },
  shop: {
    pattern: 'spike',
    brief: {
      functional: ['المستخدم يتصفح المنتجات ويضيف للعربة', 'يأكد الطلب ويدفع', 'التأكيد والإيميل في الخلفية'],
      nonFunctional: ['الذروة x1.6 أو أكتر وقت العرض', 'مفيش طلب يضيع (99.9%)', 'مفيش SPOF'],
    },
    estimate: { dau: 200_000, readsPerUser: 15, writesPerUser: 1, uploadsPerUser: 0, peak: 5, staticPerRead: 5 },
  },
  chat: {
    pattern: 'realtime',
    brief: {
      functional: ['المستخدم يبعت رسالة لشخص أو جروب', 'يقرا تاريخ المحادثة', 'يبعت صور وملفات'],
      nonFunctional: ['الرسالة توصل في أقل من 200ms', 'كل رسالة بتتحفظ (كتابة كتير)', 'الميديا بتتعالج في الخلفية'],
    },
    estimate: { dau: 1_000_000, readsPerUser: 20, writesPerUser: 40, uploadsPerUser: 0.5, peak: 3, staticPerRead: 1, writeKB: 0.5, readKB: 2, uploadMB: 2, years: 3 },
  },
  payments: {
    pattern: 'write-heavy',
    brief: {
      functional: ['العميل يدفع بالكارت', 'النظام يكلم بوابة الدفع ويسجل العملية', 'يتبعت إيصال'],
      nonFunctional: ['مفيش عملية دفع تضيع (99.9%)', 'بوابة الدفع الخارجية بطيئة، فالـ latency أعلى', 'الإيصالات في الخلفية'],
    },
    estimate: { dau: 200_000, readsPerUser: 3, writesPerUser: 1, uploadsPerUser: 0.2, peak: 4, staticPerRead: 1, writeKB: 2, readKB: 3, uploadMB: 0.1, years: 7 },
  },
  search: {
    pattern: 'read-heavy',
    brief: {
      functional: ['المستخدم يكتب كلمة ويجيله نتايج مرتبة', 'الكتالوج بيتحدّث لما حاجة تتغير'],
      nonFunctional: ['النتيجة في أقل من 150ms', 'قراءة كتير جدا وكتابة قليلة', 'التحديث في الخلفية من غير ما يبطّئ البحث'],
    },
    estimate: { dau: 2_000_000, readsPerUser: 10, writesPerUser: 0.02, uploadsPerUser: 0, peak: 2, staticPerRead: 3, readKB: 15 },
  },
  notifications: {
    pattern: 'async',
    brief: {
      functional: ['أنظمة تانية تطلب إشعار (push / إيميل / SMS)', 'النظام يبعته للمستخدم عن طريق مزود خارجي'],
      nonFunctional: ['الطالب ميستناش المزود الخارجي', 'السرعة بتتحدد بعدد الـ Workers', 'الذروة بتيجي بعد الأحداث الكبيرة'],
    },
    estimate: { dau: 1_000_000, readsPerUser: 1, writesPerUser: 1, uploadsPerUser: 20, peak: 5, staticPerRead: 0, writeKB: 0.5, uploadMB: 0.01 },
  },
  ride: {
    pattern: 'realtime',
    brief: {
      functional: ['السواق يبعت موقعه كل كام ثانية', 'الراكب يشوف السواقين القريبين ويطلب مشوار', 'النظام يطابق السواق بالراكب'],
      nonFunctional: ['كتابة ضخمة (مواقع)، فلازم تتوزع', 'عرض السواقين القريبين في أقل من 200ms', 'المطابقة في الخلفية'],
    },
    estimate: { dau: 500_000, readsPerUser: 15, writesPerUser: 30, uploadsPerUser: 0.05, peak: 4, staticPerRead: 1, writeKB: 0.2, years: 1 },
  },
};

const withMeta = (u: UseCase): Template => {
  const m = META[u.id];
  return { ...u, pattern: m.pattern, brief: m.brief, estimate: readEstimate(m.estimate), requirements: USECASE_REQUIREMENTS[u.id] };
};

/** The ten templates that ship: the five from the legacy game, then five more. */
export const TEMPLATES: Template[] = [...USECASES, ...EXTRA_USECASES].map(withMeta);

/** B4: other solutions of the same use case. They bring the use case's brief, «تقدير» numbers and requirements. */
export const SOLUTION_TEMPLATES: Template[] = SOLUTIONS.map((s) => {
  const fam = TEMPLATES.find((t) => t.id === s.family)!;
  return { ...s, pattern: fam.pattern, brief: fam.brief, estimate: fam.estimate, requirements: USECASE_REQUIREMENTS[s.id], kind: 'solution' };
});

/** B6: broken boards with their story. Each has a short brief of what has to hold, and a size from its own estimate. */
export const INCIDENT_TEMPLATES: Template[] = INCIDENTS.map((i) => {
  const reqs = USECASE_REQUIREMENTS[i.id];
  const read = i.traffic.read * 3000;
  return {
    ...i, kind: 'incident', requirements: reqs,
    pattern: i.id === 'incident-retry' ? 'async' : i.id === 'incident-region' ? 'spike' : 'read-heavy',
    brief: { functional: [i.story], nonFunctional: reqs.map(requirementLabel) },
    estimate: readEstimate({ dau: Math.max(100_000, Math.round(read / 1000) * 1000), readsPerUser: 10, writesPerUser: 1, uploadsPerUser: i.traffic.upload ? 1 : 0, peak: i.spike }),
  };
});

/** The size of a template, from its estimate. */
export const templateSize = (t: Template): SizeId => sizeOf(t.estimate.dau);

/** Scale and read / write of a brief, worked out from the template's estimate (so they always match the «تقدير» tab). */
export function briefNumbers(t: Template): { scale: string; readWrite: string } {
  const e = estimate(t.estimate);
  const rw = e.readWrite;
  const ratio = !Number.isFinite(rw) ? 'قراءة بس' : rw >= 1 ? fmtCount(rw) + ' : 1' : '1 : ' + fmtCount(1 / rw);
  return { scale: fmtCount(t.estimate.dau) + ' مستخدم يوميا، والذروة حوالي ' + fmtCount(e.peakTotal) + ' طلب في الثانية', readWrite: ratio + ' (قراءة : كتابة)' };
}

/* ---------- the student's own templates (B5) ---------- */

export const TEMPLATES_KEY = 'sd3:templates';
export const MY_PREFIX = 'my-';

/** Read the student's saved templates. Anything that does not look like one is dropped, so a bad save never breaks the tab. */
export function readTemplates(storage: KeyValueStorage | null): Template[] {
  let raw: unknown;
  try {
    raw = JSON.parse(storage?.getItem(TEMPLATES_KEY) || 'null');
  } catch {
    return [];
  }
  if (!Array.isArray(raw)) return [];
  const out: Template[] = [];
  for (const t of raw) {
    if (!t || typeof t !== 'object' || typeof t.id !== 'string' || typeof t.title !== 'string' || !Array.isArray(t.nodes) || !Array.isArray(t.edges)) continue;
    out.push({
      id: t.id, title: t.title, en: typeof t.en === 'string' ? t.en : '', level: LEVEL_IDS.includes(t.level) ? t.level : 'متوسط',
      desc: typeof t.desc === 'string' ? t.desc : '', points: Array.isArray(t.points) ? t.points.filter((p: unknown) => typeof p === 'string') : [],
      traffic: { static: 0, read: 0, write: 0, upload: 0, ...(t.traffic || {}) }, farMs: Number(t.farMs) || 0, spike: Number(t.spike) || 1.3,
      nodes: t.nodes, edges: t.edges,
      pattern: PATTERNS.some((p) => p.id === t.pattern) ? t.pattern : 'simple',
      brief: { functional: strings(t.brief?.functional), nonFunctional: strings(t.brief?.nonFunctional) },
      estimate: readEstimate(t.estimate),
      requirements: Array.isArray(t.requirements) ? t.requirements : DEFAULT_REQUIREMENTS,
      custom: true,
    });
  }
  return out;
}
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

export function writeTemplates(storage: KeyValueStorage | null, list: Template[]) {
  try {
    storage?.setItem(TEMPLATES_KEY, JSON.stringify(list));
  } catch {
    /* quota / private mode */
  }
}

export interface NewTemplate {
  title: string;
  level: string;
  pattern: PatternId;
  desc?: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  traffic: Traffic;
  farMs: number;
  spike: number;
  estimate: EstimateInput;
  requirements: Requirement[];
}

/** A template from the board as it is now: its drawing, load, «تقدير» numbers and the requirements the student picked. */
export function makeTemplate(input: NewTemplate, taken: string[] = [], rand: () => string = () => Math.random().toString(36).slice(2, 8)): Template {
  let id = MY_PREFIX + rand();
  while (taken.includes(id)) id = MY_PREFIX + rand();
  const copy = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  const reqs = copy(input.requirements);
  return {
    id, title: input.title.trim() || 'التصميم بتاعي', en: '', level: input.level, desc: (input.desc || '').trim(), points: [],
    traffic: { ...input.traffic }, farMs: input.farMs, spike: input.spike,
    nodes: copy(input.nodes), edges: copy(input.edges),
    pattern: input.pattern, brief: { functional: [], nonFunctional: reqs.map(requirementLabel) },
    estimate: { ...input.estimate }, requirements: reqs, custom: true,
  };
}

/** What a student can ask of their own design, with a usual target for each. */
const CHOICES: Requirement[] = [
  { kind: 'success', min: 0.99 }, { kind: 'latency', max: 200 }, { kind: 'spof', max: 0 }, { kind: 'headroom', max: 0.8 },
  { kind: 'db', max: 0.85 }, { kind: 'background' }, { kind: 'components', max: 8 },
];
/** The requirements to pick from when saving a template: every kind once, `on` for the ones the board has now (with the board's target). */
export function requirementChoices(current: Requirement[]): { req: Requirement; on: boolean }[] {
  return CHOICES.map((c) => {
    const have = current.find((r) => r.kind === c.kind);
    return { req: have || c, on: !!have };
  });
}

/** Every template: the shipped ones, then the student's. */
export const allTemplates = (mine: Template[]): Template[] => [...TEMPLATES, ...SOLUTION_TEMPLATES, ...INCIDENT_TEMPLATES, ...mine];

/** The other solutions of the same use case as `t` (the use case itself included), in order; empty when it has none. */
export function siblingsOf(t: Template, list: Template[]): Template[] {
  const fam = t.family ?? t.id;
  const out = list.filter((x) => x.id === fam || x.family === fam);
  return out.length > 1 ? out : [];
}

/** The requirements a template (or a use case id) puts on the board: the template's own, else the built-in list, else the defaults. */
export function templateRequirements(id: string | null | undefined, mine: Template[]): Requirement[] {
  const t = id ? mine.find((x) => x.id === id) : undefined;
  return t ? t.requirements : (id && USECASE_REQUIREMENTS[id]) || DEFAULT_REQUIREMENTS;
}

/* ---------- the gallery (B7) ---------- */

export interface TemplateFilter {
  q?: string;
  size?: SizeId | '';
  level?: string;
  pattern?: PatternId | '';
  kind?: KindId | '';
}

const hay = (t: Template) =>
  [t.title, t.en, t.desc, t.variant ?? '', t.story ?? '', patternLabel(t.pattern), ...t.brief.functional, ...t.brief.nonFunctional].join(' ').toLowerCase();

/** Search (title, English name, description, pattern, brief) and filter by size, level and pattern. Empty filters keep everything. */
export function filterTemplates(list: Template[], f: TemplateFilter): Template[] {
  const q = (f.q || '').trim().toLowerCase();
  return list.filter((t) => (!q || hay(t).includes(q)) && (!f.size || templateSize(t) === f.size) && (!f.level || t.level === f.level) && (!f.pattern || t.pattern === f.pattern) && (!f.kind || kindOf(t) === f.kind));
}
