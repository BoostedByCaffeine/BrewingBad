import * as THREE from 'three/webgpu';
import { disposeObject3D } from '../../core/disposeUtils';
import { createFabricPBRMaterial } from '../../core/ProceduralPBRFactory';
import type { ReagentId, StationId } from '../../types';

export type WalterActionKind =
  | StationId
  | 'grind'
  | 'boil'
  | 'steam'
  | 'edible'
  | 'serve'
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

  const hideAllProps = () => {
    tamperProp.visible = false;
    timerProp.visible = false;
    pitcherProp.visible = false;
    pipetteProp.visible = false;
    edibleProp.visible = false;
    serveCupProp.visible = false;
  };

  // Comfortable lower-corner framing well inside near plane & clear of counter meshes
  const baseLeftPos = new THREE.Vector3(-0.27, -0.255, -0.35);
  const baseRightPos = new THREE.Vector3(0.27, -0.255, -0.35);

  let actionTimer = 0;
  let actionStation: StationId | null = null;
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
      const normalized: StationId =
        action === 'grind' || action === 'grinder'
          ? 'grinder'
          : action === 'boil' || action === 'bunsen'
            ? 'bunsen'
            : action === 'steam' || action === 'milk'
              ? 'milk'
              : action === 'pipette'
                ? 'pipette'
                : action === 'edible' || action === 'edibles'
                  ? 'edibles'
                  : 'window';
      actionStation = normalized;
      actionTimer = 0.56;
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
        const snap = Math.sin((1 - gloveSnapTimer / 0.36) * Math.PI);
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

      if (actionTimer > 0) {
        actionTimer = Math.max(0, actionTimer - dt);
        const t = 1 - actionTimer / 0.56; // 0 -> 1
        const pulse = Math.sin(t * Math.PI);

        if (actionStation === 'grinder') {
          tamperProp.visible = true;
          const tampBounce = Math.sin(t * Math.PI * 2) * 0.018 * pulse;
          rx -= 0.1 * pulse;
          ry += 0.085 * pulse - tampBounce;
          rz -= 0.055 * pulse;
          rRx += 0.22 * pulse;
          rWristX = -0.25 * pulse;
          rCurl = 0.92;
          // Left hand steadies portafilter edge
          lx += 0.06 * pulse;
          ly += 0.03 * pulse;
          lCurl = 0.72;
        } else if (actionStation === 'bunsen') {
          timerProp.visible = true;
          rx -= 0.08 * pulse;
          ry += 0.095 * pulse;
          rz -= 0.04 * pulse;
          rRx += 0.34 * pulse;
          rRy -= 0.18 * pulse;
          rCurl = 0.85;
          watchNeedle.rotation.z = -elapsed * 6.5;
        } else if (actionStation === 'milk') {
          pitcherProp.visible = true;
          const pourTilt = Math.sin(t * Math.PI) * 0.65;
          rx -= 0.11 * pulse;
          ry += 0.09 * pulse;
          rz -= 0.05 * pulse;
          rWristZ = pourTilt;
          rRx += 0.18 * pulse;
          rCurl = 0.88;
        } else if (actionStation === 'pipette') {
          pipetteProp.visible = true;
          const dropPulse = Math.sin(t * Math.PI * 3) * 0.012;
          rx -= 0.12 * pulse;
          ry += 0.105 * pulse + dropPulse;
          rz -= 0.06 * pulse;
          rRx += 0.28 * pulse;
          rWristX = -0.35 * pulse;
          rCurl = 0.96;
        } else if (actionStation === 'edibles') {
          edibleProp.visible = true;
          rx -= 0.09 * pulse;
          ry += 0.075 * pulse;
          rz -= 0.065 * pulse;
          rRx += 0.18 * pulse;
          rCurl = 0.84;
        } else if (actionStation === 'window') {
          serveCupProp.visible = true;
          rx -= 0.11 * pulse;
          ry += 0.095 * pulse;
          rz -= 0.09 * pulse;
          rRx += 0.15 * pulse;
          rCurl = 0.78;
          lx += 0.05 * pulse;
          ly += 0.035 * pulse;
          lCurl = 0.52;
        }
      } else if (isBoiling) {
        // Live Bunsen monitoring stance: brass stopwatch raised cleanly in right hand!
        timerProp.visible = true;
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
