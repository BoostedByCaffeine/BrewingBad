import * as THREE from 'three/webgpu';
import { disposeObject3D } from '../core/disposeUtils';
import { createBrushedSteelPBRMaterial } from '../core/ProceduralPBRFactory';

/**
 * Clickable silver RV Burner Flip-Phone mounted on the left edge of the serving window frame.
 * Vibrates and flashes crimson ("1 MINUTE") prior to the Salamancafe Twins Stage 4 ambush.
 */
export class BurnerPhone {
  public readonly group = new THREE.Group();
  private phoneBody = new THREE.Group();
  private screenMat: THREE.MeshStandardMaterial;
  private alertHalo: THREE.Mesh;
  private ringing = false;
  private basePos = new THREE.Vector3(1.13, 1.54, -0.84);

  constructor() {
    this.group.name = 'BurnerPhone';
    this.group.position.copy(this.basePos);
    this.group.rotation.y = -Math.PI / 2;

    const silverMat = createBrushedSteelPBRMaterial({ color: 0xbac3cc, roughness: 0.26, metalness: 0.85 });
    const darkPlastic = new THREE.MeshStandardMaterial({ color: 0x181c20, roughness: 0.62 });

    // Wall cradle clip mounted to the window mullion
    const cradle = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.095, 0.028), darkPlastic);
    cradle.position.set(0, -0.02, -0.015);
    this.group.add(cradle);

    // Lower keypad half
    const lowerHalf = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.095, 0.02), silverMat);
    lowerHalf.position.set(0, -0.03, 0);

    // Hinge barrel
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.068, 10), darkPlastic);
    hinge.rotation.z = Math.PI / 2;
    hinge.position.set(0, 0.022, 0.002);

    // Stubby rubber antenna
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.0055, 0.042, 8), darkPlastic);
    antenna.position.set(0.026, 0.125, -0.004);

    // Flipped-open upper screen half
    const upperHalf = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.092, 0.016), silverMat);
    upperHalf.position.set(0, 0.066, -0.008);
    upperHalf.rotation.x = 0.24;

    // High-contrast crisp CanvasTexture screen ("1 MINUTE")
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#0B1214';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(8, 12, 112, 24);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 14px Montserrat, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('UNKNOWN', 64, 29);
    ctx.fillStyle = '#FCA5A5';
    ctx.font = 'bold 26px Montserrat, sans-serif';
    ctx.fillText('1 MIN', 64, 82);
    ctx.font = 'bold 12px Montserrat, sans-serif';
    ctx.fillStyle = '#F8FAFC';
    ctx.fillText('PREP TWO CUPS', 64, 108);

    const screenTex = new THREE.CanvasTexture(canvas);
    screenTex.colorSpace = THREE.SRGBColorSpace;
    this.screenMat = new THREE.MeshStandardMaterial({
      map: screenTex,
      color: 0xffffff,
      emissive: 0x331111,
      emissiveMap: screenTex,
      emissiveIntensity: 0.25,
      roughness: 0.22,
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.056, 0.072), this.screenMat);
    screen.position.set(0, 0.066, 0.002);
    screen.rotation.x = 0.24;

    this.phoneBody.add(lowerHalf, hinge, antenna, upperHalf, screen);

    // Crimson pulsing alert ring around the burner phone when ringing
    this.alertHalo = new THREE.Mesh(
      new THREE.RingGeometry(0.078, 0.102, 24),
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 2.4,
        side: THREE.DoubleSide,
      })
    );
    this.alertHalo.position.set(0, 0.025, 0.015);
    this.alertHalo.visible = false;

    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.28, 0.16),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.set(0, 0.02, 0.02);

    this.group.add(this.phoneBody, this.alertHalo, hitBox);
  }

  setRinging(active: boolean): void {
    this.ringing = active;
    this.alertHalo.visible = active;
    if (!active) {
      this.phoneBody.position.set(0, 0, 0);
      this.phoneBody.rotation.z = 0;
      this.screenMat.emissiveIntensity = 0.25;
    }
  }

  isRinging(): boolean {
    return this.ringing;
  }

  setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  getWorldCenter(out: THREE.Vector3): THREE.Vector3 {
    return this.group.getWorldPosition(out);
  }

  update(_dt: number, elapsed: number): void {
    if (!this.ringing) return;
    // Rapid tactile flip-phone vibration + crimson strobe
    this.phoneBody.position.x = Math.sin(elapsed * 58) * 0.0085;
    this.phoneBody.rotation.z = Math.cos(elapsed * 46) * 0.09;
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 12);
    this.screenMat.emissiveIntensity = 1.2 + pulse * 1.8;
    const s = 1 + pulse * 0.18;
    this.alertHalo.scale.set(s, s, 1);
  }

  dispose(): void {
    disposeObject3D(this.group);
  }
}
