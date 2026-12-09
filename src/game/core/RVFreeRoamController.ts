import * as THREE from 'three/webgpu';
import {
  clampRVPlayerPosition,
  RV_CAMERA_PRESETS,
  RV_PLAYER_EYE_HEIGHT,
  type RVCameraPresetId,
  type RVPlayerPose,
} from './rvWalkBounds';

export interface RVFreeRoamUpdateResult {
  walkSpeedNorm: number;
  bobPhase: number;
  cabPeekActive: boolean;
}

/**
 * First-person free-roam movement & look controller for Walter inside the 1986 Bounder RV.
 * - WASD / Arrow keys walk smoothly across the walkable RV cabin floor.
 * - Right-click + drag rotates yaw & pitch while keeping the cursor free for station clicking.
 * - Quick-snap presets (`1-5` hotkeys or `C` Cab Peek) smoothly glide camera & yield immediately on WASD/drag.
 */
export class RVFreeRoamController {
  private readonly keys = new Set<string>();
  private draggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private pose: RVPlayerPose = { ...RV_CAMERA_PRESETS.bench };
  private vx = 0;
  private vz = 0;
  private bobPhase = 0;
  private walkSpeedNorm = 0;

  private glideTarget: RVPlayerPose | null = null;
  private cabPeekActive = false;
  private preCabPose: RVPlayerPose | null = null;

  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ');
  private boundEl: HTMLElement | null = null;
  private enabledCheck: () => boolean = () => true;

  private readonly onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    const code = e.code;
    if (
      code === 'KeyW' ||
      code === 'KeyA' ||
      code === 'KeyS' ||
      code === 'KeyD' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      this.keys.add(code);
      if (this.enabledCheck()) {
        // Walking immediately exits cab peek or active camera glide so player always has free will
        if (this.cabPeekActive) {
          this.exitCabPeek(false);
        }
        this.glideTarget = null;
      }
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private readonly onBlur = () => {
    this.keys.clear();
    this.draggingLook = false;
  };

  private readonly onPointerDown = (e: PointerEvent) => {
    if (e.button !== 2) return;
    if (!this.enabledCheck()) return;
    this.draggingLook = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.glideTarget = null;
  };

  private readonly onPointerMove = (e: PointerEvent) => {
    if (!this.draggingLook) return;
    if (!this.enabledCheck()) {
      this.draggingLook = false;
      return;
    }
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    const sens = 0.0042;
    this.pose.yaw -= dx * sens;
    this.pose.pitch = Math.max(-0.92, Math.min(0.88, this.pose.pitch - dy * sens));
  };

  private readonly onPointerUp = (e: PointerEvent) => {
    if (e.button === 2) {
      this.draggingLook = false;
    }
  };

  private readonly onContextMenu = (e: MouseEvent) => {
    if (this.enabledCheck()) {
      e.preventDefault();
    }
  };

  attach(domElement: HTMLElement, enabledCheck: () => boolean): void {
    this.detach();
    this.boundEl = domElement;
    this.enabledCheck = enabledCheck;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    domElement.addEventListener('contextmenu', this.onContextMenu);
  }

  detach(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    if (this.boundEl) {
      this.boundEl.removeEventListener('pointerdown', this.onPointerDown);
      this.boundEl.removeEventListener('contextmenu', this.onContextMenu);
      this.boundEl = null;
    }
    this.keys.clear();
    this.draggingLook = false;
  }

  resetToBench(snapImmediately = false): void {
    this.cabPeekActive = false;
    this.preCabPose = null;
    this.vx = 0;
    this.vz = 0;
    this.walkSpeedNorm = 0;
    if (snapImmediately) {
      this.pose = { ...RV_CAMERA_PRESETS.bench };
      this.glideTarget = null;
    } else {
      this.glideTarget = { ...RV_CAMERA_PRESETS.bench };
    }
  }

  glideToPreset(presetId: RVCameraPresetId): void {
    if (presetId === 'cab_peek') {
      if (!this.cabPeekActive) {
        this.preCabPose = { ...this.pose };
      }
      this.cabPeekActive = true;
      this.glideTarget = { ...RV_CAMERA_PRESETS.cab_peek };
      return;
    }
    this.cabPeekActive = false;
    this.preCabPose = null;
    this.glideTarget = { ...RV_CAMERA_PRESETS[presetId] };
  }

  toggleCabPeek(): boolean {
    if (this.cabPeekActive) {
      this.exitCabPeek(true);
      return false;
    }
    this.glideToPreset('cab_peek');
    return true;
  }

  private exitCabPeek(glideBack: boolean): void {
    this.cabPeekActive = false;
    const returnPose = this.preCabPose ?? RV_CAMERA_PRESETS.bench;
    this.preCabPose = null;
    if (glideBack) {
      this.glideTarget = { ...returnPose };
    } else {
      // Drop smoothly back inside the walkable cabin floor so WASD feels immediate
      const clamped = clampRVPlayerPosition(this.pose.x, Math.max(-0.56, this.pose.z));
      this.pose.x = clamped.x;
      this.pose.z = clamped.z;
      this.pose.y = RV_PLAYER_EYE_HEIGHT;
      this.glideTarget = null;
    }
  }

  isCabPeekActive(): boolean {
    return this.cabPeekActive;
  }

  isDraggingLook(): boolean {
    return this.draggingLook;
  }

  getPose(): RVPlayerPose {
    return { ...this.pose };
  }

  private shortestAngleDelta(from: number, to: number): number {
    let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  update(dt: number, camera: THREE.PerspectiveCamera, active: boolean): RVFreeRoamUpdateResult {
    if (!active) {
      this.vx = 0;
      this.vz = 0;
      this.walkSpeedNorm = 0;
      camera.position.set(this.pose.x, this.pose.y, this.pose.z);
      this.euler.set(this.pose.pitch, this.pose.yaw, 0, 'YXZ');
      camera.quaternion.setFromEuler(this.euler);
      return { walkSpeedNorm: 0, bobPhase: this.bobPhase, cabPeekActive: this.cabPeekActive };
    }

    if (this.glideTarget) {
      const k = 1 - Math.exp(-12.5 * dt);
      this.pose.x += (this.glideTarget.x - this.pose.x) * k;
      this.pose.y += (this.glideTarget.y - this.pose.y) * k;
      this.pose.z += (this.glideTarget.z - this.pose.z) * k;
      this.pose.yaw += this.shortestAngleDelta(this.pose.yaw, this.glideTarget.yaw) * k;
      this.pose.pitch += (this.glideTarget.pitch - this.pose.pitch) * k;

      const dist =
        Math.abs(this.glideTarget.x - this.pose.x) +
        Math.abs(this.glideTarget.z - this.pose.z) +
        Math.abs(this.shortestAngleDelta(this.pose.yaw, this.glideTarget.yaw)) * 0.25;
      this.walkSpeedNorm = Math.min(0.65, dist * 0.9);
      if (dist > 0.03) {
        this.bobPhase += dt * 7.8;
      } else {
        this.pose = { ...this.glideTarget };
        this.glideTarget = null;
        this.walkSpeedNorm = 0;
      }
    } else if (!this.cabPeekActive) {
      const forwardInput =
        (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
        (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
      const strafeInput =
        (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
        (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);

      // Camera forward on XZ plane for YXZ yaw is (-sin(yaw), -cos(yaw))
      // Camera right on XZ plane is (cos(yaw), -sin(yaw))
      let dirX = -Math.sin(this.pose.yaw) * forwardInput + Math.cos(this.pose.yaw) * strafeInput;
      let dirZ = -Math.cos(this.pose.yaw) * forwardInput - Math.sin(this.pose.yaw) * strafeInput;
      const len = Math.hypot(dirX, dirZ);
      if (len > 1e-4) {
        dirX /= len;
        dirZ /= len;
      }

      const maxSpeed = 1.85;
      const accelK = 1 - Math.exp(-11 * dt);
      this.vx += (dirX * maxSpeed - this.vx) * accelK;
      this.vz += (dirZ * maxSpeed - this.vz) * accelK;

      const clamped = clampRVPlayerPosition(this.pose.x + this.vx * dt, this.pose.z + this.vz * dt);
      const actualSpeed = Math.hypot(clamped.x - this.pose.x, clamped.z - this.pose.z) / Math.max(dt, 0.001);
      this.pose.x = clamped.x;
      this.pose.z = clamped.z;
      this.pose.y += (RV_PLAYER_EYE_HEIGHT - this.pose.y) * (1 - Math.exp(-9 * dt));

      this.walkSpeedNorm = Math.min(1, actualSpeed / maxSpeed);
      if (this.walkSpeedNorm > 0.05) {
        this.bobPhase += dt * (6.5 + this.walkSpeedNorm * 3.8);
      }
    } else {
      this.walkSpeedNorm = 0;
    }

    const headBobY = Math.abs(Math.sin(this.bobPhase)) * 0.018 * this.walkSpeedNorm;
    camera.position.set(this.pose.x, this.pose.y + headBobY, this.pose.z);
    this.euler.set(this.pose.pitch, this.pose.yaw, 0, 'YXZ');
    camera.quaternion.setFromEuler(this.euler);

    return {
      walkSpeedNorm: this.walkSpeedNorm,
      bobPhase: this.bobPhase,
      cabPeekActive: this.cabPeekActive,
    };
  }
}
