export type MajorInterruptType =
  | 'TUCO_TASTE_TEST'
  | 'BELL_RUSH'
  | 'JANE_VISIT'
  | 'DEA_SPOT_CHECK'
  | 'TWINS_AMBUSH'
  | 'BURNER_PHONE'
  | 'GALE_CRITIQUE'
  | 'COMPOUND_SHAKEDOWN';

export interface QueuedInterrupt {
  type: MajorInterruptType;
  priority: number;
  payload?: Record<string, unknown>;
}

/**
 * EventDirector enforces:
 * - Single-interrupt lockout (only one major interrupt active at a time)
 * - Global breathing cooldown (35s default, 25s in Stages 7-8)
 * - Priority preservation (pauses passive rare timers while a major interrupt is active)
 */
export class EventDirector {
  private activeInterrupt: QueuedInterrupt | null = null;
  private cooldownRemaining = 0;
  private queue: QueuedInterrupt[] = [];
  private onTrigger: ((event: QueuedInterrupt) => void) | null = null;
  private stageId = 1;

  setStage(stageId: number): void {
    this.stageId = stageId;
  }

  setTriggerHandler(handler: (event: QueuedInterrupt) => void): void {
    this.onTrigger = handler;
  }

  getGlobalCooldownDuration(): number {
    return this.stageId >= 7 ? 25 : 35;
  }

  isLocked(): boolean {
    return this.activeInterrupt !== null;
  }

  areRareTimersPaused(): boolean {
    return this.activeInterrupt !== null;
  }

  getActiveInterrupt(): QueuedInterrupt | null {
    return this.activeInterrupt;
  }

  getCooldownRemaining(): number {
    return this.cooldownRemaining;
  }

  requestInterrupt(event: QueuedInterrupt, forceImmediate = false): boolean {
    if (forceImmediate) {
      this.activeInterrupt = event;
      this.cooldownRemaining = 0;
      this.onTrigger?.(event);
      return true;
    }

    if (!this.activeInterrupt && this.cooldownRemaining <= 0) {
      this.activeInterrupt = event;
      this.onTrigger?.(event);
      return true;
    }

    // Queue without duplicating same interrupt type
    if (!this.queue.some((q) => q.type === event.type)) {
      this.queue.push(event);
      this.queue.sort((a, b) => b.priority - a.priority);
    }
    return false;
  }

  resolveActiveInterrupt(): void {
    if (!this.activeInterrupt) return;
    this.activeInterrupt = null;
    this.cooldownRemaining = this.getGlobalCooldownDuration();
  }

  update(dt: number): void {
    if (this.activeInterrupt) return;

    if (this.cooldownRemaining > 0) {
      this.cooldownRemaining = Math.max(0, this.cooldownRemaining - dt);
    }

    if (this.cooldownRemaining <= 0 && this.queue.length > 0) {
      const next = this.queue.shift()!;
      this.activeInterrupt = next;
      this.onTrigger?.(next);
    }
  }

  reset(): void {
    this.activeInterrupt = null;
    this.cooldownRemaining = 0;
    this.queue = [];
  }
}
