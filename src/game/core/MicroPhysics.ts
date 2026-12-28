/**
 * Zero-GC scalar micro-physics solvers for RV hanging props, speaker cones,
 * awning valance flutter, and 2D liquid meniscus slosh.
 */

export class SpringDamper1D {
  public value = 0;
  public velocity = 0;
  private readonly stiffness: number;
  private readonly damping: number;
  private readonly clampAbs: number;

  constructor(stiffness = 38, damping = 4.2, clampAbs = 1.2) {
    this.stiffness = stiffness;
    this.damping = damping;
    this.clampAbs = clampAbs;
  }

  impulse(deltaVelocity: number): void {
    this.velocity += deltaVelocity;
  }

  step(dt: number, target = 0): number {
    const clampedDt = Math.min(dt, 0.04);
    const accel = (target - this.value) * this.stiffness - this.velocity * this.damping;
    this.velocity += accel * clampedDt;
    this.value += this.velocity * clampedDt;
    if (this.value > this.clampAbs) {
      this.value = this.clampAbs;
      this.velocity *= -0.35;
    } else if (this.value < -this.clampAbs) {
      this.value = -this.clampAbs;
      this.velocity *= -0.35;
    }
    return this.value;
  }

  reset(initial = 0): void {
    this.value = initial;
    this.velocity = 0;
  }
}

export class LiquidSloshSolver2D {
  public tiltX = 0;
  public tiltZ = 0;
  private velX = 0;
  private velZ = 0;
  private readonly stiffness: number;
  private readonly damping: number;
  private readonly maxTilt: number;

  constructor(stiffness = 46, damping = 4.8, maxTilt = 0.24) {
    this.stiffness = stiffness;
    this.damping = damping;
    this.maxTilt = maxTilt;
  }

  impulse(ix: number, iz: number): void {
    this.velX += ix;
    this.velZ += iz;
  }

  step(dt: number, boilIntensity = 0, elapsed = 0): void {
    const clampedDt = Math.min(dt, 0.04);
    const boilX = boilIntensity > 0 ? Math.sin(elapsed * 13.7) * 0.045 * boilIntensity : 0;
    const boilZ = boilIntensity > 0 ? Math.cos(elapsed * 11.3) * 0.045 * boilIntensity : 0;

    const ax = (boilX - this.tiltX) * this.stiffness - this.velX * this.damping;
    const az = (boilZ - this.tiltZ) * this.stiffness - this.velZ * this.damping;

    this.velX += ax * clampedDt;
    this.velZ += az * clampedDt;
    this.tiltX += this.velX * clampedDt;
    this.tiltZ += this.velZ * clampedDt;

    if (this.tiltX > this.maxTilt) {
      this.tiltX = this.maxTilt;
      this.velX *= -0.3;
    } else if (this.tiltX < -this.maxTilt) {
      this.tiltX = -this.maxTilt;
      this.velX *= -0.3;
    }

    if (this.tiltZ > this.maxTilt) {
      this.tiltZ = this.maxTilt;
      this.velZ *= -0.3;
    } else if (this.tiltZ < -this.maxTilt) {
      this.tiltZ = -this.maxTilt;
      this.velZ *= -0.3;
    }
  }

  reset(): void {
    this.tiltX = 0;
    this.tiltZ = 0;
    this.velX = 0;
    this.velZ = 0;
  }
}
