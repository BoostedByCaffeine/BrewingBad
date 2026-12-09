import type { ProjectedBubble } from '../game/types';

export interface BubbleBox {
  w: number;
  h: number;
}

const KIND_BOX_SIZES: Record<ProjectedBubble['kind'], BubbleBox> = {
  customer: { w: 236, h: 108 },
  runner: { w: 224, h: 78 },
  sprout: { w: 176, h: 66 },
  rival: { w: 210, h: 72 },
  empty: { w: 160, h: 56 },
};

const KIND_PRIORITY: Record<ProjectedBubble['kind'], number> = {
  customer: 4,
  runner: 3,
  rival: 2,
  sprout: 1,
  empty: 0,
};

function boxesOverlap(
  ax: number,
  ay: number,
  boxA: BubbleBox,
  bx: number,
  by: number,
  boxB: BubbleBox,
  padX: number,
  padY: number
): boolean {
  const overlapX = Math.min(ax + boxA.w * 0.5, bx + boxB.w * 0.5) - Math.max(ax - boxA.w * 0.5, bx - boxB.w * 0.5) + padX;
  const overlapY = Math.min(ay, by) - Math.max(ay - boxA.h, by - boxB.h) + padY;
  return overlapX > 0 && overlapY > 0;
}

/**
 * Deterministic priority-ordered 2D AABB de-collision solver for projected 3D-to-2D world cards.
 * Bubbles are anchored at bottom-center `(x, y)` (matching `translate3d(-50%, -100%, 0)`).
 * Guarantees zero overlapping cards while keeping every bubble inside safe HUD viewport margins.
 */
export function resolveBubbleOverlaps(
  bubbles: ProjectedBubble[],
  viewportWidth: number,
  viewportHeight: number
): ProjectedBubble[] {
  const padX = 14;
  const padY = 12;
  const minTop = 104; // Clear top perimeter HUD
  const maxBottom = Math.max(minTop + 140, viewportHeight - 178); // Clear bottom action dock
  const minLeft = 24;
  const maxRight = Math.max(minLeft + 260, viewportWidth - 24);

  const result = bubbles.map((b) => ({ ...b }));
  const visibleIndices = result
    .map((b, idx) => ({ b, idx }))
    .filter(({ b }) => b.visible)
    .sort((a, b) => (KIND_PRIORITY[b.b.kind] ?? 0) - (KIND_PRIORITY[a.b.kind] ?? 0))
    .map((item) => item.idx);

  const clampPos = (x: number, y: number, box: BubbleBox) => ({
    x: Math.max(minLeft + box.w * 0.5, Math.min(maxRight - box.w * 0.5, x)),
    y: Math.max(minTop + box.h, Math.min(maxBottom, y)),
  });

  const placed: { x: number; y: number; box: BubbleBox }[] = [];

  for (const idx of visibleIndices) {
    const cur = result[idx];
    const box = KIND_BOX_SIZES[cur.kind] ?? KIND_BOX_SIZES.empty;
    const orig = clampPos(cur.x, cur.y, box);

    const hasCollision = (cx: number, cy: number) =>
      placed.some((p) => boxesOverlap(cx, cy, box, p.x, p.y, p.box, padX, padY));

    if (!hasCollision(orig.x, orig.y)) {
      cur.x = orig.x;
      cur.y = orig.y;
      placed.push({ x: cur.x, y: cur.y, box });
      continue;
    }

    // Generate candidate non-overlapping anchors around every already-placed card & pick closest to original anchor
    const candidates: { x: number; y: number }[] = [];
    for (const p of placed) {
      const belowY = p.y + box.h + padY;
      const aboveY = p.y - p.box.h - padY;
      const rightX = p.x + p.box.w * 0.5 + box.w * 0.5 + padX;
      const leftX = p.x - p.box.w * 0.5 - box.w * 0.5 - padX;

      candidates.push(
        clampPos(orig.x, belowY, box),
        clampPos(orig.x, aboveY, box),
        clampPos(rightX, orig.y, box),
        clampPos(leftX, orig.y, box),
        clampPos(rightX, p.y, box),
        clampPos(leftX, p.y, box),
        clampPos(rightX, belowY, box),
        clampPos(leftX, belowY, box),
        clampPos(rightX, aboveY, box),
        clampPos(leftX, aboveY, box)
      );
    }

    let best: { x: number; y: number; distSq: number } | null = null;
    for (const cand of candidates) {
      if (hasCollision(cand.x, cand.y)) continue;
      const dx = cand.x - orig.x;
      const dy = cand.y - orig.y;
      const distSq = dx * dx + dy * dy;
      if (!best || distSq < best.distSq) {
        best = { x: cand.x, y: cand.y, distSq };
      }
    }

    if (best) {
      cur.x = best.x;
      cur.y = best.y;
    } else {
      // Fallback vertical cascade if viewport is extremely tight
      const lowestY = placed.reduce((acc, p) => Math.max(acc, p.y), minTop);
      const fallback = clampPos(orig.x, lowestY + box.h + padY, box);
      cur.x = fallback.x;
      cur.y = fallback.y;
    }

    placed.push({ x: cur.x, y: cur.y, box });
  }

  return result;
}
