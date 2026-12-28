/**
 * Pure, zero-GC buffered action queue and smooth easing utilities for
 * first-person coffee preparation and vessel-to-cup choreography.
 *
 * Ensures rapid player chaining (e.g. Grind -> Boil -> Milk -> Pipette -> Serve)
 * never snaps, cuts off mid-stroke, or teleports handheld/counter props.
 */

export function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(t: number): number {
  const c = 1 - clamp01(t);
  return 1 - c * c * c;
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutBack(t: number, overshoot = 1.45): number {
  const x = clamp01(t) - 1;
  return 1 + (overshoot + 1) * x * x * x + overshoot * x * x;
}

/**
 * Smooth bell envelope rising from 0 -> 1 -> 0 with cubic ease-in/out tails
 * so motions enter and return to idle without hard velocity discontinuities.
 */
export function easeBellCurve(t: number, peakStart = 0.25, peakEnd = 0.75): number {
  const x = clamp01(t);
  if (x <= peakStart) {
    return smoothstep(0, peakStart, x);
  }
  if (x >= peakEnd) {
    return 1 - smoothstep(peakEnd, 1, x);
  }
  return 1;
}

export interface QueuedActionItem<TKind extends string = string> {
  kind: TKind;
  duration: number;
  elapsed: number;
}

export interface ActiveActionSample<TKind extends string = string> {
  active: boolean;
  kind: TKind | null;
  /** Normalized progress 0..1 of the current action */
  t: number;
  /** Smooth 0..1..0 blend weight (no hard start/end snapping) */
  envelope: number;
  /** Number of buffered follow-up actions waiting behind the active one */
  queuedCount: number;
}

export class BrewActionQueue<TKind extends string = string> {
  private activeItem: QueuedActionItem<TKind> | null = null;
  private readonly pending: QueuedActionItem<TKind>[] = [];
  private readonly maxQueued: number;
  private readonly sample: ActiveActionSample<TKind> = {
    active: false,
    kind: null,
    t: 0,
    envelope: 0,
    queuedCount: 0,
  };

  constructor(maxQueued = 3) {
    this.maxQueued = Math.max(1, maxQueued);
  }

  enqueue(kind: TKind, durationSec: number): void {
    const duration = Math.max(0.18, durationSec);
    if (!this.activeItem) {
      this.activeItem = { kind, duration, elapsed: 0 };
      return;
    }

    // Avoid piling identical duplicate spam at the tail of the buffer
    const lastPending = this.pending.length > 0 ? this.pending[this.pending.length - 1] : null;
    if (lastPending && lastPending.kind === kind && this.pending.length >= 2) {
      return;
    }

    if (this.pending.length >= this.maxQueued) {
      // Keep the most recent distinct chained actions responsive
      this.pending.shift();
    }
    this.pending.push({ kind, duration, elapsed: 0 });
  }

  clear(): void {
    this.activeItem = null;
    this.pending.length = 0;
  }

  isBusy(): boolean {
    return this.activeItem !== null || this.pending.length > 0;
  }

  getPendingCount(): number {
    return this.pending.length;
  }

  step(dt: number): ActiveActionSample<TKind> {
    const safeDt = Math.max(0, Math.min(dt, 0.1));
    if (this.activeItem) {
      // Gently accelerate current stroke when player already chained the next step
      const paceBoost = this.pending.length > 0 ? 1.38 : 1.0;
      this.activeItem.elapsed += safeDt * paceBoost;

      if (this.activeItem.elapsed >= this.activeItem.duration) {
        const overflow = this.activeItem.elapsed - this.activeItem.duration;
        const next = this.pending.shift() ?? null;
        this.activeItem = next;
        if (this.activeItem && overflow > 0) {
          this.activeItem.elapsed = Math.min(this.activeItem.duration * 0.25, overflow * 0.5);
        }
      }
    } else if (this.pending.length > 0) {
      this.activeItem = this.pending.shift() ?? null;
    }

    if (!this.activeItem) {
      this.sample.active = false;
      this.sample.kind = null;
      this.sample.t = 0;
      this.sample.envelope = 0;
      this.sample.queuedCount = 0;
      return this.sample;
    }

    const t = clamp01(this.activeItem.elapsed / this.activeItem.duration);
    this.sample.active = true;
    this.sample.kind = this.activeItem.kind;
    this.sample.t = t;
    this.sample.envelope = easeBellCurve(t, 0.18, 0.82);
    this.sample.queuedCount = this.pending.length;
    return this.sample;
  }
}
