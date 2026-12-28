import * as THREE from 'three/webgpu';
import { color, float, mix, oscSine, positionLocal, select, time, uniform, vec3 } from 'three/tsl';
import { createContactShadowDisc, disposeObject3D } from '../core/disposeUtils';
import { createBrushedSteelPBRMaterial } from '../core/ProceduralPBRFactory';
import { createLabGlassMaterial } from '../core/TSLMaterialEnhancers';
import { LiquidSloshSolver2D, SpringDamper1D } from '../core/MicroPhysics';

function createDialFaceTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#F6EFE0';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#3B3026';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.stroke();

  // Sweet-spot green arc (92-96C) & Danger red arc (>100C)
  ctx.lineWidth = 18;
  ctx.strokeStyle = '#10B981';
  ctx.beginPath();
  ctx.arc(128, 128, 92, -Math.PI * 0.25, Math.PI * 0.05);
  ctx.stroke();

  ctx.strokeStyle = '#EF4444';
  ctx.beginPath();
  ctx.arc(128, 128, 92, Math.PI * 0.08, Math.PI * 0.35);
  ctx.stroke();

  for (let i = 0; i <= 16; i++) {
    const ang = -Math.PI * 1.15 + (i / 16) * Math.PI * 1.5;
    const major = i % 4 === 0;
    ctx.strokeStyle = '#1F2428';
    ctx.lineWidth = major ? 5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(ang) * (major ? 74 : 84), 128 + Math.sin(ang) * (major ? 74 : 84));
    ctx.lineTo(128 + Math.cos(ang) * 106, 128 + Math.sin(ang) * 106);
    ctx.stroke();
  }

  ctx.fillStyle = '#1E2326';
  ctx.font = 'bold 26px Montserrat, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('°C', 128, 186);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class BunsenBoiler {
  public readonly group = new THREE.Group();
  public readonly purgeValveGroup = new THREE.Group();
  private flameOuter: THREE.Mesh;
  private flameInner: THREE.Mesh;
  private flameLight: THREE.PointLight;
  private gauzeMat: THREE.MeshStandardMaterial;
  private gasValveWheel: THREE.Mesh;
  private purgeLeverPivot = new THREE.Group();
  private liquidMesh: THREE.Mesh;
  private needlePivot: THREE.Group;
  private pourArcMesh: THREE.Mesh;
  private pourArcMat: THREE.MeshStandardMaterial;
  private glowRing: THREE.Mesh;
  private flameIntensity = uniform(0.15);
  private boilLevel = uniform(0.0);
  private sloshTiltX = uniform(0.0);
  private sloshTiltZ = uniform(0.0);
  private readonly slosh = new LiquidSloshSolver2D(42, 4.4, 0.22);
  private readonly needleSpring = new SpringDamper1D(64, 7.5, 2.5);
  private readonly purgeLeverSpring = new SpringDamper1D(120, 10.5, 0.9);
  private active = false;
  private tempC = 72;
  private pourTimer = 0;
  private flaskFillLevel = 1.0;
  private purgeSteamTimer = 0;
  private valveAngle = 0;
  private practicalLightEnabled = true;
  private readonly cyanColor = new THREE.Color(0x38bdf8);
  private readonly amberColor = new THREE.Color(0xf59e0b);

  constructor() {
    this.group.name = 'BunsenBoiler';
    // Centered cleanly with wide clearance from Grinder (-0.84) and Milk Steamer (+0.30)
    this.group.position.set(-0.26, 1.188, -1.34);

    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc89a48, roughness: 0.26, metalness: 0.88 });
    const copperMat = new THREE.MeshStandardMaterial({ color: 0xc26a3c, roughness: 0.28, metalness: 0.88 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.54, metalness: 0.72 });
    const steelMat = createBrushedSteelPBRMaterial({ color: 0xcbd2d8, roughness: 0.24, metalness: 0.88 });
    const rubberMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.9 });
    const glassMat = createLabGlassMaterial({
      tintHex: 0xeaf9ff,
      edgeTintHex: 0xb2eee4,
      baseOpacity: 0.18,
      fresnelOpacity: 0.76,
      roughness: 0.05,
    });

    // Heavy cast-iron retort baseplate + vertical clamp rod + brass bosshead + rubber-tipped neck clamp
    const retortBase = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.022, 0.24), ironMat);
    retortBase.position.set(-0.02, 0.011, -0.02);
    const clampRod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.56, 10), steelMat);
    clampRod.position.set(-0.125, 0.29, -0.09);
    const bossHead = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 0.038), brassMat);
    bossHead.position.set(-0.125, 0.44, -0.09);
    const clampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.15, 8), steelMat);
    clampArm.rotation.z = Math.PI / 2;
    clampArm.rotation.y = -0.58;
    clampArm.position.set(-0.065, 0.44, -0.045);
    const neckClamp = new THREE.Mesh(new THREE.TorusGeometry(0.041, 0.007, 8, 18, Math.PI * 1.65), rubberMat);
    neckClamp.rotation.x = Math.PI / 2;
    neckClamp.position.set(0, 0.44, 0);
    this.group.add(retortBase, clampRod, bossHead, clampArm, neckClamp);

    // Brass tripod stand + heat-glowing ceramic wire gauze mat
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.011, 10, 24), brassMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.195;
    this.gauzeMat = new THREE.MeshStandardMaterial({
      color: 0xb9b4a8,
      emissive: 0xd9480f,
      emissiveIntensity: 0,
      roughness: 0.85,
      metalness: 0.2,
    });
    const gauze = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.094, 0.006, 18), this.gauzeMat);
    gauze.position.y = 0.2;
    this.group.add(ring, gauze);

    const legGeo = new THREE.CylinderGeometry(0.0085, 0.011, 0.21, 8);
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2 + 0.4;
      const leg = new THREE.Mesh(legGeo, brassMat);
      leg.position.set(Math.cos(ang) * 0.098, 0.105, Math.sin(ang) * 0.098);
      leg.rotation.z = Math.cos(ang) * 0.14;
      leg.rotation.x = -Math.sin(ang) * 0.14;
      this.group.add(leg);
    }

    // Bunsen nozzle base + air-intake collar + rotating knurled brass gas needle valve + braided hose
    const burnerBase = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.062, 0.026, 16), brassMat);
    burnerBase.position.y = 0.032;
    const burnerTube = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.115, 12), brassMat);
    burnerTube.position.y = 0.09;
    const airCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.024, 14), ironMat);
    airCollar.position.y = 0.056;
    this.gasValveWheel = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0045, 6, 12), brassMat);
    this.gasValveWheel.position.set(0.056, 0.044, 0.032);
    this.gasValveWheel.rotation.y = Math.PI / 2;

    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.04, 0.036, -0.02),
      new THREE.Vector3(-0.1, 0.03, -0.08),
      new THREE.Vector3(-0.14, 0.018, -0.15),
    ]);
    const gasHose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 12, 0.007, 8, false), rubberMat);
    this.group.add(burnerBase, burnerTube, airCollar, this.gasValveWheel, gasHose);

    // TSL Dual-Cone Animated Bunsen Flame (Inner Cyan #00E5FF + Outer Amber #F59E0B -> 2-MRT Selective Bloom)
    const outerFlameMat = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false });
    const flicker = oscSine(time.mul(16.0).add(positionLocal.y.mul(22.0))).mul(0.22).add(0.85);
    const flameGrad = mix(color(0x00e5ff), color(0xf59e0b), positionLocal.y.mul(8.0).clamp(0, 1));
    outerFlameMat.colorNode = flameGrad;
    outerFlameMat.emissiveNode = flameGrad.mul(this.flameIntensity).mul(flicker).mul(2.8);
    outerFlameMat.opacityNode = float(0.82);

    this.flameOuter = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.11, 14), outerFlameMat);
    this.flameOuter.position.y = 0.172;

    const innerFlameMat = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false });
    innerFlameMat.colorNode = color(0x00e5ff);
    innerFlameMat.emissiveNode = color(0x00e5ff).mul(this.flameIntensity).mul(3.6);
    innerFlameMat.opacityNode = float(0.9);
    this.flameInner = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.065, 12), innerFlameMat);
    this.flameInner.position.y = 0.158;

    this.flameLight = new THREE.PointLight(0x38bdf8, 0.06, 2.2, 2.0);
    this.flameLight.position.set(0, 0.21, 0.04);
    this.group.add(this.flameOuter, this.flameInner, this.flameLight);

    // Borosilicate Erlenmeyer Flask via LatheGeometry + rubber stopper + graduated rings
    const flaskPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.094, 0.0),
      new THREE.Vector2(0.101, 0.025),
      new THREE.Vector2(0.036, 0.21),
      new THREE.Vector2(0.036, 0.285),
      new THREE.Vector2(0.045, 0.3),
    ];
    const flask = new THREE.Mesh(new THREE.LatheGeometry(flaskPts, 24), glassMat);
    flask.position.y = 0.205;
    const stopper = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.031, 0.036, 14), rubberMat);
    stopper.position.y = 0.502;
    this.group.add(flask, stopper);

    // TSL Boiling Coffee/Lab Liquid inside Flask with 2D Meniscus Slosh + Convection Ripple
    const liquidMat = new THREE.MeshStandardNodeMaterial();
    const boilRipple = oscSine(time.mul(10.0).add(positionLocal.x.mul(35.0))).mul(0.008).mul(this.boilLevel);
    const sloshOffset = positionLocal.x.mul(this.sloshTiltX).add(positionLocal.z.mul(this.sloshTiltZ));
    const yRipple = select(positionLocal.y.greaterThan(0.02), boilRipple.add(sloshOffset), float(0.0));
    liquidMat.positionNode = positionLocal.add(vec3(0.0, yRipple, 0.0));
    liquidMat.colorNode = mix(color(0x3a2012), color(0x703b1c), this.boilLevel);
    liquidMat.emissiveNode = mix(color(0x000000), color(0xf59e0b), this.boilLevel.mul(0.45));
    liquidMat.roughnessNode = float(0.2);

    this.liquidMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.088, 0.112, 18), liquidMat);
    this.liquidMesh.position.y = 0.265;
    this.group.add(this.liquidMesh);

    // Sculpted Helical Copper Condenser Coil + Compression Collar (contained cleanly inside X <= +0.19)
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.515, 0),
      new THREE.Vector3(0.045, 0.585, 0.015),
      new THREE.Vector3(0.125, 0.56, 0.03),
      new THREE.Vector3(0.175, 0.455, 0.045),
      new THREE.Vector3(0.185, 0.345, 0.065),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.01, 10, false), copperMat);
    const fitting = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.022, 8), brassMat);
    fitting.position.set(0, 0.525, 0);
    // Glass condenser jacket around copper coil
    const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.11, 12), glassMat);
    jacket.position.set(0.165, 0.45, 0.045);
    jacket.rotation.z = 0.24;
    this.group.add(tube, fitting, jacket);

    // Parabolic hot espresso extraction pour arc (visible when completing a boil)
    const pourCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.185, 0.34, 0.065),
      new THREE.Vector3(0.2, 0.22, 0.08),
      new THREE.Vector3(0.185, 0.08, 0.095),
    ]);
    this.pourArcMat = new THREE.MeshStandardMaterial({
      color: 0x3b1e0e,
      emissive: 0x451a03,
      emissiveIntensity: 0.4,
      roughness: 0.14,
      transparent: true,
      opacity: 0.92,
    });
    this.pourArcMesh = new THREE.Mesh(new THREE.TubeGeometry(pourCurve, 14, 0.0055, 8, false), this.pourArcMat);
    this.pourArcMesh.visible = false;
    this.group.add(this.pourArcMesh);

    // High-Res Analog Brass Temperature Dial Gauge + Glass Lens Cover
    const gaugeHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.026, 22), brassMat);
    gaugeHousing.rotation.x = Math.PI / 2;
    gaugeHousing.position.set(0.138, 0.34, 0.085);
    const dialTex = createDialFaceTexture();
    const dialFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.045, 22),
      new THREE.MeshStandardMaterial({ map: dialTex, color: 0xffffff, roughness: 0.45 })
    );
    dialFace.position.set(0.138, 0.34, 0.099);
    const dialLens = new THREE.Mesh(new THREE.CircleGeometry(0.046, 22), glassMat);
    dialLens.position.set(0.138, 0.34, 0.104);

    this.needlePivot = new THREE.Group();
    this.needlePivot.position.set(0.138, 0.34, 0.101);
    const needle = new THREE.Mesh(
      new THREE.BoxGeometry(0.0045, 0.036, 0.003),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.9 })
    );
    needle.position.y = 0.014;
    const needleCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.006, 10), brassMat);
    needleCap.rotation.x = Math.PI / 2;
    this.needlePivot.add(needle, needleCap);
    this.group.add(gaugeHousing, dialFace, dialLens, this.needlePivot);

    const contactShadow = createContactShadowDisc(0.19, 0.28);
    contactShadow.position.set(-0.01, 0.003, -0.02);
    contactShadow.userData.lowMediumContactShadow = true;
    this.group.add(contactShadow);

    this.glowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.14, 0.18, 24),
      new THREE.MeshStandardMaterial({
        color: 0x00e5ff,
        emissive: 0x00e5ff,
        emissiveIntensity: 1.15,
        side: THREE.DoubleSide,
      })
    );
    this.glowRing.rotation.x = -Math.PI / 2;
    this.glowRing.position.y = 0.007;
    this.glowRing.visible = false;
    this.group.add(this.glowRing);

    // Interactive Brass Pressure Relief / Calibration Bleed Valve (left retort post, clear of main hitBox)
    this.purgeValveGroup.name = 'BunsenPurgeValve';
    this.purgeValveGroup.position.set(-0.152, 0.34, -0.06);
    const valveBody = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.042, 12), brassMat);
    valveBody.rotation.z = Math.PI / 2;
    const valveNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.011, 0.032, 10), copperMat);
    valveNozzle.position.set(-0.024, 0.014, 0);
    valveNozzle.rotation.z = 0.55;
    this.purgeLeverPivot.position.set(0, 0.022, 0);
    const leverStem = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.044, 8), brassMat);
    leverStem.position.y = 0.018;
    const leverTab = new THREE.Mesh(
      new THREE.BoxGeometry(0.034, 0.01, 0.014),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42 })
    );
    leverTab.position.set(-0.012, 0.038, 0);
    this.purgeLeverPivot.add(leverStem, leverTab);
    const purgeHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.13, 0.11),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    purgeHit.position.set(-0.01, 0.02, 0);
    this.purgeValveGroup.add(valveBody, valveNozzle, this.purgeLeverPivot, purgeHit);
    this.group.add(this.purgeValveGroup);

    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.62, 0.38),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.set(0.05, 0.3, 0);
    this.group.add(hitBox);
  }

  setPracticalLightEnabled(enabled: boolean): void {
    this.practicalLightEnabled = enabled;
    if (!enabled) {
      this.flameLight.intensity = 0;
    }
  }

  applySloshImpulse(ix: number, iz: number): void {
    this.slosh.impulse(ix, iz);
  }

  triggerPourArc(): void {
    this.pourTimer = 0.78;
    this.slosh.impulse(0.6, 0.35);
  }

  triggerPressurePurge(): void {
    this.purgeSteamTimer = 0.55;
    this.purgeLeverSpring.impulse(-8.5);
    this.needleSpring.impulse(6.8);
    this.slosh.impulse(-0.55, 0.42);
  }

  setState(active: boolean, tempC: number): void {
    if (active && !this.active) {
      this.slosh.impulse(0.35, -0.25);
    }
    this.active = active;
    this.tempC = tempC;
  }

  setHighlight(active: boolean): void {
    this.glowRing.visible = active;
  }

  update(dt: number, elapsed: number): void {
    this.flameIntensity.value = this.active ? 1.0 : 0.16;
    const normTemp = Math.max(0, Math.min(1, (this.tempC - 70) / 36));
    const boilAmt = this.active ? normTemp : 0.05;
    this.boilLevel.value = boilAmt;

    // Smoothly turn brass gas needle valve & glow ceramic heating gauze
    const targetValve = this.active ? 1.45 : 0;
    this.valveAngle += (targetValve - this.valveAngle) * (1 - Math.exp(-10 * dt));
    this.gasValveWheel.rotation.x = this.valveAngle;
    this.gauzeMat.emissiveIntensity = this.active ? 0.35 + normTemp * 1.4 : Math.max(0, this.gauzeMat.emissiveIntensity - dt * 1.2);

    // Pressure relief valve spring animation
    if (this.purgeSteamTimer > 0) {
      this.purgeSteamTimer = Math.max(0, this.purgeSteamTimer - dt);
    }
    const purgeTarget = this.purgeSteamTimer > 0.2 ? -0.68 : 0;
    this.purgeLeverPivot.rotation.z = this.purgeLeverSpring.step(dt, purgeTarget);

    this.slosh.step(dt, this.active ? 0.35 + normTemp * 0.95 : 0.04, elapsed);
    this.sloshTiltX.value = this.slosh.tiltX;
    this.sloshTiltZ.value = this.slosh.tiltZ;

    const flameScale = this.active ? 1.0 + Math.sin(elapsed * 24) * 0.12 : 0.42;
    this.flameOuter.scale.set(1, flameScale, 1);
    this.flameInner.scale.set(1, flameScale * 0.92, 1);

    // Animated parabolic coffee extraction stream + synced source flask volume depletion!
    const pouring = this.pourTimer > 0;
    if (pouring) {
      this.pourTimer = Math.max(0, this.pourTimer - dt);
      this.pourArcMesh.visible = true;
      const pAlpha = Math.min(1, this.pourTimer / 0.22);
      this.pourArcMat.opacity = 0.92 * pAlpha;
      const wobble = 1 + Math.sin(elapsed * 42) * 0.14;
      this.pourArcMesh.scale.set(wobble, 1, wobble);
    } else {
      this.pourArcMesh.visible = false;
    }

    const targetFill = pouring ? 0.28 : 1.0;
    const fillRate = pouring ? 3.6 : 1.8;
    this.flaskFillLevel += (targetFill - this.flaskFillLevel) * (1 - Math.exp(-fillRate * dt));
    const fy = Math.max(0.24, this.flaskFillLevel);
    this.liquidMesh.scale.set(1 + (1 - fy) * 0.12, fy, 1 + (1 - fy) * 0.12);
    this.liquidMesh.position.y = 0.209 + 0.056 * fy;

    if (this.practicalLightEnabled) {
      if (this.active) {
        const flick = 0.5 + 0.3 * Math.sin(elapsed * 21.0) + 0.2 * Math.sin(elapsed * 43.0);
        this.flameLight.intensity = 1.05 + flick * 0.38;
        this.flameLight.color.copy(this.cyanColor).lerp(this.amberColor, 0.25 + flick * 0.48);
      } else {
        this.flameLight.intensity = 0.05 + Math.sin(elapsed * 8.0) * 0.015;
        this.flameLight.color.copy(this.cyanColor);
      }
    } else {
      this.flameLight.intensity = 0;
    }

    // Damped spring physics on the analog temperature dial needle
    const targetNeedle = 1.9 - normTemp * 3.8;
    this.needlePivot.rotation.z = this.needleSpring.step(dt, targetNeedle);

    if (this.glowRing.visible) {
      const s = 1 + Math.sin(elapsed * 5.2) * 0.12;
      this.glowRing.scale.set(s, s, 1);
    }
  }

  dispose(): void {
    disposeObject3D(this.group);
  }
}
