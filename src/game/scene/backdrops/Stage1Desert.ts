import * as THREE from 'three/webgpu';
import { BaseBackdrop, type HorizonPalette } from '../WorldComposer';
import { createCanvasNoiseTexture } from '../../core/disposeUtils';

export class Stage1Desert extends BaseBackdrop {
  readonly stageId = 1;
  readonly palette: HorizonPalette = {
    skyTop: '#24476B',
    skyMid: '#C77A44',
    skyBottom: '#E9B97E',
    fogHex: 0xd9a16c,
    fogDensity: 0.0095,
    horizonSilhouetteHex: '#7D4228',
    horizonGlowHex: 'rgba(240, 178, 110, 0.45)',
    skirtHex: 0xba7c48,
    sunColor: 0xffd296,
    sunIntensity: 2.55,
    hemiSky: 0x89b4db,
    hemiGround: 0x8c5633,
    hemiIntensity: 0.88,
  };

  private trafficCars: { mesh: THREE.Mesh; speed: number; dir: number }[] = [];

  build(clutterScale: number): void {
    this.trafficCars = [];

    // Layer 0 + Layer 1: Desert sand ground & gravel turnout apron
    const sandTex = createCanvasNoiseTexture({
      size: 256,
      baseHex: '#C58A52',
      grainHex: '#9C6233',
      streakAlpha: 0.14,
      repeatX: 16,
      repeatY: 16,
    });
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(64, 48),
      new THREE.MeshStandardMaterial({
        map: sandTex,
        color: 0xffffff,
        roughness: 0.94,
        metalness: 0.02,
      })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.group.add(ground);

    // Tactile dirt track & compacted serving apron beside RV right window
    const apronMat = new THREE.MeshStandardMaterial({
      color: 0xa67142,
      roughness: 0.96,
      metalness: 0.01,
    });
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(14, 18), apronMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(4.5, 0.02, -0.5);
    apron.receiveShadow = true;
    this.group.add(apron);

    // Layer 1: Krazy-Bake's Plywood "Krazy Cake" Shack across the turnout (composite 8-part build)
    this.buildKrazyCakeShack();

    // Layer 2: Instanced sandstone boulders, mesas, and sagebrush scrub (22-65m)
    this.buildInstancedDesertClutter(clutterScale);

    // Distant Route 66 power poles & moving highway headlights
    this.buildHighwayPolesAndTraffic();
  }

  private buildKrazyCakeShack(): void {
    const shack = new THREE.Group();
    shack.position.set(7.6, 0, -2.8);
    shack.rotation.y = -0.35;

    const woodTex = createCanvasNoiseTexture({
      size: 256,
      baseHex: '#8E6947',
      grainHex: '#593F28',
      streakAlpha: 0.28,
      repeatX: 2,
      repeatY: 2,
    });
    const plywoodMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.04,
    });
    const tinMat = new THREE.MeshStandardMaterial({
      color: 0x736962,
      roughness: 0.52,
      metalness: 0.65,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xd84315,
      roughness: 0.62,
      metalness: 0.08,
    });

    // Main booth hull
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.35, 2.1), plywoodMat);
    body.position.y = 1.175;
    body.castShadow = true;
    body.receiveShadow = true;
    shack.add(body);

    // Corrugated tin sloped roof
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.12, 2.65), tinMat);
    roof.position.set(0, 2.48, 0.05);
    roof.rotation.x = 0.08;
    roof.castShadow = true;
    shack.add(roof);

    // Serving counter ledge
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.55), trimMat);
    ledge.position.set(0, 1.08, 1.2);
    shack.add(ledge);

    // Dark interior window recess
    const opening = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.88, 0.15),
      new THREE.MeshStandardMaterial({ color: 0x1e1510, roughness: 0.9 })
    );
    opening.position.set(0, 1.56, 1.02);
    shack.add(opening);

    // Hand-painted plywood signboard
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 128;
    const ctx = signCanvas.getContext('2d')!;
    ctx.fillStyle = '#F2E5C6';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#C83E1B';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 496, 112);
    ctx.fillStyle = '#B82914';
    ctx.font = '900 54px Montserrat, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KRAZY CAKE', 256, 74);
    ctx.fillStyle = '#4B3621';
    ctx.font = '700 22px Inter, sans-serif';
    ctx.fillText('DONUTS & HOT DRIP - $1', 256, 106);

    const signTex = new THREE.CanvasTexture(signCanvas);
    signTex.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.65, 0.1),
      new THREE.MeshStandardMaterial({ map: signTex, color: 0xffffff, roughness: 0.72 })
    );
    sign.position.set(0, 2.86, 1.05);
    shack.add(sign);

    // Wooden sign support posts + folding stool + crate props
    const postGeo = new THREE.BoxGeometry(0.1, 0.5, 0.1);
    const postL = new THREE.Mesh(postGeo, plywoodMat);
    postL.position.set(-1.1, 2.6, 1.05);
    const postR = postL.clone();
    postR.position.x = 1.1;
    shack.add(postL, postR);

    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.55, 0.55), plywoodMat);
    crate.position.set(-1.75, 0.275, 0.8);
    crate.rotation.y = 0.28;
    crate.castShadow = true;
    shack.add(crate);

    this.group.add(shack);
  }

  private buildInstancedDesertClutter(clutterScale: number): void {
    // 1. Sculpted sandstone mesas (Layer 2 landmarks)
    const mesaMat = new THREE.MeshStandardMaterial({
      color: 0xa45732,
      roughness: 0.92,
      metalness: 0.02,
    });
    const mesaGeo = new THREE.CylinderGeometry(3.2, 5.8, 7.5, 7);
    const mesaCoords: [number, number, number, number][] = [
      [26, -18, 1.4, 1.2],
      [34, 14, 1.7, 1.5],
      [18, -34, 1.2, 1.1],
      [-28, -22, 1.8, 1.4],
      [-32, 18, 1.5, 1.2],
      [42, -4, 2.1, 1.7],
      [12, 32, 1.4, 1.1],
    ];
    const mesas = new THREE.InstancedMesh(mesaGeo, mesaMat, mesaCoords.length);
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    mesaCoords.forEach(([x, z, sx, sy], i) => {
      dummy.position.set(x, 3.6 * sy, z);
      dummy.scale.set(sx, sy, sx * 0.88);
      dummy.rotation.set(0, i * 1.1, 0);
      dummy.updateMatrix();
      mesas.setMatrixAt(i, dummy.matrix);
      tint.setHex(i % 2 === 0 ? 0xa95b35 : 0x8f4c2c);
      mesas.setColorAt(i, tint);
    });
    mesas.computeBoundingSphere();
    this.group.add(mesas);

    // 2. Desert boulders (InstancedMesh)
    const rockCount = Math.max(20, Math.round(48 * clutterScale));
    const rockGeo = new THREE.DodecahedronGeometry(0.65, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0xb17244, roughness: 0.94 });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    let seed = 42;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < rockCount; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = 10 + rand() * 44;
      const s = 0.5 + rand() * 1.6;
      dummy.position.set(Math.cos(ang) * dist, s * 0.28, Math.sin(ang) * dist);
      dummy.scale.set(s * 1.3, s * 0.72, s);
      dummy.rotation.set(rand(), rand() * Math.PI, rand());
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
    }
    rocks.computeBoundingSphere();
    this.group.add(rocks);

    // 3. Sagebrush & dry desert scrub tufts (InstancedMesh)
    const bushCount = Math.max(24, Math.round(64 * clutterScale));
    const bushGeo = new THREE.IcosahedronGeometry(0.42, 0);
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x677246, roughness: 0.96 });
    const bushes = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
    for (let i = 0; i < bushCount; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = 7.5 + rand() * 42;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      // Keep immediate serving apron clear
      if (x > 1 && x < 7 && z > -3 && z < 3) {
        dummy.position.set(x + 12, 0.25, z + 8);
      } else {
        dummy.position.set(x, 0.25, z);
      }
      const s = 0.65 + rand() * 0.9;
      dummy.scale.set(s * 1.2, s * 0.75, s);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.updateMatrix();
      bushes.setMatrixAt(i, dummy.matrix);
      tint.setHex(i % 3 === 0 ? 0x5c693d : i % 3 === 1 ? 0x767a48 : 0x8b7e49);
      bushes.setColorAt(i, tint);
    }
    bushes.computeBoundingSphere();
    this.group.add(bushes);
  }

  private buildHighwayPolesAndTraffic(): void {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x4b3b2e, roughness: 0.9 });
    const poleGeo = new THREE.CylinderGeometry(0.09, 0.12, 6.2, 6);
    const armGeo = new THREE.BoxGeometry(1.5, 0.1, 0.1);
    for (let i = -3; i <= 3; i++) {
      const pole = new THREE.Group();
      pole.position.set(22, 0, i * 11);
      const trunk = new THREE.Mesh(poleGeo, poleMat);
      trunk.position.y = 3.1;
      const arm = new THREE.Mesh(armGeo, poleMat);
      arm.position.y = 5.6;
      pole.add(trunk, arm);
      this.group.add(pole);
    }

    // Distant highway strip & tiny moving amber/red headlight specks
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(4.5, 110),
      new THREE.MeshStandardMaterial({ color: 0x353230, roughness: 0.92 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(25.5, 0.03, 0);
    this.group.add(road);

    const lightGeo = new THREE.BoxGeometry(0.45, 0.28, 0.85);
    for (let i = 0; i < 4; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const mat = new THREE.MeshStandardMaterial({
        color: dir > 0 ? 0xfff3c4 : 0xff4b3a,
        emissive: dir > 0 ? 0xffcb69 : 0xff3b30,
        emissiveIntensity: 1.6,
      });
      const car = new THREE.Mesh(lightGeo, mat);
      car.position.set(dir > 0 ? 24.6 : 26.4, 0.35, (i - 1.5) * 26);
      this.group.add(car);
      this.trafficCars.push({ mesh: car, speed: 9 + i * 2.1, dir });
    }
  }

  override update(dt: number): void {
    for (const car of this.trafficCars) {
      car.mesh.position.z += car.dir * car.speed * dt;
      if (car.mesh.position.z > 52) car.mesh.position.z = -52;
      if (car.mesh.position.z < -52) car.mesh.position.z = 52;
    }
  }
}
