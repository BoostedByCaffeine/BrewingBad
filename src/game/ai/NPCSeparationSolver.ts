export interface SeparationAgent {
  id: string;
  x: number;
  z: number;
  radius: number;
  movable: boolean;
}

export interface SeparationOutput {
  vx: number;
  vz: number;
}

export interface StaticObstacle {
  x: number;
  z: number;
  radius: number;
}

/**
 * Zero-GC 2D pedestrian separation & corridor steering solver.
 * Prevents arriving, queuing, departing, and rival-defecting NPCs from
 * clipping or ghosting through each other or fixed exterior props/characters.
 */
export class NPCSeparationSolver {
  private readonly agents: SeparationAgent[] = [];
  private readonly staticObstacles: StaticObstacle[] = [];

  clearFrame(): void {
    this.agents.length = 0;
    this.staticObstacles.length = 0;
  }

  registerAgent(id: string, x: number, z: number, radius = 0.44, movable = true): void {
    this.agents.push({ id, x, z, radius, movable });
  }

  registerStaticObstacle(x: number, z: number, radius: number): void {
    this.staticObstacles.push({ x, z, radius });
  }

  /**
   * Computes a collision-free steering velocity combining desired heading,
   * smooth circle separation, and clockwise sidestep bias to break head-on deadlocks.
   */
  computeSteeredVelocity(
    selfId: string,
    x: number,
    z: number,
    desiredDirX: number,
    desiredDirZ: number,
    radius: number,
    speed: number,
    out: SeparationOutput
  ): void {
    let sepX = 0;
    let sepZ = 0;
    const personalMargin = 0.24;

    for (let i = 0; i < this.agents.length; i++) {
      const other = this.agents[i];
      if (other.id === selfId) continue;

      const dx = x - other.x;
      const dz = z - other.z;
      const distSq = dx * dx + dz * dz;
      const minSep = radius + other.radius + personalMargin;
      if (distSq >= minSep * minSep) continue;

      const dist = Math.sqrt(Math.max(distSq, 1e-6));
      let nx = dx / dist;
      let nz = dz / dist;
      if (dist < 0.01) {
        // Deterministic fallback direction from id hash so overlapped spawns separate cleanly
        const sign = selfId < other.id ? 1 : -1;
        nx = sign * 0.707;
        nz = -sign * 0.707;
      }

      const urgency = (minSep - dist) / minSep;
      const push = urgency * (1.85 + urgency * 2.4);
      sepX += nx * push;
      sepZ += nz * push;

      // Clockwise tangent bias breaks head-on approach symmetry cleanly
      const headOn = -(nx * desiredDirX + nz * desiredDirZ);
      if (headOn > 0.25) {
        const sidestep = headOn * urgency * 1.45;
        sepX += -nz * sidestep;
        sepZ += nx * sidestep;
      }
    }

    for (let i = 0; i < this.staticObstacles.length; i++) {
      const obs = this.staticObstacles[i];
      const dx = x - obs.x;
      const dz = z - obs.z;
      const distSq = dx * dx + dz * dz;
      const minSep = radius + obs.radius + 0.16;
      if (distSq >= minSep * minSep) continue;
      const dist = Math.sqrt(Math.max(distSq, 1e-6));
      const urgency = (minSep - dist) / minSep;
      const push = urgency * (2.2 + urgency * 2.8);
      sepX += (dx / dist) * push;
      sepZ += (dz / dist) * push;
    }

    let vx = desiredDirX * speed + sepX * speed * 0.85;
    let vz = desiredDirZ * speed + sepZ * speed * 0.85;
    const mag = Math.hypot(vx, vz);
    const maxMag = speed * 1.35;
    if (mag > maxMag && mag > 1e-5) {
      const scale = maxMag / mag;
      vx *= scale;
      vz *= scale;
    }
    out.vx = vx;
    out.vz = vz;
  }

  /**
   * Hard depenetration check enforcing minimum physical radius against all registered agents/obstacles
   * and clamping outside the RV right-hand exterior wall (X >= 1.66 along the RV hull).
   */
  resolveHardPosition(
    selfId: string,
    x: number,
    z: number,
    radius: number,
    outPos: { x: number; z: number }
  ): void {
    let px = x;
    let pz = z;

    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < this.agents.length; i++) {
        const other = this.agents[i];
        if (other.id === selfId) continue;
        const dx = px - other.x;
        const dz = pz - other.z;
        const minDist = radius + other.radius;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(Math.max(distSq, 1e-6));
          const overlap = minDist - dist;
          const nx = dist > 1e-4 ? dx / dist : selfId < other.id ? 1 : -1;
          const nz = dist > 1e-4 ? dz / dist : 0;
          const share = other.movable ? 0.55 : 1.0;
          px += nx * overlap * share;
          pz += nz * overlap * share;
        }
      }

      for (let i = 0; i < this.staticObstacles.length; i++) {
        const obs = this.staticObstacles[i];
        const dx = px - obs.x;
        const dz = pz - obs.z;
        const minDist = radius + obs.radius;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(Math.max(distSq, 1e-6));
          const overlap = minDist - dist;
          const nx = dist > 1e-4 ? dx / dist : 1;
          const nz = dist > 1e-4 ? dz / dist : 0;
          px += nx * overlap;
          pz += nz * overlap;
        }
      }

      // Prevent pushing any pedestrian through the RV exterior hull wall
      if (pz > -3.4 && pz < 3.4 && px < 1.68) {
        px = 1.68;
      }
    }

    outPos.x = px;
    outPos.z = pz;
  }

  getAgentsSnapshot(): readonly SeparationAgent[] {
    return this.agents;
  }
}
