import * as THREE from 'three/webgpu';
import { createCanvasNoiseTexture, createContactShadowDisc, disposeObject3D } from '../core/disposeUtils';

export class RVInterior {
  public readonly group = new THREE.Group();
  public readonly blueJarGroup = new THREE.Group();
  public readonly stereoGroup = new THREE.Group();
  public readonly windowServeGroup = new THREE.Group();
  public readonly cupOnCounter = new THREE.Group();

  private eqBars: THREE.Mesh[] = [];
  private interiorLight: THREE.PointLight;
  private blueJarGlow: THREE.MeshStandardMaterial;
  private cupLiquidMat: THREE.MeshStandardMaterial;
  private cupLiquidMesh: THREE.Mesh;
  private cupFoamMesh: THREE.Mesh;
  private windowGlowRing: THREE.Mesh;
  private stereoBpm = 116;

  constructor() {
    this.group.name = 'Bounder1986RV';

    const woodTex = createCanvasNoiseTexture({
      size: 256,
      baseHex: '#7A5434',
      grainHex: '#4E331D',
      streakAlpha: 0.34,
      repeatX: 2,
      repeatY: 2,
    });
    const linoTex = createCanvasNoiseTexture({
      size: 256,
      baseHex: '#5A5349',
      grainHex: '#3B3630',
      streakAlpha: 0.08,
      repeatX: 4,
      repeatY: 6,
    });
    const metalCounterTex = createCanvasNoiseTexture({
      size: 256,
      baseHex: '#9BA4AA',
      grainHex: '#6F787E',
      streakAlpha: 0.16,
      repeatX: 3,
      repeatY: 1,
    });

    const woodMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.05,
    });
    const creamHullMat = new THREE.MeshStandardMaterial({
      color: 0xe6dcc5,
      roughness: 0.52,
      metalness: 0.12,
    });
    const stripeTanMat = new THREE.MeshStandardMaterial({
      color: 0xb67b42,
      roughness: 0.55,
      metalness: 0.12,
    });
    const stripeBrownMat = new THREE.MeshStandardMaterial({
      color: 0x5c361d,
      roughness: 0.58,
      metalness: 0.1,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x262a2e,
      roughness: 0.45,
      metalness: 0.72,
    });
    const counterTopMat = new THREE.MeshStandardMaterial({
      map: metalCounterTex,
      color: 0xffffff,
      roughness: 0.34,
      metalness: 0.65,
    });

    // Contact shadow beneath RV chassis
    const rvShadow = createContactShadowDisc(3.9, 0.52);
    rvShadow.scale.set(0.65, 1.45, 1);
    this.group.add(rvShadow);

    // 1. RV Chassis & Floor (Y = 0.45)
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.32, 6.8), darkMetalMat);
    chassis.position.set(0, 0.34, -0.1);
    chassis.castShadow = true;
    this.group.add(chassis);

    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(2.42, 0.06, 6.6),
      new THREE.MeshStandardMaterial({ map: linoTex, color: 0xffffff, roughness: 0.82 })
    );
    floor.position.set(0, 0.48, -0.1);
    floor.receiveShadow = true;
    this.group.add(floor);

    // 4 Rubber tires + chrome hubcaps
    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 18);
    wheelGeo.rotateZ(Math.PI / 2);
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x191a1c, roughness: 0.92 });
    const hubMat = new THREE.MeshStandardMaterial({ color: 0xcfd6db, roughness: 0.22, metalness: 0.88 });
    const wheelCoords: [number, number][] = [
      [-1.24, -2.05],
      [1.24, -2.05],
      [-1.24, 1.85],
      [1.24, 1.85],
    ];
    for (const [wx, wz] of wheelCoords) {
      const tire = new THREE.Mesh(wheelGeo, tireMat);
      tire.position.set(wx, 0.42, wz);
      tire.castShadow = true;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.3, 12), hubMat);
      hub.rotation.z = Math.PI / 2;
      hub.position.set(wx, 0.42, wz);
      this.group.add(tire, hub);
    }

    // 2. Left Solid Wall (exterior retro stripes + interior paneling)
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.22, 6.7), creamHullMat);
    leftWall.position.set(-1.26, 1.59, -0.1);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    this.group.add(leftWall);

    const leftInner = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.1, 6.5), woodMat);
    leftInner.position.set(-1.19, 1.56, -0.1);
    this.group.add(leftInner);

    // Classic 1986 Bounder exterior stripes on left & right walls
    const stripeL1 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.24, 6.72), stripeTanMat);
    stripeL1.position.set(-1.32, 1.28, -0.1);
    const stripeL2 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.14, 6.72), stripeBrownMat);
    stripeL2.position.set(-1.32, 1.07, -0.1);
    this.group.add(stripeL1, stripeL2);

    // 3. Right Wall WITH Wide Open Serving Window (Z in [-0.75, +0.65], Y in [1.14, 2.12])
    const rightLower = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.7, 6.7), creamHullMat);
    rightLower.position.set(1.26, 0.82, -0.1);
    rightLower.castShadow = true;
    this.group.add(rightLower);

    const rightUpper = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.56, 6.7), creamHullMat);
    rightUpper.position.set(1.26, 2.42, -0.1);
    this.group.add(rightUpper);

    const rightFrontPillar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.05, 2.45), creamHullMat);
    rightFrontPillar.position.set(1.26, 1.62, -2.22);
    const rightRearPillar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.05, 2.6), creamHullMat);
    rightRearPillar.position.set(1.26, 1.62, 1.95);
    this.group.add(rightFrontPillar, rightRearPillar);

    // Exterior Bounder stripes on right lower side
    const stripeR1 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.2, 6.72), stripeTanMat);
    stripeR1.position.set(1.32, 0.94, -0.1);
    const stripeR2 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 6.72), stripeBrownMat);
    stripeR2.position.set(1.32, 0.76, -0.1);
    this.group.add(stripeR1, stripeR2);

    // Serving window aluminum frame + striped canvas awning outside
    const windowSill = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 1.72), counterTopMat);
    windowSill.position.set(1.28, 1.15, -0.15);
    this.group.add(windowSill);

    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.05, 2.1),
      new THREE.MeshStandardMaterial({ color: 0xb67b42, roughness: 0.85 })
    );
    awning.position.set(1.72, 2.26, -0.05);
    awning.rotation.z = -0.26;
    awning.castShadow = true;
    this.group.add(awning);

    // Interactive Serving Window Drop Zone
    this.windowServeGroup.position.set(1.18, 1.18, -0.05);
    const servePad = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.03, 1.15),
      new THREE.MeshStandardMaterial({ color: 0x0b5d34, roughness: 0.45, metalness: 0.2 })
    );
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.85, 1.35),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.set(0.08, 0.42, 0);
    this.windowGlowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.16, 0.21, 24),
      new THREE.MeshStandardMaterial({
        color: 0x00e5ff,
        emissive: 0x00e5ff,
        emissiveIntensity: 1.5,
        side: THREE.DoubleSide,
      })
    );
    this.windowGlowRing.rotation.x = -Math.PI / 2;
    this.windowGlowRing.position.set(0, 0.025, 0);
    this.windowGlowRing.visible = false;
    this.windowServeGroup.add(servePad, hitBox, this.windowGlowRing);
    this.group.add(this.windowServeGroup);

    // 4. Roof, Rear Wall, Front Windshield Frame, Roof AC & Lab Exhaust Chimney
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 6.85), creamHullMat);
    roof.position.set(0, 2.72, -0.1);
    roof.castShadow = true;
    this.group.add(roof);

    const acUnit = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 1.15), creamHullMat);
    acUnit.position.set(-0.2, 2.94, 0.65);
    acUnit.castShadow = true;
    this.group.add(acUnit);

    // Lab vent chimney puffing steam in Title/Credits
    const ventPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.78, 12), darkMetalMat);
    ventPipe.position.set(-0.68, 3.12, -1.25);
    const ventCap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.12, 12), darkMetalMat);
    ventCap.position.set(-0.68, 3.55, -1.25);
    this.group.add(ventPipe, ventCap);

    const rearWall = new THREE.Mesh(new THREE.BoxGeometry(2.58, 2.25, 0.12), creamHullMat);
    rearWall.position.set(0, 1.59, 3.24);
    this.group.add(rearWall);

    // Front cab nose + open panoramic windshield (glass tinted subtly)
    const frontDashHull = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.92, 0.22), creamHullMat);
    frontDashHull.position.set(0, 0.96, -3.42);
    const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.38, 0.22), creamHullMat);
    frontHeader.position.set(0, 2.52, -3.42);
    const pillarFL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.25, 0.22), creamHullMat);
    pillarFL.position.set(-1.19, 1.82, -3.42);
    const pillarFR = pillarFL.clone();
    pillarFR.position.x = 1.19;
    const pillarMid = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.22, 0.14), darkMetalMat);
    pillarMid.position.set(0, 1.82, -3.42);
    this.group.add(frontDashHull, frontHeader, pillarFL, pillarFR, pillarMid);

    // Exterior front headlights (emissive amber/warm white)
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xfff4d4,
      emissive: 0xffd580,
      emissiveIntensity: 1.8,
    });
    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), headMat);
    hlL.position.set(-0.88, 0.85, -3.54);
    const hlR = hlL.clone();
    hlR.position.x = 0.88;
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.26, 0.08), darkMetalMat);
    grille.position.set(0, 0.84, -3.54);
    this.group.add(hlL, hlR, grille);

    // 5. Interior L-Shaped Lab Workbench Counter (120-degree forward-right workflow)
    const frontCabinet = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.68, 0.68), woodMat);
    frontCabinet.position.set(-0.02, 0.82, -1.32);
    frontCabinet.receiveShadow = true;
    const frontTop = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.05, 0.76), counterTopMat);
    frontTop.position.set(-0.02, 1.16, -1.32);
    frontTop.receiveShadow = true;
    this.group.add(frontCabinet, frontTop);

    const rightCabinet = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 1.55), woodMat);
    rightCabinet.position.set(0.92, 0.82, -0.45);
    const rightTop = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 1.62), counterTopMat);
    rightTop.position.set(0.92, 1.16, -0.45);
    rightTop.receiveShadow = true;
    this.group.add(rightCabinet, rightTop);

    // Overhead left wooden storage cabinet (holds The Blue Jar!)
    const overCab = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 1.75), woodMat);
    overCab.position.set(-1.0, 2.38, -1.0);
    const overShelf = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.04, 1.75), woodMat);
    overShelf.position.set(-0.98, 2.04, -1.0);
    this.group.add(overCab, overShelf);

    // 6. The Blue Jar (7-click Developer Cheat Drawer Easter Egg on upper-left shelf)
    this.blueJarGroup.position.set(-0.92, 2.18, -0.95);
    const jarGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.22, 14),
      new THREE.MeshPhysicalMaterial({
        color: 0xdff8ff,
        roughness: 0.14,
        metalness: 0.05,
        transparent: true,
        opacity: 0.48,
      })
    );
    const jarLid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.035, 14),
      new THREE.MeshStandardMaterial({ color: 0xb8964c, roughness: 0.38, metalness: 0.72 })
    );
    jarLid.position.y = 0.12;
    this.blueJarGlow = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 2.1,
      roughness: 0.22,
    });
    const crystals = new THREE.Mesh(new THREE.DodecahedronGeometry(0.062, 0), this.blueJarGlow);
    crystals.position.y = -0.03;
    const jarHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.32, 0.28),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.blueJarGroup.add(jarGlass, jarLid, crystals, jarHit);
    this.group.add(this.blueJarGroup);

    // 7. Dashboard & Dashboard Stereo (Front Cab, Z = -2.85)
    const dashboard = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.34, 0.65), darkMetalMat);
    dashboard.position.set(0, 1.18, -3.02);
    this.group.add(dashboard);

    this.stereoGroup.position.set(0.05, 1.44, -2.92);
    const stereoBox = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.2, 0.24), darkMetalMat);
    const speakerL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.03, 14),
      new THREE.MeshStandardMaterial({ color: 0x111316, roughness: 0.6 })
    );
    speakerL.rotation.x = Math.PI / 2;
    speakerL.position.set(-0.18, 0, 0.12);
    const speakerR = speakerL.clone();
    speakerR.position.x = 0.18;
    this.stereoGroup.add(stereoBox, speakerL, speakerR);

    for (let i = 0; i < 6; i++) {
      const barMat = new THREE.MeshStandardMaterial({
        color: i < 4 ? 0x00e5ff : 0xf59e0b,
        emissive: i < 4 ? 0x00e5ff : 0xf59e0b,
        emissiveIntensity: 1.7,
      });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.06, 0.015), barMat);
      bar.position.set(-0.075 + i * 0.03, 0, 0.122);
      this.eqBars.push(bar);
      this.stereoGroup.add(bar);
    }
    this.group.add(this.stereoGroup);

    // 8. Active Ceramic/Lab Cup on Counter (tracks live brew state!)
    this.cupOnCounter.position.set(0.62, 1.19, -0.78);
    const cupBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.044, 0.14, 16),
      new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.35, metalness: 0.04 })
    );
    cupBody.position.y = 0.07;
    const cupSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.05, 0.058, 16),
      new THREE.MeshStandardMaterial({ color: 0x0b5d34, roughness: 0.78 })
    );
    cupSleeve.position.y = 0.068;

    this.cupLiquidMat = new THREE.MeshStandardMaterial({
      color: 0x3b2314,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.2,
    });
    this.cupLiquidMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.01, 16), this.cupLiquidMat);
    this.cupLiquidMesh.position.y = 0.132;
    this.cupLiquidMesh.visible = false;

    this.cupFoamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.053, 0.053, 0.014, 16),
      new THREE.MeshStandardMaterial({ color: 0xf7ebd9, roughness: 0.55 })
    );
    this.cupFoamMesh.position.y = 0.136;
    this.cupFoamMesh.visible = false;

    this.cupOnCounter.add(cupBody, cupSleeve, this.cupLiquidMesh, this.cupFoamMesh);
    this.cupOnCounter.visible = false;
    this.group.add(this.cupOnCounter);

    // 9. Warm RV Overhead Work Lamp
    this.interiorLight = new THREE.PointLight(0xffe0b2, 3.2, 7.5, 1.4);
    this.interiorLight.position.set(0.0, 2.48, -0.8);
    this.group.add(this.interiorLight);

    const lampFixture = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.05, 0.16),
      new THREE.MeshStandardMaterial({
        color: 0xfff5e0,
        emissive: 0xffdfaa,
        emissiveIntensity: 1.5,
      })
    );
    lampFixture.position.set(0, 2.63, -0.9);
    this.group.add(lampFixture);
  }

  setStereoBpm(bpm: number): void {
    this.stereoBpm = bpm;
  }

  setWindowHighlight(active: boolean): void {
    this.windowGlowRing.visible = active;
  }

  updateCupVisual(state: {
    hasBean: boolean;
    brewed: boolean;
    burnt: boolean;
    hasMilk: boolean;
    reagent: 'none' | 'chili_p' | 'blue_syrup';
  }): void {
    this.cupOnCounter.visible = state.hasBean;
    this.cupLiquidMesh.visible = state.brewed;
    this.cupFoamMesh.visible = state.brewed && state.hasMilk && state.reagent !== 'blue_syrup';

    if (state.burnt) {
      this.cupLiquidMat.color.setHex(0x1e1610);
      this.cupLiquidMat.emissive.setHex(0x000000);
      this.cupLiquidMat.emissiveIntensity = 0;
    } else if (state.reagent === 'blue_syrup') {
      this.cupLiquidMat.color.setHex(0x00e5ff);
      this.cupLiquidMat.emissive.setHex(0x00e5ff);
      this.cupLiquidMat.emissiveIntensity = 2.4;
    } else if (state.reagent === 'chili_p') {
      this.cupLiquidMat.color.setHex(0x8c2711);
      this.cupLiquidMat.emissive.setHex(0x551205);
      this.cupLiquidMat.emissiveIntensity = 0.5;
    } else {
      this.cupLiquidMat.color.setHex(0x3e2212);
      this.cupLiquidMat.emissive.setHex(0x000000);
      this.cupLiquidMat.emissiveIntensity = 0;
    }
  }

  update(_dt: number, elapsed: number): void {
    const beatHz = this.stereoBpm / 60;
    for (let i = 0; i < this.eqBars.length; i++) {
      const h = 0.35 + Math.abs(Math.sin(elapsed * beatHz * Math.PI + i * 0.85)) * 1.15;
      this.eqBars[i].scale.y = h;
    }
    this.blueJarGlow.emissiveIntensity = 1.7 + Math.sin(elapsed * 2.6) * 0.5;
    if (this.windowGlowRing.visible) {
      const s = 1 + Math.sin(elapsed * 5.2) * 0.14;
      this.windowGlowRing.scale.set(s, s, 1);
    }
  }

  dispose(): void {
    disposeObject3D(this.group);
  }
}
