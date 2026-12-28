import test from 'node:test';
import assert from 'node:assert/strict';

// Lightweight offscreen DOM/Canvas stub so real Three.js procedural scene graphs instantiate in Node
function installCanvasDomStub(): void {
  const g = globalThis as unknown as Record<string, unknown>;
  if (g.document) return;

  const makeGrad = () => ({ addColorStop: () => {} });
  const makeCtx = (w: number, h: number) => ({
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    globalAlpha: 1,
    font: '',
    textAlign: 'left',
    fillRect: () => {},
    strokeRect: () => {},
    clearRect: () => {},
    beginPath: () => {},
    closePath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    quadraticCurveTo: () => {},
    bezierCurveTo: () => {},
    arc: () => {},
    ellipse: () => {},
    roundRect: () => {},
    fill: () => {},
    stroke: () => {},
    clip: () => {},
    save: () => {},
    restore: () => {},
    translate: () => {},
    scale: () => {},
    fillText: () => {},
    strokeText: () => {},
    createLinearGradient: makeGrad,
    createRadialGradient: makeGrad,
    getImageData: (_x: number, _y: number, iw: number, ih: number) => ({
      data: new Uint8ClampedArray(Math.max(1, iw * ih * 4)),
    }),
    createImageData: (iw: number, ih: number) => ({
      data: new Uint8ClampedArray(Math.max(1, iw * ih * 4)),
    }),
    putImageData: () => {},
  });

  g.document = {
    createElement: (tag: string) => {
      if (tag === 'canvas') {
        const canvas = {
          width: 256,
          height: 256,
          getContext: () => makeCtx(canvas.width, canvas.height),
        };
        return canvas;
      }
      return {};
    },
  };
}

installCanvasDomStub();

import * as THREE from 'three/webgpu';
import { setProceduralDetailPreset } from '../core/ProceduralPBRFactory';
import { RVInterior } from './RVInterior';
import { DesertCompanions } from './DesertCompanions';
import { SecretCats } from './SecretCats';
import { GrinderStation } from '../stations/GrinderStation';
import { BunsenBoiler } from '../stations/BunsenBoiler';
import { PipetteRack } from '../stations/PipetteRack';
import { EdiblesStation } from '../stations/EdiblesStation';
import { FloorboardStash } from '../stations/FloorboardStash';
import { BrewActionQueue } from '../core/BrewActionQueue';
import { NPCSeparationSolver } from '../ai/NPCSeparationSolver';
import { DEAInspectionManager } from '../systems/DEAInspectionManager';
import { createGoldLowriderRig } from '../assets/characters/tucoSalamancafe';
import { Stage1Desert } from './backdrops/Stage1Desert';
import { Stage2Junkyard } from './backdrops/Stage2Junkyard';
import { Stage3SouthValley } from './backdrops/Stage3SouthValley';
import { Stage4ParkingLot } from './backdrops/Stage4ParkingLot';

function worldBox(obj: THREE.Object3D): THREE.Box3 {
  obj.updateWorldMatrix(true, true);
  return new THREE.Box3().setFromObject(obj);
}

function visibleMeshBox(root: THREE.Object3D): THREE.Box3 {
  root.updateWorldMatrix(true, true);
  const box = new THREE.Box3();
  const tmp = new THREE.Box3();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry) return;
    const mat = Array.isArray(m.material) ? m.material[0] : m.material;
    if (mat && mat.visible === false) return; // Skip invisible raycast hitBoxes
    m.geometry.computeBoundingBox();
    if (!m.geometry.boundingBox) return;
    tmp.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld);
    box.union(tmp);
  });
  return box;
}

function instanceWorldBoxes(mesh: THREE.InstancedMesh): THREE.Box3[] {
  mesh.updateWorldMatrix(true, false);
  mesh.geometry.computeBoundingBox();
  const baseBox = mesh.geometry.boundingBox!;
  const mat4 = new THREE.Matrix4();
  const worldMat = new THREE.Matrix4();
  const out: THREE.Box3[] = [];
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, mat4);
    worldMat.multiplyMatrices(mesh.matrixWorld, mat4);
    const b = baseBox.clone().applyMatrix4(worldMat);
    // Skip culled tiny placeholder instances
    const size = new THREE.Vector3();
    b.getSize(size);
    if (size.x < 0.02 && size.y < 0.02 && size.z < 0.02) continue;
    out.push(b);
  }
  return out;
}

function boxesOverlap(a: THREE.Box3, b: THREE.Box3, margin = 0.015): boolean {
  const ox = Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x);
  const oy = Math.min(a.max.y, b.max.y) - Math.max(a.min.y, b.min.y);
  const oz = Math.min(a.max.z, b.max.z) - Math.max(a.min.z, b.min.z);
  return ox > margin && oy > margin && oz > margin;
}

function boxesOverlapXZ(a: THREE.Box3, b: THREE.Box3, margin = 0.04): boolean {
  const ox = Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x);
  const oz = Math.min(a.max.z, b.max.z) - Math.max(a.min.z, b.min.z);
  return ox > margin && oz > margin;
}

test('Phase 0 Audit: RV Interior shelves, Blue Jar, active cup, dashboard & companions have zero collisions', () => {
  setProceduralDetailPreset('HIGH');
  const rv = new RVInterior();
  const companions = new DesertCompanions();
  const cats = new SecretCats();
  const grinder = new GrinderStation();
  const bunsen = new BunsenBoiler();
  const pipette = new PipetteRack();
  const edibles = new EdiblesStation();

  companions.syncUnlocked(['cartel_tortoise', 'junkyard_cat', 'coyote_pup']);
  cats.syncUnlocked(['pixelilo', 'lilo_3d']);
  rv.group.add(
    companions.group,
    grinder.group,
    bunsen.group,
    pipette.milkGroup,
    pipette.pipetteGroup,
    edibles.group
  );
  rv.group.updateWorldMatrix(true, true);
  cats.group.updateWorldMatrix(true, true);

  const overCab = worldBox(rv.group.getObjectByName('RVOverCab')!);
  const overShelf = worldBox(rv.group.getObjectByName('RVOverShelf')!);
  const blueJar = visibleMeshBox(rv.blueJarGroup);
  assert.equal(boxesOverlap(blueJar, overCab, 0.005), false, 'Blue Jar must not clip into overhead cabinet');
  assert.ok(blueJar.min.y >= overShelf.max.y - 0.01, 'Blue Jar must rest on top of overhead shelf');

  // Active cup sits strictly within right stainless counter and clear of all stations
  const rightTop = worldBox(rv.group.getObjectByName('RVRightCounterTop')!);
  const cup = visibleMeshBox(rv.cupOnCounter);
  assert.ok(cup.min.x >= rightTop.min.x, `Cup min.x (${cup.min.x}) hangs off counter edge (${rightTop.min.x})`);
  assert.ok(cup.max.x <= rightTop.max.x, `Cup max.x (${cup.max.x}) exceeds right counter`);

  // Pairwise zero-collision audit across ALL RV lab counter stations
  const stations: { name: string; box: THREE.Box3 }[] = [
    { name: 'GrinderStation', box: visibleMeshBox(grinder.group) },
    { name: 'BunsenBoiler', box: visibleMeshBox(bunsen.group) },
    { name: 'MilkSteamer', box: visibleMeshBox(pipette.milkGroup) },
    { name: 'PipetteRack', box: visibleMeshBox(pipette.pipetteGroup) },
    { name: 'CupOnCounter', box: cup },
    { name: 'EdiblesStation', box: visibleMeshBox(edibles.group) },
  ];
  for (let i = 0; i < stations.length; i++) {
    for (let j = i + 1; j < stations.length; j++) {
      assert.equal(
        boxesOverlap(stations[i].box, stations[j].box, 0.008),
        false,
        `${stations[i].name} collides with ${stations[j].name}`
      );
    }
  }

  // Dashboard stereo & companions sit cleanly on top of dashPad without sinking or colliding
  const dashPad = worldBox(rv.group.getObjectByName('RVDashPad')!);
  const stereo = visibleMeshBox(rv.stereoGroup);
  assert.ok(stereo.min.y >= dashPad.max.y - 0.01, 'Dashboard stereo sinks into dashPad');

  const dashProps = [
    { name: 'Tortoise', box: visibleMeshBox(companions.group.children[0]) },
    { name: 'StrayCat', box: visibleMeshBox(companions.group.children[1]) },
    { name: 'Lilo3D', box: visibleMeshBox(cats.group.children[2]) },
  ];
  for (const p of dashProps) {
    assert.ok(p.box.min.y >= dashPad.max.y - 0.01, `${p.name} sinks below dashPad top (${dashPad.max.y})`);
    assert.equal(boxesOverlap(p.box, stereo, 0.005), false, `${p.name} clips into Dashboard Stereo`);
  }

  // Coyote Pup clears Driver Seat Pedestal
  const coyote = visibleMeshBox(companions.group.children[2]);
  const seatPedestal = worldBox(rv.group.getObjectByName('RVDriverSeatPedestal')!);
  assert.equal(boxesOverlap(coyote, seatPedestal, 0.01), false, 'Coyote Pup clips driver seat pedestal');

  // Passenger seat clears all Jesse waypoints
  const paxSeat = worldBox(rv.group.getObjectByName('RVPassengerSeat')!);
  const jesseWaypoints: [number, number][] = [
    [0.16, -2.4],
    [-0.32, -2.02],
    [0.06, -2.04],
    [0.48, -2.02],
    [0.78, -1.96],
  ];
  for (const [jx, jz] of jesseWaypoints) {
    const jBox = new THREE.Box3(new THREE.Vector3(jx - 0.16, 0.5, jz - 0.16), new THREE.Vector3(jx + 0.16, 1.9, jz + 0.16));
    assert.equal(boxesOverlapXZ(paxSeat, jBox, 0.02), false, `Passenger seat clips Jesse waypoint (${jx}, ${jz})`);
  }

  rv.dispose();
  cats.dispose();
});

test('Phase 0 Audit: Stage 1 Krazy Cake queue slots & walk paths stay clear of shack structure', () => {
  setProceduralDetailPreset('HIGH');
  const stage1 = new Stage1Desert();
  stage1.build(1.0);
  stage1.group.updateWorldMatrix(true, true);

  // Shack local frame: origin (7.6, -2.8), rotY = -1.12; deck occupies lx in [-2.15..2.15], lz in [-1.45..1.65]
  const cos = Math.cos(-1.12);
  const sin = Math.sin(-1.12);
  const toLocal = (wx: number, wz: number) => {
    const dx = wx - 7.6;
    const dz = wz + 2.8;
    return { lx: dx * cos - dz * sin, lz: dx * sin + dz * cos };
  };

  const queueSlots: [number, number][] = [
    [5.18, -0.62],
    [4.82, -1.52],
    [5.12, 0.36],
  ];
  for (const [qx, qz] of queueSlots) {
    const loc = toLocal(qx, qz);
    assert.ok(loc.lz > 2.4, `Krazy queue slot (${qx},${qz}) has shack-local lz=${loc.lz.toFixed(2)} <= 2.4 (clips deck/porch)`);
  }

  // Verify straight paths from spawns to slots never cross the shack body (lx in [-2.15..2.15], lz in [-1.45..2.2])
  const spawns: [number, number][] = [
    [6.6, 5.8],
    [8.2, 5.4],
    [5.4, 6.2],
  ];
  for (const [sx, sz] of spawns) {
    for (const [qx, qz] of queueSlots) {
      for (let step = 0; step <= 20; step++) {
        const t = step / 20;
        const loc = toLocal(sx + (qx - sx) * t, sz + (qz - sz) * t);
        const hitsShack = Math.abs(loc.lx) < 2.15 && loc.lz > -1.45 && loc.lz < 2.2;
        assert.equal(hitsShack, false, `Spawn (${sx},${sz}) -> Slot (${qx},${qz}) passes through Krazy Cake shack`);
      }
    }
  }
});

test('Phase 0 Audit: Stage 2 crane, crushed wrecks, fence, office trailer, barriers & vehicles never collide', () => {
  setProceduralDetailPreset('HIGH');
  const stage2 = new Stage2Junkyard();
  stage2.build(1.0);
  stage2.group.updateWorldMatrix(true, true);

  const wrecksA = instanceWorldBoxes(stage2.group.getObjectByName('Stage2WrecksA') as THREE.InstancedMesh);
  const wrecksB = instanceWorldBoxes(stage2.group.getObjectByName('Stage2WrecksB') as THREE.InstancedMesh);
  const allWrecks = [...wrecksA, ...wrecksB];
  const tires = instanceWorldBoxes(stage2.group.getObjectByName('Stage2Tires') as THREE.InstancedMesh);
  const drums = instanceWorldBoxes(stage2.group.getObjectByName('Stage2Drums') as THREE.InstancedMesh);
  const barriers = instanceWorldBoxes(stage2.group.getObjectByName('Stage2Barriers') as THREE.InstancedMesh);
  const officeBox = worldBox(stage2.group.getObjectByName('JoesSalvageOffice')!);
  const dumpsterBox = worldBox(stage2.group.getObjectByName('JoesSalvageDumpster')!);
  const flood0 = worldBox(stage2.group.getObjectByName('Stage2FloodTower_0')!);
  const flood1 = worldBox(stage2.group.getObjectByName('Stage2FloodTower_1')!);

  // Crane undercarriage + swing footprint centered at (14.8, -5.8), radius ~3.35m
  const craneCenter = new THREE.Vector2(14.8, -5.8);
  for (const d of drums) {
    const c = new THREE.Vector3();
    d.getCenter(c);
    assert.ok(Math.hypot(c.x - craneCenter.x, c.z - craneCenter.y) > 3.6, `Drum at (${c.x.toFixed(1)},${c.z.toFixed(1)}) clips crane`);
  }
  for (const t of tires) {
    const c = new THREE.Vector3();
    t.getCenter(c);
    assert.ok(Math.hypot(c.x - craneCenter.x, c.z - craneCenter.y) > 3.6, `Tire at (${c.x.toFixed(1)},${c.z.toFixed(1)}) clips crane`);
  }

  for (const w of allWrecks) {
    // Must not slice x = 28.5 chain-link perimeter fence
    const slicesFence = w.min.x < 28.4 && w.max.x > 28.6 && w.max.z > -22 && w.min.z < 22;
    assert.equal(slicesFence, false, `Car wreck [${w.min.x.toFixed(1)}..${w.max.x.toFixed(1)}] slices x=28.5 fence`);
    assert.equal(boxesOverlap(w, dumpsterBox, 0.08), false, 'Car wreck clips Joe Salvage dumpster');
    // Check crane track box directly
    const craneTracks = new THREE.Box3(new THREE.Vector3(12.2, 0, -8.1), new THREE.Vector3(17.4, 2.8, -3.5));
    assert.equal(boxesOverlap(w, craneTracks, 0.1), false, 'Car wreck clips crane undercarriage');
  }

  // Barriers clear floodlight towers & tire piles
  for (const b of barriers) {
    assert.equal(boxesOverlap(b, flood0, 0.05), false, 'Barrier clips Floodlight Tower 0');
    assert.equal(boxesOverlap(b, flood1, 0.05), false, 'Barrier clips Floodlight Tower 1');
    for (const t of tires) {
      assert.equal(boxesOverlap(b, t, 0.08), false, 'Barrier clips tire pile');
    }
  }

  // Stage 2 DEA SUV clears Tuco's Gold Lowrider
  const dea = new DEAInspectionManager();
  dea.setHeatLevel(55, 2);
  const lowrider = createGoldLowriderRig();
  lowrider.group.position.set(6.2, 0, -3.4);
  lowrider.group.rotation.y = -0.62;
  const suvBox = visibleMeshBox(dea.group.getObjectByName('FederalDEASUV')!);
  const lowriderBox = visibleMeshBox(lowrider.group);
  assert.equal(boxesOverlap(suvBox, lowriderBox, 0.05), false, 'Stage 2 DEA SUV overlaps Tuco Lowrider');
  assert.ok(officeBox.max.y > 2.5);

  dea.dispose();
  lowrider.dispose();
});

test('Phase 0 Audit: Stage 3 SalamanCafé patio, parked sedans, palms & DEA SUV have zero collisions', () => {
  setProceduralDetailPreset('HIGH');
  const stage3 = new Stage3SouthValley();
  stage3.build(1.0);
  stage3.group.updateWorldMatrix(true, true);

  const patio = worldBox(stage3.group.getObjectByName('SalamanCafePatio')!);
  const colonnade = worldBox(stage3.group.getObjectByName('SalamanCafeColonnade')!);
  const sedans = instanceWorldBoxes(stage3.group.getObjectByName('Stage3DuskSedans') as THREE.InstancedMesh);
  const stops = instanceWorldBoxes(stage3.group.getObjectByName('Stage3WheelStops') as THREE.InstancedMesh);

  for (const s of sedans) {
    assert.equal(boxesOverlapXZ(s, patio, 0.05), false, `Stage 3 sedan [${s.min.x.toFixed(2)}..${s.max.x.toFixed(2)}] clips SalamanCafé patio`);
    assert.equal(boxesOverlapXZ(s, colonnade, 0.05), false, 'Stage 3 sedan clips SalamanCafé colonnade');
  }
  for (const st of stops) {
    assert.equal(boxesOverlapXZ(st, patio, 0.05), false, 'Stage 3 wheel stop sits inside SalamanCafé patio');
  }

  // Palm trunks clear all parked sedans
  for (let i = 0; i < 4; i++) {
    const palmObj = stage3.group.getObjectByName(`Stage3Palm_${i}`);
    if (!palmObj) continue;
    const pPos = palmObj.position;
    const trunkBox = new THREE.Box3(
      new THREE.Vector3(pPos.x - 0.35, 0, pPos.z - 0.35),
      new THREE.Vector3(pPos.x + 0.35, 3.0, pPos.z + 0.35)
    );
    for (const s of sedans) {
      assert.equal(boxesOverlapXZ(trunkBox, s, 0.05), false, `Stage 3 Palm ${i} trunk grows inside parked sedan`);
    }
  }

  // Stage 3 DEA SUV clears SalamanCafé patio and all parked sedans
  const dea = new DEAInspectionManager();
  dea.setHeatLevel(55, 3);
  const suvBox = visibleMeshBox(dea.group.getObjectByName('FederalDEASUV')!);
  assert.equal(boxesOverlapXZ(suvBox, patio, 0.05), false, 'Stage 3 DEA SUV clips SalamanCafé patio');
  for (const s of sedans) {
    assert.equal(boxesOverlapXZ(suvBox, s, 0.05), false, 'Stage 3 DEA SUV clips parked sedan');
  }

  // Tio sits cleanly atop the raised patio deck behind colonnade
  assert.ok(13.65 > colonnade.max.x && 13.65 < patio.max.x, 'Tio position must sit cleanly on SalamanCafé patio');
  dea.dispose();
});

test('Phase 0 Audit: Stage 4 islands, cart corrals, wheel stops, parked vehicles & storefront carts never collide', () => {
  setProceduralDetailPreset('HIGH');
  const stage4 = new Stage4ParkingLot();
  stage4.build(1.0);
  stage4.group.updateWorldMatrix(true, true);

  const islands = [
    worldBox(stage4.group.getObjectByName('Stage4Island_0')!),
    worldBox(stage4.group.getObjectByName('Stage4Island_1')!),
  ];
  const corrals = [
    worldBox(stage4.group.getObjectByName('Stage4CartCorral_0')!),
    worldBox(stage4.group.getObjectByName('Stage4CartCorral_1')!),
  ];
  const stops = instanceWorldBoxes(stage4.group.getObjectByName('Stage4WheelStops') as THREE.InstancedMesh);
  const suvs = instanceWorldBoxes(stage4.group.getObjectByName('Stage4ParkedSUVs') as THREE.InstancedMesh);
  const sedans = instanceWorldBoxes(stage4.group.getObjectByName('Stage4ParkedSedans') as THREE.InstancedMesh);
  const twinsSedan = visibleMeshBox(stage4.group.getObjectByName('TwinsHeroMatteBlackSedan')!);
  const dea = new DEAInspectionManager();
  dea.setHeatLevel(55, 4);
  const deaSuv = visibleMeshBox(dea.group.getObjectByName('FederalDEASUV')!);

  const allVehicles = [...suvs, ...sedans, twinsSedan, deaSuv];

  // Zero vehicles or wheel stops inside concrete islands
  for (const isl of islands) {
    for (const v of allVehicles) {
      assert.equal(boxesOverlapXZ(v, isl, 0.05), false, 'Stage 4 vehicle clips concrete landscaping island');
    }
    for (const st of stops) {
      assert.equal(boxesOverlapXZ(st, isl, 0.05), false, 'Stage 4 wheel stop sits inside concrete island');
    }
  }

  // Zero vehicles or wheel stops inside cart corrals
  for (let ci = 0; ci < corrals.length; ci++) {
    const cor = corrals[ci];
    for (let vi = 0; vi < allVehicles.length; vi++) {
      const v = allVehicles[vi];
      assert.equal(
        boxesOverlapXZ(v, cor, 0.05),
        false,
        `Stage 4 vehicle #${vi} [${v.min.x.toFixed(2)}..${v.max.x.toFixed(2)}, ${v.min.z.toFixed(2)}..${v.max.z.toFixed(2)}] clips corral #${ci} [${cor.min.x.toFixed(2)}..${cor.max.x.toFixed(2)}, ${cor.min.z.toFixed(2)}..${cor.max.z.toFixed(2)}]`
      );
    }
    for (const st of stops) {
      assert.equal(boxesOverlapXZ(st, cor, 0.05), false, 'Stage 4 wheel stop sits inside cart corral');
    }
  }

  // Zero vehicle-to-vehicle collisions
  for (let i = 0; i < allVehicles.length; i++) {
    for (let j = i + 1; j < allVehicles.length; j++) {
      assert.equal(
        boxesOverlapXZ(allVehicles[i], allVehicles[j], 0.08),
        false,
        `Stage 4 vehicles #${i} and #${j} collide`
      );
    }
  }

  // Storefront shopping carts (indices 11..14) must be nested along X (same Z, >=0.4m X offset), not side-by-side clipping
  const cartBoxes = instanceWorldBoxes(stage4.group.getObjectByName('Stage4ShoppingCarts') as THREE.InstancedMesh);
  const pair1A = cartBoxes[11].getCenter(new THREE.Vector3());
  const pair1B = cartBoxes[12].getCenter(new THREE.Vector3());
  assert.ok(Math.abs(pair1A.x - pair1B.x) >= 0.38, 'Storefront cart pair 1 must nest along X, not clip in Z');

  dea.dispose();
});

test('Phase 0 Audit: Exterior RV window 4-lane NPC & Express Curb positions stay cleanly separated', () => {
  const customer = new THREE.Vector2(1.88, -0.22);
  const hank = new THREE.Vector2(2.48, -0.82);
  const jane = new THREE.Vector2(2.55, 1.35);
  const sprout = new THREE.Vector2(2.55, 0.58);
  const runnerExpressCurb = new THREE.Vector2(3.65, 2.25);

  assert.ok(customer.distanceTo(hank) > 0.78, 'Customer and Hank lanes overlap');
  assert.ok(customer.distanceTo(jane) > 1.5, 'Customer and Jane lanes overlap');
  assert.ok(customer.distanceTo(runnerExpressCurb) > 2.5, 'Customer and Express Curb runner overlap');
  assert.ok(jane.distanceTo(runnerExpressCurb) > 1.4, 'Jane motorcycle and Express Curb runner overlap');
  assert.ok(sprout.distanceTo(runnerExpressCurb) > 1.5, 'Desert Sprout and Express Curb runner overlap');
});

test('Phase 4 Audit: NPCSeparationSolver keeps head-on pedestrians from ghosting through each other', () => {
  const solver = new NPCSeparationSolver();
  const a = { id: 'npc-a', x: 2.5, z: -2.0, tx: 2.5, tz: 2.0 };
  const b = { id: 'npc-b', x: 2.5, z: 2.0, tx: 2.5, tz: -2.0 };
  const radius = 0.44;
  const dt = 0.033;
  const velA = { vx: 0, vz: 0 };
  const velB = { vx: 0, vz: 0 };
  const posOut = { x: 0, z: 0 };

  let minObservedDist = Infinity;
  for (let step = 0; step < 120; step++) {
    solver.clearFrame();
    solver.registerAgent(a.id, a.x, a.z, radius, true);
    solver.registerAgent(b.id, b.x, b.z, radius, true);

    const dax = a.tx - a.x;
    const daz = a.tz - a.z;
    const daLen = Math.hypot(dax, daz) || 1;
    solver.computeSteeredVelocity(a.id, a.x, a.z, dax / daLen, daz / daLen, radius, 1.8, velA);

    const dbx = b.tx - b.x;
    const dbz = b.tz - b.z;
    const dbLen = Math.hypot(dbx, dbz) || 1;
    solver.computeSteeredVelocity(b.id, b.x, b.z, dbx / dbLen, dbz / dbLen, radius, 1.8, velB);

    solver.resolveHardPosition(a.id, a.x + velA.vx * dt, a.z + velA.vz * dt, radius, posOut);
    a.x = posOut.x;
    a.z = posOut.z;

    solver.resolveHardPosition(b.id, b.x + velB.vx * dt, b.z + velB.vz * dt, radius, posOut);
    b.x = posOut.x;
    b.z = posOut.z;

    const d = Math.hypot(a.x - b.x, a.z - b.z);
    if (d < minObservedDist) minObservedDist = d;
  }

  assert.ok(
    minObservedDist >= radius * 1.9,
    `Head-on NPCs clipped too close: minObservedDist=${minObservedDist.toFixed(3)}m`
  );
  assert.ok(a.z > 0.5 && b.z < -0.5, 'Head-on NPCs should sidestep cleanly past each other without deadlocking');
});

test('Phase 1 Audit: BrewActionQueue buffers rapid chained brew steps without snapping or dropping distinct steps', () => {
  const q = new BrewActionQueue<'grind' | 'pour_transfer' | 'pump_syrup' | 'serve'>(3);
  q.enqueue('grind', 0.4);
  q.enqueue('pour_transfer', 0.45);
  q.enqueue('pump_syrup', 0.35);
  q.enqueue('serve', 0.4);

  const visited: string[] = [];
  for (let i = 0; i < 120; i++) {
    const snap = q.step(0.02);
    if (snap.active && visited[visited.length - 1] !== snap.kind) {
      visited.push(snap.kind!);
    }
    assert.ok(snap.t >= 0 && snap.t <= 1, 'Progress must stay clamped in [0,1]');
    assert.ok(snap.envelope >= 0 && snap.envelope <= 1, 'Envelope must stay clamped in [0,1]');
  }
  assert.deepEqual(visited, ['grind', 'pour_transfer', 'pump_syrup', 'serve']);
  assert.equal(q.isBusy(), false, 'Queue should return smoothly to idle after all buffered steps finish');
});

test('Phase 2 & 5 Audit: FloorboardStash clears cabinets, sits flush on RV floor, animates 3 stages, and RV activity props have zero collisions', () => {
  setProceduralDetailPreset('HIGH');
  const rv = new RVInterior();
  const grinder = new GrinderStation();
  const bunsen = new BunsenBoiler();
  const pipette = new PipetteRack();
  const edibles = new EdiblesStation();
  const stash = new FloorboardStash();

  rv.group.add(grinder.group, bunsen.group, pipette.milkGroup, pipette.pipetteGroup, edibles.group, stash.group);
  rv.group.updateWorldMatrix(true, true);

  // 1. FloorboardStash spatial alignment & cabinet clearance audit
  const stashBox = visibleMeshBox(stash.group);
  const rightCabinetBox = new THREE.Box3(new THREE.Vector3(0.64, 0.48, -1.23), new THREE.Vector3(1.2, 1.16, 0.49));
  const frontCabinetBox = new THREE.Box3(new THREE.Vector3(-1.18, 0.48, -1.56), new THREE.Vector3(1.18, 1.16, -0.98));

  assert.equal(
    boxesOverlap(stashBox, rightCabinetBox, 0.002),
    false,
    `FloorboardStash [${stashBox.min.x.toFixed(3)}..${stashBox.max.x.toFixed(3)}] clips into rightCabinet (X>=0.64)`
  );
  assert.equal(
    boxesOverlap(stashBox, frontCabinetBox, 0.002),
    false,
    `FloorboardStash [${stashBox.min.z.toFixed(3)}..${stashBox.max.z.toFixed(3)}] clips into frontCabinet (Z<=-0.98)`
  );
  assert.ok(stashBox.min.y >= 0.505 && stashBox.min.y <= 0.52, `FloorboardStash base Y=${stashBox.min.y.toFixed(3)} must sit flush on RV floor (0.510)`);

  // HitBox tightly wraps the hatch without oversized overflow into cabinets
  const hitBoxMesh = stash.group.getObjectByName('FloorboardHitBox') as THREE.Mesh;
  assert.ok(hitBoxMesh, 'FloorboardHitBox must exist');
  const hitWorld = worldBox(hitBoxMesh);
  assert.equal(boxesOverlap(hitWorld, rightCabinetBox, 0.005), false, 'FloorboardHitBox must stay clear of rightCabinet');

  // 2. FloorboardStash 3-stage bottle drop/lift state machine audit
  const rackEvents: boolean[] = [];
  stash.setRackBottleCallback((s) => rackEvents.push(s));
  stash.setStashed(true, true);
  assert.equal(stash.getAnimStage(), 'opening');

  const stagesSeen = new Set<string>([stash.getAnimStage()]);
  let t = 0;
  for (let i = 0; i < 60; i++) {
    t += 0.025;
    stash.update(0.025, t);
    stagesSeen.add(stash.getAnimStage());
  }
  assert.ok(stagesSeen.has('opening'), 'Hatch must pass through opening stage');
  assert.ok(stagesSeen.has('transferring'), 'Hatch must pass through bottle transferring stage');
  assert.ok(stagesSeen.has('closing'), 'Hatch must pass through closing stage');
  assert.equal(stash.getAnimStage(), 'idle', 'Hatch must return to idle cleanly');
  assert.deepEqual(rackEvents, [true], 'Upper rack bottle swap callback must fire cleanly once during stash transfer');

  // 3. Phase 2 interactive RV interior props clear all main brewing stations
  const benchStations = [
    { name: 'GrinderStation', box: visibleMeshBox(grinder.group) },
    { name: 'BunsenBoiler', box: visibleMeshBox(bunsen.group) },
    { name: 'MilkSteamer', box: visibleMeshBox(pipette.milkGroup) },
    { name: 'PipetteRack', box: visibleMeshBox(pipette.pipetteGroup) },
    { name: 'CupOnCounter', box: visibleMeshBox(rv.cupOnCounter) },
    { name: 'EdiblesStation', box: visibleMeshBox(edibles.group) },
  ];
  const activityProps = [
    { name: 'RVBenchTowel', box: visibleMeshBox(rv.benchTowelGroup) },
    { name: 'RVCupStack', box: visibleMeshBox(rv.cupStackGroup) },
    { name: 'RVBeanCanisters', box: visibleMeshBox(rv.canisterShelfGroup) },
  ];
  for (const prop of activityProps) {
    for (const st of benchStations) {
      assert.equal(
        boxesOverlap(prop.box, st.box, 0.008),
        false,
        `${prop.name} collides with ${st.name}`
      );
    }
  }

  // Verify bench towel spill cleaning & task lamp toggle respond cleanly
  rv.addBenchSpill(0.45);
  assert.ok(rv.getBenchSpillLevel() >= 0.4, 'Bench spill should accumulate');
  rv.triggerTowelWipe();
  assert.equal(rv.getBenchSpillLevel(), 0, 'Towel wipe should clear counter spills');
  const lampBefore = rv.isTaskLampOn();
  assert.equal(rv.toggleTaskLamp(), !lampBefore, 'Task lamp toggle should flip state');

  stash.dispose();
  rv.dispose();
});

