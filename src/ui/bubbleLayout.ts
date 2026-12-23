import type { ProjectedBubble } from '../game/types';

interface BubbleSize {
  w: number;
  h: number;
}

export interface HudExclusionRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const BUBBLE_SIZES: Record<ProjectedBubble['kind'], BubbleSize> = {
  twins: { w: 176, h: 66 },
  customer: { w: 196, h: 86 },
  runner: { w: 186, h: 64 },
  rival: { w: 180, h: 60 },
  sprout: { w: 152, h: 52 },
  empty: { w: 144, h: 48 },
};

const KIND_PRIORITY: Record<ProjectedBubble['kind'], number> = {
  twins: 0,
  customer: 1,
  runner: 2,
  rival: 3,
  sprout: 4,
  empty: 5,
};

/**
 * Returns protected top-left (compact Cash/Turf card), top-center (Threat Strip),
 * and top-right (Utility Dock + DEA Heat) HUD rects so projected world badges never overlap HUD.
 */
export function getHudExclusionRects(viewportWidth: number): HudExclusionRect[] {
  const centerHalf = Math.min(220, Math.round(viewportWidth * 0.18));
  return [
    { left: 0, top: 0, right: 292, bottom: 164 },
    {
      left: Math.max(296, Math.round(viewportWidth * 0.5) - centerHalf),
      top: 0,
      right: Math.min(viewportWidth - 480, Math.round(viewportWidth * 0.5) + centerHalf),
      bottom: 84,
    },
    { left: Math.max(420, viewportWidth - 490), top: 0, right: viewportWidth, bottom: 118 },
  ];
}

/**
 * Resolves 2D bounding-box overlaps among simultaneously visible projected world bubbles
 * and enforces viewport + HUD safe exclusion zones so cards never stack or cover the top HUD.
 * Anchor coordinate (x, y) represents bottom-center of each bubble card (`translate(-50%, -100%)`).
 */
export function resolveBubbleOverlaps(
  bubbles: ProjectedBubble[],
  viewportWidth: number,
  viewportHeight: number
): ProjectedBubble[] {
  const safeMarginX = 16;
  const safeTop = 88;
  const safeBottom = Math.max(220, viewportHeight - 134);
  const pad = 8;
  const exclusions = getHudExclusionRects(viewportWidth);

  const items = bubbles.map((b) => {
    const size = BUBBLE_SIZES[b.kind] ?? { w: 180, h: 66 };
    const halfW = size.w * 0.5;
    return {
      bubble: { ...b },
      w: size.w,
      h: size.h,
      x: Math.max(safeMarginX + halfW, Math.min(viewportWidth - safeMarginX - halfW, b.x)),
      y: Math.max(safeTop + size.h, Math.min(safeBottom, b.y)),
    };
  });

  const visibleIndices = items
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => item.bubble.visible)
    .sort((a, b) => KIND_PRIORITY[a.item.bubble.kind] - KIND_PRIORITY[b.item.bubble.kind]);

  const clampItem = (it: (typeof items)[number]) => {
    const halfW = it.w * 0.5;
    it.x = Math.max(safeMarginX + halfW, Math.min(viewportWidth - safeMarginX - halfW, it.x));
    it.y = Math.max(safeTop + it.h, Math.min(safeBottom, it.y));
  };

  for (let pass = 0; pass < 8; pass++) {
    let moved = false;

    // 1. Push every visible bubble completely outside HUD exclusion rectangles
    for (const { item: it } of visibleIndices) {
      const halfW = it.w * 0.5;
      for (const ex of exclusions) {
        const left = it.x - halfW;
        const right = it.x + halfW;
        const top = it.y - it.h;
        const bottom = it.y;
        const ox = Math.min(right, ex.right) - Math.max(left, ex.left);
        const oy = Math.min(bottom, ex.bottom) - Math.max(top, ex.top);
        if (ox > 0 && oy > 0) {
          // Prefer pushing downward below HUD panel, or horizontally inward away from corner
          const pushDown = ex.bottom + it.h + pad - it.y;
          const pushRight = ex.right + halfW + pad - it.x;
          const pushLeft = it.x - (ex.left - halfW - pad);
          if (ex.left === 0 && pushRight < pushDown && ex.right + halfW + pad <= viewportWidth - safeMarginX - halfW) {
            it.x += pushRight;
          } else if (ex.left > 0 && pushLeft < pushDown && ex.left - halfW - pad >= safeMarginX + halfW) {
            it.x -= pushLeft;
          } else {
            it.y += pushDown;
          }
          clampItem(it);
          moved = true;
        }
      }
    }

    // 2. Separate colliding world bubbles cleanly
    for (let i = 0; i < visibleIndices.length; i++) {
      const a = visibleIndices[i].item;
      for (let j = i + 1; j < visibleIndices.length; j++) {
        const b = visibleIndices[j].item;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minW = (a.w + b.w) * 0.5 + pad;
        const minH = Math.max(a.h, b.h) + pad;

        const overlapX = minW - Math.abs(dx);
        const overlapY = minH - Math.abs(dy);

        if (overlapX > 0 && overlapY > 0) {
          moved = true;
          if (overlapY <= overlapX * 1.15) {
            const pushDir = dy >= 0 ? 1 : -1;
            const candidateY = b.y + pushDir * (overlapY + 4);
            if (candidateY <= safeBottom && candidateY >= safeTop + b.h) {
              b.y = candidateY;
            } else {
              b.y = b.y - pushDir * (overlapY + 4);
            }
          } else {
            const pushDir = dx >= 0 ? 1 : -1;
            const candidateX = b.x + pushDir * (overlapX + 4);
            const halfB = b.w * 0.5;
            if (candidateX >= safeMarginX + halfB && candidateX <= viewportWidth - safeMarginX - halfB) {
              b.x = candidateX;
            } else {
              b.x = b.x - pushDir * (overlapX + 4);
            }
          }
          clampItem(b);
        }
      }
    }

    if (!moved) break;
  }

  return items.map((it) => ({
    ...it.bubble,
    x: Math.round(it.x),
    y: Math.round(it.y),
  }));
}
