import * as THREE from 'three/webgpu';
import { color, float, mix, oscSine, positionLocal, select, time, uniform, vec3 } from 'three/tsl';
import { createContactShadowDisc, disposeObject3D } from '../core/disposeUtils';
import { createBrushedSteelPBRMaterial } from '../core/ProceduralPBRFactory';
import { createLabGlassMaterial } from '../core/TSLMaterialEnhancers';
import { LiquidSloshSolver2D } from '../core/MicroPhysics';

function createDialFaceTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#F6EFE0';
  ctx.fillRect(0, 0, 256, 256);

  // Outer bezel ring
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

  // Crisp graduation ticks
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
  private flameOuter: THREE.Mesh;
  private flameInner: THREE.Mesh;
  private flameLight: THREE.PointLight;
  private liquidMesh: THREE.Mesh;
  private needlePivot: THREE.Group;
  private glowRing: THREE.Mesh;
  private flameIntensity = uniform(0.15);
  private boilLevel = uniform(0.0);
  private sloshTiltX = uniform(0.0);
  private sloshTiltZ = uniform(0.0);
  private readonly slosh = new LiquidSloshSolver2D(42, 4.4, 0.22);
  private active = false;
  private tempC = 72;
  private practicalLightEnabled = true;
  private readonly cyanColor = new THREE.Color(0x38bdf8);
  private readonly amberColor = new THREE.Color(0xf59e0b);

  constructor() {
    this.group.position.set(-0.2, 1.185, -1.32);

    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc89a48, roughness: 0.28, metalness: 0.88 });
    const copperMat = new THREE.MeshStandardMaterial({ color: 0xbf683c, roughness: 0.3, metalness: 0.86 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.56, metalness: 0.72 });
    const steelMat = createBrushedSteelPBRMaterial({ color: 0xcbd2d8, roughness: 0.24, metalness: 0.88 });
    const rubberMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.9 });
    const glassMat = createLabGlassMaterial({
      tintHex: 0xeaf9ff,
      edgeTintHex: 0xb2eee4,
      baseOpacity: 0.18,
      fresnelOpacity: 0.76,
      roughness: 0.05,
      transmissionOnUltra: true,
      thickness: 0.05,
    });

    // Heavy cast-iron retort baseplate + vertical clamp rod + rubber-tipped neck clamp
    const retortBase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.022, 0.24), ironMat);
    retortBase.position.set(-0.04, 0.011, -0.02);
    const clampRod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.54, 10), steelMat);
    clampRod.position.set(-0.14, 0.28, -0.09);
    const bossHead = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 0.038), brassMat);
    bossHead.position.set(-0.14, 0.44, -0.09);
    const clampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 8), steelMat);
    clampArm.rotation.z = Math.PI / 2;
    clampArm.rotation.y = -0.55;
    clampArm.position.set(-0.075, 0.44, -0.048);
    const neckClamp = new THREE.Mesh(new THREE.TorusGeometry(0.041, 0.007, 8, 18, Math.PI * 1.65), rubberMat);
    neckClamp.rotation.x = Math.PI / 2;
    neckClamp.position.set(0, 0.44, 0);
    this.group.add(retortBase, clampRod, bossHead, clampArm, neckClamp);

    // Brass tripod stand + ceramic wire gauze heating mat
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.102, 0.011, 10, 24), brassMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.195;
    const gauze = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.095, 0.006, 18),
      new THREE.MeshStandardMaterial({ color: 0xb9b4a8, roughness: 0.85, metalness: 0.2 })
    );
    gauze.position.y = 0.2;
    this.group.add(ring, gauze);

    const legGeo = new THREE.CylinderGeometry(0.0085, 0.011, 0.21, 8);
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2 + 0.4;
      const leg = new THREE.Mesh(legGeo, brassMat);
      leg.position.set(Math.cos(ang) * 0.1, 0.105, Math.sin(ang) * 0.1);
      leg.rotation.z = Math.cos(ang) * 0.14;
      leg.rotation.x = -Math.sin(ang) * 0.14;
      this.group.add(leg);
    }

    // Bunsen nozzle base + air-intake collar + braided gas hose
    const burnerBase = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.062, 0.026, 16), brassMat);
    burnerBase.position.y = 0.032;
    const burnerTube = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.115, 12), brassMat);
    burnerTube.position.y = 0.09;
    const airCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.024, 14), ironMat);
    airCollar.position.y = 0.056;
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.04, 0.036, -0.02),
      new THREE.Vector3(-0.11, 0.03, -0.08),
      new THREE.Vector3(-0.16, 0.018, -0.17),
    ]);
    const gasHose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 12, 0.007, 8, false), rubberMat);
    this.group.add(burnerBase, burnerTube, airCollar, gasHose);

    // TSL Dual-Cone Animated Bunsen Flame (Inner Cyan #00E5FF + Outer Amber #F59E0B -> MRT Selective Bloom)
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
    // Live non-shadow Bunsen flame practical PointLight casting flickering cyan/amber light onto stainless bench
    this.flameLight = new THREE.PointLight(0x38bdf8, 0.06, 2.2, 2.0);
    this.flameLight.position.set(0, 0.21, 0.04);
    this.group.add(this.flameOuter, this.flameInner, this.flameLight);

    // Borosilicate Erlenmeyer Flask via LatheGeometry + rubber stopper + white graduated volume marks
    const flaskPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.095, 0.0),
      new THREE.Vector2(0.102, 0.025),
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

    this.liquidMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.089, 0.112, 18), liquidMat);
    this.liquidMesh.position.y = 0.265;
    this.group.add(this.liquidMesh);

    // Coiled Copper Condensing Tube with Brass Compression Collar
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.515, 0),
      new THREE.Vector3(0.06, 0.59, 0.015),
      new THREE.Vector3(0.16, 0.56, 0.03),
      new THREE.Vector3(0.23, 0.45, 0.05),
      new THREE.Vector3(0.25, 0.34, 0.06),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 22, 0.011, 10, false), copperMat);
    const fitting = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.022, 8), brassMat);
    fitting.position.set(0, 0.525, 0);
    this.group.add(tube, fitting);

    // High-Res Analog Brass Temperature Dial Gauge + Glass Lens Cover
    const gaugeHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.028, 22), brassMat);
    gaugeHousing.rotation.x = Math.PI / 2;
    gaugeHousing.position.set(0.17, 0.35, 0.08);
    const dialTex = createDialFaceTexture();
    const dialFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.049, 22),
      new THREE.MeshStandardMaterial({ map: dialTex, color: 0xffffff, roughness: 0.45 })
    );
    dialFace.position.set(0.17, 0.35, 0.096);
    const dialLens = new THREE.Mesh(new THREE.CircleGeometry(0.05, 22), glassMat);
    dialLens.position.set(0.17, 0.35, 0.101);

    this.needlePivot = new THREE.Group();
    this.needlePivot.position.set(0.17, 0.35, 0.098);
    const needle = new THREE.Mesh(
      new THREE.BoxGeometry(0.005, 0.038, 0.003),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.9 })
    );
    needle.position.y = 0.015;
    const needleCap = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.006, 10), brassMat);
    needleCap.rotation.x = Math.PI / 2;
    this.needlePivot.add(needle, needleCap);
    this.group.add(gaugeHousing, dialFace, dialLens, this.needlePivot);

    // Grounding contact shadow disc for LOW/MEDIUM when screen-space GTAO is disabled
    const contactShadow = createContactShadowDisc(0.2, 0.34);
    contactShadow.position.set(-0.02, 0.004, -0.02);
    contactShadow.userData.lowMediumContactShadow = true;
    this.group.add(contactShadow);

    // Tutorial / hover glow ring (restrained per 30% bloom subtlety rule)
    this.glowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.145, 0.19, 24),
      new THREE.MeshStandardMaterial({
        color: 0x00e5ff,
        emissive: 0x00e5ff,
        emissiveIntensity: 1.15,
        side: THREE.DoubleSide,
      })
    );
    this.glowRing.rotation.x = -Math.PI / 2;
    this.glowRing.position.y = 0.008;
    this.glowRing.visible = false;
    this.group.add(this.glowRing);

    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.64, 0.4),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.set(0.04, 0.3, 0);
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

    this.slosh.step(dt, this.active ? 0.35 + normTemp * 0.95 : 0.04, elapsed);
    this.sloshTiltX.value = this.slosh.tiltX;
    this.sloshTiltZ.value = this.slosh.tiltZ;

    const flameScale = this.active ? 1.0 + Math.sin(elapsed * 24) * 0.12 : 0.42;
    this.flameOuter.scale.set(1, flameScale, 1);
    this.flameInner.scale.set(1, flameScale * 0.92, 1);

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

    this.needlePivot.rotation.z = 1.9 - normTemp * 3.8;

    if (this.glowRing.visible) {
      const s = 1 + Math.sin(elapsed * 5.2) * 0.12;
      this.glowRing.scale.set(s, s, 1);
    }
  }

  dispose(): void {
    disposeObject3D(this.group);
  }
}
