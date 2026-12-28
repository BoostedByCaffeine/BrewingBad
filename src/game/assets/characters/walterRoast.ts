import * as THREE from 'three/webgpu';
import { disposeObject3D } from '../../core/disposeUtils';
import { createFabricPBRMaterial } from '../../core/ProceduralPBRFactory';
import type { ReagentId, StationId } from '../../types';

import { BrewActionQueue, easeBellCurve, easeInOutCubic, easeOutBack, smoothstep } from '../../core/BrewActionQueue';

export type WalterActionKind =
  | StationId
  | 'grind'
  | 'boil'
  | 'pour_transfer'
  | 'steam'
  | 'pump_syrup'
  | 'sprinkle_reagent'
  | 'edible'
  | 'serve'
  | 'wipe'
  | 'calibrate'
  | 'restock'
  | 'dump';

export interface WalterRig {
  group: THREE.Group;
  setOutfit: (outfit: 'hazmat' | 'olive') => void;
  setHoveredStation: (ndcX: number, ndcY: number, active: boolean) => void;
  setWalkMotion: (speedNorm: number, bobPhase: number) => void;
  setLookVelocity: (yawVel: number, pitchVel: number) => void;
  setReagentHint: (reagent: ReagentId) => void;
  triggerAction: (action: WalterActionKind) => void;
  triggerGloveSnap: () => void;
  update: (dt: number, elapsed: number, isBoiling?: boolean, boilerTempC?: number) => void;
  dispose: () => void;
}

export type WalterFirstPersonRig = WalterRig;

interface BuiltGlovedHand {
  root: THREE.Group;
  wrist: THREE.Group;
  fingers: THREE.Group[];
  thumb: THREE.Group;
  propSocket: THREE.Group;
}

/**
 * Slim, anatomically proportioned yellow-hazmat sleeve + blue nitrile gloved hand
 * with an articulated wrist pivot and handheld tool socket.
 */
function buildSlimGlovedHand(
  side: -1 | 1,
  suitMat: THREE.Material,
  gloveMat: THREE.Material,
  cuffTapeMat: THREE.Material
): BuiltGlovedHand {
  const root = new THREE.Group();

  // Slim tapered forearm (radius 0.044 at elbow -> 0.029 at wrist; far leaner than chunky tubes)
  const sleevePts = [
    new THREE.Vector2(0.045, -0.34),
    new THREE.Vector2(0.041, -0.22),
    new THREE.Vector2(0.034, -0.11),
    new THREE.Vector2(0.029, -0.025),
    new THREE.Vector2(0.027, 0.0),
  ];
  const sleeveGeo = new THREE.LatheGeometry(sleevePts, 16);
  sleeveGeo.rotateX(Math.PI / 2);
  const sleeve = new THREE.Mesh(sleeveGeo, suitMat);
  sleeve.castShadow = false;
  root.add(sleeve);

  // Subtle folded seam strip along outer forearm
  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.006, 0.28), cuffTapeMat);
  seam.position.set(side * 0.036, 0.006, -0.17);
  root.add(seam);

  // Hazmat-to-glove protective cuff seal band
  const cuffBand = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.033, 0.036, 16), cuffTapeMat);
  cuffBand.rotation.x = Math.PI / 2;
  cuffBand.position.set(0, 0, -0.015);
  root.add(cuffBand);

  // Rolled nitrile glove rim
  const gloveRim = new THREE.Mesh(new THREE.TorusGeometry(0.029, 0.0055, 8, 16), gloveMat);
  gloveRim.position.set(0, 0, 0.006);
  root.add(gloveRim);

  // Separate wrist pivot so tool tilts, pours, and squeezes read naturally
  const wrist = new THREE.Group();
  wrist.position.set(0, 0, 0.014);
  root.add(wrist);

  // Sculpted tapered palm (slim profile)
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.026, 0.082), gloveMat);
  palm.position.set(0, 0, 0.042);
  wrist.add(palm);

  const knuckleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.066, 12), gloveMat);
  knuckleBar.rotation.z = Math.PI / 2;
  knuckleBar.position.set(0, 0.002, 0.082);
  wrist.add(knuckleBar);

  // 4 slender articulated fingers
  const fingers: THREE.Group[] = [];
  const fingerSpecs = [
    { x: -0.024, len: 0.058, r: 0.0072 },
    { x: -0.008, len: 0.066, r: 0.0075 },
    { x: 0.008, len: 0.062, r: 0.0073 },
    { x: 0.024, len: 0.05, r: 0.0066 },
  ];
  for (const spec of fingerSpecs) {
    const fGroup = new THREE.Group();
    fGroup.position.set(spec.x * side, 0.001, 0.082);

    const prox = new THREE.Mesh(new THREE.CylinderGeometry(spec.r * 0.9, spec.r, spec.len * 0.56, 10), gloveMat);
    prox.rotation.x = Math.PI / 2;
    prox.position.z = spec.len * 0.28;

    const tipPivot = new THREE.Group();
    tipPivot.position.z = spec.len * 0.54;
    tipPivot.rotation.x = 0.42;
    const dist = new THREE.Mesh(new THREE.CapsuleGeometry(spec.r * 0.82, spec.len * 0.34, 6, 8), gloveMat);
    dist.rotation.x = Math.PI / 2;
    dist.position.z = spec.len * 0.2;
    tipPivot.add(dist);

    fGroup.add(prox, tipPivot);
    wrist.add(fGroup);
    fingers.push(fGroup);
  }

  // Articulated opposable thumb
  const thumb = new THREE.Group();
  thumb.position.set(-0.034 * side, -0.003, 0.038);
  thumb.rotation.set(0.18, side * 0.55, -side * 0.28);
  const thumbMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.038, 6, 8), gloveMat);
  thumbMesh.rotation.x = Math.PI / 2;
  thumbMesh.position.z = 0.024;
  thumb.add(thumbMesh);
  wrist.add(thumb);

  // Tool socket anchored cleanly inside the curled palm
  const propSocket = new THREE.Group();
  propSocket.position.set(-0.008 * side, 0.024, 0.068);
  wrist.add(propSocket);

  return { root, wrist, fingers, thumb, propSocket };
}

/**
 * First-person hands for Walter Roast with real station-specific 3D tools:
 * - Grinder: Espresso tamper with walnut handle
 * - Bunsen: Brass laboratory stopwatch with moving needle
 * - Milk: Brushed stainless barista steaming pitcher
 * - Pipette: Glass reagent dropper with dynamic Chili-P red / Blue Crema cyan fluid
 * - Edibles: Chrome bakery tongs holding a warm brownie
 * - Window: Finished coffee cup handed cleanly forward
 */
export function createWalterRoastHands(): WalterRig {
  const group = new THREE.Group();
  group.name = 'WalterFirstPersonHands';

  const suitMat = createFabricPBRMaterial({ color: 0xe6c229, pattern: 'canvas', roughness: 0.6 });
  const cuffTapeMat = new THREE.MeshStandardMaterial({ color: 0x1e252a, roughness: 0.58 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x56b9ec, roughness: 0.34, metalness: 0.04 });

  const left = buildSlimGlovedHand(-1, suitMat, gloveMat, cuffTapeMat);
  const right = buildSlimGlovedHand(1, suitMat, gloveMat, cuffTapeMat);
  group.add(left.root, right.root);

  // Shared materials for handheld tools
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xd4dbe3, roughness: 0.25, metalness: 0.88 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a438, roughness: 0.3, metalness: 0.84 });
  const walnutMat = new THREE.MeshStandardMaterial({ color: 0x5e341b, roughness: 0.55 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe8f6ff,
    roughness: 0.1,
    transparent: true,
    opacity: 0.52,
  });

  // 1. Espresso Tamper (Grinder)
  const tamperProp = new THREE.Group();
  const tamperBase = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.016, 18), steelMat);
  tamperBase.position.y = -0.048;
  const tamperHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.013, 0.088, 14), walnutMat);
  tamperHandle.position.y = 0.004;
  const tamperCap = new THREE.Mesh(new THREE.SphereGeometry(0.019, 12, 10), walnutMat);
  tamperCap.position.y = 0.048;
  tamperProp.add(tamperBase, tamperHandle, tamperCap);
  tamperProp.visible = false;
  right.propSocket.add(tamperProp);

  // 2. Brass Lab Stopwatch (Bunsen Boil)
  const timerProp = new THREE.Group();
  const watchCase = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.012, 20), brassMat);
  watchCase.rotation.x = Math.PI / 2 - 0.38;
  const watchDial = new THREE.Mesh(
    new THREE.CircleGeometry(0.028, 18),
    new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.35 })
  );
  watchDial.position.set(0, 0.003, -0.007);
  watchDial.rotation.x = Math.PI - 0.38;
  const watchNeedle = new THREE.Mesh(
    new THREE.BoxGeometry(0.003, 0.022, 0.002),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xdc2626, emissiveIntensity: 0.6 })
  );
  watchNeedle.position.set(0, 0.004, -0.009);
  const watchCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.014, 10), brassMat);
  watchCrown.position.set(0, 0.037, -0.012);
  timerProp.add(watchCase, watchDial, watchNeedle, watchCrown);
  timerProp.position.set(0, 0.014, 0.01);
  timerProp.visible = false;
  right.propSocket.add(timerProp);

  // 3. Brushed Steel Milk Steaming Pitcher (Milk)
  const pitcherProp = new THREE.Group();
  const pitcherBody = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.042, 0.105, 18), steelMat);
  const pitcherFoam = new THREE.Mesh(
    new THREE.CircleGeometry(0.032, 16),
    new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.72 })
  );
  pitcherFoam.rotation.x = -Math.PI / 2;
  pitcherFoam.position.y = 0.044;
  const pitcherHandle = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0045, 8, 14, Math.PI), steelMat);
  pitcherHandle.rotation.z = -Math.PI / 2;
  pitcherHandle.position.set(0.038, 0.005, 0);
  pitcherProp.add(pitcherBody, pitcherFoam, pitcherHandle);
  pitcherProp.position.set(-0.02, 0.01, 0.02);
  pitcherProp.visible = false;
  right.propSocket.add(pitcherProp);

  // 4. Precision Glass Reagent Pipette (Pipette)
  const pipetteProp = new THREE.Group();
  const pipBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.016, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0x1e2428, roughness: 0.75 })
  );
  pipBulb.scale.set(0.85, 1.35, 0.85);
  pipBulb.position.y = 0.048;
  const pipTube = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.0035, 0.115, 12), glassMat);
  pipTube.position.y = -0.014;
  const pipLiquidMat = new THREE.MeshStandardMaterial({
    color: 0x00e5ff,
    emissive: 0x00e5ff,
    emissiveIntensity: 1.4,
    roughness: 0.18,
  });
  const pipLiquid = new THREE.Mesh(new THREE.CylinderGeometry(0.0052, 0.0028, 0.068, 10), pipLiquidMat);
  pipLiquid.position.y = -0.032;
  pipetteProp.add(pipBulb, pipTube, pipLiquid);
  pipetteProp.rotation.set(0.28, 0, 0.15);
  pipetteProp.visible = false;
  right.propSocket.add(pipetteProp);

  // 5. Bakery Tongs + Brownie (Edibles)
  const edibleProp = new THREE.Group();
  const tongA = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.01, 0.11), steelMat);
  tongA.position.set(-0.014, 0, 0.025);
  tongA.rotation.y = 0.1;
  const tongB = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.01, 0.11), steelMat);
  tongB.position.set(0.014, 0, 0.025);
  tongB.rotation.y = -0.1;
  const brownie = new THREE.Mesh(
    new THREE.BoxGeometry(0.046, 0.026, 0.046),
    new THREE.MeshStandardMaterial({ color: 0x452212, roughness: 0.88 })
  );
  brownie.position.set(0, 0, 0.068);
  edibleProp.add(tongA, tongB, brownie);
  edibleProp.visible = false;
  right.propSocket.add(edibleProp);

  // 6. Finished Coffee Cup (Window Serve)
  const serveCupProp = new THREE.Group();
  const cupBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.028, 0.095, 18),
    new THREE.MeshStandardMaterial({ color: 0xfaf7f2, roughness: 0.42 })
  );
  const cupSleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0345, 0.0315, 0.036, 18),
    new THREE.MeshStandardMaterial({ color: 0x0b5d34, roughness: 0.72 })
  );
  const cupLid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.038, 0.012, 18),
    new THREE.MeshStandardMaterial({ color: 0x1e2428, roughness: 0.48 })
  );
  cupLid.position.y = 0.052;
  serveCupProp.add(cupBody, cupSleeve, cupLid);
  serveCupProp.position.set(0, 0.015, 0.024);
  serveCupProp.visible = false;
  right.propSocket.add(serveCupProp);

  // 7. Microfiber Counter Wipe Cloth (Phase 2 RV Activity)
  const towelProp = new THREE.Group();
  const towelFold = new THREE.Mesh(
    new THREE.BoxGeometry(0.088, 0.016, 0.072),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 })
  );
  const towelStripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.089, 0.017, 0.014),
    new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.85 })
  );
  towelStripe.position.z = 0.02;
  towelProp.add(towelFold, towelStripe);
  towelProp.position.set(0, -0.01, 0.022);
  towelProp.visible = false;
  right.propSocket.add(towelProp);

  const allProps = [tamperProp, timerProp, pitcherProp, pipetteProp, edibleProp, serveCupProp, towelProp];
  const hideAllProps = () => {
    for (let i = 0; i < allProps.length; i++) {
      allProps[i].visible = false;
    }
  };

  // Comfortable lower-corner framing well inside near plane & clear of counter meshes
  const baseLeftPos = new THREE.Vector3(-0.27, -0.255, -0.35);
  const baseRightPos = new THREE.Vector3(0.27, -0.255, -0.35);

  type NormalizedWalterAction =
    | 'grinder'
    | 'bunsen'
    | 'pour_transfer'
    | 'milk'
    | 'pump_syrup'
    | 'sprinkle_reagent'
    | 'edibles'
    | 'window'
    | 'wipe'
    | 'calibrate'
    | 'restock'
    | 'dump';

  const actionQueue = new BrewActionQueue<NormalizedWalterAction>(3);
  let activeReagentHint: ReagentId = 'blue_syrup';
  let gloveSnapTimer = 0;
  let hoverNdcX = 0;
  let hoverNdcY = 0;
  let hoverActive = false;
  let walkSpeedNorm = 0;
  let walkBobPhase = 0;
  let lookLagX = 0;
  let lookLagY = 0;
  let lookLagVelX = 0;
  let lookLagVelY = 0;

  return {
    group,
    setOutfit(outfit) {
      if (outfit === 'olive') {
        suitMat.color.setHex(0x636f4b);
        cuffTapeMat.color.setHex(0x3f4730);
      } else {
        suitMat.color.setHex(0xe6c229);
        cuffTapeMat.color.setHex(0x1e252a);
      }
    },
    setHoveredStation(ndcX, ndcY, active) {
      hoverNdcX = Math.max(-0.8, Math.min(0.8, ndcX));
      hoverNdcY = Math.max(-0.6, Math.min(0.6, ndcY));
      hoverActive = active;
    },
    setWalkMotion(speedNorm, bobPhase) {
      walkSpeedNorm = speedNorm;
      walkBobPhase = bobPhase;
    },
    setLookVelocity(yawVel, pitchVel) {
      lookLagVelX += Math.max(-4, Math.min(4, yawVel)) * 0.16;
      lookLagVelY += Math.max(-4, Math.min(4, pitchVel)) * 0.14;
    },
    setReagentHint(reagent) {
      activeReagentHint = reagent;
      if (reagent === 'chili_p') {
        pipLiquidMat.color.setHex(0xef4444);
        pipLiquidMat.emissive.setHex(0xdc2626);
      } else if (reagent === 'ricin_amon') {
        pipLiquidMat.color.setHex(0xf59e0b);
        pipLiquidMat.emissive.setHex(0xd97706);
      } else {
        pipLiquidMat.color.setHex(0x00e5ff);
        pipLiquidMat.emissive.setHex(0x00e5ff);
      }
    },
    triggerAction(action) {
      let normalized: NormalizedWalterAction;
      let duration = 0.58;
      if (action === 'grind' || action === 'grinder') {
        normalized = 'grinder';
        duration = 0.6;
      } else if (action === 'pour_transfer') {
        normalized = 'pour_transfer';
        duration = 0.72;
      } else if (action === 'boil' || action === 'bunsen') {
        normalized = 'bunsen';
        duration = 0.54;
      } else if (action === 'steam' || action === 'milk') {
        normalized = 'milk';
        duration = 0.78;
      } else if (action === 'pump_syrup') {
        normalized = 'pump_syrup';
        duration = 0.52;
      } else if (action === 'sprinkle_reagent') {
        normalized = 'sprinkle_reagent';
        duration = 0.56;
      } else if (action === 'pipette') {
        normalized = activeReagentHint === 'blue_syrup' ? 'pump_syrup' : 'sprinkle_reagent';
        duration = activeReagentHint === 'blue_syrup' ? 0.52 : 0.56;
      } else if (action === 'edible' || action === 'edibles') {
        normalized = 'edibles';
        duration = 0.62;
      } else if (action === 'wipe') {
        normalized = 'wipe';
        duration = 0.72;
      } else if (action === 'calibrate') {
        normalized = 'calibrate';
        duration = 0.54;
      } else if (action === 'restock') {
        normalized = 'restock';
        duration = 0.58;
      } else if (action === 'dump') {
        normalized = 'dump';
        duration = 0.48;
      } else {
        normalized = 'window';
        duration = 0.62;
      }
      actionQueue.enqueue(normalized, duration);
    },
    triggerGloveSnap() {
      gloveSnapTimer = 0.36;
    },
    update(dt, elapsed, isBoiling = false, boilerTempC = 72) {
      // Tactile damped mouselook inertia lag & spring settle on Walter's gloved hands
      const cDt = Math.min(dt, 0.04);
      lookLagVelX += (-lookLagX * 42 - lookLagVelX * 8.5) * cDt;
      lookLagVelY += (-lookLagY * 42 - lookLagVelY * 8.5) * cDt;
      lookLagX = Math.max(-0.045, Math.min(0.045, lookLagX + lookLagVelX * cDt));
      lookLagY = Math.max(-0.035, Math.min(0.035, lookLagY + lookLagVelY * cDt));

      const idleBreath = Math.sin(elapsed * 2.15) * 0.0055;
      const stride = walkSpeedNorm;
      const swayX = Math.cos(walkBobPhase) * 0.018 * stride + lookLagX;
      const bobY = Math.abs(Math.sin(walkBobPhase)) * 0.016 * stride - lookLagY;
      const swingZ = Math.sin(walkBobPhase) * 0.026 * stride;

      // Subtle anticipation bias when hovering an interactive lab station
      const aimX = hoverActive ? hoverNdcX * 0.028 : 0;
      const aimY = hoverActive ? hoverNdcY * 0.018 : 0;
      const aimZ = hoverActive ? -0.018 : 0;

      // Natural relaxed rest pose angled inward & gently down
      let lx = baseLeftPos.x + swayX + aimX * 0.45;
      let ly = baseLeftPos.y + idleBreath - bobY + aimY * 0.45;
      let lz = baseLeftPos.z + swingZ + aimZ * 0.4;
      let lRx = 0.08 - stride * 0.05;
      let lRy = Math.PI - 0.34;
      let lRz = -0.22;
      let lWristX = 0.08;
      let lWristZ = 0;
      let lCurl = 0.42;

      let rx = baseRightPos.x + swayX + aimX;
      let ry = baseRightPos.y - idleBreath - bobY + aimY;
      let rz = baseRightPos.z - swingZ + aimZ;
      let rRx = 0.08 - stride * 0.05 + (hoverActive ? 0.06 : 0);
      let rRy = Math.PI + 0.34 - aimX * 1.4;
      let rRz = 0.22;
      let rWristX = 0.08;
      let rWristZ = 0;
      let rCurl = hoverActive ? 0.56 : 0.42;

      if (gloveSnapTimer > 0) {
        gloveSnapTimer = Math.max(0, gloveSnapTimer - dt);
        const snap = easeBellCurve(1 - gloveSnapTimer / 0.36, 0.32, 0.68);
        lx += 0.075 * snap;
        rx -= 0.075 * snap;
        ly += 0.055 * snap;
        ry += 0.055 * snap;
        lWristZ = -0.35 * snap;
        rWristZ = 0.35 * snap;
        lCurl = Math.max(lCurl, 0.85 * snap);
        rCurl = Math.max(rCurl, 0.85 * snap);
      }

      hideAllProps();
      const sample = actionQueue.step(dt);

      if (sample.active && sample.kind) {
        const t = sample.t;
        const env = sample.envelope;
        const propScale = Math.max(0.01, easeOutBack(Math.min(1, env * 1.15), 0.7));

        if (sample.kind === 'grinder') {
          // Espresso tamper double-tamp press with firm settle bounce
          tamperProp.visible = true;
          tamperProp.scale.setScalar(propScale);
          const tampStroke = Math.pow(Math.sin(t * Math.PI * 2), 2) * 0.032 * env;
          rx -= 0.1 * env;
          ry += 0.09 * env - tampStroke;
          rz -= 0.055 * env;
          rRx += 0.24 * env;
          rWristX = -0.28 * env - tampStroke * 3.5;
          rCurl = 0.92;
          lx += 0.065 * env;
          ly += 0.035 * env;
          lCurl = 0.74;
        } else if (sample.kind === 'bunsen') {
          // Brass valve twist + lab stopwatch lift
          timerProp.visible = true;
          timerProp.scale.setScalar(propScale);
          rx -= 0.08 * env;
          ry += 0.095 * env;
          rz -= 0.04 * env;
          rRx += 0.34 * env;
          rRy -= 0.18 * env;
          rCurl = 0.85;
          watchNeedle.rotation.z = -elapsed * 6.5;
          // Left hand twists brass gas valve smoothly
          lx += 0.05 * env;
          ly += 0.04 * env;
          lWristZ = -0.45 * Math.sin(t * Math.PI);
          lCurl = 0.76;
        } else if (sample.kind === 'pour_transfer') {
          // Arced extraction transfer: left hand tilts vessel while right hand steadies cup
          serveCupProp.visible = true;
          serveCupProp.scale.setScalar(propScale);
          const arcPhase = easeInOutCubic(smoothstep(0.15, 0.82, t));
          const tiltCurve = Math.sin(arcPhase * Math.PI);
          lx += 0.11 * env;
          ly += 0.095 * env + tiltCurve * 0.025;
          lz -= 0.06 * env;
          lWristZ = -0.68 * tiltCurve;
          lRx += 0.22 * env;
          lCurl = 0.84;

          rx -= 0.075 * env;
          ry += 0.055 * env;
          rz -= 0.05 * env;
          rWristX = -0.14 * env;
          rCurl = 0.72;
        } else if (sample.kind === 'milk') {
          // Two-phase milk steamer: steam whirl (0..0.42) -> smooth arced pitcher pour & return (0.42..1)
          pitcherProp.visible = true;
          pitcherProp.scale.setScalar(propScale);
          const pourPhase = smoothstep(0.36, 0.85, t);
          const pourArc = Math.sin(pourPhase * Math.PI);
          const steamShake = t < 0.4 ? Math.sin(elapsed * 28) * 0.005 * env : 0;
          rx -= (0.08 + pourArc * 0.065) * env;
          ry += (0.07 + pourArc * 0.048) * env + steamShake;
          rz -= (0.04 + pourArc * 0.045) * env;
          rWristZ = 0.72 * pourArc;
          rWristX = -0.18 * pourArc;
          rRx += 0.2 * env;
          rCurl = 0.88;
          lx += 0.05 * pourArc;
          ly += 0.03 * pourArc;
          lCurl = 0.65;
        } else if (sample.kind === 'pump_syrup') {
          // Dedicated syrup pump depress + brisk elastic rebound stroke
          pipetteProp.visible = true;
          pipetteProp.scale.setScalar(propScale);
          const depress = smoothstep(0.18, 0.44, t) * (1 - smoothstep(0.46, 0.78, t));
          const rebound = Math.sin(smoothstep(0.45, 0.92, t) * Math.PI) * 0.014;
          rx -= 0.115 * env;
          ry += 0.115 * env - depress * 0.048 + rebound;
          rz -= 0.062 * env;
          rRx += 0.26 * env + depress * 0.16;
          rWristX = -0.32 * env - depress * 0.22;
          rCurl = 0.94;
          lx += 0.05 * env;
          ly += 0.028 * env;
          lCurl = 0.66;
        } else if (sample.kind === 'sprinkle_reagent') {
          // Distinct tilt-and-shake sprinkle cadence for dry spices (Chili-P / Ricin-amon)
          pipetteProp.visible = true;
          pipetteProp.scale.setScalar(propScale);
          const shake = Math.sin(t * Math.PI * 5) * 0.022 * env;
          rx -= 0.11 * env - shake * 0.4;
          ry += 0.11 * env + Math.abs(shake) * 0.65;
          rz -= 0.06 * env;
          rRx += 0.3 * env;
          rWristZ = 0.48 * env + shake * 8.5;
          rWristX = -0.26 * env;
          rCurl = 0.92;
        } else if (sample.kind === 'edibles') {
          // Bakery tongs lift out of warmer hood -> arced drop + settle onto cup pad
          edibleProp.visible = true;
          edibleProp.scale.setScalar(propScale);
          const liftArc = Math.sin(t * Math.PI);
          const settleDip = smoothstep(0.58, 0.85, t) * (1 - smoothstep(0.85, 1.0, t)) * 0.024;
          rx -= (0.08 + liftArc * 0.03) * env;
          ry += (0.065 + liftArc * 0.04) * env - settleDip;
          rz -= 0.07 * env;
          rRx += 0.2 * env;
          rWristX = -0.22 * settleDip * 18;
          rCurl = 0.84;
        } else if (sample.kind === 'wipe') {
          // Smooth horizontal figure-8 microfiber towel wipe across counter bench
          towelProp.visible = true;
          towelProp.scale.setScalar(propScale);
          const sweepX = Math.sin(t * Math.PI * 3) * 0.095 * env;
          const sweepZ = Math.cos(t * Math.PI * 3) * 0.024 * env;
          rx -= 0.09 * env - sweepX;
          ry += 0.03 * env;
          rz -= 0.085 * env + sweepZ;
          rRx -= 0.12 * env;
          rWristZ = -sweepX * 2.2;
          rCurl = 0.68;
        } else if (sample.kind === 'calibrate') {
          // Crisp brass purge valve turn & hold
          const twist = Math.sin(t * Math.PI) * 0.72;
          lx += 0.095 * env;
          ly += 0.075 * env;
          lz -= 0.06 * env;
          lWristZ = -twist;
          lCurl = 0.88;
        } else if (sample.kind === 'restock') {
          // Dual-hand neat cup-stack / canister tidy lift & place
          const lift = Math.sin(t * Math.PI);
          rx -= 0.085 * env;
          ry += (0.06 + lift * 0.045) * env;
          rz -= 0.06 * env;
          lx += 0.075 * env;
          ly += (0.05 + lift * 0.035) * env;
          lCurl = 0.82;
          rCurl = 0.82;
        } else if (sample.kind === 'dump') {
          // Brisk wrist-flick discard tilt
          serveCupProp.visible = true;
          serveCupProp.scale.setScalar(propScale);
          const flip = easeInOutCubic(smoothstep(0.18, 0.72, t));
          rx -= 0.08 * env;
          ry += 0.06 * env;
          rWristZ = 1.15 * flip * env;
          rCurl = 0.82;
        } else {
          // Arced forward cup delivery to serving window / Express Curb
          serveCupProp.visible = true;
          serveCupProp.scale.setScalar(propScale);
          const forwardArc = Math.sin(t * Math.PI);
          rx -= 0.115 * env;
          ry += (0.08 + forwardArc * 0.03) * env;
          rz -= (0.08 + forwardArc * 0.04) * env;
          rRx += 0.16 * env;
          rWristX = -0.14 * forwardArc;
          rCurl = 0.78;
          lx += 0.055 * env;
          ly += 0.04 * env;
          lCurl = 0.54;
        }
      } else if (isBoiling) {
        // Live Bunsen monitoring stance: brass stopwatch raised cleanly in right hand!
        timerProp.visible = true;
        timerProp.scale.setScalar(1);
        watchNeedle.rotation.z = -elapsed * 5.2;
        rx -= 0.065;
        ry += 0.08 + Math.sin(elapsed * 5.5) * 0.005;
        rz -= 0.025;
        rRx += 0.32;
        rRy -= 0.18;
        rCurl = 0.86;
        // Left hand poised steadily over Bunsen valve — raises into instinctive heat-shield flex above 98C!
        if (boilerTempC > 98) {
          const heatStress = Math.min(1, (boilerTempC - 98) / 4.5);
          lx += 0.055 * heatStress;
          ly += 0.075 * heatStress + Math.sin(elapsed * 14) * 0.004 * heatStress;
          lz += 0.02 * heatStress;
          lRx += 0.42 * heatStress;
          lWristX = -0.35 * heatStress;
          lCurl = 0.25;
        } else {
          ly += 0.025;
          lCurl = 0.58;
        }
      }

      const k = 1 - Math.exp(-18 * dt);
      left.root.position.x += (lx - left.root.position.x) * k;
      left.root.position.y += (ly - left.root.position.y) * k;
      left.root.position.z += (lz - left.root.position.z) * k;
      left.root.rotation.x += (lRx - left.root.rotation.x) * k;
      left.root.rotation.y += (lRy - left.root.rotation.y) * k;
      left.root.rotation.z += (lRz - left.root.rotation.z) * k;
      left.wrist.rotation.x += (lWristX - left.wrist.rotation.x) * k;
      left.wrist.rotation.z += (lWristZ - left.wrist.rotation.z) * k;

      right.root.position.x += (rx - right.root.position.x) * k;
      right.root.position.y += (ry - right.root.position.y) * k;
      right.root.position.z += (rz - right.root.position.z) * k;
      right.root.rotation.x += (rRx - right.root.rotation.x) * k;
      right.root.rotation.y += (rRy - right.root.rotation.y) * k;
      right.root.rotation.z += (rRz - right.root.rotation.z) * k;
      right.wrist.rotation.x += (rWristX - right.wrist.rotation.x) * k;
      right.wrist.rotation.z += (rWristZ - right.wrist.rotation.z) * k;

      for (let i = 0; i < 4; i++) {
        const lTarget = lCurl + i * 0.05;
        const rTarget = rCurl + i * 0.05;
        left.fingers[i].rotation.x += (lTarget - left.fingers[i].rotation.x) * k;
        right.fingers[i].rotation.x += (rTarget - right.fingers[i].rotation.x) * k;
      }
    },
    dispose() {
      disposeObject3D(group);
    },
  };
}

export const createWalterFirstPersonRig = createWalterRoastHands;
