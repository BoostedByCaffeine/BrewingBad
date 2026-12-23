import * as THREE from 'three/webgpu';
import {
  pass,
  mrt,
  output,
  emissive,
  renderOutput,
  screenUV,
  float,
  uniform,
  Fn,
} from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { GRAPHICS_PRESETS } from './GraphicsConfig';
import type { GraphicsPreset } from '../types';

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
  buildEnvironment: (scene: THREE.Scene) => THREE.Texture | null;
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

function createProceduralStudioEnvironmentScene(): THREE.Scene {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x28211b);

  const ceilingMat = new THREE.MeshBasicMaterial({ color: 0xffe4c4, side: THREE.DoubleSide });
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), ceilingMat);
  ceiling.position.set(0, 8, 0);
  ceiling.rotation.x = Math.PI / 2;
  envScene.add(ceiling);

  const warmWallMat = new THREE.MeshBasicMaterial({ color: 0xffb36b, side: THREE.DoubleSide });
  const warmWall = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), warmWallMat);
  warmWall.position.set(9, 3, -2);
  warmWall.rotation.y = -Math.PI / 2;
  envScene.add(warmWall);

  const coolWallMat = new THREE.MeshBasicMaterial({ color: 0x6ba8c9, side: THREE.DoubleSide });
  const coolWall = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), coolWallMat);
  coolWall.position.set(-9, 3, 2);
  coolWall.rotation.y = Math.PI / 2;
  envScene.add(coolWall);

  const floorMat = new THREE.MeshBasicMaterial({ color: 0x4b382a, side: THREE.DoubleSide });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), floorMat);
  floor.position.set(0, -4, 0);
  floor.rotation.x = -Math.PI / 2;
  envScene.add(floor);

  return envScene;
}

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

  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = !isSoftwareGl && presetCfg.shadowsEnabled;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setPixelRatio(
    isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, presetCfg.maxPixelRatio)
  );

  const backend = (renderer as unknown as { backend?: { isWebGPUBackend?: boolean } }).backend;
  const backendName: 'WebGPU' | 'WebGL2' = backend?.isWebGPUBackend ? 'WebGPU' : 'WebGL2';

  let renderPipeline: THREE.RenderPipeline | null = null;
  let usePipelineForCurrentPreset = !isSoftwareGl && presetCfg.useRenderPipeline;
  const bloomGain = uniform(presetCfg.bloomStrength);
  const bloomOn = uniform(1.0);
  const vignetteStrength = uniform(0.42);
  let bloomNodeRef: ReturnType<typeof bloom> | null = null;

  if (!isSoftwareGl) {
    try {
      renderPipeline = new THREE.RenderPipeline(renderer);
      const scenePass = pass(scene, camera);
      scenePass.setMRT(
        mrt({
          output,
          emissive,
        })
      );

      const colorTex = scenePass.getTextureNode('output');
      const emissiveTex = scenePass.getTextureNode('emissive');

      const bloomPass = bloom(emissiveTex);
      bloomPass.threshold.value = 0.02;
      bloomPass.strength.value = presetCfg.bloomStrength;
      bloomPass.radius.value = presetCfg.bloomRadius;
      bloomNodeRef = bloomPass;

      const composed = Fn(() => {
        const base = colorTex.add(bloomPass.mul(bloomOn));
        const dist = screenUV.sub(0.5).length();
        const vig = float(1.0).sub(dist.mul(vignetteStrength).mul(dist.mul(1.8))).clamp(0.45, 1.0);
        return base.mul(vig);
      });

      const toned = renderOutput(composed());
      renderPipeline.outputNode = fxaa(toned);
    } catch {
      renderPipeline = null;
    }
  }

  let envTexture: THREE.Texture | null = null;

  const buildEnvironment = (targetScene: THREE.Scene): THREE.Texture | null => {
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envScene = createProceduralStudioEnvironmentScene();
      const rt = pmrem.fromScene(envScene, 0.04);
      envTexture = rt.texture;
      targetScene.environment = envTexture;
      envScene.traverse((obj) => {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (m.material && !Array.isArray(m.material)) {
          m.material.dispose();
        }
      });
      pmrem.dispose();
      return envTexture;
    } catch {
      return null;
    }
  };

  const applyPreset = (preset: GraphicsPreset, sunLight?: THREE.DirectionalLight | null) => {
    const cfg = GRAPHICS_PRESETS[preset] ?? GRAPHICS_PRESETS.HIGH;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, cfg.maxPixelRatio)
    );
    const shadowsOn = !isSoftwareGl && cfg.shadowsEnabled;
    renderer.shadowMap.enabled = shadowsOn;
    renderer.shadowMap.type = preset === 'MEDIUM' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    if (sunLight) {
      sunLight.castShadow = shadowsOn;
      if (shadowsOn && cfg.shadowMapSize > 0) {
        if (sunLight.shadow.mapSize.width !== cfg.shadowMapSize) {
          sunLight.shadow.mapSize.set(cfg.shadowMapSize, cfg.shadowMapSize);
          sunLight.shadow.map?.dispose();
          sunLight.shadow.map = null;
        }
      }
    }
    usePipelineForCurrentPreset = !isSoftwareGl && cfg.useRenderPipeline;
    bloomGain.value = cfg.bloomStrength;
    if (bloomNodeRef) {
      bloomNodeRef.strength.value = cfg.bloomStrength;
      bloomNodeRef.radius.value = cfg.bloomRadius;
    }
  };

  /**
   * Prunes shadow casting on small/distant meshes on MEDIUM and disables all shadow casting on LOW,
   * and toggles decorative micro-props tagged `userData.lodTier` (`'high'` / `'medium'`).
   */
  const pruneShadowCasters = (root: THREE.Object3D, preset: GraphicsPreset) => {
    const cfg = GRAPHICS_PRESETS[preset] ?? GRAPHICS_PRESETS.HIGH;
    const tmpBox = new THREE.Box3();
    const tmpSize = new THREE.Vector3();

    root.traverse((obj) => {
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

      mesh.receiveShadow = true;
      if (!mesh.userData.origCastShadow) {
        mesh.castShadow = false;
        return;
      }

      if (preset === 'MEDIUM' && mesh.geometry) {
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        if (mesh.geometry.boundingBox) {
          tmpBox.copy(mesh.geometry.boundingBox);
          tmpBox.getSize(tmpSize);
          const maxDim = Math.max(tmpSize.x, tmpSize.y, tmpSize.z);
          // Skip tiny decorative shadow casters (< 0.28m) on MEDIUM to slash shadow-pass draw calls
          mesh.castShadow = maxDim >= 0.28;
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
    vignetteStrength.value = enabled ? 0.42 : 0.0;
  };

  const renderFrame = (targetScene: THREE.Scene, targetCamera: THREE.PerspectiveCamera) => {
    if (renderPipeline && usePipelineForCurrentPreset && !isSoftwareGl) {
      renderPipeline.render();
    } else {
      renderer.render(targetScene, targetCamera);
    }
  };

  const setSize = (width: number, height: number) => {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };

  const scheduleNextSoftwareFrame = (cb: () => void): number => {
    try {
      const gl = (renderer.getContext?.() as WebGL2RenderingContext | null) ?? null;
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
    if (envTexture && envTexture.isTexture && typeof envTexture.dispose === 'function') {
      envTexture.dispose();
    }
    renderer.dispose();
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
    buildEnvironment,
    scheduleNextSoftwareFrame,
    dispose,
  };
}
