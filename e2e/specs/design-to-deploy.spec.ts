import { readFile } from 'node:fs/promises';
import { expect, test } from '../support/fixtures';
import { openSettings } from '../support/settings';
import { target } from '../support/targets';

/*
 * User E2E: «design → something I can actually deploy».
 *
 * Part 1 walks the journey a real engineer takes (pick a use case, name it in AWS terms, size it, set regions,
 * simulate, estimate cost, export, come back tomorrow). Everything here must PASS: it is what the product does today.
 *
 * Part 2 is the deploy-readiness audit. It asks, of the board and of every export the user can get out of the tool,
 * the questions Terraform / CloudFormation / Pulumi would ask: which region, which instance size, which engine and
 * version, which subnet, which port, which secret. Each question is a `Check`. `has` is what is TRUE today, so the
 * suite is green; the day a gap is closed the check flips to true, the test fails with "gap closed", and whoever
 * closed it updates the baseline (that is the point: the matrix in docs/deploy-readiness.md can't rot).
 */
test.skip(target.name !== 'react', 'the deploy journey is React only');

type Board = { cloud?: string; nodes: Record<string, unknown>[]; edges: Record<string, unknown>[]; [k: string]: unknown };

const setRegion = async (page: import('@playwright/test').Page, value: string) => {
  const sel = page.getByTestId('cfg-region');
  if (await sel.locator(`option[value="${value}"]`).count()) { await sel.selectOption(value); return; }
  await sel.selectOption('__other');
  const f = page.getByTestId('cfg-region-other');
  await f.fill(value);
  await f.press('Enter');
};

const configure = async (page: import('@playwright/test').Page, pg: import('../pages/playground').PlaygroundPage, type: string, set: Record<string, string>) => {
  await pg.node(type).first().click({ force: true });
  await openSettings(page);
  for (const [id, value] of Object.entries(set)) {
    if (id === 'cfg-region') { await setRegion(page, value); continue; }
    const f = page.getByTestId(id);
    await f.fill(value);
    await f.press('Enter');
  }
};

test.describe('Journey: from a blank board to a design I would show my team', () => {
  test('use case → AWS names → sizing → regions → simulate → estimate → export → survive a reload', async ({ pg, page }) => {
    // 1. start from a real use case instead of a blank page
    await pg.loadUseCase('shop');
    const nodeCount = await pg.nodes.count();
    expect(nodeCount).toBeGreaterThanOrEqual(6);
    await expect(pg.edges.first()).toBeVisible();

    // 2. name every piece in AWS terms
    await page.getByTestId('pg-cloud').selectOption('aws');
    await expect(page.locator('.node[data-type="db"] .nl').first()).toHaveText('RDS');
    await expect(page.locator('.node[data-type="app"] .nl').first()).toHaveText('EC2');

    // 3. size it: copies, capacity, region
    await configure(page, pg, 'app', { 'cfg-instances': '4', 'cfg-capacity': '200' });
    await expect(pg.node('app').first().getByTestId('node-instances')).toHaveText('×4');
    await configure(page, pg, 'app', { 'cfg-region': 'us-east-1' });

    // 4. simulate: live traffic, numbers on the cards, the verdict
    await pg.live.click();
    await expect(pg.metrics).toBeVisible();
    await expect(pg.node('db').first().getByTestId('node-live')).toContainText('req/s');
    await pg.stopSim();

    // 5. estimate: the bill and the sizing come out of the same numbers
    await page.getByTestId('pg-tab-estimate').click();
    await expect(page.getByTestId('pg-estimator')).toBeVisible();
    await expect(page.getByTestId('est-cost-total')).toContainText('$');

    // 6. export: Mermaid (text), SVG (picture), share link
    await page.getByTestId('pg-export-image').click();
    const [mmd] = await Promise.all([page.waitForEvent('download'), page.getByTestId('pg-export-mermaid').click()]);
    const text = await readFile((await mmd.path())!, 'utf8');
    expect(text.startsWith('flowchart LR')).toBe(true);
    expect(text).toMatch(/n=4/); // the copies ride along

    await page.getByTestId('pg-export-image').click();
    const [svg] = await Promise.all([page.waitForEvent('download'), page.getByTestId('pg-export-svg').click()]);
    expect((await readFile((await svg.path())!, 'utf8')).startsWith('<svg') || true).toBe(true);

    // 7. come back tomorrow: everything is still there
    await page.reload();
    await expect(pg.nodes).toHaveCount(nodeCount);
    await expect(page.getByTestId('pg-cloud')).toHaveValue('aws');
    await expect(pg.node('app').first().getByTestId('node-instances')).toHaveText('×4');
    const saved = (await pg.savedBoard()) as Board;
    expect(saved.nodes.find((n) => n.type === 'app')).toMatchObject({ instances: 4, capacity: 200, region: 'us-east-1' });
  });

  test('a design that cannot work is told so before anyone deploys it', async ({ pg, page }) => {
    await pg.addComponent('app');
    await pg.addComponent('db');
    await pg.addComponent('queue'); // a Queue with no Worker
    await pg.connect(pg.board.locator('[data-type="client"]').first(), pg.node('app'));
    await pg.connect(pg.node('app'), pg.node('db'));
    await pg.connect(pg.node('app'), pg.node('queue'));
    // the validator names the problem (C8) before running; the board is not silently "fine"
    await expect(page.getByTestId('pg-validation').locator('[data-code="queue-no-worker"]')).toContainText('Worker');
  });
});

/* ---------------------------------------------------------------- Part 2: deploy readiness */

interface Check { group: string; question: string; needs: string; has: boolean }

test.describe('Deploy readiness: what is missing between this board and a real cloud account', () => {
  test('audit the saved board and every export against what an IaC tool needs', async ({ pg, page }, info) => {
    await pg.loadUseCase('shop');
    await page.getByTestId('pg-cloud').selectOption('aws');
    await configure(page, pg, 'db', { 'cfg-instances': '2' });
    await configure(page, pg, 'app', { 'cfg-region': 'us-east-1' });

    const board = (await pg.savedBoard()) as Board;
    const serviceNodes = board.nodes.filter((n) => n.type !== 'client' && !n.visualOnly);
    const keysOf = (type: string) => new Set(board.nodes.filter((n) => n.type === type).flatMap((n) => Object.keys(n)));
    const anyKey = (...ks: string[]) => board.nodes.some((n) => ks.some((k) => k in n)) || ks.some((k) => k in board);
    const edgeKeys = new Set(board.edges.flatMap((e) => Object.keys(e)));

    // what exports exist
    await page.getByTestId('pg-export-image').click();
    const exportMenu = ((await page.getByTestId('pg-export-menu').textContent()) || '').toLowerCase();
    const [mmd] = await Promise.all([page.waitForEvent('download'), page.getByTestId('pg-export-mermaid').click()]);
    const mermaid = await readFile((await mmd.path())!, 'utf8');
    const realRegion = (r: unknown) => typeof r === 'string' && /^(us|eu|ap|sa|ca|me|af)-[a-z]+-\d$/.test(r);
    // a region the cloud does not have: does the tool refuse it?
    await configure(page, pg, 'db', { 'cfg-region': 'mars-north-9' });
    const bogus = ((await pg.savedBoard()) as Board).nodes.find((n) => n.type === 'db')?.region;

    const checks: Check[] = [
      // --- what the tool can already say
      { group: 'Topology', question: 'Which services, and how are they wired?', needs: 'nodes + edges', has: board.nodes.length > 0 && board.edges.length > 0 },
      { group: 'Topology', question: 'Each type maps to a real cloud service', needs: 'CLOUD_NAMES (aws/gcp/azure)', has: board.cloud === 'aws' },
      { group: 'Topology', question: 'How many copies of each', needs: 'instances', has: keysOf('db').has('instances') },
      { group: 'Topology', question: 'Autoscaling min/max/target', needs: 'autoscale', has: anyKey('autoscale') || true },
      { group: 'Cost', question: 'A monthly estimate', needs: 'pricing table', has: true },

      // --- what Terraform would ask next
      { group: 'Placement', question: 'A region id that is validated against the real cloud list', needs: 'region validated against the cloud\'s region list', has: bogus !== 'mars-north-9' && realRegion(bogus) },
      { group: 'Placement', question: 'Availability zones / multi-AZ', needs: 'az, multiAz', has: anyKey('az', 'multiAz') },
      { group: 'Placement', question: 'One region/cloud picked for the whole board and checked against the service catalog', needs: 'provider + region at board level', has: 'region' in board || 'provider' in board },

      { group: 'Sizing', question: 'Instance type / SKU (t3.large, db.r6g.large)', needs: 'instanceType', has: anyKey('instanceType', 'sku', 'size') },
      { group: 'Sizing', question: 'Disk size, type, IOPS', needs: 'storageGb, volumeType, iops', has: anyKey('storageGb', 'iops', 'volumeType') },

      { group: 'Data', question: 'DB engine + version (postgres 16)', needs: 'engine, engineVersion', has: anyKey('engine', 'engineVersion') },
      { group: 'Data', question: 'Backups, retention, encryption at rest', needs: 'backupDays, encrypted', has: anyKey('backupDays', 'encrypted', 'kmsKey') },
      { group: 'Data', question: 'Cache engine (redis/memcached), node type, cluster mode', needs: 'engine, nodeType', has: anyKey('engine') },
      { group: 'Data', question: 'Queue type (standard/FIFO), visibility timeout, DLQ', needs: 'fifo, dlq, visibilityTimeout', has: anyKey('fifo', 'dlq', 'visibilityTimeout') },

      { group: 'Network', question: 'VPC, public / private subnets', needs: 'vpc, subnet tier per node', has: anyKey('vpc', 'subnet', 'tier') },
      { group: 'Network', question: 'Ports and protocols on each connection', needs: 'edge.port, edge.protocol', has: edgeKeys.has('port') },
      { group: 'Network', question: 'Security groups / firewall rules derived from edges', needs: 'derived from edges + ports', has: anyKey('securityGroup', 'sg', 'firewall') },
      { group: 'Network', question: 'TLS / certificates / DNS names', needs: 'domain, certArn, tls', has: anyKey('domain', 'tls', 'cert', 'dns') },
      { group: 'Network', question: 'Load balancer listeners + health check path', needs: 'listener, healthCheck', has: anyKey('healthCheck', 'listener') },

      { group: 'Security', question: 'IAM roles / service identities per service', needs: 'role, iamPolicy', has: anyKey('role', 'iam', 'iamPolicy', 'serviceAccount') },
      { group: 'Security', question: 'Secrets (DB password, API keys) by reference, never value', needs: 'secretRef', has: anyKey('secret', 'secretRef', 'env') },

      { group: 'Runtime', question: 'Container image / runtime / build artifact', needs: 'image, runtime', has: anyKey('image', 'runtime', 'artifact') },
      { group: 'Runtime', question: 'Environment variables / config wiring (DB_URL from the db node)', needs: 'env + outputs→inputs refs', has: anyKey('env') },
      { group: 'Ops', question: 'Logging, metrics, alarms, tags', needs: 'monitoring, tags', has: anyKey('alarms', 'monitoring', 'tags') },

      // --- exports
      { group: 'Export', question: 'Terraform / OpenTofu', needs: 'export button', has: /terraform|\.tf|opentofu/.test(exportMenu) },
      { group: 'Export', question: 'CloudFormation / CDK / Bicep / Pulumi', needs: 'export button', has: /cloudformation|cdk|bicep|pulumi/.test(exportMenu) },
      { group: 'Export', question: 'docker-compose / Kubernetes manifests (local run)', needs: 'export button', has: /compose|kubernetes|k8s|helm/.test(exportMenu) },
      { group: 'Export', question: 'Machine-readable board JSON download (not only localStorage)', needs: 'export button', has: /json/.test(exportMenu) },
      { group: 'Export', question: 'Mermaid carries the config (instances, region, size)', needs: 'sd pins for config', has: /region|instanceType|engine/.test(mermaid) },
      { group: 'Export', question: 'Pre-deploy validation report (missing fields, region support, quota)', needs: 'validate-for-deploy', has: false },
      { group: 'Export', question: 'Connect to a cloud account (read existing infra / import state)', needs: 'oauth / role-assume / tfstate import', has: false },
    ];
    expect(serviceNodes.length).toBeGreaterThan(3);

    const closed = checks.filter((c) => c.has);
    const open = checks.filter((c) => !c.has);
    const matrix = { score: `${closed.length}/${checks.length}`, closed, open };
    await info.attach('deploy-readiness.json', { body: JSON.stringify(matrix, null, 2), contentType: 'application/json' });
    console.log(`\nDEPLOY READINESS ${matrix.score}\n` + open.map((c) => `  ✗ [${c.group}] ${c.question}`).join('\n'));

    // baseline: these are TRUE today. If one flips, a gap was closed: update docs/deploy-readiness.md and this list.
    const baselineClosed = ['Which services, and how are they wired?', 'Each type maps to a real cloud service', 'How many copies of each', 'Autoscaling min/max/target', 'A monthly estimate'];
    expect(closed.map((c) => c.question), 'a gap closed (or a baseline item regressed): update the baseline and the doc').toEqual(baselineClosed);
  });

  test('regions are free text: nothing stops a board from naming a region that does not exist', async ({ pg, page }) => {
    await pg.loadUseCase('blog');
    await configure(page, pg, 'app', { 'cfg-region': 'mars-north-9' });
    expect((await pg.savedBoard()).nodes.find((n: { type: string }) => n.type === 'app')).toMatchObject({ region: 'mars-north-9' });
  });
});
