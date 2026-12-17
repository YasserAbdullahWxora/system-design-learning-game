import { test, expect } from '../support/fixtures';
import { target } from '../support/targets';

// T-099: the bars that float over the dock («قبل ما تشغّل», «ملاحظة») never sit on a card after «رتّب البورد» or a fit.
// The UAT re-run (T-092) found the Cache under them at 1440×900.
test.skip(target.name !== 'react', 'React app only');

const NODES = [
  ['client', 'client'], ['n1', 'cdn'], ['n2', 'lb'], ['n3', 'gateway'], ['n4', 'wsgateway'], ['n5', 'app'], ['n6', 'app'], ['n7', 'push'],
  ['n8', 'db'], ['n9', 'replica'], ['n10', 'search'], ['n11', 'cache'], ['n12', 'queue'], ['n13', 'worker'], ['n14', 'topic'], ['n15', 'storage'],
].map(([id, type], i) => ({ id, type, x: 40 + (i % 4) * 250, y: 40 + Math.floor(i / 4) * 160 }));
const EDGES = [
  ['client', 'n1'], ['client', 'n3'], ['client', 'n4'], ['n3', 'n2'], ['n2', 'n5'], ['n4', 'n6'], ['n5', 'n11'], ['n5', 'n8'], ['n8', 'n9'],
  ['n5', 'n10'], ['n5', 'n12'], ['n12', 'n13'], ['n13', 'n15'], ['n1', 'n15'], ['n6', 'n11'], ['n14', 'n7'], ['n13', 'n14'], ['n6', 'n12'],
].map(([from, to]) => ({ from, to }));

test('after «رتّب البورد» and a fit, no card lies under the bars over the dock (T-099)', async ({ pg, page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await pg.loadDesign({ nodes: NODES, edges: EDGES });
  const bars = page.locator('.pg-valid-stack');
  await expect(bars, 'the design has something to say before running').toBeVisible();
  const covered = async () => {
    const out: string[] = [];
    for (const n of await pg.nodes.all()) {
      const b = (await n.boundingBox())!;
      const id = (await n.getAttribute('data-id'))!;
      const hit = await page.evaluate(([x, y, nid]) => !!document.elementFromPoint(x, y)?.closest(`.node[data-id="${nid}"]`), [b.x + b.width / 2, b.y + b.height / 2, id] as const);
      if (!hit) out.push(id);
    }
    // stricter than the centre: no card's box reaches into the bars
    const top = (await bars.boundingBox())!.y;
    for (const n of await pg.nodes.all()) {
      const b = (await n.boundingBox())!;
      const x0 = (await bars.boundingBox())!;
      if (b.y + b.height > top && b.x < x0.x + x0.width && x0.x < b.x + b.width) out.push((await n.getAttribute('data-id'))! + ' (box)');
    }
    return out;
  };
  await page.keyboard.press('Shift+L');
  await page.waitForTimeout(900); // the slide to the new places, then the refit
  expect(await covered(), 'after tidy').toEqual([]);
  await page.keyboard.press('Shift+1');
  await page.waitForTimeout(300);
  expect(await covered(), 'after fit').toEqual([]);
});
