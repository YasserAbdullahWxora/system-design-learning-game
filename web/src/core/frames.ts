/*
 * Frames that say who is inside them (R4). A frame is a box drawn around nodes ("Order Service"); on the board it
 * is a sticky with `kind: 'rect'`, in a design file it is a DesignFrame. Pure: boxes in, ids out.
 */

export interface FrameBox { id: string; x: number; y: number; w: number; h: number }
/** frame id → the ids of the nodes inside it, in board order. Every frame has an entry (maybe empty). */
export type Ownership = Record<string, string[]>;

/** The size of a node card on the Playground board (features/board/geometry.ts CARD). */
export const NODE_SIZE = { w: 160, h: 58 };

const inside = (px: number, py: number, f: FrameBox) => px >= f.x && px <= f.x + f.w && py >= f.y && py <= f.y + f.h;

/**
 * Which nodes sit inside which frame. A node is inside when its center is; frames inside frames give each node to
 * the smallest one around it (the Order Service frame owns the DB, not the Backend frame around both).
 * The user (client) is never owned. `size` = the default size of a node (a resized one carries its own w, h), its top-left corner being (x, y).
 */
export function ownership(
  frames: FrameBox[],
  nodes: { id: string; type?: string; x?: number; y?: number; w?: number; h?: number }[],
  size: { w: number; h: number } = NODE_SIZE,
): Ownership {
  const own: Ownership = {};
  frames.forEach((f) => (own[f.id] = []));
  for (const n of nodes) {
    if (n.type === 'client') continue;
    const cx = (n.x || 0) + (n.w || size.w) / 2;
    const cy = (n.y || 0) + (n.h || size.h) / 2;
    let best: FrameBox | null = null;
    for (const f of frames) {
      if (f.w > 0 && f.h > 0 && inside(cx, cy, f) && (!best || f.w * f.h < best.w * best.h)) best = f;
    }
    if (best) own[best.id].push(n.id);
  }
  return own;
}

/**
 * The name a frame gets when its owner leaves the title empty: "Frame N", N = the first number whose name is not
 * taken yet (counting from how many frames exist, so a Mermaid-imported board with 3 frames gives "Frame 4").
 */
export function defaultFrameName(existing: string[]): string {
  const taken = new Set(existing.map((t) => t.trim().toLowerCase()));
  let n = existing.filter((t) => t.trim()).length + 1;
  while (taken.has(`frame ${n}`)) n++;
  return `Frame ${n}`;
}
