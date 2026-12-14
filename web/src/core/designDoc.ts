/*
 * The design doc (D2): the words and numbers that follow the drawing in the exported PDF. Pure: it takes what the
 * Playground already worked out (requirements, the simulation at the board's load, the «تقدير» numbers with their
 * formulas) and returns plain sections. features/board/exportDoc.ts paints them; nothing here touches the DOM.
 */
import { fmtBits, fmtBytes, fmtCount, type Estimate } from './estimate.ts';
import type { RequirementResult } from './requirements.ts';
import type { Traffic } from './types.ts';

/** One line of a section: a label, a value, and the working behind the value. `ok` colors the value (true green, false red). */
export interface DocRow {
  label: string;
  value?: string;
  /** the math, in Latin script, shown small and left to right under the row */
  formula?: string;
  /** a sentence under the row (why it missed, what to change) */
  note?: string;
  ok?: boolean;
}
export interface DocSection {
  title: string;
  /** a sentence under the title */
  intro?: string;
  rows: DocRow[];
}

/** What the simulation says about the board at its load (the numbers the side panel shows). */
export interface SimSummary {
  traffic: Traffic;
  /** the peak multiplier the simulation uses */
  spike: number;
  success: number;
  latencyMs: number;
  spof: number;
  complexity: number;
  /** the bottleneck's name, or null */
  bottleneck: string | null;
  components: number;
  warnings: { sev: 'bad' | 'warn' | 'info'; text: string }[];
}

export interface DesignDocInput {
  useCase?: string | null;
  requirements: RequirementResult[];
  /** null when the board has no design to simulate yet */
  sim: SimSummary | null;
  estimate: Estimate;
  /** a component type's name (the catalog's label); defaults to the type itself */
  nameOf?: (type: string) => string;
}

const KIND_LABEL: Record<keyof Traffic, string> = { static: 'ملفات ثابتة', read: 'قراءة', write: 'كتابة', upload: 'رفع' };

export function designDoc({ useCase, requirements, sim, estimate: e, nameOf = (t) => t }: DesignDocInput): DocSection[] {
  const out: DocSection[] = [];

  const met = requirements.filter((r) => r.ok).length;
  out.push({
    title: 'المتطلبات (Requirements)',
    intro: (useCase ? 'Use case: ' + useCase + '. ' : '') + (requirements.length ? `${met} من ${requirements.length} متحققين وقت الذروة.` : ''),
    rows: requirements.map((r) => ({ label: r.label, value: (r.ok ? '✓ ' : '✗ ') + r.value, ok: r.ok, note: !r.ok && r.fix ? r.fix : undefined })),
  });

  if (sim) {
    const total = Object.values(sim.traffic).reduce((a, b) => a + b, 0);
    const load = (Object.keys(KIND_LABEL) as (keyof Traffic)[]).filter((k) => sim.traffic[k] > 0).map((k) => `${KIND_LABEL[k]} ${fmtCount(sim.traffic[k])}`).join('، ');
    const rows: DocRow[] = [
      { label: 'الحمل على البورد', value: fmtCount(total) + ' req/s', note: load || undefined, formula: 'peak = ' + fmtCount(total) + ' × ' + sim.spike + ' = ' + fmtCount(total * sim.spike) + ' req/s' },
      { label: 'نجاح الطلبات وقت الذروة', value: Math.round(sim.success * 100) + '%', ok: sim.success >= 0.97 },
      { label: 'Latency', value: sim.latencyMs > 9000 ? '--' : Math.round(sim.latencyMs) + 'ms', ok: sim.latencyMs <= 250 },
      { label: 'SPOF', value: String(sim.spof), ok: sim.spof === 0 },
      { label: 'التعقيد', value: String(sim.complexity) },
      { label: 'الاختناق (Bottleneck)', value: sim.bottleneck || 'مفيش', ok: !sim.bottleneck },
      { label: 'عدد الـ components', value: String(sim.components) },
    ];
    for (const w of sim.warnings.filter((x) => x.sev !== 'info').slice(0, 8)) rows.push({ label: 'ملاحظة', note: w.text, ok: false });
    out.push({ title: 'نتيجة الـ simulation', intro: 'الأرقام دي من تشغيل التصميم على الحمل اللي على البورد.', rows });
  }

  const i = e.input;
  out.push({
    title: 'التقدير (Back-of-the-envelope)',
    intro: `${fmtCount(i.dau)} مستخدم يوميًا، الذروة x${i.peak}، بنخطط على ${Math.round(i.target * 100)}% استخدام.`,
    rows: [
      ...(['read', 'write', 'static', 'upload'] as const).filter((k) => e.perDay[k] > 0).map((k) => ({ label: 'طلبات ' + KIND_LABEL[k], value: fmtCount(e.avg[k]) + '/s', formula: e.math.kinds[k] })),
      { label: 'المتوسط', value: fmtCount(e.avgTotal) + ' req/s', formula: e.math.avg },
      { label: 'الذروة', value: fmtCount(e.peakTotal) + ' req/s', formula: e.math.peak },
      ...(e.math.readWrite ? [{ label: 'نسبة القراءة للكتابة', value: fmtCount(e.readWrite) + ' : 1', formula: e.math.readWrite }] : []),
      { label: 'Database في اليوم', value: fmtBytes(e.storage.dbPerDay), formula: e.math.dbPerDay },
      { label: 'ملفات مرفوعة في اليوم', value: fmtBytes(e.storage.filesPerDay), formula: e.math.filesPerDay },
      { label: `Storage على ${i.years} سنة`, value: fmtBytes(e.storage.total), formula: e.math.storageTotal },
      { label: 'Cache (قاعدة 80/20)', value: fmtBytes(e.cacheBytes), formula: e.math.cacheBytes },
      { label: 'Bandwidth خارج', value: fmtBits(e.bandwidth.out), formula: e.math.bwOut },
      { label: 'Bandwidth داخل', value: fmtBits(e.bandwidth.in), formula: e.math.bwIn },
    ],
  });

  const sizing = e.sizing.filter((r) => r.need > 0);
  if (sizing.length)
    out.push({
      title: 'كام واحد من كل component',
      intro: e.needsSharding ? 'تحذير: الكتابة لوحدها أكبر من Database واحدة، لازم تتقسم (sharding).' : 'عند الذروة وعلى نسبة الاستخدام المخططة.',
      rows: sizing.map((r) => ({ label: nameOf(r.type), value: '× ' + r.need, note: r.why, formula: r.calc })),
    });
  return out;
}
