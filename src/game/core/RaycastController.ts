import * as THREE from 'three/webgpu';

export interface RaycastTarget {
  id: string;
  label: string;
  object: THREE.Object3D;
  onClick: () => void;
}

export class RaycastController {
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private targets: RaycastTarget[] = [];
  private hovered: RaycastTarget | null = null;
  private enabled = true;
  private lastMoveTime = 0;

  private canvas: HTMLCanvasElement;
  private camera: THREE.PerspectiveCamera;
  private onHoverChange?: (target: RaycastTarget | null, ndcX: number, ndcY: number) => void;

  private handlePointerMoveBound: (e: PointerEvent) => void;
  private handlePointerDownBound: (e: PointerEvent) => void;

  constructor(
    canvas: HTMLCanvasElement,
    camera: THREE.PerspectiveCamera,
    onHoverChange?: (target: RaycastTarget | null, ndcX: number, ndcY: number) => void
  ) {
    this.canvas = canvas;
    this.camera = camera;
    this.onHoverChange = onHoverChange;

    this.handlePointerMoveBound = this.handlePointerMove.bind(this);
    this.handlePointerDownBound = this.handlePointerDown.bind(this);

    this.canvas.addEventListener('pointermove', this.handlePointerMoveBound);
    this.canvas.addEventListener('pointerdown', this.handlePointerDownBound);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled && this.hovered) {
      this.hovered = null;
      this.canvas.style.cursor = 'default';
      this.onHoverChange?.(null, 0, 0);
    }
  }

  registerTarget(target: RaycastTarget): void {
    this.targets = this.targets.filter((t) => t.id !== target.id);
    this.targets.push(target);
  }

  unregisterTarget(id: string): void {
    this.targets = this.targets.filter((t) => t.id !== id);
  }

  private updatePointer(e: PointerEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private pickTarget(): RaycastTarget | null {
    if (!this.enabled || this.targets.length === 0) return null;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const visibleObjects: THREE.Object3D[] = [];
    for (const t of this.targets) {
      if (t.object.visible) visibleObjects.push(t.object);
    }
    if (visibleObjects.length === 0) return null;

    const hits = this.raycaster.intersectObjects(visibleObjects, true);
    if (hits.length === 0) return null;

    const hitObj = hits[0].object;
    for (const target of this.targets) {
      let cur: THREE.Object3D | null = hitObj;
      while (cur) {
        if (cur === target.object) return target;
        cur = cur.parent;
      }
    }
    return null;
  }

  private handlePointerMove(e: PointerEvent): void {
    const now = performance.now();
    if (now - this.lastMoveTime < 32) return; // Throttle to ~30Hz
    this.lastMoveTime = now;

    this.updatePointer(e);
    const hit = this.pickTarget();
    if (hit !== this.hovered) {
      this.hovered = hit;
      this.canvas.style.cursor = hit ? 'pointer' : 'default';
    }
    this.onHoverChange?.(hit, this.pointer.x, this.pointer.y);
  }

  private handlePointerDown(e: PointerEvent): void {
    if (e.button !== 0 || !this.enabled) return;
    this.updatePointer(e);
    const hit = this.pickTarget();
    if (hit) {
      hit.onClick();
    }
  }

  dispose(): void {
    this.canvas.removeEventListener('pointermove', this.handlePointerMoveBound);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDownBound);
  }
}
