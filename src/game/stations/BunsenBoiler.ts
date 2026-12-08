import * as THREE from 'three/webgpu';
import { color, float, mix, oscSine, positionLocal, select, time, uniform, vec3 } from 'three/tsl';
import { disposeObject3D } from '../core/disposeUtils';

export class BunsenBoiler {
  public readonly group = new THREE.Group();
  private flameOuter: THREE.Mesh;
  private flameInner: THREE.Mesh;
  private liquidMesh: THREE.Mesh;
  private needlePivot: THREE.Group;
  private glowRing: THREE.Mesh;
  private flameIntensity = uniform(0.15);
  private boilLevel = uniform(0.0);
  private active = false;
  private tempC = 72;

  constructor() {
    this.group.position.set(-0.22, 1.185, -1.32);

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xc2984b,
      roughness: 0.32,
      metalness: 0.85,
    });
    const copperMat = new THREE.MeshStandardMaterial({
      color: 0xb8653c,
      roughness: 0.34,
      metalness: 0.82,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6f8ff,
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: 0.42,
    });

    // Brass tripod stand (3 legs + burner ring)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.011, 10, 22), brassMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.19;
    this.group.add(ring);

    const legGeo = new THREE.CylinderGeometry(0.009, 0.011, 0.21, 8);
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2 + 0.4;
      const leg = new THREE.Mesh(legGeo, brassMat);
      leg.position.set(Math.cos(ang) * 0.1, 0.1, Math.sin(ang) * 0.1);
      leg.rotation.z = Math.cos(ang) * 0.14;
      leg.rotation.x = -Math.sin(ang) * 0.14;
      this.group.add(leg);
    }

    // Bunsen nozzle base
    const burnerBase = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 0.03, 14), brassMat);
    burnerBase.position.y = 0.015;
    const burnerTube = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.11, 10), brassMat);
    burnerTube.position.y = 0.075;
    this.group.add(burnerBase, burnerTube);

    // TSL Dual-Cone Animated Bunsen Flame (Inner Cyan #00E5FF + Outer Amber #F59E0B -> MRT Selective Bloom)
    const outerFlameMat = new THREE.MeshStandardNodeMaterial({
      transparent: true,
      depthWrite: false,
    });
    const flicker = oscSine(time.mul(16.0).add(positionLocal.y.mul(22.0))).mul(0.22).add(0.85);
    const flameGrad = mix(color(0x00e5ff), color(0xf59e0b), positionLocal.y.mul(8.0).clamp(0, 1));
    outerFlameMat.colorNode = flameGrad;
    outerFlameMat.emissiveNode = flameGrad.mul(this.flameIntensity).mul(flicker).mul(2.8);
    outerFlameMat.opacityNode = float(0.82);

    this.flameOuter = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.11, 12), outerFlameMat);
    this.flameOuter.position.y = 0.165;

    const innerFlameMat = new THREE.MeshStandardNodeMaterial({
      transparent: true,
      depthWrite: false,
    });
    innerFlameMat.colorNode = color(0x00e5ff);
    innerFlameMat.emissiveNode = color(0x00e5ff).mul(this.flameIntensity).mul(3.6);
    innerFlameMat.opacityNode = float(0.9);
    this.flameInner = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.065, 10), innerFlameMat);
    this.flameInner.position.y = 0.15;
    this.group.add(this.flameOuter, this.flameInner);

    // Borosilicate Erlenmeyer Flask via LatheGeometry
    const flaskPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.095, 0.0),
      new THREE.Vector2(0.1, 0.025),
      new THREE.Vector2(0.036, 0.21),
      new THREE.Vector2(0.036, 0.28),
      new THREE.Vector2(0.044, 0.295),
    ];
    const flaskGeo = new THREE.LatheGeometry(flaskPts, 20);
    const flask = new THREE.Mesh(flaskGeo, glassMat);
    flask.position.y = 0.2;
    this.group.add(flask);

    // TSL Boiling Coffee/Lab Liquid inside Flask
    const liquidMat = new THREE.MeshStandardNodeMaterial();
    const boilRipple = oscSine(time.mul(10.0).add(positionLocal.x.mul(35.0))).mul(0.008).mul(this.boilLevel);
    const yRipple = select(positionLocal.y.greaterThan(0.05), boilRipple, float(0.0));
    liquidMat.positionNode = positionLocal.add(vec3(0.0, yRipple, 0.0));
    liquidMat.colorNode = mix(color(0x3a2012), color(0x703b1c), this.boilLevel);
    liquidMat.emissiveNode = mix(color(0x000000), color(0xf59e0b), this.boilLevel.mul(0.45));
    liquidMat.roughnessNode = float(0.22);

    this.liquidMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.088, 0.11, 16), liquidMat);
    this.liquidMesh.position.y = 0.26;
    this.group.add(this.liquidMesh);

    // Copper condensing tube curving toward right
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.48, 0),
      new THREE.Vector3(0.06, 0.56, 0.02),
      new THREE.Vector3(0.18, 0.52, 0.04),
      new THREE.Vector3(0.24, 0.34, 0.06),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.011, 8, false), copperMat);
    this.group.add(tube);

    // Analog Brass Temperature Dial Gauge
    const gaugeHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.024, 18), brassMat);
    gaugeHousing.rotation.x = Math.PI / 2;
    gaugeHousing.position.set(0.16, 0.34, 0.08);
    const dialFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.045, 18),
      new THREE.MeshStandardMaterial({ color: 0xf6efe0, roughness: 0.6 })
    );
    dialFace.position.set(0.16, 0.34, 0.094);
    // Sweet spot green arc indicator
    const sweetArc = new THREE.Mesh(
      new THREE.RingGeometry(0.031, 0.041, 12, 1, Math.PI * 0.25, Math.PI * 0.24),
      new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x0b5d34, emissiveIntensity: 0.7 })
    );
    sweetArc.position.set(0.16, 0.34, 0.095);

    this.needlePivot = new THREE.Group();
    this.needlePivot.position.set(0.16, 0.34, 0.097);
    const needle = new THREE.Mesh(
      new THREE.BoxGeometry(0.005, 0.036, 0.003),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.8 })
    );
    needle.position.y = 0.014;
    this.needlePivot.add(needle);
    this.group.add(gaugeHousing, dialFace, sweetArc, this.needlePivot);

    // Tutorial / hover glow ring
    this.glowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.145, 0.19, 24),
      new THREE.MeshStandardMaterial({
        color: 0x00e5ff,
        emissive: 0x00e5ff,
        emissiveIntensity: 1.6,
        side: THREE.DoubleSide,
      })
    );
    this.glowRing.rotation.x = -Math.PI / 2;
    this.glowRing.position.y = 0.008;
    this.glowRing.visible = false;
    this.group.add(this.glowRing);

    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.62, 0.38),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.set(0.04, 0.3, 0);
    this.group.add(hitBox);
  }

  setState(active: boolean, tempC: number): void {
    this.active = active;
    this.tempC = tempC;
  }

  setHighlight(active: boolean): void {
    this.glowRing.visible = active;
  }

  update(_dt: number, elapsed: number): void {
    this.flameIntensity.value = this.active ? 1.0 : 0.16;
    const normTemp = Math.max(0, Math.min(1, (this.tempC - 70) / 36));
    this.boilLevel.value = this.active ? normTemp : 0.05;

    const flameScale = this.active ? 1.0 + Math.sin(elapsed * 24) * 0.12 : 0.42;
    this.flameOuter.scale.set(1, flameScale, 1);
    this.flameInner.scale.set(1, flameScale * 0.92, 1);

    // Rotate temperature gauge needle (-110 deg at 70C -> +110 deg at 105C)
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
