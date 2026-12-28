import * as THREE from 'three/webgpu';
import type { BeanId } from '../types';
import { createContactShadowDisc, disposeObject3D } from '../core/disposeUtils';
import { createBrushedSteelPBRMaterial } from '../core/ProceduralPBRFactory';
import { createLabGlassMaterial } from '../core/TSLMaterialEnhancers';

interface HopperBeanRef {
  mesh: THREE.Mesh;
  baseY: number;
  ang: number;
  rad: number;
  phase: number;
}

export class GrinderStation {
  public readonly group = new THREE.Group();
  private hopperBeansMat: THREE.MeshStandardMaterial;
  private hopperBeans: HopperBeanRef[] = [];
  private glowRing: THREE.Mesh;
  private grindSpinTime = 0;
  private burrDisk: THREE.Mesh;
  private readonly baseX = -0.68;

  constructor() {
    this.group.position.set(this.baseX, 1.185, -1.32);

    const steelMat = createBrushedSteelPBRMaterial({ color: 0xc2cbd2, roughness: 0.26, metalness: 0.85 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc99c4a, roughness: 0.3, metalness: 0.86 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1c2024, roughness: 0.5, metalness: 0.48 });
    const glassMat = createLabGlassMaterial({
      tintHex: 0xeef8fc,
      edgeTintHex: 0xc2ebe6,
      baseOpacity: 0.22,
      fresnelOpacity: 0.72,
      roughness: 0.08,
    });

    // Cast-iron plinth + 4 rubber anti-vibration feet + drip catch tray
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.036, 0.28), darkMat);
    base.position.y = 0.022;
    const trayGrate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.01, 0.09), steelMat);
    trayGrate.position.set(0, 0.043, 0.085);
    this.group.add(base, trayGrate);

    for (const fx of [-0.1, 0.1]) {
      for (const fz of [-0.11, 0.11]) {
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.012, 8), darkMat);
        foot.position.set(fx, 0.006, fz);
        this.group.add(foot);
      }
    }

    // Tapered commercial burr grinder tower + knurled brass micrometric grind collar
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.104, 0.27, 22), steelMat);
    body.position.y = 0.172;
    body.castShadow = true;
    const brassCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.028, 24), brassMat);
    brassCollar.position.y = 0.312;
    const collarDial = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.024, 0.022), darkMat);
    collarDial.position.set(0.092, 0.312, 0.035);

    // Front switch plate + glowing emerald power indicator LED
    const switchPlate = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.05, 0.016), darkMat);
    switchPlate.position.set(0, 0.11, 0.098);
    const powerLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.007, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 2.0 })
    );
    powerLed.position.set(-0.02, 0.112, 0.107);
    const toggleBtn = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.026, 0.014), brassMat);
    toggleBtn.position.set(0.016, 0.112, 0.108);

    // Grounds chute + portafilter fork cradle
    const chute = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.075, 0.088), darkMat);
    chute.position.set(0, 0.22, 0.098);
    chute.rotation.x = 0.18;
    const fork = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.006, 6, 14, Math.PI), steelMat);
    fork.rotation.x = Math.PI / 2;
    fork.rotation.z = Math.PI;
    fork.position.set(0, 0.145, 0.125);

    // Clear conical bean hopper + rubber gasket + lid with top knob
    const hopperPts = [
      new THREE.Vector2(0.048, 0.0),
      new THREE.Vector2(0.056, 0.035),
      new THREE.Vector2(0.118, 0.175),
      new THREE.Vector2(0.118, 0.22),
    ];
    const hopper = new THREE.Mesh(new THREE.LatheGeometry(hopperPts, 22), glassMat);
    hopper.position.y = 0.324;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.121, 0.121, 0.018, 22), darkMat);
    lid.position.y = 0.55;
    const lidKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.022, 12), brassMat);
    lidKnob.position.y = 0.568;

    this.hopperBeansMat = new THREE.MeshStandardMaterial({
      color: 0x4b2c1a,
      roughness: 0.72,
      metalness: 0.06,
    });
    const beanMass = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.046, 0.13, 16), this.hopperBeansMat);
    beanMass.position.y = 0.415;

    // Individual sculpted coffee beans crowning the top of the hopper mass (agitated during grinding!)
    const singleBeanGeo = new THREE.SphereGeometry(0.014, 8, 6);
    singleBeanGeo.scale(1.3, 0.72, 0.85);
    for (let b = 0; b < 14; b++) {
      const ang = (b / 14) * Math.PI * 2;
      const rad = 0.024 + (b % 3) * 0.025;
      const baseY = 0.482 + (b % 2) * 0.008;
      const bean = new THREE.Mesh(singleBeanGeo, this.hopperBeansMat);
      bean.position.set(Math.cos(ang) * rad, baseY, Math.sin(ang) * rad);
      bean.rotation.set(0.2 * b, ang, 0.3);
      this.group.add(bean);
      this.hopperBeans.push({ mesh: bean, baseY, ang, rad, phase: b * 0.91 });
    }

    this.burrDisk = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.016, 10), steelMat);
    this.burrDisk.position.y = 0.34;

    // Grounding contact shadow disc for LOW/MEDIUM when screen-space GTAO is disabled
    const contactShadow = createContactShadowDisc(0.2, 0.34);
    contactShadow.position.y = 0.004;
    contactShadow.userData.lowMediumContactShadow = true;
    this.group.add(contactShadow);

    // Tutorial / hover glow ring (restrained per 30% bloom subtlety rule)
    this.glowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.145, 0.19, 24),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.15,
        side: THREE.DoubleSide,
      })
    );
    this.glowRing.rotation.x = -Math.PI / 2;
    this.glowRing.position.y = 0.008;
    this.glowRing.visible = false;

    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.62, 0.38),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.y = 0.3;

    this.group.add(
      body,
      brassCollar,
      collarDial,
      switchPlate,
      powerLed,
      toggleBtn,
      chute,
      fork,
      hopper,
      lid,
      lidKnob,
      beanMass,
      this.burrDisk,
      this.glowRing,
      hitBox
    );
  }

  setBeanTier(bean: BeanId): void {
    if (bean === 'bulk_roast') this.hopperBeansMat.color.setHex(0x523420);
    else if (bean === 'cartel_reserve') this.hopperBeansMat.color.setHex(0x2d180e);
    else this.hopperBeansMat.color.setHex(0x1f3a2e);
  }

  triggerGrindPulse(): void {
    this.grindSpinTime = 0.55;
  }

  setHighlight(active: boolean): void {
    this.glowRing.visible = active;
  }

  update(dt: number, elapsed: number): void {
    if (this.grindSpinTime > 0) {
      this.grindSpinTime = Math.max(0, this.grindSpinTime - dt);
      const intensity = Math.min(1, this.grindSpinTime / 0.25);
      this.burrDisk.rotation.y += dt * 28;
      this.group.position.x = this.baseX + Math.sin(elapsed * 72) * 0.004 * intensity;

      // Hopping & swirling hopper beans pulled toward the center burrs
      for (let i = 0; i < this.hopperBeans.length; i++) {
        const b = this.hopperBeans[i];
        const swirlAng = b.ang + elapsed * 7.5;
        const hop = Math.abs(Math.sin(elapsed * 26 + b.phase)) * 0.024 * intensity;
        const pullRad = b.rad * (1 - 0.22 * intensity);
        b.mesh.position.set(Math.cos(swirlAng) * pullRad, b.baseY + hop, Math.sin(swirlAng) * pullRad);
        b.mesh.rotation.x += dt * 9.5;
        b.mesh.rotation.z += dt * 6.2;
      }
    } else {
      this.group.position.x = this.baseX;
      for (let i = 0; i < this.hopperBeans.length; i++) {
        const b = this.hopperBeans[i];
        b.mesh.position.y += (b.baseY - b.mesh.position.y) * (1 - Math.exp(-12 * dt));
      }
    }

    if (this.glowRing.visible) {
      const s = 1 + Math.sin(elapsed * 5) * 0.12;
      this.glowRing.scale.set(s, s, 1);
    }
  }

  dispose(): void {
    disposeObject3D(this.group);
  }
}
