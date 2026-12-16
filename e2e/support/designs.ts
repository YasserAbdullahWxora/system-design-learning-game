/* Boards the specs share. */

/** A chat-system-like board: client → CDN/gateway → LB → 4 apps → cache, db + replica, queue → 2 workers, storage, search, push. */
export function interviewDesign() {
  const N = (id: string, type: string, x: number, y: number) => ({ id, type, x, y });
  const nodes = [
    N('client', 'client', 40, 300), N('cdn', 'cdn', 280, 120), N('gw', 'gateway', 280, 300), N('lb', 'lb', 520, 300),
    N('app1', 'app', 760, 120), N('app2', 'app', 760, 240), N('app3', 'app', 760, 360), N('app4', 'app', 760, 480),
    N('cache', 'cache', 1020, 120), N('db', 'db', 1020, 300), N('replica', 'replica', 1260, 300), N('queue', 'queue', 1020, 480),
    N('w1', 'worker', 1260, 420), N('w2', 'worker', 1260, 540), N('storage', 'storage', 1500, 480), N('push', 'push', 1500, 600),
  ];
  const pairs: [string, string][] = [
    ['client', 'cdn'], ['client', 'gw'], ['gw', 'lb'], ['lb', 'app1'], ['lb', 'app2'], ['lb', 'app3'], ['lb', 'app4'],
    ['app1', 'cache'], ['app2', 'cache'], ['app1', 'db'], ['app2', 'db'], ['app3', 'db'], ['app4', 'db'], ['db', 'replica'],
    ['app3', 'queue'], ['app4', 'queue'], ['queue', 'w1'], ['queue', 'w2'], ['w1', 'storage'], ['w2', 'push'],
  ];
  return { nodes, edges: pairs.map(([from, to], i) => ({ id: 'e' + i, from, to, protocol: 'http' })) };
}
