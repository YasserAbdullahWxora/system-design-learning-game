import { expect, type Locator, type Page } from '@playwright/test';
import { target } from '../support/targets';

/**
 * Playground page object. Every selector the specs need lives here, and all of them are
 * `data-testid`s: that is the contract the React port has to keep. If a React component
 * renders the same test ids, the specs pass unchanged.
 */
export class PlaygroundPage {
  readonly page: Page;
  readonly shell: Locator;
  readonly board: Locator;
  readonly nodes: Locator;
  readonly edges: Locator;
  readonly library: Locator;
  readonly search: Locator;
  readonly paletteItems: Locator;
  readonly useCases: Locator;
  readonly live: Locator;
  readonly chaos: Locator;
  /** the dot/ring color legend above the dock while traffic runs (React only) */
  readonly legend: Locator;
  readonly clear: Locator;
  readonly sim: Locator;
  readonly simToggle: Locator;
  readonly simStats: Locator;
  readonly traffic: Locator;
  readonly verdict: Locator;
  readonly metrics: Locator;
  readonly cost: Locator;
  readonly warnings: Locator;
  readonly toasts: Locator;

  constructor(page: Page) {
    this.page = page;
    const id = (t: string) => page.getByTestId(t);
    this.shell = id('pg-shell');
    this.board = id('pg-board');
    this.nodes = this.board.getByTestId('board-node');
    this.edges = this.board.getByTestId('board-edge');
    this.library = id('pg-library');
    this.search = id('pg-search');
    this.paletteItems = id('pg-palette-item');
    this.useCases = id('pg-usecase');
    this.live = id('pg-live');
    this.chaos = id('pg-chaos');
    this.legend = id('pg-legend');
    this.clear = id('pg-clear');
    this.sim = id('pg-sim');
    this.simToggle = id('pg-sim-toggle');
    this.simStats = id('pg-sim-stats');
    this.traffic = id('pg-traffic');
    this.verdict = id('pg-verdict');
    this.metrics = id('pg-metrics');
    this.cost = id('pg-cost');
    this.warnings = id('pg-warnings');
    this.toasts = page.locator('.toast-wrap .toast');
  }

  async open() {
    await this.page.goto(target.paths.playground);
    await expect(this.shell).toBeVisible();
  }

  node(type: string) { return this.nodes.and(this.page.locator(`[data-type="${type}"]`)); }
  paletteItem(type: string) { return this.paletteItems.and(this.page.locator(`[data-t="${type}"]`)); }
  useCase(id: string) { return this.useCases.and(this.page.locator(`[data-id="${id}"]`)); }

  /** Open a drawer tab. Clicking the tab that is already open closes the drawer, so click only when it is not. */
  async openTab(testId: string) {
    const tab = this.page.getByTestId(testId);
    if ((await tab.getAttribute('aria-pressed')) !== 'true') await tab.click();
    await expect(tab).toHaveAttribute('aria-pressed', 'true');
  }
  async showComponents() { await this.openTab('pg-tab-comps'); }
  async showUseCases() { await this.openTab('pg-tab-usecases'); }

  /** Click (no drag) on a palette item adds the component to the board. */
  async addComponent(type: string) {
    await this.showComponents();
    const before = await this.nodes.count();
    await this.paletteItem(type).click();
    await expect(this.nodes).toHaveCount(before + 1);
  }

  /** Drag a palette item onto the board at a point relative to the board's top-left corner. */
  async dragComponent(type: string, at: { x: number; y: number }) {
    await this.showComponents();
    const src = await this.paletteItem(type).boundingBox();
    const dst = await this.board.boundingBox();
    if (!src || !dst) throw new Error('palette item or board not visible');
    const m = this.page.mouse;
    await m.move(src.x + src.width / 2, src.y + src.height / 2);
    await m.down();
    await m.move(src.x + src.width / 2 - 20, src.y + src.height / 2, { steps: 4 });
    await m.move(dst.x + at.x, dst.y + at.y, { steps: 12 });
    await m.up();
  }

  /** Connect tool (C): click the source node, then the target node, then (React Playground) pick the connection type
   *  in the connect picker: `protocol`, or the first (recommended) one. Returns to the select tool after. */
  async connect(from: Locator, to: Locator, protocol?: string) {
    const before = await this.edges.count();
    await this.board.locator('[data-tool="connect"]').first().click();
    // overloaded nodes shake (CSS animation), so skip the "stable" wait; the click still lands on the node
    await from.click({ force: true });
    await to.click({ force: true });
    const picker = this.page.getByTestId('connect-picker');
    if (await picker.isVisible().catch(() => false)) {
      const choice = protocol ? picker.locator(`[data-testid="connect-choice"][data-protocol="${protocol}"]`) : picker.getByTestId('connect-choice').first();
      await choice.click();
    }
    await expect(this.edges).toHaveCount(before + 1);
    await this.page.keyboard.press('Escape');
  }

  async loadUseCase(id: string) {
    await this.showUseCases();
    await this.useCase(id).click();
  }

  /** Show the simulation panel with its notes open. In React the panel only exists while live traffic runs. */
  async openSim() {
    if (target.name === 'react' && !/وقّف/.test((await this.live.textContent()) || '')) await this.live.click();
    await expect(this.metrics).toBeVisible();
    if ((await this.simToggle.getAttribute('aria-expanded')) !== 'true' && !(await this.warnings.isVisible())) await this.simToggle.click();
  }

  /** Stop the live traffic (React: the panel goes away and the board can be edited again). */
  async stopSim() {
    if (/وقّف/.test((await this.live.textContent()) || '')) await this.live.click();
    await expect(this.live).toContainText('شغّل');
  }

  /** The value shown under a metric label in the simulation panel (e.g. "نجاح الطلبات" → "100%"). */
  metric(label: string) {
    return this.metrics.locator('.pm', { hasText: label }).locator('b');
  }

  /**
   * Open the Playground on a given design (nodes, edges, frames, notes), the way a returning student's saved board
   * opens: it goes in the save (`sd2:playground`, card layout) with no board list, so the app makes its first board from it.
   */
  async loadDesign(d: { nodes: object[]; edges: object[]; frames?: { id: string; x: number; y: number; w: number; h: number; text: string }[]; notes?: object[] }) {
    const stickies = [...(d.frames || []).map((f) => ({ ...f, kind: 'rect' })), ...(d.notes || [])];
    await this.page.evaluate((saved) => {
      for (const k of Object.keys(localStorage)) if (k.startsWith('sd3:board')) localStorage.removeItem(k);
      localStorage.setItem('sd2:playground', JSON.stringify(saved));
    }, { layout: 'cards', nodes: d.nodes, edges: d.edges, stickies });
    await this.page.reload();
    await expect(this.nodes).toHaveCount(d.nodes.length);
  }

  savedBoard() {
    return this.page.evaluate(() => JSON.parse(localStorage.getItem('sd2:playground') || 'null'));
  }
}
