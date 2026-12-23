import * as THREE from 'three/webgpu';
import { disposeObject3D } from '../core/disposeUtils';
import { createLinoleumPBRMaterial, createWoodPBRMaterial } from '../core/ProceduralPBRFactory';

/**
 * Clickable recessed RV Floorboard Stash Hatch (x=0.72, y=0.506, z=-0.62) beneath the Pipette Rack.
 * Smooth 0.25s 90-degree hinge reveal when hiding/retrieving Blue Crysta-Syrup during DEA inspections.
 */
export class FloorboardStash {
  public readonly group = new THREE.Group();
  private lidPivot = new THREE.Group();
  private hiddenBottle: THREE.Group;
  private alertRing: THREE.Mesh;
  private stashed = false;
  private openAnim = 0; // 0 = closed, 1 = open flash
  private flashOpenTimer = 0;
  private urgentHighlight = false;

  constructor() {
    this.group.name = 'FloorboardStash';
    this.group.position.set(0.68, 0.508, -0.58);

    const linoleumMat = createLinoleumPBRMaterial();
    const trimWood = createWoodPBRMaterial({ baseHex: '#593B22', grainHex: '#331F0E', plankCount: 3, roughness: 0.78 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xcba142, roughness: 0.3, metalness: 0.86 });
    const cavityMat = new THREE.MeshStandardMaterial({ color: 0x0d1013, roughness: 0.92 });

    // Outer recessed frame flush with RV floor
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.016, 0.36), trimWood);
    frame.position.y = 0.004;
    frame.receiveShadow = true;

    // Dark recessed sub-floor compartment
    const cavity = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.012, 0.3), cavityMat);
    cavity.position.y = 0.008;

    // Stashed Blue Crysta-Syrup bottle resting inside cavity (visible during toggle flash or when stashed)
    this.hiddenBottle = new THREE.Group();
    const bottleMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00b8d4,
      emissiveIntensity: 1.4,
      roughness: 0.16,
    });
    const bottleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.16, 12), bottleMat);
    bottleBody.rotation.z = Math.PI / 2;
    bottleBody.position.set(0, 0.042, 0);
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.03, 10),
      new THREE.MeshStandardMaterial({ color: 0x1b2025, roughness: 0.5 })
    );
    cap.rotation.z = Math.PI / 2;
    cap.position.set(0.092, 0.042, 0);
    this.hiddenBottle.add(bottleBody, cap);
    this.hiddenBottle.visible = false;

    // Hinged linoleum floorboard hatch lid (pivots cleanly around rear edge -Z)
    this.lidPivot.position.set(0, 0.016, -0.15);
    const lidBoard = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.018, 0.3), linoleumMat);
    lidBoard.position.set(0, 0, 0.15);
    lidBoard.receiveShadow = true;

    // Brass recessed pull-ring & twin rear hinges
    const pullBase = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.006, 0.045), brassMat);
    pullBase.position.set(0, 0.011, 0.255);
    const pullRing = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.004, 8, 16), brassMat);
    pullRing.rotation.x = Math.PI / 2;
    pullRing.position.set(0, 0.015, 0.255);

    for (const hx of [-0.13, 0.13]) {
      const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.045, 8), brassMat);
      hinge.rotation.z = Math.PI / 2;
      hinge.position.set(hx, 0.009, 0.005);
      this.lidPivot.add(hinge);
    }

    this.lidPivot.add(lidBoard, pullBase, pullRing);

    // Urgent amber pulsing halo when ASAC Hank approaches while contraband is exposed
    this.alertRing = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.29, 28),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 2.0,
        side: THREE.DoubleSide,
      })
    );
    this.alertRing.rotation.x = -Math.PI / 2;
    this.alertRing.position.y = 0.02;
    this.alertRing.visible = false;

    // Generous click collider for effortless raycasting
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.22, 0.48),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.y = 0.08;

    this.group.add(frame, cavity, this.hiddenBottle, this.lidPivot, this.alertRing, hitBox);
  }

  setStashed(stashed: boolean, animateLift = true): void {
    this.stashed = stashed;
    this.hiddenBottle.visible = stashed;
    if (animateLift) {
      this.flashOpenTimer = 0.52;
    }
  }

  isStashed(): boolean {
    return this.stashed;
  }

  setUrgentHighlight(active: boolean): void {
    this.urgentHighlight = active;
    this.alertRing.visible = active;
  }

  getWorldCenter(out: THREE.Vector3): THREE.Vector3 {
    return this.group.getWorldPosition(out);
  }

  update(dt: number, elapsed: number): void {
    if (this.flashOpenTimer > 0) {
      this.flashOpenTimer = Math.max(0, this.flashOpenTimer - dt);
    }
    const targetOpen = this.flashOpenTimer > 0.14 ? 1 : 0;
    const speed = 1 / 0.25; // crisp 0.25s hinge swing
    if (this.openAnim < targetOpen) {
      this.openAnim = Math.min(targetOpen, this.openAnim + dt * speed);
    } else if (this.openAnim > targetOpen) {
      this.openAnim = Math.max(targetOpen, this.openAnim - dt * speed);
    }
    // Swing cleanly 90 degrees upward on X-axis hinge
    this.lidPivot.rotation.x = -this.openAnim * (Math.PI * 0.48);

    if (this.urgentHighlight) {
      const s = 1 + Math.sin(elapsed * 7.5) * 0.12;
      this.alertRing.scale.set(s, s, 1);
    }
  }

  dispose(): void {
    disposeObject3D(this.group);
  }
}
