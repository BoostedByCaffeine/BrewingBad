import * as THREE from 'three/webgpu';
import type { JesseAnimAction, JesseDrinkmanRig } from '../assets/characters/jesseDrinkman';
import type { ActiveCustomerSnapshot, CupDraft } from '../types';
import {
  decideJesseAssistAction,
  type JesseIntent,
  type JesseWaypointId,
} from './jesseDecision';

interface WaypointPose {
  x: number;
  z: number;
  facingYaw: number;
  lookYaw: number;
}

// Collision-free RV back aisle behind the L-counter (counter ends at Z=-1.70, dash starts at Z=-2.70)
const WAYPOINTS: Record<JesseWaypointId, WaypointPose> = {
  stereo: { x: 0.16, z: -2.4, facingYaw: 2.75, lookYaw: 0.25 },
  grinder: { x: -0.32, z: -2.02, facingYaw: 0.22, lookYaw: 0.1 },
  bunsen: { x: 0.06, z: -2.04, facingYaw: 0.12, lookYaw: 0.08 },
  steamer: { x: 0.48, z: -2.02, facingYaw: 0.04, lookYaw: -0.08 },
  window_lookout: { x: 0.78, z: -1.96, facingYaw: 1.05, lookYaw: 0.18 },
};

export interface JessePartnerCallbacks {
  onAutoGrind: () => boolean;
  onAutoMilk: () => boolean;
  onBoilWarning: () => void;
}

export interface JesseTickContext {
  dt: number;
  elapsed: number;
  simActive: boolean;
  autoPrepEnabled: boolean;
  tutorialActive: boolean;
  activeCustomer: ActiveCustomerSnapshot | null;
  customerRequiresMilk: boolean;
  cup: CupDraft;
  boilerActive: boolean;
  boilerTempC: number;
  sweetSpotMin: number;
  hasSelectedBeanStock: boolean;
  hasSelectedMilkStock: boolean;
  walterWorldPos?: THREE.Vector3;
  alertWindowActive?: boolean;
  calloutTalking?: boolean;
}

function shortestAngleDelta(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export class JessePartnerController {
  private rig: JesseDrinkmanRig;
  private callbacks: JessePartnerCallbacks;

  private posX = WAYPOINTS.bunsen.x;
  private posZ = WAYPOINTS.bunsen.z;
  private yaw = WAYPOINTS.bunsen.facingYaw;
  private readonly floorY = 0.51;

  private idleSinceCustomerSec = 0;
  private idleSinceBrewedSec = 0;
  private workTimer = 0;
  private activeWorkKind: 'none' | 'grind' | 'milk' = 'none';
  private boilWarningSent = false;
  private roamTimer = 0;
  private roamIndex = 0;
  private lastCustomerId: string | null = null;
  private statusLabel = 'Grooving';

  // Reusable zero-GC world-space station/alert focus targets
  private readonly grinderFocus = new THREE.Vector3(-0.68, 1.48, -1.32);
  private readonly bunsenFocus = new THREE.Vector3(-0.2, 1.46, -1.32);
  private readonly steamerFocus = new THREE.Vector3(0.42, 1.46, -1.32);
  private readonly windowFocus = new THREE.Vector3(1.88, 1.56, -0.22);

  constructor(rig: JesseDrinkmanRig, callbacks: JessePartnerCallbacks) {
    this.rig = rig;
    this.callbacks = callbacks;
    this.rig.group.position.set(this.posX, this.floorY, this.posZ);
    this.rig.group.rotation.y = this.yaw;
  }

  resetShift(): void {
    this.posX = WAYPOINTS.bunsen.x;
    this.posZ = WAYPOINTS.bunsen.z;
    this.yaw = WAYPOINTS.bunsen.facingYaw;
    this.idleSinceCustomerSec = 0;
    this.idleSinceBrewedSec = 0;
    this.workTimer = 0;
    this.activeWorkKind = 'none';
    this.boilWarningSent = false;
    this.roamTimer = 0;
    this.roamIndex = 0;
    this.lastCustomerId = null;
    this.statusLabel = 'Grooving';
    this.rig.group.position.set(this.posX, this.floorY, this.posZ);
    this.rig.group.rotation.y = this.yaw;
    this.rig.setActionMode('groove');
  }

  getStatusLabel(): string {
    return this.statusLabel;
  }

  triggerFistPump(onPeak?: () => void): void {
    this.rig.triggerFistPump(onPeak);
  }

  setTutorialCue(talking: boolean, pointing = false): void {
    this.rig.setTutorialCue(talking, pointing);
  }

  update(ctx: JesseTickContext): void {
    const { dt, elapsed, simActive } = ctx;

    if (!simActive) {
      this.rig.setActionMode(ctx.tutorialActive ? 'tutorial_point' : 'groove');
      this.rig.setLookTargetWorld(ctx.walterWorldPos ?? null);
      this.rig.update(dt, elapsed);
      return;
    }

    // Track customer arrival / brew completion timers for polite assist grace period
    const waitingCustomer = ctx.activeCustomer && ctx.activeCustomer.status === 'waiting';
    if (waitingCustomer) {
      if (this.lastCustomerId !== ctx.activeCustomer!.id) {
        this.lastCustomerId = ctx.activeCustomer!.id;
        this.idleSinceCustomerSec = 0;
      }
      if (!ctx.cup.bean && !ctx.boilerActive) {
        this.idleSinceCustomerSec += dt;
      } else {
        this.idleSinceCustomerSec = 0;
      }
      if (ctx.cup.brewed && !ctx.cup.burntSludge && ctx.cup.milk === 'none') {
        this.idleSinceBrewedSec += dt;
      } else {
        this.idleSinceBrewedSec = 0;
      }
    } else {
      this.lastCustomerId = null;
      this.idleSinceCustomerSec = 0;
      this.idleSinceBrewedSec = 0;
    }

    if (!ctx.boilerActive) {
      this.boilWarningSent = false;
    }

    // Gentle autonomous roam cadence so Jesse visibly moves around the lab
    this.roamTimer += dt;
    if (this.roamTimer >= 6.5) {
      this.roamTimer = 0;
      this.roamIndex = (this.roamIndex + 1) % 4;
    }

    const decision = decideJesseAssistAction({
      autoPrepEnabled: ctx.autoPrepEnabled,
      tutorialActive: ctx.tutorialActive,
      hasWaitingCustomer: Boolean(waitingCustomer),
      customerIsBoss: Boolean(ctx.activeCustomer?.isBoss),
      customerRequiresMilk: ctx.customerRequiresMilk,
      cup: ctx.cup,
      boilerActive: ctx.boilerActive,
      boilerTempC: ctx.boilerTempC,
      sweetSpotMin: ctx.sweetSpotMin,
      hasSelectedBeanStock: ctx.hasSelectedBeanStock,
      hasSelectedMilkStock: ctx.hasSelectedMilkStock,
      idleSinceCustomerSec: this.idleSinceCustomerSec,
      idleSinceBrewedSec: this.idleSinceBrewedSec,
      boilWarningSent: this.boilWarningSent,
      roamIndex: this.roamIndex,
    });

    if (decision.shouldTriggerBoilWarning) {
      this.boilWarningSent = true;
      this.callbacks.onBoilWarning();
    }

    const wp = WAYPOINTS[decision.targetStation];
    const dx = wp.x - this.posX;
    const dz = wp.z - this.posZ;
    const dist = Math.hypot(dx, dz);

    const isMoving = dist > 0.045;
    if (isMoving) {
      const moveSpeed = decision.intent === 'assist_grind' || decision.intent === 'assist_milk' || decision.intent === 'tuco_alert' ? 1.55 : 1.1;
      const step = Math.min(dist, moveSpeed * dt);
      this.posX += (dx / dist) * step;
      this.posZ += (dz / dist) * step;

      // Rotate smoothly along walk heading
      const walkYaw = Math.atan2(dx, dz);
      this.yaw += shortestAngleDelta(this.yaw, walkYaw) * (1 - Math.exp(-11 * dt));
      this.rig.setActionMode('walk');
      this.rig.setLookTargetYaw(0);
      this.rig.setLookTargetWorld(null);
      this.activeWorkKind = 'none';
      this.workTimer = 0;
      this.statusLabel = this.labelForMoving(decision.intent, decision.targetStation);
    } else {
      // Arrived at target waypoint — align facing yaw and perform contextual action
      this.yaw += shortestAngleDelta(this.yaw, wp.facingYaw) * (1 - Math.exp(-9 * dt));
      this.rig.setLookTargetYaw(wp.lookYaw);

      if (decision.intent === 'assist_grind') {
        this.rig.setActionMode('work_grinder');
        this.rig.setLookTargetWorld(this.grinderFocus);
        this.statusLabel = 'Dosing Beans';
        if (this.activeWorkKind !== 'grind') {
          this.activeWorkKind = 'grind';
          this.workTimer = 0;
        }
        this.workTimer += dt;
        if (this.workTimer >= 0.85) {
          this.activeWorkKind = 'none';
          this.workTimer = 0;
          this.idleSinceCustomerSec = 0;
          this.callbacks.onAutoGrind();
        }
      } else if (decision.intent === 'assist_milk') {
        this.rig.setActionMode('work_milk');
        this.rig.setLookTargetWorld(this.steamerFocus);
        this.statusLabel = 'Steaming Milk';
        if (this.activeWorkKind !== 'milk') {
          this.activeWorkKind = 'milk';
          this.workTimer = 0;
        }
        this.workTimer += dt;
        if (this.workTimer >= 0.85) {
          this.activeWorkKind = 'none';
          this.workTimer = 0;
          this.idleSinceBrewedSec = 0;
          this.callbacks.onAutoMilk();
        }
      } else {
        this.activeWorkKind = 'none';
        this.workTimer = 0;
        const anim: JesseAnimAction =
          decision.intent === 'watch_boil'
            ? 'watch_boil'
            : decision.intent === 'tuco_alert'
              ? 'tuco_alert'
              : decision.intent === 'tutorial_guide'
                ? 'tutorial_point'
                : 'groove';
        this.rig.setActionMode(anim);
        if (ctx.alertWindowActive || decision.intent === 'tuco_alert') {
          this.rig.setLookTargetWorld(this.windowFocus);
        } else if (decision.intent === 'watch_boil') {
          this.rig.setLookTargetWorld(this.bunsenFocus);
        } else if (ctx.tutorialActive || ctx.calloutTalking || ctx.walterWorldPos) {
          this.rig.setLookTargetWorld(ctx.walterWorldPos ?? null);
        } else {
          this.rig.setLookTargetWorld(null);
        }
        this.statusLabel = this.labelForIdle(decision.intent);
      }
    }

    this.rig.group.position.set(this.posX, this.floorY, this.posZ);
    this.rig.group.rotation.y = this.yaw;
    this.rig.update(dt, elapsed);
  }

  private labelForMoving(intent: JesseIntent, station: JesseWaypointId): string {
    if (intent === 'assist_grind') return 'Heading to Grinder';
    if (intent === 'assist_milk') return 'Heading to Steamer';
    if (intent === 'watch_boil') return 'Checking Bunsen';
    if (intent === 'tuco_alert') return 'Spotting Tuco';
    if (station === 'window_lookout') return 'Checking Window';
    if (station === 'stereo') return 'Checking Stereo';
    return 'Working Bench';
  }

  private labelForIdle(intent: JesseIntent): string {
    switch (intent) {
      case 'watch_boil':
        return 'Watching Temp';
      case 'tuco_alert':
        return 'Watching Tuco';
      case 'tutorial_guide':
        return 'Guiding Setup';
      case 'window_greet':
        return 'Watching Window';
      default:
        return 'Grooving';
    }
  }
}
