import * as THREE from 'three/webgpu';
import { BaseBackdrop, type HorizonPalette } from '../WorldComposer';
import {
  createCorrugatedMetalPBRMaterial,
  createDesertGroundPBRMaterial,
  createSandstonePBRMaterial,
  createWoodPBRMaterial,
} from '../../core/ProceduralPBRFactory';

export class Stage1Desert extends BaseBackdrop {
  readonly stageId = 1;
  readonly palette: HorizonPalette = {
    skyTop: '#24476B',
    skyMid: '#C77A44',
    skyBottom: '#E9B97E',
    fogHex: 0xd9a16c,
    fogDensity: 0.0088,
    horizonSilhouetteHex: '#7D4228',
    horizonGlowHex: 'rgba(240, 178, 110, 0.48)',
    skirtHex: 0xba7c48,
    sunColor: 0xffd296,
    sunIntensity: 2.6,
    hemiSky: 0x89b4db,
    hemiGround: 0x8c5633,
    hemiIntensity: 0.9,
  };

  private trafficCars: { group: THREE.Group; speed: number; dir: number }[] = [];

  build(clutterScale: number): void {
    this.trafficCars = [];

    // Layer 0 + Layer 1: Wind-rippled New Mexico desert ground with normal map
    const groundMat = createDesertGroundPBRMaterial({
      baseHex: '#C68A52',
      grainHex: '#9A6032',
      pebbleHex: '#7D4B26',
      repeat: 18,
    });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(66, 54), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.group.add(ground);

    // Compacted gravel turnout apron & curved dusty tire tracks leading from Route 66
    const apronMat = createDesertGroundPBRMaterial({
      baseHex: '#A77243',
      grainHex: '#7E502A',
      pebbleHex: '#634124',
      repeat: 6,
    });
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(16, 20), apronMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(4.8, 0.018, -0.5);
    apron.receiveShadow = true;
    this.group.add(apron);

    const trackMat = new THREE.MeshStandardMaterial({
      color: 0x7c4e2a,
      roughness: 0.98,
      transparent: true,
      opacity: 0.45,
    });
    for (const tz of [-2.4, -0.8, 2.2, 3.6]) {
      const rut = new THREE.Mesh(new THREE.PlaneGeometry(18, 0.42), trackMat);
      rut.rotation.x = -Math.PI / 2;
      rut.rotation.z = tz > 0 ? 0.08 : -0.06;
      rut.position.set(13.2, 0.024, tz);
      this.group.add(rut);
    }

    // Layer 1: Flagship Krazy-Bake "Krazy Cake" Roadside Donut Shack
    this.buildKrazyCakeShack();

    // Layer 2: Multi-tier stratified mesas, Saguaro cacti, boulders, and desert scrub
    this.buildInstancedDesertClutter(clutterScale);

    // Route 66 Highway with painted lines, catenary power poles & multi-part desert traffic
    this.buildHighwayPolesAndTraffic();
  }

  private buildKrazyCakeShack(): void {
    const shack = new THREE.Group();
    shack.position.set(7.6, 0, -2.8);
    shack.rotation.y = -0.35;

    const plywoodMat = createWoodPBRMaterial({
      baseHex: '#8E6846',
      grainHex: '#4E341F',
      plankCount: 8,
      repeatX: 2,
      repeatY: 2,
      weathered: true,
    });
    const postWoodMat = createWoodPBRMaterial({
      baseHex: '#5E412A',
      grainHex: '#332012',
      plankCount: 4,
      weathered: true,
    });
    const tinMat = createCorrugatedMetalPBRMaterial({
      baseHex: '#7A716A',
      rustHex: '#7A3D22',
      repeatX: 3,
      repeatY: 2,
      metalness: 0.62,
      roughness: 0.56,
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xd04016, roughness: 0.58, metalness: 0.08 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1c1410, roughness: 0.9 });

    // Main booth hull with true open recessed serving window (no solid front face blocking interior!)
    const rearWallShack = new THREE.Mesh(new THREE.BoxGeometry(2.85, 2.38, 0.14), plywoodMat);
    rearWallShack.position.set(0, 1.19, -1.0);
    rearWallShack.castShadow = true;
    rearWallShack.receiveShadow = true;
    const leftWallShack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.38, 2.15), plywoodMat);
    leftWallShack.position.set(-1.36, 1.19, 0);
    leftWallShack.castShadow = true;
    const rightWallShack = leftWallShack.clone();
    rightWallShack.position.x = 1.36;
    const frontLowerShack = new THREE.Mesh(new THREE.BoxGeometry(2.85, 1.12, 0.14), plywoodMat);
    frontLowerShack.position.set(0, 0.56, 1.0);
    frontLowerShack.castShadow = true;
    const frontUpperShack = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.36, 0.14), plywoodMat);
    frontUpperShack.position.set(0, 2.2, 1.0);
    const frontPillarL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.96, 0.14), plywoodMat);
    frontPillarL.position.set(-1.21, 1.58, 1.0);
    const frontPillarR = frontPillarL.clone();
    frontPillarR.position.x = 1.21;
    shack.add(
      rearWallShack,
      leftWallShack,
      rightWallShack,
      frontLowerShack,
      frontUpperShack,
      frontPillarL,
      frontPillarR
    );

    for (const px of [-1.42, 1.42]) {
      for (const pz of [-1.07, 1.07]) {
        const cornerPost = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.46, 0.11), postWoodMat);
        cornerPost.position.set(px, 1.23, pz);
        shack.add(cornerPost);
      }
    }

    // Corrugated tin sloped roof + exposed roof rafters
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.11, 2.85), tinMat);
    roof.position.set(0, 2.5, 0.12);
    roof.rotation.x = 0.09;
    roof.castShadow = true;
    shack.add(roof);

    for (let r = -2; r <= 2; r++) {
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 2.72), postWoodMat);
      rafter.position.set(r * 0.72, 2.41, 0.12);
      rafter.rotation.x = 0.09;
      shack.add(rafter);
    }

    // Serving counter ledge + brackets + recessed interior with donut display & warm hanging bulb
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.09, 0.58), trimMat);
    ledge.position.set(0, 1.08, 1.24);
    ledge.castShadow = true;
    shack.add(ledge);

    for (const bx of [-0.9, 0.9]) {
      const brk = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.08), postWoodMat);
      brk.position.set(bx, 0.9, 1.2);
      brk.rotation.x = 0.6;
      shack.add(brk);
    }

    // Warm illuminated recessed interior counter, back wall, glass donut display cabinet & commercial coffee urn
    const backWallInterior = new THREE.Mesh(
      new THREE.BoxGeometry(2.22, 1.1, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x9e734c, roughness: 0.82 })
    );
    backWallInterior.position.set(0, 1.58, 0.25);
    const interiorFloor = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 1.4), postWoodMat);
    interiorFloor.position.set(0, 1.04, 0.56);
    const windowRecessTop = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.08, 0.76), postWoodMat);
    windowRecessTop.position.set(0, 2.04, 0.7);
    shack.add(backWallInterior, interiorFloor, windowRecessTop);

    // Interior warm lamp + subtle point light illuminating the donut cabinet
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff0c4,
      emissive: 0xffc966,
      emissiveIntensity: 2.2,
    });
    const hangingBulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), bulbMat);
    hangingBulb.position.set(0, 1.9, 0.78);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), darkMat);
    cord.position.set(0, 1.98, 0.78);
    const boothGlow = new THREE.PointLight(0xffcb77, 2.2, 5.2, 1.5);
    boothGlow.position.set(0, 1.78, 0.82);
    shack.add(hangingBulb, cord, boothGlow);

    // Glass-fronted 2-tier donut display cabinet + glazed donuts
    const chromeUrnMat = new THREE.MeshStandardMaterial({ color: 0xd8dfe6, roughness: 0.24, metalness: 0.86 });
    const glassCaseMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6f7ff,
      roughness: 0.1,
      transparent: true,
      opacity: 0.32,
    });
    const caseBase = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.05, 0.36), chromeUrnMat);
    caseBase.position.set(-0.34, 1.15, 1.08);
    const caseShelf = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.02, 0.3), chromeUrnMat);
    caseShelf.position.set(-0.34, 1.32, 1.08);
    const caseGlass = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.38, 0.34), glassCaseMat);
    caseGlass.position.set(-0.34, 1.36, 1.08);
    shack.add(caseBase, caseShelf, caseGlass);

    const glazeMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.32 });
    const chocoMat = new THREE.MeshStandardMaterial({ color: 0x4b2a18, roughness: 0.38 });
    const doughMat = new THREE.MeshStandardMaterial({ color: 0xc98842, roughness: 0.8 });
    for (let tier = 0; tier < 2; tier++) {
      for (let d = 0; d < 4; d++) {
        const donut = new THREE.Mesh(
          new THREE.TorusGeometry(0.048, 0.019, 8, 14),
          (d + tier) % 3 === 0 ? glazeMat : (d + tier) % 3 === 1 ? chocoMat : doughMat
        );
        donut.rotation.x = Math.PI / 2;
        donut.position.set(-0.66 + d * 0.21, 1.2 + tier * 0.16, 1.08);
        shack.add(donut);
      }
    }

    // Stainless commercial drip-coffee urn + red power light + paper cup stack
    const urnBody = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.36, 16), chromeUrnMat);
    urnBody.position.set(0.62, 1.31, 1.04);
    const urnLid = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.04, 16), darkMat);
    urnLid.position.set(0.62, 1.5, 1.04);
    const urnLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.018, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xff2d20, emissiveIntensity: 2.0 })
    );
    urnLight.position.set(0.62, 1.24, 1.16);
    shack.add(urnBody, urnLid, urnLight);

    // Striped red & cream sun canopy projecting over counter ledge
    const canopyCanvas = document.createElement('canvas');
    canopyCanvas.width = 256;
    canopyCanvas.height = 128;
    const cpCtx = canopyCanvas.getContext('2d')!;
    for (let i = 0; i < 8; i++) {
      cpCtx.fillStyle = i % 2 === 0 ? '#C83B1B' : '#F4EAD2';
      cpCtx.fillRect(i * 32, 0, 32, 128);
    }
    const canopyTex = new THREE.CanvasTexture(canopyCanvas);
    canopyTex.colorSpace = THREE.SRGBColorSpace;
    const canopyMat = new THREE.MeshStandardMaterial({ map: canopyTex, roughness: 0.82 });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.04, 0.84), canopyMat);
    canopy.position.set(0, 2.2, 1.44);
    canopy.rotation.x = 0.28;
    canopy.castShadow = true;
    const canopyValance = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.14, 0.03), canopyMat);
    canopyValance.position.set(0, 2.03, 1.84);
    shack.add(canopy, canopyValance);

    // Warm string lights strung under front eave
    for (let l = -3; l <= 3; l++) {
      const sBulb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), bulbMat);
      const sag = Math.abs(l) * 0.015;
      sBulb.position.set(l * 0.42, 2.02 - (0.06 - sag), 1.86);
      shack.add(sBulb);
    }

    // Hand-painted plywood signboard
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 128;
    const ctx = signCanvas.getContext('2d')!;
    ctx.fillStyle = '#F2E5C6';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = 'rgba(138, 92, 48, 0.14)';
    ctx.fillRect(0, 90, 512, 38);
    ctx.strokeStyle = '#C83E1B';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 496, 112);
    ctx.fillStyle = '#B82914';
    ctx.font = '900 54px Montserrat, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KRAZY CAKE', 256, 72);
    ctx.fillStyle = '#4B3621';
    ctx.font = '700 22px Inter, sans-serif';
    ctx.fillText('DONUTS & HOT DRIP - $1', 256, 106);

    const signTex = new THREE.CanvasTexture(signCanvas);
    signTex.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(2.7, 0.68, 0.1),
      new THREE.MeshStandardMaterial({ map: signTex, color: 0xffffff, roughness: 0.72 })
    );
    sign.position.set(0, 2.9, 1.08);
    sign.castShadow = true;
    shack.add(sign);

    const postGeo = new THREE.BoxGeometry(0.1, 0.56, 0.1);
    const postL = new THREE.Mesh(postGeo, postWoodMat);
    postL.position.set(-1.14, 2.62, 1.08);
    const postR = postL.clone();
    postR.position.x = 1.14;
    shack.add(postL, postR);

    // Readable Wooden A-Frame Chalkboard Menu with hand-drawn chalk typography & donut art
    const chalkCanvas = document.createElement('canvas');
    chalkCanvas.width = 256;
    chalkCanvas.height = 360;
    const chCtx = chalkCanvas.getContext('2d')!;
    chCtx.fillStyle = '#1E2521';
    chCtx.fillRect(0, 0, 256, 360);
    // Subtle chalk dust smudge
    chCtx.fillStyle = 'rgba(255,255,255,0.04)';
    chCtx.fillRect(16, 16, 224, 328);
    chCtx.strokeStyle = '#E5DFCE';
    chCtx.lineWidth = 4;
    chCtx.strokeRect(14, 14, 228, 332);
    // Chalk headline
    chCtx.fillStyle = '#FCD34D';
    chCtx.font = '900 38px Montserrat, sans-serif';
    chCtx.textAlign = 'center';
    chCtx.fillText('$1 DONUTS', 128, 68);
    chCtx.fillStyle = '#F8FAFC';
    chCtx.font = '700 24px Inter, sans-serif';
    chCtx.fillText('HOT DRIP', 128, 108);
    chCtx.fillStyle = '#FDA4AF';
    chCtx.font = '700 22px Inter, sans-serif';
    chCtx.fillText('NO WAIT!', 128, 144);
    // Hand-drawn chalk glazed donut icon
    chCtx.strokeStyle = '#F9A8D4';
    chCtx.lineWidth = 14;
    chCtx.beginPath();
    chCtx.arc(128, 226, 42, 0, Math.PI * 2);
    chCtx.stroke();
    chCtx.strokeStyle = '#FDE68A';
    chCtx.lineWidth = 3;
    chCtx.beginPath();
    chCtx.arc(128, 226, 22, 0, Math.PI * 2);
    chCtx.stroke();
    // Bottom footer
    chCtx.fillStyle = '#CBD5E1';
    chCtx.font = 'bold 17px Inter, sans-serif';
    chCtx.fillText('OPEN ALL SHIFT', 128, 314);

    const chalkTex = new THREE.CanvasTexture(chalkCanvas);
    chalkTex.colorSpace = THREE.SRGBColorSpace;
    const chalkFrame = new THREE.Group();
    chalkFrame.position.set(1.88, 0, 1.44);
    chalkFrame.rotation.y = -0.45;
    const boardFront = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.94, 0.045), postWoodMat);
    boardFront.position.set(0, 0.48, 0.14);
    boardFront.rotation.x = -0.18;
    boardFront.castShadow = true;
    const boardFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.58, 0.82),
      new THREE.MeshStandardMaterial({ map: chalkTex, roughness: 0.88 })
    );
    boardFace.position.set(0, 0.485, 0.168);
    boardFace.rotation.x = -0.18;
    const boardBack = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.94, 0.045), postWoodMat);
    boardBack.position.set(0, 0.48, -0.14);
    boardBack.rotation.x = 0.18;
    chalkFrame.add(boardFront, boardFace, boardBack);

    // Wooden crates, rusted trash drum & shaded roadside picnic table beside Krazy Cake
    const crate1 = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.56, 0.56), plywoodMat);
    crate1.position.set(-1.78, 0.28, 0.82);
    crate1.rotation.y = 0.28;
    crate1.castShadow = true;
    const crate2 = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.42, 0.48), postWoodMat);
    crate2.position.set(-1.75, 0.77, 0.76);
    crate2.rotation.y = -0.18;

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.82, 14), tinMat);
    barrel.position.set(-2.05, 0.41, -0.2);
    barrel.castShadow = true;

    const picnic = new THREE.Group();
    picnic.position.set(2.55, 0, -0.25);
    picnic.rotation.y = 0.22;
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.07, 0.74), plywoodMat);
    tableTop.position.y = 0.72;
    tableTop.castShadow = true;
    const benchL = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.06, 0.28), postWoodMat);
    benchL.position.set(0, 0.42, 0.58);
    const benchR = benchL.clone();
    benchR.position.z = -0.58;
    const umbPole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 2.28, 10), chromeUrnMat);
    umbPole.position.y = 1.14;
    const umbShade = new THREE.Mesh(new THREE.ConeGeometry(1.18, 0.36, 8), canopyMat);
    umbShade.position.y = 2.22;
    umbShade.castShadow = true;
    for (const lx of [-0.52, 0.52]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.72, 0.92), postWoodMat);
      leg.position.set(lx, 0.36, 0);
      picnic.add(leg);
    }
    picnic.add(tableTop, benchL, benchR, umbPole, umbShade);

    shack.add(chalkFrame, crate1, crate2, barrel, picnic);

    this.group.add(shack);
  }

  private buildInstancedDesertClutter(clutterScale: number): void {
    // 1. Multi-Tier Stratified Sandstone Mesas (3 stacked tiers per landmark!)
    const mesaMat = createSandstonePBRMaterial({ repeatX: 3, repeatY: 2 });
    const mesaCoords: [number, number, number, number][] = [
      [27, -18, 1.45, 1.25],
      [35, 14, 1.75, 1.55],
      [19, -35, 1.3, 1.15],
      [-28, -22, 1.85, 1.45],
      [-32, 18, 1.55, 1.25],
      [43, -4, 2.2, 1.75],
      [12, 33, 1.45, 1.15],
      [-18, -36, 1.6, 1.3],
    ];

    const baseGeo = new THREE.CylinderGeometry(4.4, 7.2, 3.2, 9);
    const midGeo = new THREE.CylinderGeometry(3.4, 4.3, 3.6, 8);
    const capGeo = new THREE.CylinderGeometry(3.1, 3.3, 1.4, 8);

    const bases = new THREE.InstancedMesh(baseGeo, mesaMat, mesaCoords.length);
    const mids = new THREE.InstancedMesh(midGeo, mesaMat, mesaCoords.length);
    const caps = new THREE.InstancedMesh(capGeo, mesaMat, mesaCoords.length);

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    mesaCoords.forEach(([x, z, sx, sy], i) => {
      const rotY = i * 1.15;
      tint.setHex(i % 2 === 0 ? 0xf2e4d8 : 0xdcc2b0);

      dummy.position.set(x, 1.55 * sy, z);
      dummy.scale.set(sx, sy, sx * 0.88);
      dummy.rotation.set(0, rotY, 0);
      dummy.updateMatrix();
      bases.setMatrixAt(i, dummy.matrix);
      bases.setColorAt(i, tint);

      dummy.position.set(x + 0.35 * sx, 4.7 * sy, z - 0.25 * sx);
      dummy.scale.set(sx * 0.96, sy, sx * 0.85);
      dummy.rotation.set(0, rotY + 0.2, 0);
      dummy.updateMatrix();
      mids.setMatrixAt(i, dummy.matrix);
      mids.setColorAt(i, tint);

      dummy.position.set(x + 0.4 * sx, 7.05 * sy, z - 0.25 * sx);
      dummy.scale.set(sx * 0.95, sy, sx * 0.84);
      dummy.rotation.set(0, rotY + 0.35, 0);
      dummy.updateMatrix();
      caps.setMatrixAt(i, dummy.matrix);
      caps.setColorAt(i, tint);
    });
    bases.computeBoundingSphere();
    mids.computeBoundingSphere();
    caps.computeBoundingSphere();
    this.group.add(bases, mids, caps);

    // 2. Sculpted Sandstone Boulders (InstancedMesh with stratified normal map)
    const rockCount = Math.max(24, Math.round(58 * clutterScale));
    const rockGeo = new THREE.DodecahedronGeometry(0.68, 1);
    const rocks = new THREE.InstancedMesh(rockGeo, mesaMat, rockCount);
    let seed = 42;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < rockCount; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = 10 + rand() * 44;
      const s = 0.45 + rand() * 1.65;
      dummy.position.set(Math.cos(ang) * dist, s * 0.26, Math.sin(ang) * dist);
      dummy.scale.set(s * 1.35, s * 0.68, s);
      dummy.rotation.set(rand(), rand() * Math.PI, rand());
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
    }
    rocks.computeBoundingSphere();
    this.group.add(rocks);

    // 3. Procedural Ribbed Saguaro Cacti with Iconic Curved Arms (visible out RV window & title orbit)
    const cactusMat = new THREE.MeshStandardMaterial({ color: 0x4b6e3d, roughness: 0.88, metalness: 0.02 });
    const saguaroCoords: [number, number, number, number][] = [
      [11.8, 3.8, 1.05, 0.4],
      [15.4, -7.2, 1.25, -0.7],
      [14.2, 9.6, 0.95, 1.2],
      [-7.8, -8.5, 1.15, 2.1],
      [-9.5, 6.4, 1.2, -1.4],
      [18.2, 2.2, 1.3, 0.15],
      [9.4, -10.8, 0.9, 0.8],
      [-13.5, -1.5, 1.1, 2.6],
    ];
    for (const [cx, cz, scale, rotY] of saguaroCoords) {
      const sag = new THREE.Group();
      sag.position.set(cx, 0, cz);
      sag.rotation.y = rotY;
      sag.scale.setScalar(scale);

      const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 2.35, 6, 10), cactusMat);
      trunk.position.y = 1.32;
      trunk.castShadow = true;
      sag.add(trunk);

      // Left & right curving saguaro arms
      const armLOut = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.42, 4, 8), cactusMat);
      armLOut.rotation.z = Math.PI / 2;
      armLOut.position.set(-0.34, 1.35, 0);
      const armLUp = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.78, 4, 8), cactusMat);
      armLUp.position.set(-0.55, 1.78, 0);

      const armROut = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.36, 4, 8), cactusMat);
      armROut.rotation.z = Math.PI / 2;
      armROut.position.set(0.32, 1.68, 0);
      const armRUp = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.62, 4, 8), cactusMat);
      armRUp.position.set(0.5, 2.02, 0);

      sag.add(armLOut, armLUp, armROut, armRUp);
      this.group.add(sag);
    }

    // 4. Layered Desert Sagebrush & Dry Yucca Scrub (InstancedMesh)
    const bushCount = Math.max(30, Math.round(78 * clutterScale));
    const bushGeo = new THREE.DodecahedronGeometry(0.4, 1);
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x677346, roughness: 0.96 });
    const bushes = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
    for (let i = 0; i < bushCount; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = 7.5 + rand() * 44;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      if (x > 0.5 && x < 8.5 && z > -4.2 && z < 3.4) {
        dummy.position.set(x + 12, 0.24, z + 8);
      } else {
        dummy.position.set(x, 0.24, z);
      }
      const s = 0.6 + rand() * 0.95;
      dummy.scale.set(s * 1.25, s * 0.72, s);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.updateMatrix();
      bushes.setMatrixAt(i, dummy.matrix);
      tint.setHex(i % 3 === 0 ? 0x5c693d : i % 3 === 1 ? 0x767a48 : 0x8d7f4b);
      bushes.setColorAt(i, tint);
    }
    bushes.computeBoundingSphere();
    this.group.add(bushes);
  }

  private buildHighwayPolesAndTraffic(): void {
    const poleMat = createWoodPBRMaterial({ baseHex: '#4F3E30', grainHex: '#2C2017', plankCount: 4, weathered: true });
    const insulatorMat = new THREE.MeshStandardMaterial({ color: 0x90d5d8, roughness: 0.25, metalness: 0.15 });
    const wireMat = new THREE.MeshBasicMaterial({ color: 0x1c1917 });

    const poleGeo = new THREE.CylinderGeometry(0.095, 0.13, 6.4, 8);
    const armGeo = new THREE.BoxGeometry(1.7, 0.11, 0.11);
    const braceGeo = new THREE.BoxGeometry(0.05, 0.72, 0.05);
    const poleZPositions: number[] = [];

    for (let i = -3; i <= 3; i++) {
      const pz = i * 12;
      poleZPositions.push(pz);
      const pole = new THREE.Group();
      pole.position.set(22, 0, pz);
      const trunk = new THREE.Mesh(poleGeo, poleMat);
      trunk.position.y = 3.2;
      const arm = new THREE.Mesh(armGeo, poleMat);
      arm.position.y = 5.7;
      const braceL = new THREE.Mesh(braceGeo, poleMat);
      braceL.position.set(-0.34, 5.4, 0);
      braceL.rotation.z = -0.68;
      const braceR = new THREE.Mesh(braceGeo, poleMat);
      braceR.position.set(0.34, 5.4, 0);
      braceR.rotation.z = 0.68;
      pole.add(trunk, arm, braceL, braceR);

      for (const ix of [-0.68, 0.68]) {
        const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.12, 8), insulatorMat);
        ins.position.set(ix, 5.82, 0);
        pole.add(ins);
      }
      this.group.add(pole);
    }

    // Sagging catenary power cables connecting every consecutive pole
    for (let i = 0; i < poleZPositions.length - 1; i++) {
      const z0 = poleZPositions[i];
      const z1 = poleZPositions[i + 1];
      for (const ix of [-0.68, 0.68]) {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(22 + ix, 5.84, z0),
          new THREE.Vector3(22 + ix, 5.32, (z0 + z1) * 0.5),
          new THREE.Vector3(22 + ix, 5.84, z1),
        ]);
        const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.016, 4, false), wireMat);
        this.group.add(wire);
      }
    }

    // Distant Route 66 asphalt highway with dashed yellow centerline
    const roadCanvas = document.createElement('canvas');
    roadCanvas.width = 256;
    roadCanvas.height = 512;
    const rCtx = roadCanvas.getContext('2d')!;
    rCtx.fillStyle = '#33302E';
    rCtx.fillRect(0, 0, 256, 512);
    // White edge lines
    rCtx.fillStyle = '#D6D3CE';
    rCtx.fillRect(14, 0, 8, 512);
    rCtx.fillRect(234, 0, 8, 512);
    // Dashed yellow center stripe
    rCtx.fillStyle = '#E5B43B';
    for (let y = 0; y < 512; y += 96) {
      rCtx.fillRect(123, y + 12, 10, 52);
    }
    const roadTex = new THREE.CanvasTexture(roadCanvas);
    roadTex.colorSpace = THREE.SRGBColorSpace;
    roadTex.wrapS = THREE.RepeatWrapping;
    roadTex.wrapT = THREE.RepeatWrapping;
    roadTex.repeat.set(1, 14);

    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 118),
      new THREE.MeshStandardMaterial({ map: roadTex, color: 0xffffff, roughness: 0.9 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(25.8, 0.03, 0);
    this.group.add(road);

    // Multi-part highway cars (body + cab + headlights + taillights)
    const carColors = [0x8c3b2b, 0x3b586e, 0xc7a35b, 0x48564a];
    const headLightMat = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffd07a, emissiveIntensity: 1.9 });
    const tailLightMat = new THREE.MeshStandardMaterial({ color: 0xff4b3a, emissive: 0xff2c20, emissiveIntensity: 1.9 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x182128, roughness: 0.2, metalness: 0.5 });

    for (let i = 0; i < 4; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const car = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: carColors[i], roughness: 0.42, metalness: 0.45 });
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.48, 2.45), bodyMat);
      hull.position.y = 0.42;
      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.42, 1.25), glassMat);
      cab.position.set(0, 0.82, -0.1);
      const frontL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.08), headLightMat);
      frontL.position.set(-0.36, 0.44, 1.24);
      const frontR = frontL.clone();
      frontR.position.x = 0.36;
      const rearL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.08), tailLightMat);
      rearL.position.set(-0.36, 0.44, -1.24);
      const rearR = rearL.clone();
      rearR.position.x = 0.36;
      car.add(hull, cab, frontL, frontR, rearL, rearR);

      car.rotation.y = dir > 0 ? 0 : Math.PI;
      car.position.set(dir > 0 ? 24.6 : 27.0, 0, (i - 1.5) * 28);
      this.group.add(car);
      this.trafficCars.push({ group: car, speed: 9.5 + i * 2.0, dir });
    }
  }

  override update(dt: number): void {
    for (const car of this.trafficCars) {
      car.group.position.z += car.dir * car.speed * dt;
      if (car.group.position.z > 54) car.group.position.z = -54;
      if (car.group.position.z < -54) car.group.position.z = 54;
    }
  }
}
