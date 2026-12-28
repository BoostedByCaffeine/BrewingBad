import * as THREE from 'three/webgpu';
import {
  pass,
  mrt,
  output,
  emissive,
  renderOutput,
  screenUV,
  float,
  vec3,
  vec4,
  mix,
  clamp,
  dot,
  uniform,
  Fn,
} from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { GRAPHICS_PRESETS } from './GraphicsConfig';
import type { GraphicsPreset } from '../types';
import type { HorizonPalette } from '../scene/WorldComposer';

interface StageGradeSpec {
  shadowTint: [number, number, number];
  highlightTint: [number, number, number];
  saturation: number;
  contrast: number;
}

const STAGE_COLOR_GRADES: Record<number, StageGradeSpec> = {
  1: { shadowTint: [1.0, 0.98, 0.96], highlightTint: [1.04, 1.0, 0.94], saturation: 1.06, contrast: 1.03 },
  2: { shadowTint: [0.98, 0.97, 0.96], highlightTint: [1.05, 0.98, 0.92], saturation: 0.99, contrast: 1.05 },
  3: { shadowTint: [0.97, 0.95, 1.03], highlightTint: [1.06, 0.98, 0.92], saturation: 1.05, contrast: 1.05 },
  4: { shadowTint: [0.96, 0.98, 1.04], highlightTint: [0.95, 1.0, 1.06], saturation: 1.0, contrast: 1.06 },
};

export interface BrewingBadRendererBundle {
  renderer: THREE.WebGPURenderer;
  renderPipeline: THREE.RenderPipeline | null;
  canvas: HTMLCanvasElement;
  isSoftwareGl: boolean;
  backendName: 'WebGPU' | 'WebGL2';
  renderFrame: (scene: THREE.Scene, camera: THREE.PerspectiveCamera) => void;
  setSize: (width: number, height: number) => void;
  applyPreset: (preset: GraphicsPreset, sunLight?: THREE.DirectionalLight | null) => void;
  pruneShadowCasters: (root: THREE.Object3D, preset: GraphicsPreset) => void;
  setBloomEnabled: (enabled: boolean) => void;
  setVignetteEnabled: (enabled: boolean) => void;
  setAoEnabled: (enabled: boolean) => void;
  setSsrEnabled: (enabled: boolean) => void;
  setColorGradingEnabled: (enabled: boolean) => void;
  setFilmGrainEnabled: (enabled: boolean) => void;
  setDofEnabled: (enabled: boolean) => void;
  setStageColorGrade: (stageId: number) => void;
  setModalDofActive: (active: boolean, dt: number) => void;
  setResolutionScale: (scale: number) => void;
  getResolutionScale: () => number;
  getDrawCalls: () => number;
  markShadowsDirty: () => void;
  buildEnvironment: (scene: THREE.Scene) => THREE.Texture | null;
  buildStageEnvironment: (
    scene: THREE.Scene,
    palette: HorizonPalette,
    stageId: number,
    sunPosition?: THREE.Vector3
  ) => THREE.Texture | null;
  scheduleNextSoftwareFrame: (cb: () => void) => number;
  dispose: () => void;
}

function isSoftwareRendererString(gpu: string): boolean {
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render|ANGLE \(Google, Vulkan/i.test(gpu);
}

function inspectWebGL2SoftwareFlag(gl: WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    return isSoftwareRendererString(gpu);
  } catch {
    return false;
  }
}

function acquireWebGL2Context(
  initialCanvas: HTMLCanvasElement,
  replaceCanvas: () => HTMLCanvasElement
): { canvas: HTMLCanvasElement; gl: WebGL2RenderingContext } | null {
  const attempts: Array<{ fresh: boolean; attrs?: WebGLContextAttributes }> = [
    {
      fresh: false,
      attrs: {
        antialias: true,
        alpha: true,
        depth: true,
        stencil: false,
        powerPreference: 'high-performance',
        failIfMajorPerformanceCaveat: false,
      },
    },
    {
      fresh: true,
      attrs: {
        antialias: false,
        alpha: true,
        depth: true,
        stencil: false,
        powerPreference: 'high-performance',
        failIfMajorPerformanceCaveat: false,
      },
    },
    {
      fresh: true,
      attrs: undefined,
    },
  ];

  let activeCanvas = initialCanvas;
  for (const attempt of attempts) {
    if (attempt.fresh) {
      activeCanvas = replaceCanvas();
    }
    try {
      const gl = (
        attempt.attrs
          ? activeCanvas.getContext('webgl2', attempt.attrs)
          : activeCanvas.getContext('webgl2')
      ) as WebGL2RenderingContext | null;
      if (gl && typeof gl.getSupportedExtensions === 'function') {
        return { canvas: activeCanvas, gl };
      }
    } catch {
      // Try next context configuration on a fresh canvas
    }
  }
  return null;
}

async function probeWebGPUAdapter(): Promise<{ available: boolean; isFallback: boolean }> {
  try {
    const nav = navigator as Navigator & {
      gpu?: {
        requestAdapter: (options?: { powerPreference?: string }) => Promise<{
          isFallbackAdapter?: boolean;
        } | null>;
      };
    };
    if (!nav.gpu || typeof nav.gpu.requestAdapter !== 'function') {
      return { available: false, isFallback: false };
    }
    let adapter = await nav.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) {
      adapter = await nav.gpu.requestAdapter();
    }
    if (!adapter) {
      return { available: false, isFallback: false };
    }
    const adapterAny = adapter as {
      isFallbackAdapter?: boolean;
      info?: { isFallbackAdapter?: boolean };
    };
    return {
      available: true,
      isFallback: Boolean(adapterAny.info?.isFallbackAdapter ?? adapterAny.isFallbackAdapter),
    };
  } catch {
    return { available: false, isFallback: false };
  }
}

function createStageEnvironmentScene(
  palette: HorizonPalette,
  stageId: number,
  sunPosition?: THREE.Vector3
): THREE.Scene {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(palette.fogHex);

  const domeCanvas = document.createElement('canvas');
  domeCanvas.width = 256;
  domeCanvas.height = 128;
  const ctx = domeCanvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, palette.skyTop);
  grad.addColorStop(0.32, palette.skyMid);
  grad.addColorStop(0.5, palette.skyBottom);
  grad.addColorStop(0.56, `#${palette.skirtHex.toString(16).padStart(6, '0')}`);
  grad.addColorStop(1.0, `#${palette.hemiGround.toString(16).padStart(6, '0')}`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  const domeTex = new THREE.CanvasTexture(domeCanvas);
  domeTex.colorSpace = THREE.SRGBColorSpace;
  const domeMat = new THREE.MeshBasicMaterial({ map: domeTex, side: THREE.BackSide });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(24, 24, 16), domeMat);
  envScene.add(dome);

  const hdrGain = stageId === 1 ? 3.8 : stageId === 2 ? 3.2 : stageId === 3 ? 2.6 : 1.65;
  const hdrSunColor = new THREE.Color(palette.sunColor).multiplyScalar(hdrGain);
  const sunDiscMat = new THREE.MeshBasicMaterial({ color: hdrSunColor, side: THREE.DoubleSide });
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(stageId === 4 ? 2.2 : 3.4, 20), sunDiscMat);
  const dir = sunPosition ? sunPosition.clone().normalize() : new THREE.Vector3(0.55, 0.65, 0.35).normalize();
  sunDisc.position.copy(dir).multiplyScalar(19);
  sunDisc.lookAt(0, 0, 0);
  envScene.add(sunDisc);

  const warmFillColor = new THREE.Color(stageId === 4 ? 0xdbeafe : 0xffe4c4).multiplyScalar(
    stageId === 4 ? 0.95 : 1.35
  );
  const warmFill = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10),
    new THREE.MeshBasicMaterial({ color: warmFillColor, side: THREE.DoubleSide })
  );
  warmFill.position.set(0, 12, -2);
  warmFill.rotation.x = Math.PI / 2;
  envScene.add(warmFill);

  return envScene;
}

const DEFAULT_STUDIO_PALETTE: HorizonPalette = {
  skyTop: '#2473B5',
  skyMid: '#7BBCE0',
  skyBottom: '#F5C487',
  fogHex: 0xe6bb85,
  fogDensity: 0.0085,
  horizonSilhouetteHex: '#A66A46',
  horizonGlowHex: 'rgba(248, 200, 138, 0.72)',
  skirtHex: 0xc2854d,
  sunColor: 0xffe0b2,
  sunIntensity: 2.55,
  hemiSky: 0x8dc5eb,
  hemiGround: 0x9b643b,
  hemiIntensity: 0.92,
};

export async function createBrewingBadRenderer(
  initialCanvas: HTMLCanvasElement,
  replaceCanvas: () => HTMLCanvasElement,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  initialPreset: GraphicsPreset
): Promise<BrewingBadRendererBundle> {
  const presetCfg = GRAPHICS_PRESETS[initialPreset] ?? GRAPHICS_PRESETS.HIGH;

  let activeCanvas = initialCanvas;
  let renderer: THREE.WebGPURenderer | null = null;
  let isSoftwareGl = false;

  const gpuProbe = await probeWebGPUAdapter();
  if (gpuProbe.available) {
    let candidate: THREE.WebGPURenderer | null = null;
    try {
      candidate = new THREE.WebGPURenderer({
        canvas: activeCanvas,
        antialias: !gpuProbe.isFallback,
        powerPreference: 'high-performance',
      });
      await candidate.init();
      renderer = candidate;
      isSoftwareGl = gpuProbe.isFallback;
    } catch {
      try {
        candidate?.dispose();
      } catch {
        // Ignore partial init disposal failure
      }
      renderer = null;
      activeCanvas = replaceCanvas();
    }
  }

  if (!renderer) {
    const acquired = acquireWebGL2Context(activeCanvas, replaceCanvas);
    if (!acquired) {
      throw new Error(
        'Neither WebGPU nor WebGL2 could be initialized in this browser context. Enable hardware acceleration or reload the tab.'
      );
    }
    activeCanvas = acquired.canvas;
    isSoftwareGl = inspectWebGL2SoftwareFlag(acquired.gl);

    const webglRenderer = new THREE.WebGPURenderer({
      canvas: activeCanvas,
      context: acquired.gl,
      forceWebGL: true,
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    await webglRenderer.init();
    renderer = webglRenderer;
  }

  const backend = (renderer as unknown as { backend?: { isWebGPUBackend?: boolean } }).backend;
  const backendName: 'WebGPU' | 'WebGL2' = backend?.isWebGPUBackend ? 'WebGPU' : 'WebGL2';

  let activePreset: GraphicsPreset = initialPreset;
  let resolutionScale = 1.0;

  const syncPixelRatio = () => {
    const cfg = GRAPHICS_PRESETS[activePreset] ?? GRAPHICS_PRESETS.HIGH;
    const baseDpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, cfg.maxPixelRatio);
    renderer!.setPixelRatio(Math.max(0.5, baseDpr * resolutionScale));
  };

  const syncToneMapping = (preset: GraphicsPreset) => {
    const useAgx = !isSoftwareGl && (preset === 'HIGH' || preset === 'ULTRA');
    renderer!.toneMapping = useAgx ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping;
    renderer!.toneMappingExposure = useAgx ? 1.06 : 1.05;
  };

  syncToneMapping(initialPreset);
  renderer.shadowMap.enabled = !isSoftwareGl && presetCfg.shadowsEnabled;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  let trackedSunLight: THREE.DirectionalLight | null = null;
  let shadowFrameCounter = 0;
  let shadowRefreshInterval = initialPreset === 'MEDIUM' ? 3 : 2;
  syncPixelRatio();

  // Shared live uniforms surviving RenderPipeline preset changes
  const bloomOn = uniform(1.0);
  const vignetteStrength = uniform(0.2);
  const colorGradeOn = uniform(1.0);

  const gradeShadowTint = uniform(new THREE.Vector3(1.0, 0.98, 0.96));
  const gradeHighlightTint = uniform(new THREE.Vector3(1.04, 1.0, 0.94));
  const gradeSaturation = uniform(1.06);
  const gradeContrast = uniform(1.03);

  let renderPipeline: THREE.RenderPipeline | null = null;
  let usePipelineForCurrentPreset = !isSoftwareGl && presetCfg.useRenderPipeline;
  let bloomNodeRef: ReturnType<typeof bloom> | null = null;

  const disposeCurrentPipeline = () => {
    if (renderPipeline) {
      const rpAny = renderPipeline as unknown as { dispose?: () => void };
      try {
        rpAny.dispose?.();
      } catch {
        // Safe cleanup
      }
      renderPipeline = null;
    }
    bloomNodeRef = null;
  };

  /**
   * Clean, artifact-free 2-MRT WebGPU RenderPipeline:
   * - LOW / SoftwareGL: Direct render (zero post overhead)
   * - MEDIUM / HIGH / ULTRA: Single-pass 2-MRT { output, emissive } + Selective Emissive Bloom
   *   + NaN-safe Stage Color Grading + Subtle Vignette -> AgX/ACES renderOutput -> Post-Tonemap FXAA.
   * Deliberately excludes unstable raw-normal MRT raymarchers (GTAO/SSGI/SSR/Denoise) and always-on
   * DoF so every surface stays crisp, black-spot free, and locked at high frame rates.
   */
  const rebuildPostPipeline = (preset: GraphicsPreset) => {
    const cfg = GRAPHICS_PRESETS[preset] ?? GRAPHICS_PRESETS.HIGH;
    usePipelineForCurrentPreset = !isSoftwareGl && cfg.useRenderPipeline;

    if (!usePipelineForCurrentPreset) {
      disposeCurrentPipeline();
      return;
    }

    // Reuse existing 2-MRT pipeline when switching between MEDIUM / HIGH / ULTRA (zero shader stall!)
    if (renderPipeline && bloomNodeRef) {
      bloomNodeRef.strength.value = cfg.bloomStrength;
      bloomNodeRef.radius.value = cfg.bloomRadius;
      return;
    }

    disposeCurrentPipeline();

    try {
      const rp = new THREE.RenderPipeline(renderer!);
      const scenePass = pass(scene, camera);
      scenePass.setMRT(mrt({ output, emissive }));

      const colorTex = scenePass.getTextureNode('output');
      const emissiveTex = scenePass.getTextureNode('emissive');

      // Selective bloom strictly on emissive channel (Blue Crema glow, Bunsen flame, neon signs)
      const bloomPass = bloom(emissiveTex);
      bloomPass.threshold.value = 0.22;
      bloomPass.strength.value = cfg.bloomStrength;
      bloomPass.radius.value = cfg.bloomRadius;
      bloomNodeRef = bloomPass;

      const composed = Fn(() => {
        // Clamp HDR inputs safely to eliminate any negative/NaN pixels
        const safeColor = colorTex.rgb.max(0.0);
        const safeBloom = bloomPass.rgb.max(0.0).mul(bloomOn);
        const base = safeColor.add(safeBloom);

        const luma = dot(base, vec3(0.2126, 0.7152, 0.0722));
        const satRgb = mix(vec3(luma), base, gradeSaturation);
        const tinted = satRgb.mul(mix(gradeShadowTint, gradeHighlightTint, clamp(luma, 0.0, 1.0)));
        const contrasted = tinted.sub(0.5).mul(gradeContrast).add(0.5).max(0.0);
        const graded = mix(base, contrasted, colorGradeOn);

        const dist = screenUV.sub(0.5).length();
        const vig = float(1.0).sub(dist.mul(vignetteStrength).mul(dist.mul(1.55))).clamp(0.74, 1.0);
        return vec4(graded.mul(vig), float(1.0));
      });

      // Tone-map into sRGB first via renderOutput, then apply crisp post-tonemap FXAA
      const toned = renderOutput(composed());
      rp.outputNode = fxaa(toned);
      renderPipeline = rp;
    } catch {
      renderPipeline = null;
      bloomNodeRef = null;
    }
  };

  rebuildPostPipeline(initialPreset);

  let envRenderTarget: THREE.RenderTarget | null = null;
  let envTexture: THREE.Texture | null = null;

  const disposeEnvScene = (envScene: THREE.Scene) => {
    envScene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      m.geometry?.dispose();
      if (m.material && !Array.isArray(m.material)) {
        const matWithMap = m.material as THREE.MeshBasicMaterial;
        if (matWithMap.map && matWithMap.map.isTexture && typeof matWithMap.map.dispose === 'function') {
          matWithMap.map.dispose();
        }
        m.material.dispose();
      }
    });
  };

  const buildStageEnvironment = (
    targetScene: THREE.Scene,
    palette: HorizonPalette,
    stageId: number,
    sunPosition?: THREE.Vector3
  ): THREE.Texture | null => {
    try {
      const pmrem = new THREE.PMREMGenerator(renderer!);
      const envScene = createStageEnvironmentScene(palette, stageId, sunPosition);
      const rt = pmrem.fromScene(envScene, 0.035);
      if (envRenderTarget) {
        envRenderTarget.dispose();
      }
      envRenderTarget = rt;
      envTexture = rt.texture;
      targetScene.environment = envTexture;
      targetScene.environmentIntensity =
        stageId === 1 ? 1.12 : stageId === 2 ? 1.0 : stageId === 3 ? 0.84 : 0.65;
      disposeEnvScene(envScene);
      pmrem.dispose();
      return envTexture;
    } catch {
      return null;
    }
  };

  const buildEnvironment = (targetScene: THREE.Scene): THREE.Texture | null => {
    return buildStageEnvironment(targetScene, DEFAULT_STUDIO_PALETTE, 1);
  };

  const applyPreset = (preset: GraphicsPreset, sunLight?: THREE.DirectionalLight | null) => {
    activePreset = preset;
    const cfg = GRAPHICS_PRESETS[preset] ?? GRAPHICS_PRESETS.HIGH;
    syncToneMapping(preset);
    syncPixelRatio();

    const shadowsOn = !isSoftwareGl && cfg.shadowsEnabled;
    renderer!.shadowMap.enabled = shadowsOn;
    renderer!.shadowMap.type = preset === 'MEDIUM' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    shadowRefreshInterval = preset === 'MEDIUM' ? 3 : 2;
    shadowFrameCounter = 0;
    if (sunLight) {
      trackedSunLight = sunLight;
      sunLight.castShadow = shadowsOn;
      sunLight.shadow.autoUpdate = false;
      sunLight.shadow.needsUpdate = true;
      if (shadowsOn && cfg.shadowMapSize > 0) {
        if (sunLight.shadow.mapSize.width !== cfg.shadowMapSize) {
          sunLight.shadow.mapSize.set(cfg.shadowMapSize, cfg.shadowMapSize);
          sunLight.shadow.map?.dispose();
          sunLight.shadow.map = null;
        }
      }
    }
    rebuildPostPipeline(preset);
  };

  /**
   * Prunes shadow casting on tiny/distant meshes to keep shadow-map passes fast on all presets,
   * toggles `lodTier` detail meshes, and keeps subtle contact grounding discs active across tiers.
   */
  const pruneShadowCasters = (root: THREE.Object3D, preset: GraphicsPreset) => {
    const cfg = GRAPHICS_PRESETS[preset] ?? GRAPHICS_PRESETS.HIGH;
    const tmpBox = new THREE.Box3();
    const tmpSize = new THREE.Vector3();
    const tmpWorldPos = new THREE.Vector3();
    const maxShadowDistSq = preset === 'ULTRA' ? 54 * 54 : preset === 'HIGH' ? 42 * 42 : 30 * 30;
    const minShadowDim = preset === 'ULTRA' ? 0.14 : preset === 'HIGH' ? 0.2 : 0.28;
    root.updateWorldMatrix(true, true);

    root.traverse((obj) => {
      if (obj.userData?.lowMediumContactShadow) {
        // Keep clean radial grounding discs visible across all presets for tactile bench contact
        obj.visible = true;
        return;
      }

      const lodTier = obj.userData?.lodTier as 'high' | 'medium' | undefined;
      if (lodTier === 'high') {
        obj.visible = preset === 'HIGH' || preset === 'ULTRA';
      } else if (lodTier === 'medium') {
        obj.visible = preset !== 'LOW';
      }

      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;

      if (mesh.userData.origCastShadow === undefined) {
        mesh.userData.origCastShadow = mesh.castShadow;
      }

      if (!cfg.shadowsEnabled) {
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        return;
      }

      // Transparent overlays and decals must never receive harsh shadow-acne patches
      const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      const isTransparentOverlay = Boolean(mat && mat.transparent);
      mesh.receiveShadow = !isTransparentOverlay;

      if (!mesh.userData.origCastShadow || isTransparentOverlay) {
        mesh.castShadow = false;
        return;
      }

      mesh.getWorldPosition(tmpWorldPos);
      if (tmpWorldPos.x * tmpWorldPos.x + tmpWorldPos.z * tmpWorldPos.z > maxShadowDistSq) {
        mesh.castShadow = false;
        return;
      }

      if (mesh.geometry) {
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        if (mesh.geometry.boundingBox) {
          tmpBox.copy(mesh.geometry.boundingBox);
          tmpBox.getSize(tmpSize);
          const maxDim = Math.max(tmpSize.x, tmpSize.y, tmpSize.z);
          mesh.castShadow = maxDim >= minShadowDim;
          return;
        }
      }
      mesh.castShadow = true;
    });
  };

  const setBloomEnabled = (enabled: boolean) => {
    bloomOn.value = enabled ? 1.0 : 0.0;
  };

  const setVignetteEnabled = (enabled: boolean) => {
    vignetteStrength.value = enabled ? 0.2 : 0.0;
  };

  // Kept for settings API compatibility (screen-space GTAO/SSR/Grain/DoF removed for zero black spots & 60 FPS)
  const setAoEnabled = (_enabled: boolean) => {};
  const setSsrEnabled = (_enabled: boolean) => {};
  const setFilmGrainEnabled = (_enabled: boolean) => {};
  const setDofEnabled = (_enabled: boolean) => {};
  const setModalDofActive = (_active: boolean, _dt: number) => {};

  const setColorGradingEnabled = (enabled: boolean) => {
    colorGradeOn.value = enabled ? 1.0 : 0.0;
  };

  const setStageColorGrade = (stageId: number) => {
    const spec = STAGE_COLOR_GRADES[stageId] ?? STAGE_COLOR_GRADES[1];
    (gradeShadowTint.value as THREE.Vector3).set(spec.shadowTint[0], spec.shadowTint[1], spec.shadowTint[2]);
    (gradeHighlightTint.value as THREE.Vector3).set(
      spec.highlightTint[0],
      spec.highlightTint[1],
      spec.highlightTint[2]
    );
    gradeSaturation.value = spec.saturation;
    gradeContrast.value = spec.contrast;
  };

  const setResolutionScale = (scale: number) => {
    const clamped = Math.max(0.7, Math.min(1.0, Math.round(scale * 20) / 20));
    if (Math.abs(clamped - resolutionScale) >= 0.01) {
      resolutionScale = clamped;
      syncPixelRatio();
    }
  };

  const getResolutionScale = () => resolutionScale;

  const getDrawCalls = () => {
    const info = (renderer as unknown as { info?: { render?: { calls?: number } } })?.info;
    return info?.render?.calls ?? 0;
  };

  const markShadowsDirty = () => {
    shadowFrameCounter = 0;
    if (renderer!.shadowMap.enabled && trackedSunLight) {
      trackedSunLight.shadow.needsUpdate = true;
    }
  };

  const renderFrame = (targetScene: THREE.Scene, targetCamera: THREE.PerspectiveCamera) => {
    if (renderer!.shadowMap.enabled && trackedSunLight) {
      if (shadowFrameCounter % shadowRefreshInterval === 0) {
        trackedSunLight.shadow.needsUpdate = true;
      }
      shadowFrameCounter = (shadowFrameCounter + 1) % 6000;
    }
    if (renderPipeline && usePipelineForCurrentPreset && !isSoftwareGl) {
      renderPipeline.render();
    } else {
      renderer!.render(targetScene, targetCamera);
    }
  };

  const setSize = (width: number, height: number) => {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    renderer!.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };

  const scheduleNextSoftwareFrame = (cb: () => void): number => {
    try {
      const gl = (renderer!.getContext?.() as WebGL2RenderingContext | null) ?? null;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        let timerId = 0;
        const poll = () => {
          const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (status === gl.UNSIGNALED) {
            timerId = window.setTimeout(poll, 8);
          } else {
            if (sync) gl.deleteSync(sync);
            timerId = window.setTimeout(cb, 85);
          }
        };
        timerId = window.setTimeout(poll, 8);
        return timerId;
      }
    } catch {
      // Fallback below
    }
    return window.setTimeout(cb, 95);
  };

  const dispose = () => {
    disposeCurrentPipeline();
    if (envRenderTarget) {
      envRenderTarget.dispose();
      envRenderTarget = null;
      envTexture = null;
    } else if (envTexture && envTexture.isTexture && typeof envTexture.dispose === 'function') {
      envTexture.dispose();
    }
    renderer!.dispose();
  };

  return {
    renderer,
    renderPipeline,
    canvas: activeCanvas,
    isSoftwareGl,
    backendName,
    renderFrame,
    setSize,
    applyPreset,
    pruneShadowCasters,
    setBloomEnabled,
    setVignetteEnabled,
    setAoEnabled,
    setSsrEnabled,
    setColorGradingEnabled,
    setFilmGrainEnabled,
    setDofEnabled,
    setStageColorGrade,
    setModalDofActive,
    setResolutionScale,
    getResolutionScale,
    getDrawCalls,
    markShadowsDirty,
    buildEnvironment,
    buildStageEnvironment,
    scheduleNextSoftwareFrame,
    dispose,
  };
}
