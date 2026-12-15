/*
 * C8: what is wrong with a design BEFORE it runs: a bad arrow, a component with no way out, a Queue with no Worker.
 * Pure: no React, no DOM. Unlike the notes the simulation writes (`evaluate().warnings`, they come from running the
 * traffic), these look only at the drawing, so they can be shown the moment the student is about to press run.
 * «رسم بس» components are not part of the simulation, so they and their arrows are left out (simGraph).
 */
import { ALL_COMP } from './data.ts';
import { behaviorOf, type Behavior } from './edgeRules.ts';
import { simGraph } from './engine.ts';
import type { ComponentCatalog, Graph } from './types.ts';

export type IssueCode = 'dangling-edge' | 'self-loop' | 'duplicate-edge' | 'edge-into-user' | 'edge-into-scheduler' | 'edge-backwards' | 'no-exit' | 'queue-no-worker' | 'worker-no-queue';

export interface Issue {
  code: IssueCode;
  /** Two levels. A problem: error = it cannot work this way; warn = it works but probably not as meant.
   *  A note: info = a normal design choice worth knowing (a CDN that ends the line). Notes never block a run. */
  sev: 'error' | 'warn' | 'info';
  /** The cards (or, for an arrow, both its ends) to point at. */
  ids: string[];
  /** What is wrong, in plain words. */
  text: string;
  /** What to do about it. */
  fix: string;
}

/** Arrows from one of these never go to a service / edge / queue: the data store does not call anything. */
const PASSIVE = new Set<Behavior>(['store', 'blob', 'index']);
const CALLED = new Set<Behavior>(['service', 'edge', 'queue', 'topic', 'worker']);
/** Components that have to pass the request on to something (a Database or a Search Index is where it ends). */
const NEEDS_EXIT = new Set<Behavior>(['client', 'service', 'queue', 'topic', 'trigger']);

export function validateDesign(G: Pick<Graph, 'nodes' | 'edges'>, comp: ComponentCatalog = ALL_COMP): Issue[] {
  const all = G as Graph;
  const issues: Issue[] = [];
  const sim = simGraph({ ...all, traffic: all.traffic || { static: 0, read: 0, write: 0, upload: 0 } });
  const byId = new Map(sim.nodes.map((n) => [n.id, n]));
  const allIds = new Set(all.nodes.map((n) => n.id));
  const name = (id: string) => {
    const n = byId.get(id) || all.nodes.find((x) => x.id === id);
    return n ? ('label' in n && (n as { label?: string }).label) || comp[n.type]?.label || n.type : id;
  };
  const isCdn = (type: string) => (comp[type]?.base || type) === 'cdn';
  const beh = (id: string) => behaviorOf(byId.get(id)!.type, comp);

  const seen = new Set<string>();
  for (const e of sim.edges) {
    if (!byId.has(e.from) || !byId.has(e.to)) continue; // reported below
    const key = e.from + '>' + e.to;
    if (e.from === e.to) {
      issues.push({ code: 'self-loop', sev: 'error', ids: [e.from], text: name(e.from) + ' موصول بنفسه.', fix: 'امسح الوصلة دي.' });
      continue;
    }
    if (seen.has(key)) {
      issues.push({ code: 'duplicate-edge', sev: 'warn', ids: [e.from, e.to], text: 'وصلتين من ' + name(e.from) + ' لـ ' + name(e.to) + '.', fix: 'سيب واحدة.' });
      continue;
    }
    seen.add(key);
    const f = beh(e.from);
    const t = beh(e.to);
    if (t === 'client')
      issues.push({ code: 'edge-into-user', sev: 'error', ids: [e.from, e.to], text: 'وصلة داخلة على المستخدم من ' + name(e.from) + '. المستخدم هو اللي بيبدأ الطلب، مش بيستقبل.', fix: 'امسحها: الرد بيرجع لوحده على نفس الطريق.' });
    else if (t === 'trigger')
      issues.push({ code: 'edge-into-scheduler', sev: 'error', ids: [e.from, e.to], text: 'وصلة داخلة على ' + name(e.to) + ' من ' + name(e.from) + '. الـ Scheduler هو اللي بيبدأ الشغل، مش حد بيشغّله.', fix: 'اعكس الاتجاه: من الـ Scheduler للي هيشغّله.' });
    else if (PASSIVE.has(f) && CALLED.has(t))
      issues.push({ code: 'edge-backwards', sev: 'error', ids: [e.from, e.to], text: name(e.from) + ' بيكلّم ' + name(e.to) + '؟ الـ ' + (f === 'blob' ? 'Storage' : f === 'index' ? 'Search Index' : 'Database') + ' بيتكلّم معاه، هو مش بيبدأ.', fix: 'اعكس الوصلة: من ' + name(e.to) + ' لـ ' + name(e.from) + '.' });
  }
  // an arrow to or from a card that is not on the board at all (a broken save)
  for (const e of all.edges) {
    if (!allIds.has(e.from) || !allIds.has(e.to)) {
      const real = [e.from, e.to].filter((id) => allIds.has(id));
      issues.push({ code: 'dangling-edge', sev: 'error', ids: real, text: 'وصلة بتروح لحاجة مش موجودة على البورد.', fix: 'امسح الوصلة.' });
    }
  }

  const out = new Map<string, number>();
  const into = new Map<string, number>();
  const outTo = new Map<string, string[]>();
  for (const e of sim.edges) {
    if (e.from === e.to || !byId.has(e.from) || !byId.has(e.to)) continue;
    out.set(e.from, (out.get(e.from) || 0) + 1);
    into.set(e.to, (into.get(e.to) || 0) + 1);
    outTo.set(e.from, [...(outTo.get(e.from) || []), e.to]);
  }
  for (const n of sim.nodes) {
    const b = behaviorOf(n.type, comp);
    if (b === 'queue' && !(outTo.get(n.id) || []).some((id) => beh(id) === 'worker'))
      issues.push({ code: 'queue-no-worker', sev: 'error', ids: [n.id], text: name(n.id) + ' من غير Worker. الشغل هيتراكم ومحدش هيكمله.', fix: 'ضيف Worker ووصّل الـ Queue بيه.' });
    else if (NEEDS_EXIT.has(b) && !out.get(n.id) && !(b === 'client' && sim.nodes.length < 2)) // a blank board is not an error
      issues.push({
        code: 'no-exit', sev: 'error', ids: [n.id],
        text: name(n.id) + ' مالوش مخرج: الطلب بيوصل له وبيقف.',
        fix: b === 'client' ? 'وصّل المستخدم بأول حاجة بتستقبل الطلب (Load Balancer أو App Server).' : 'وصّله بالحاجة اللي بعده (App Server ← Database).',
      });
    else if ((b === 'edge' || b === 'worker' || b === 'cache') && !out.get(n.id) && (into.get(n.id) || 0) > 0) {
      if (isCdn(n.type))
        // a CDN can be the end of the line (static files it already holds); only what it misses needs an origin
        issues.push({ code: 'no-exit', sev: 'info', ids: [n.id], text: name(n.id) + ' مالوش مخرج، لأن الـ CDN ممكن يرد من اللي عنده. اللي مش لاقيه (الـ miss) مالوش origin يجيبه منه.', fix: 'لو عايز الـ miss يتجاب، وصّله بالـ Load Balancer أو الـ App Server أو الـ Storage.' });
      else if (b === 'cache')
        issues.push({ code: 'no-exit', sev: 'warn', ids: [n.id], text: name(n.id) + ' مالوش مخرج، لأن أي طلب مش لاقيه فيه (miss) هيقف عنده بدل ما يروح للـ Database.', fix: 'وصّل الـ Cache بالـ Database.' });
      else
        issues.push({ code: 'no-exit', sev: 'warn', ids: [n.id], text: name(n.id) + ' مالوش مخرج.', fix: 'وصّله بالحاجة اللي بعده.' });
    }
    if (b === 'worker' && !all.edges.some((e) => e.to === n.id && byId.has(e.from) && beh(e.from) === 'queue') && !all.edges.some((e) => e.to === n.id && byId.has(e.from) && beh(e.from) === 'topic'))
      issues.push({ code: 'worker-no-queue', sev: 'warn', ids: [n.id], text: name(n.id) + ' مش واخد شغل من Queue.', fix: 'وصّل Queue بالـ Worker ده.' });
  }
  return issues;
}

/** Only the ones that stop the design from working. */
export const errorsOf = (issues: Issue[]) => issues.filter((i) => i.sev === 'error');
/** The problems: errors and warnings. This is what «مشاكل» counts. */
export const problemsOf = (issues: Issue[]) => issues.filter((i) => i.sev !== 'info');
/** The notes: information only; they do not count and do not stop a run. */
export const notesOf = (issues: Issue[]) => issues.filter((i) => i.sev === 'info');
