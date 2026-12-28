import * as THREE from 'three/webgpu';
import type { BeanId } from '../types';
import { createContactShadowDisc, disposeObject3D } from '../core/disposeUtils';
import { createBrushedSteelPBRMaterial } from '../core/ProceduralPBRFactory';
import { createLabGlassMaterial } from '../core/TSLMaterialEnhancers';
import { SpringDamper1D } from '../core/MicroPhysics';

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
  private doserLeverPivot = new THREE.Group();
  private groundsStream: THREE.Mesh;
  private portafilterGroup = new THREE.Group();
  private readonly leverSpring = new SpringDamper1D(110, 10, 0.8);
  private readonly recoilSpring = new SpringDamper1D(180, 14, 0.03);
  private readonly baseX = -0.84;
  private readonly baseZ = -1.34;

  constructor() {
    this.group.name = 'GrinderStation';
    this.group.position.set(this.baseX, 1.188, this.baseZ);

    const steelMat = createBrushedSteelPBRMaterial({ color: 0xc2cbd2, roughness: 0.24, metalness: 0.86 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc89a48, roughness: 0.28, metalness: 0.88 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1b2025, roughness: 0.48, metalness: 0.52 });
    const walnutMat = new THREE.MeshStandardMaterial({ color: 0x4b2c18, roughness: 0.65, metalness: 0.06 });
    const groundsMat = new THREE.MeshStandardMaterial({
      color: 0x3b2010,
      roughness: 0.92,
      transparent: true,
      opacity: 0.9,
    });
    const glassMat = createLabGlassMaterial({
      tintHex: 0xeef8fc,
      edgeTintHex: 0xc2ebe6,
      baseOpacity: 0.2,
      fresnelOpacity: 0.72,
      roughness: 0.08,
    });

    // Heavy stepped cast-iron plinth + 4 anti-vibration rubber feet + recessed stainless drip tray
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.034, 0.25), darkMat);
    base.position.y = 0.022;
    const baseBevel = new THREE.Mesh(new THREE.BoxGeometry(0.215, 0.012, 0.225), brassMat);
    baseBevel.position.y = 0.042;
    const trayGrate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.008, 0.085), steelMat);
    trayGrate.position.set(0, 0.05, 0.072);
    this.group.add(base, baseBevel, trayGrate);

    for (const fx of [-0.092, 0.092]) {
      for (const fz of [-0.1, 0.1]) {
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.012, 8), darkMat);
        foot.position.set(fx, 0.006, fz);
        this.group.add(foot);
      }
    }

    // Lathe-sculpted commercial burr tower + fluted brass micrometer collar
    const towerPts = [
      new THREE.Vector2(0.098, 0.044),
      new THREE.Vector2(0.096, 0.11),
      new THREE.Vector2(0.086, 0.2),
      new THREE.Vector2(0.09, 0.28),
      new THREE.Vector2(0.082, 0.305),
    ];
    const body = new THREE.Mesh(new THREE.LatheGeometry(towerPts, 24), steelMat);
    body.castShadow = true;

    const brassCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.094, 0.028, 24), brassMat);
    brassCollar.position.y = 0.312;
    const collarDial = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.026, 0.024), darkMat);
    collarDial.position.set(0.09, 0.312, 0.032);

    // Front switch plate + glowing emerald power indicator LED + brass toggle
    const switchPlate = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.048, 0.016), darkMat);
    switchPlate.position.set(0, 0.105, 0.094);
    const powerLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.0065, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 1.9 })
    );
    powerLed.position.set(-0.018, 0.108, 0.104);
    const toggleBtn = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.024, 0.014), brassMat);
    toggleBtn.position.set(0.016, 0.108, 0.104);

    // Sculpted doser chamber + angled grounds chute + spring-loaded side doser lever
    const doserDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.042, 0.095, 18), darkMat);
    doserDrum.position.set(0, 0.22, 0.096);
    const doserCap = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.014, 18), brassMat);
    doserCap.position.set(0, 0.272, 0.096);

    this.doserLeverPivot.position.set(0.048, 0.215, 0.098);
    const leverArm = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0065, 0.088, 8), steelMat);
    leverArm.rotation.z = -Math.PI / 2;
    leverArm.position.set(0.042, 0, 0);
    const leverKnob = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), walnutMat);
    leverKnob.position.set(0.088, 0, 0);
    this.doserLeverPivot.add(leverArm, leverKnob);

    // Portafilter fork cradle + seated chrome portafilter basket
    const fork = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0055, 6, 14, Math.PI), steelMat);
    fork.rotation.x = Math.PI / 2;
    fork.rotation.z = Math.PI;
    fork.position.set(0, 0.145, 0.108);

    this.portafilterGroup.position.set(0, 0.132, 0.108);
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.034, 16), steelMat);
    const pfHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.013, 0.078, 10), walnutMat);
    pfHandle.rotation.x = Math.PI / 2;
    pfHandle.position.set(0, -0.004, 0.062);
    const groundsMound = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.018, 12), groundsMat);
    groundsMound.position.y = 0.02;
    this.portafilterGroup.add(basket, pfHandle, groundsMound);

    // Falling coffee grounds stream (visible during active grind pulse)
    this.groundsStream = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.018, 0.075, 10), groundsMat);
    this.groundsStream.position.set(0, 0.165, 0.102);
    this.groundsStream.visible = false;

    // Clear conical bean hopper + brass rim + lid with walnut knob
    const hopperPts = [
      new THREE.Vector2(0.046, 0.0),
      new THREE.Vector2(0.056, 0.038),
      new THREE.Vector2(0.114, 0.172),
      new THREE.Vector2(0.114, 0.215),
    ];
    const hopper = new THREE.Mesh(new THREE.LatheGeometry(hopperPts, 24), glassMat);
    hopper.position.y = 0.324;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.016, 24), darkMat);
    lid.position.y = 0.546;
    const lidKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.022, 12), brassMat);
    lidKnob.position.y = 0.564;

    this.hopperBeansMat = new THREE.MeshStandardMaterial({
      color: 0x4b2c1a,
      roughness: 0.72,
      metalness: 0.06,
    });
    const beanMass = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.045, 0.128, 16), this.hopperBeansMat);
    beanMass.position.y = 0.415;

    // Individual sculpted coffee beans crowning the hopper mass (swirl + hop on grind)
    const singleBeanGeo = new THREE.SphereGeometry(0.013, 8, 6);
    singleBeanGeo.scale(1.3, 0.72, 0.85);
    for (let b = 0; b < 14; b++) {
      const ang = (b / 14) * Math.PI * 2;
      const rad = 0.022 + (b % 3) * 0.024;
      const baseY = 0.48 + (b % 2) * 0.008;
      const bean = new THREE.Mesh(singleBeanGeo, this.hopperBeansMat);
      bean.position.set(Math.cos(ang) * rad, baseY, Math.sin(ang) * rad);
      bean.rotation.set(0.2 * b, ang, 0.3);
      this.group.add(bean);
      this.hopperBeans.push({ mesh: bean, baseY, ang, rad, phase: b * 0.91 });
    }

    this.burrDisk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.016, 10), steelMat);
    this.burrDisk.position.y = 0.34;

    const contactShadow = createContactShadowDisc(0.18, 0.28);
    contactShadow.position.y = 0.003;
    contactShadow.userData.lowMediumContactShadow = true;
    this.group.add(contactShadow);

    this.glowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.14, 0.18, 24),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.15,
        side: THREE.DoubleSide,
      })
    );
    this.glowRing.rotation.x = -Math.PI / 2;
    this.glowRing.position.y = 0.007;
    this.glowRing.visible = false;

    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.6, 0.34),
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
      doserDrum,
      doserCap,
      this.doserLeverPivot,
      fork,
      this.portafilterGroup,
      this.groundsStream,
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
    this.grindSpinTime = 0.65;
    this.leverSpring.impulse(-8.5);
    this.recoilSpring.impulse(0.24);
  }

  setHighlight(active: boolean): void {
    this.glowRing.visible = active;
  }

  update(dt: number, elapsed: number): void {
    const leverAngle = this.leverSpring.step(dt, 0);
    this.doserLeverPivot.rotation.y = leverAngle;
    const recoilY = this.recoilSpring.step(dt, 0);

    if (this.grindSpinTime > 0) {
      this.grindSpinTime = Math.max(0, this.grindSpinTime - dt);
      const intensity = Math.min(1, this.grindSpinTime / 0.25);
      this.burrDisk.rotation.y += dt * 32;
      this.group.position.x = this.baseX + Math.sin(elapsed * 78) * 0.0038 * intensity;
      this.group.position.z = this.baseZ + Math.cos(elapsed * 64) * 0.0024 * intensity;
      this.portafilterGroup.position.y = 0.132 + Math.sin(elapsed * 52) * 0.0025 * intensity - recoilY * 0.25;
      this.groundsStream.visible = intensity > 0.18;
      this.groundsStream.scale.set(0.8 + intensity * 0.35, 1, 0.8 + intensity * 0.35);

      for (let i = 0; i < this.hopperBeans.length; i++) {
        const b = this.hopperBeans[i];
        const swirlAng = b.ang + elapsed * 8.2;
        const hop = Math.abs(Math.sin(elapsed * 28 + b.phase)) * 0.026 * intensity;
        const pullRad = b.rad * (1 - 0.24 * intensity);
        b.mesh.position.set(Math.cos(swirlAng) * pullRad, b.baseY + hop, Math.sin(swirlAng) * pullRad);
        b.mesh.rotation.x += dt * 10.5;
        b.mesh.rotation.z += dt * 6.8;
      }
    } else {
      this.group.position.x = this.baseX;
      this.group.position.z = this.baseZ;
      this.portafilterGroup.position.y = 0.132 - recoilY * 0.25;
      this.groundsStream.visible = false;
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
