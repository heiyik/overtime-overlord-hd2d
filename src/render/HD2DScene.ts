import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { FrameVariant, spriteAtlas } from '../assets/spriteAtlas';
import { CHEST_MAP } from '../data/chests';
import { MONSTER_MAP } from '../data/monsters';
import { FLOOR_BRUSH_MAP } from '../data/rooms';
import { TRAP_MAP } from '../data/traps';
import { Direction, GridPos, PlacedTrap } from '../data/types';
import {
  canPaintFloor,
  canPlaceChest,
  canPlaceMonster,
  canPlaceTrap,
  computeWallTiles,
  CORE_POS,
  DIR_VECTORS,
  GRID_SIZE,
  inBounds,
  isWalkable,
} from '../engine/grid';
import { useGameStore } from '../store/gameStore';
import { TiltShiftShader } from './TiltShiftShader';

export interface ProjectedOverlay {
  entities: Array<{
    uid: string;
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    isAlly: boolean;
    shielded?: boolean;
    openingProgress?: number;
    traits?: string[];
  }>;
  bubbles: Array<{
    uid: string;
    x: number;
    y: number;
    text: string;
    tone: 'normal' | 'panic' | 'greedy' | 'boss';
  }>;
  floats: Array<{
    uid: string;
    x: number;
    y: number;
    text: string;
    color: string;
  }>;
}

interface TorchRecord {
  light: THREE.PointLight;
  mesh: THREE.Mesh;
  baseX: number;
  baseZ: number;
  phase: number;
}

export class HD2DScene {
  private container: HTMLElement;
  private onOverlayUpdate: (data: ProjectedOverlay) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private tiltPass: ShaderPass | null = null;

  private dungeonGroup = new THREE.Group();
  private trapGroup = new THREE.Group();
  private pathGroup = new THREE.Group();
  private previewGroup = new THREE.Group();
  private dynamicGroup = new THREE.Group();
  private torchGroup = new THREE.Group();

  private coreMesh: THREE.Mesh | null = null;
  private overlordMesh: THREE.Mesh | null = null;
  private coreLight: THREE.PointLight | null = null;
  private ambientLight: THREE.AmbientLight;
  private hemiLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;

  private torches: TorchRecord[] = [];
  private wallTrapBillboards: THREE.Mesh[] = [];
  private wallGeo = new THREE.BoxGeometry(1, 0.48, 1);
  private tileGeo = new THREE.PlaneGeometry(1, 1);
  private trapPlaneGeo = new THREE.PlaneGeometry(0.88, 0.88);
  private billboardGeo = new THREE.PlaneGeometry(0.7, 0.7);
  private coreGeo = new THREE.PlaneGeometry(1.05, 1.05);
  private sealGeo = new THREE.BoxGeometry(0.76, 0.42, 0.24);

  private dynamicMeshPool = new Map<string, THREE.Mesh>();
  private sealMeshes = new Map<string, THREE.Mesh>();
  private projectileMeshes = new Map<string, THREE.Mesh>();
  private projGeo = new THREE.SphereGeometry(0.1, 8, 8);
  private tileBounceTimers = new Map<string, number>();
  private snapBackTimers = new Map<string, number>();
  private lastSeenPlacedSeq = 0;
  private lastSeenSnapBackSeq = 0;

  private previewPulseItems: Array<{ mat: THREE.Material; minOp: number; maxOp: number }> = [];
  private previewBillboards: THREE.Mesh[] = [];
  private previewFloatMarkers: Array<{ mesh: THREE.Object3D; baseY: number }> = [];
  private lastPreviewTile: GridPos | null = null;

  // 4-Way Isometric Camera & Input state
  private targetX = 7.5;
  private targetZ = 7.5;
  private zoom = 1.0;
  private readonly pitchRad = (43 * Math.PI) / 180;
  private baseDist = 21.5;
  private currentYaw = Math.PI / 4;

  private keysHeld = new Set<string>();
  private hoverTile: GridPos | null = null;
  private isRightDragging = false;
  private didRightDrag = false;
  private isLeftPainting = false;
  private lastPaintedKey = '';
  private dragStart = { x: 0, y: 0 };

  // Touch state
  private touchMode: 'none' | 'pan' | 'pinch' | 'paint' | 'tap_or_pan' = 'none';
  private touchStartPos = { x: 0, y: 0 };
  private lastTouchPos = { x: 0, y: 0 };
  private touchMoved = false;
  private lastPinchDist = 0;
  private lastPinchMid = { x: 0, y: 0 };
  private lastTouchTimestamp = 0;

  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private rayHit = new THREE.Vector3();

  private rafId = 0;
  private lastFrameMs = 0;
  private elapsed = 0;
  private overlayAccum = 0;
  private lastOverlayEmpty = true;
  private resizeObserver: ResizeObserver;
  private lastGridRef: unknown = null;
  private lastTrapsSignature = '';
  private lastBfsSignature = '';
  private lastPreviewSignature = '';
  private destroyed = false;

  constructor(
    container: HTMLElement,
    onOverlayUpdate: (data: ProjectedOverlay) => void,
  ) {
    this.container = container;
    this.onOverlayUpdate = onOverlayUpdate;

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(240, container.clientHeight);
    const aspect = width / height;

    // Portrait mobile framing: zoom out so 8-10 tiles wide x 10-12 tiles deep show smoothly
    this.baseDist = aspect < 0.85 ? 32.5 : 21.5;
    this.currentYaw = Math.PI / 4 + useGameStore.getState().cameraAngleIndex * (Math.PI / 2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#9BD4E8');
    this.scene.fog = null;

    this.camera = new THREE.PerspectiveCamera(35, aspect, 0.1, 140);
    this.updateCameraTransform();

    // Bright sunny Kairosoft ambient + cheerful sky/grass hemisphere + soft sunlight
    this.ambientLight = new THREE.AmbientLight('#FFF4E0', 1.35);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight('#FFFDF5', '#8AC978', 0.45);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight('#FFF6E2', 0.95);
    this.dirLight.position.set(15, 24, 19);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.left = -13;
    this.dirLight.shadow.camera.right = 13;
    this.dirLight.shadow.camera.top = 13;
    this.dirLight.shadow.camera.bottom = -13;
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 60;
    this.dirLight.target.position.set(7.5, 0, 7.5);
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    // Floating fairy-tale sky island base (grass rim + earthen soil block)
    const grassRimMat = new THREE.MeshStandardMaterial({
      color: '#73B662',
      roughness: 0.95,
    });
    const grassRim = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.18, 16.6), grassRimMat);
    grassRim.position.set(7.5, -0.11, 7.5);
    grassRim.receiveShadow = true;
    this.scene.add(grassRim);

    const soilSlabMat = new THREE.MeshStandardMaterial({
      color: '#8F6242',
      roughness: 1.0,
    });
    const soilSlab = new THREE.Mesh(new THREE.BoxGeometry(16.3, 1.35, 16.3), soilSlabMat);
    soilSlab.position.set(7.5, -0.875, 7.5);
    soilSlab.receiveShadow = true;
    this.scene.add(soilSlab);

    this.scene.add(
      this.dungeonGroup,
      this.trapGroup,
      this.pathGroup,
      this.previewGroup,
      this.dynamicGroup,
      this.torchGroup,
    );

    // Setup Postprocessing Tilt-Shift (optional, disabled by default)
    try {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.tiltPass = new ShaderPass(TiltShiftShader);
      this.tiltPass.uniforms.uResolution.value.set(width, height);
      this.composer.addPass(this.tiltPass);
      this.composer.addPass(new OutputPass());
    } catch {
      this.composer = null;
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.bindEvents();
    this.syncStaticDungeon();
    this.lastFrameMs = performance.now();
    this.animate(this.lastFrameMs);
  }

  private updateCameraTransform(): void {
    const dist = this.baseDist / this.zoom;
    const y = Math.sin(this.pitchRad) * dist;
    const horiz = Math.cos(this.pitchRad) * dist;
    const camX = this.targetX + Math.sin(this.currentYaw) * horiz;
    const camZ = this.targetZ + Math.cos(this.currentYaw) * horiz;
    this.camera.position.set(camX, y, camZ);
    this.camera.lookAt(this.targetX, 0.15, this.targetZ);
  }

  private panCamera(screenRightDelta: number, screenUpDelta: number): void {
    const cosY = Math.cos(this.currentYaw);
    const sinY = Math.sin(this.currentYaw);
    this.targetX = THREE.MathUtils.clamp(
      this.targetX + screenRightDelta * cosY - screenUpDelta * sinY,
      1,
      14,
    );
    this.targetZ = THREE.MathUtils.clamp(
      this.targetZ - screenRightDelta * sinY - screenUpDelta * cosY,
      1,
      14,
    );
    this.updateCameraTransform();
  }

  private handleResize(): void {
    if (this.destroyed) return;
    const width = Math.max(320, this.container.clientWidth);
    const height = Math.max(240, this.container.clientHeight);
    const aspect = width / height;
    this.baseDist = aspect < 0.85 ? 32.5 : 21.5;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.updateCameraTransform();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.tiltPass) {
      this.tiltPass.uniforms.uResolution.value.set(width, height);
    }
  }

  private screenToTile(clientX: number, clientY: number): GridPos | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    if (this.raycaster.ray.intersectPlane(this.groundPlane, this.rayHit)) {
      const gx = Math.round(this.rayHit.x);
      const gz = Math.round(this.rayHit.z);
      if (inBounds(gx, gz)) return { x: gx, z: gz };
    }
    return null;
  }

  private isContinuousSelection(): boolean {
    const sel = useGameStore.getState().selection;
    if (!sel) return false;
    if (sel.category === 'floor') return true;
    if (sel.category === 'trap') {
      return Boolean(TRAP_MAP[sel.id]?.continuous);
    }
    return false;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    const lower = e.key.toLowerCase();
    this.keysHeld.add(lower);
    const store = useGameStore.getState();

    if (lower === 'q') {
      store.rotateCamera(-1);
    } else if (lower === 'e') {
      store.rotateCamera(1);
    } else if (lower === 'r') {
      if (store.phase === 'BUILD_PHASE') {
        if (store.inspectedUnit?.kind === 'trap') {
          store.rotateInspected();
        } else {
          store.rotateSelection();
        }
      }
    } else if (e.key === 'Escape') {
      store.setSelection(null);
      store.clearInspectedUnit();
      this.lastPreviewTile = null;
    } else if (e.key === ' ') {
      if (store.phase === 'INVASION_PHASE') {
        e.preventDefault();
        store.togglePause();
      }
    } else if (e.key === '1') {
      if (store.phase === 'INVASION_PHASE') store.setSpeed(1);
    } else if (e.key === '2') {
      if (store.phase === 'INVASION_PHASE') store.setSpeed(2);
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysHeld.delete(e.key.toLowerCase());
  };

  private onPointerDown = (e: MouseEvent) => {
    if (performance.now() - this.lastTouchTimestamp < 600) {
      return;
    }
    if (e.button === 1 || e.button === 2) {
      this.isRightDragging = true;
      this.didRightDrag = false;
      this.dragStart = { x: e.clientX, y: e.clientY };
      return;
    }
    if (e.button === 0) {
      const tile = this.screenToTile(e.clientX, e.clientY);
      if (tile) {
        const store = useGameStore.getState();
        store.handleTileClick(tile.x, tile.z);
        if (store.phase === 'BUILD_PHASE' && this.isContinuousSelection()) {
          this.isLeftPainting = true;
          this.lastPaintedKey = `${tile.x},${tile.z}`;
        }
      }
    }
  };

  private onPointerMove = (e: MouseEvent) => {
    if (this.isRightDragging) {
      const rawDx = e.clientX - this.dragStart.x;
      const rawDy = e.clientY - this.dragStart.y;
      if (Math.hypot(rawDx, rawDy) > 3) {
        this.didRightDrag = true;
      }
      const dx = (rawDx * 0.026) / this.zoom;
      const dy = (rawDy * 0.028) / this.zoom;
      this.dragStart = { x: e.clientX, y: e.clientY };
      this.panCamera(-dx, dy);
      return;
    }
    this.hoverTile = this.screenToTile(e.clientX, e.clientY);
    if (this.hoverTile) {
      this.lastPreviewTile = this.hoverTile;
    }
    if (this.isLeftPainting && this.hoverTile) {
      const key = `${this.hoverTile.x},${this.hoverTile.z}`;
      if (key !== this.lastPaintedKey) {
        this.lastPaintedKey = key;
        const store = useGameStore.getState();
        if (store.phase === 'BUILD_PHASE' && this.isContinuousSelection()) {
          store.handleTileClick(this.hoverTile.x, this.hoverTile.z, { isDragPaint: true });
        }
      }
    }
  };

  private onPointerUp = () => {
    this.isRightDragging = false;
    this.isLeftPainting = false;
    this.lastPaintedKey = '';
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
    if (!this.didRightDrag) {
      const store = useGameStore.getState();
      store.setSelection(null);
      store.clearInspectedUnit();
      this.lastPreviewTile = null;
    }
    this.didRightDrag = false;
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const delta = -Math.sign(e.deltaY) * 0.12;
    this.zoom = THREE.MathUtils.clamp(this.zoom + delta, 0.65, 2.2);
    this.updateCameraTransform();
  };

  private onTouchStart = (e: TouchEvent) => {
    this.lastTouchTimestamp = performance.now();
    if (e.touches.length === 2) {
      e.preventDefault();
      this.touchMode = 'pinch';
      this.lastPinchDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY,
      );
      this.lastPinchMid = {
        x: (e.touches[0].clientX + e.touches[1].clientX) / 2,
        y: (e.touches[0].clientY + e.touches[1].clientY) / 2,
      };
      return;
    }
    if (e.touches.length === 1) {
      const t = e.touches[0];
      this.touchStartPos = { x: t.clientX, y: t.clientY };
      this.lastTouchPos = { x: t.clientX, y: t.clientY };
      this.touchMoved = false;
      this.lastPaintedKey = '';
      const store = useGameStore.getState();

      if (store.phase === 'BUILD_PHASE' && (store.moveModeActive || store.moveSelection)) {
        // Pure two-tap Move Mode: 1-finger drag always pans, tap lifts or drops unit
        this.touchMode = 'pan';
      } else if (store.phase === 'BUILD_PHASE' && store.selection) {
        e.preventDefault();
        const tile = this.screenToTile(t.clientX, t.clientY);
        if (this.isContinuousSelection()) {
          this.touchMode = 'paint';
          if (tile) {
            this.hoverTile = tile;
            this.lastPreviewTile = tile;
            this.lastPaintedKey = `${tile.x},${tile.z}`;
            store.handleTileClick(tile.x, tile.z);
          }
        } else {
          this.touchMode = 'tap_or_pan';
          if (tile) {
            this.hoverTile = tile;
            this.lastPreviewTile = tile;
          }
        }
      } else {
        this.touchMode = 'pan';
      }
    }
  };

  private onTouchMove = (e: TouchEvent) => {
    this.lastTouchTimestamp = performance.now();
    if (e.touches.length === 2 && this.touchMode === 'pinch') {
      e.preventDefault();
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY,
      );
      const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      const zoomDelta = (dist - this.lastPinchDist) * 0.0045;
      this.zoom = THREE.MathUtils.clamp(this.zoom + zoomDelta, 0.65, 2.2);

      const dx = ((midX - this.lastPinchMid.x) * 0.028) / this.zoom;
      const dy = ((midY - this.lastPinchMid.y) * 0.03) / this.zoom;
      this.lastPinchDist = dist;
      this.lastPinchMid = { x: midX, y: midY };
      this.panCamera(-dx, dy);
      return;
    }

    if (e.touches.length === 1) {
      const t = e.touches[0];
      if (Math.hypot(t.clientX - this.touchStartPos.x, t.clientY - this.touchStartPos.y) > 9) {
        this.touchMoved = true;
      }

      if (this.touchMode === 'paint') {
        e.preventDefault();
        const tile = this.screenToTile(t.clientX, t.clientY);
        if (tile) {
          this.hoverTile = tile;
          this.lastPreviewTile = tile;
          const key = `${tile.x},${tile.z}`;
          if (key !== this.lastPaintedKey) {
            this.lastPaintedKey = key;
            const store = useGameStore.getState();
            if (store.phase === 'BUILD_PHASE' && this.isContinuousSelection()) {
              store.handleTileClick(tile.x, tile.z, { isDragPaint: true });
            }
          }
        }
      } else if (this.touchMode === 'tap_or_pan') {
        e.preventDefault();
        if (this.touchMoved) {
          const dx = ((t.clientX - this.lastTouchPos.x) * 0.028) / this.zoom;
          const dy = ((t.clientY - this.lastTouchPos.y) * 0.03) / this.zoom;
          this.lastTouchPos = { x: t.clientX, y: t.clientY };
          this.panCamera(-dx, dy);
        } else {
          const tile = this.screenToTile(t.clientX, t.clientY);
          if (tile) {
            this.hoverTile = tile;
            this.lastPreviewTile = tile;
          }
        }
      } else if (this.touchMode === 'pan') {
        e.preventDefault();
        const dx = ((t.clientX - this.lastTouchPos.x) * 0.028) / this.zoom;
        const dy = ((t.clientY - this.lastTouchPos.y) * 0.03) / this.zoom;
        this.lastTouchPos = { x: t.clientX, y: t.clientY };
        this.panCamera(-dx, dy);
      }
    }
  };

  private onTouchEnd = (e: TouchEvent) => {
    this.lastTouchTimestamp = performance.now();
    if (e.touches.length === 0) {
      if (!this.touchMoved && (this.touchMode === 'pan' || this.touchMode === 'tap_or_pan')) {
        const tile = this.screenToTile(this.lastTouchPos.x, this.lastTouchPos.y);
        if (tile) {
          this.hoverTile = tile;
          const store = useGameStore.getState();
          if (store.selection) this.lastPreviewTile = tile;
          store.handleTileClick(tile.x, tile.z);
        }
      }
      this.touchMode = 'none';
      this.lastPaintedKey = '';
      this.touchMoved = false;
    }
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    dom.addEventListener('mousedown', this.onPointerDown);
    window.addEventListener('mousemove', this.onPointerMove);
    window.addEventListener('mouseup', this.onPointerUp);
    dom.addEventListener('contextmenu', this.onContextMenu);
    dom.addEventListener('wheel', this.onWheel, { passive: false });
    dom.addEventListener('touchstart', this.onTouchStart, { passive: false });
    dom.addEventListener('touchmove', this.onTouchMove, { passive: false });
    dom.addEventListener('touchend', this.onTouchEnd);
  }

  private unbindEvents(): void {
    const dom = this.renderer.domElement;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    dom.removeEventListener('mousedown', this.onPointerDown);
    window.removeEventListener('mousemove', this.onPointerMove);
    window.removeEventListener('mouseup', this.onPointerUp);
    dom.removeEventListener('contextmenu', this.onContextMenu);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('touchstart', this.onTouchStart);
    dom.removeEventListener('touchmove', this.onTouchMove);
    dom.removeEventListener('touchend', this.onTouchEnd);
  }

  private clearGroup(group: THREE.Group): void {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  private syncStaticDungeon(): void {
    const state = useGameStore.getState();
    const { grid } = state;
    if (grid === this.lastGridRef) return;
    this.lastGridRef = grid;

    this.clearGroup(this.dungeonGroup);
    this.clearGroup(this.torchGroup);
    this.torches = [];

    const grassMat = new THREE.MeshStandardMaterial({
      map: spriteAtlas.getTexture('tile_grass'),
      roughness: 0.95,
    });
    const stoneMat = new THREE.MeshStandardMaterial({
      map: spriteAtlas.getTexture('tile_floor_stone'),
      roughness: 0.88,
      metalness: 0.02,
    });
    const carpetMat = new THREE.MeshStandardMaterial({
      map: spriteAtlas.getTexture('tile_floor_carpet'),
      roughness: 0.85,
    });
    const swampMat = new THREE.MeshStandardMaterial({
      map: spriteAtlas.getTexture('tile_floor_swamp'),
      roughness: 0.5,
    });
    const entranceMat = new THREE.MeshStandardMaterial({
      map: spriteAtlas.getTexture('tile_floor_entrance'),
      roughness: 0.85,
    });
    const wallSideMat = new THREE.MeshStandardMaterial({
      map: spriteAtlas.getTexture('tile_wall_brick'),
      roughness: 0.9,
    });
    const wallTopMat = new THREE.MeshStandardMaterial({
      map: spriteAtlas.getTexture('tile_wall_top'),
      roughness: 0.82,
    });
    const wallMaterials = [
      wallSideMat,
      wallSideMat,
      wallTopMat,
      wallSideMat,
      wallSideMat,
      wallSideMat,
    ];

    const walls = computeWallTiles(grid);
    const wallKeySet = new Set(walls.map((w) => `${w.x},${w.z}`));

    const contactShadowMat = new THREE.MeshBasicMaterial({
      color: '#22223B',
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    });
    const shadowHorizGeo = new THREE.PlaneGeometry(1, 0.22);
    const shadowVertGeo = new THREE.PlaneGeometry(0.22, 1);

    const gridLinePoints: number[] = [];
    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const cell = grid[z][x];
        if (cell === 'VOID') {
          const grassMesh = new THREE.Mesh(this.tileGeo, grassMat);
          grassMesh.rotation.x = -Math.PI / 2;
          grassMesh.position.set(x, -0.012, z);
          grassMesh.receiveShadow = true;
          this.dungeonGroup.add(grassMesh);
          continue;
        }
        const mat =
          cell === 'CARPET' || cell === 'CORE'
            ? carpetMat
            : cell === 'SWAMP'
              ? swampMat
              : cell === 'ENTRANCE'
                ? entranceMat
                : stoneMat;
        const mesh = new THREE.Mesh(this.tileGeo, mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(x, 0, z);
        mesh.receiveShadow = true;
        this.dungeonGroup.add(mesh);

        // Contact shadows along adjacent wall bases
        if (wallKeySet.has(`${x},${z - 1}`)) {
          const sh = new THREE.Mesh(shadowHorizGeo, contactShadowMat);
          sh.rotation.x = -Math.PI / 2;
          sh.position.set(x, 0.008, z - 0.39);
          this.dungeonGroup.add(sh);
        }
        if (wallKeySet.has(`${x},${z + 1}`)) {
          const sh = new THREE.Mesh(shadowHorizGeo, contactShadowMat);
          sh.rotation.x = -Math.PI / 2;
          sh.position.set(x, 0.008, z + 0.39);
          this.dungeonGroup.add(sh);
        }
        if (wallKeySet.has(`${x - 1},${z}`)) {
          const sh = new THREE.Mesh(shadowVertGeo, contactShadowMat);
          sh.rotation.x = -Math.PI / 2;
          sh.position.set(x - 0.39, 0.008, z);
          this.dungeonGroup.add(sh);
        }
        if (wallKeySet.has(`${x + 1},${z}`)) {
          const sh = new THREE.Mesh(shadowVertGeo, contactShadowMat);
          sh.rotation.x = -Math.PI / 2;
          sh.position.set(x + 0.39, 0.008, z);
          this.dungeonGroup.add(sh);
        }

        // Subtle warm grid lines around walkable corridor tiles
        const x0 = x - 0.5;
        const x1 = x + 0.5;
        const z0 = z - 0.5;
        const z1 = z + 0.5;
        gridLinePoints.push(
          x0, 0.012, z0, x1, 0.012, z0,
          x1, 0.012, z0, x1, 0.012, z1,
          x1, 0.012, z1, x0, 0.012, z1,
          x0, 0.012, z1, x0, 0.012, z0,
        );
      }
    }

    if (gridLinePoints.length > 0) {
      const gridGeo = new THREE.BufferGeometry();
      gridGeo.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(gridLinePoints, 3),
      );
      const gridMat = new THREE.LineBasicMaterial({
        color: '#8C7355',
        transparent: true,
        opacity: 0.24,
      });
      this.dungeonGroup.add(new THREE.LineSegments(gridGeo, gridMat));
    }

    const torchCandidates: Array<{ x: number; z: number; nx: number; nz: number }> = [];
    const faceOrder: Array<[number, number]> = [
      [0, 1],
      [1, 0],
      [-1, 0],
      [0, -1],
    ];

    for (const w of walls) {
      const mesh = new THREE.Mesh(this.wallGeo, wallMaterials);
      mesh.position.set(w.x, 0.24, w.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.dungeonGroup.add(mesh);

      if ((w.x + w.z * 2) % 5 === 0) {
        for (const [fx, fz] of faceOrder) {
          const cx = w.x + fx;
          const cz = w.z + fz;
          if (inBounds(cx, cz) && isWalkable(grid[cz][cx])) {
            torchCandidates.push({ x: w.x, z: w.z, nx: fx, nz: fz });
            break;
          }
        }
      }
    }

    // Mini accent torches on slate cutaway walls (capped at 8)
    const maxTorches = 8;
    const stride = Math.max(1, Math.floor(torchCandidates.length / maxTorches));
    let torchCount = 0;
    for (let i = 0; i < torchCandidates.length && torchCount < maxTorches; i += stride) {
      const pos = torchCandidates[i];
      const lightX = pos.x + pos.nx * 0.42;
      const lightZ = pos.z + pos.nz * 0.42;
      const light = new THREE.PointLight('#FFBA66', 1.15, 4.8, 1.5);
      light.position.set(lightX, 0.72, lightZ);
      this.torchGroup.add(light);

      const tMat = new THREE.MeshBasicMaterial({
        map: spriteAtlas.getTexture('obj_torch_wall', 'idle0'),
        transparent: true,
        alphaTest: 0.5,
      });
      const tMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.48), tMat);
      tMesh.position.set(pos.x + pos.nx * 0.48, 0.56, pos.z + pos.nz * 0.48);
      this.torchGroup.add(tMesh);

      this.torches.push({
        light,
        mesh: tMesh,
        baseX: lightX,
        baseZ: lightZ,
        phase: pos.x * 1.7 + pos.z * 2.3,
      });
      torchCount++;
    }

    // Demon Core miniature Crystal
    const coreMat = new THREE.MeshStandardMaterial({
      map: spriteAtlas.getTexture('obj_demon_core', 'idle0'),
      transparent: true,
      alphaTest: 0.5,
      roughness: 0.45,
      emissive: new THREE.Color('#7B2CBF'),
      emissiveIntensity: 0.25,
    });
    this.coreMesh = new THREE.Mesh(this.coreGeo, coreMat);
    this.coreMesh.position.set(CORE_POS.x, 0.56, CORE_POS.z);
    this.coreMesh.castShadow = true;
    this.dungeonGroup.add(this.coreMesh);

    this.coreLight = new THREE.PointLight('#C77DFF', 1.3, 4.5, 2);
    this.coreLight.position.set(CORE_POS.x, 1.0, CORE_POS.z);
    this.dungeonGroup.add(this.coreLight);

    // Chibi Overlord sitting near Demon Core throne
    const overlordMat = new THREE.MeshStandardMaterial({
      map: spriteAtlas.getTexture('obj_overlord', 'idle0'),
      transparent: true,
      alphaTest: 0.5,
      roughness: 0.7,
    });
    this.overlordMesh = new THREE.Mesh(this.billboardGeo, overlordMat);
    this.overlordMesh.position.set(CORE_POS.x - 0.72, 0.34, CORE_POS.z + 0.28);
    this.overlordMesh.castShadow = true;
    this.dungeonGroup.add(this.overlordMesh);
  }

  private syncTraps(traps: PlacedTrap[], liftedUid?: string): void {
    const sig =
      `${liftedUid ?? ''}:` +
      traps
        .map(
          (t) =>
            `${t.uid}:${t.x},${t.z}:${t.dir}:${t.activeAnimTimer > 0 ? 1 : 0}:${t.disarmed ? 1 : 0}`,
        )
        .join('|');
    if (sig === this.lastTrapsSignature) return;
    this.lastTrapsSignature = sig;

    this.clearGroup(this.trapGroup);
    this.wallTrapBillboards = [];
    for (const tr of traps) {
      const def = TRAP_MAP[tr.defId];
      const variant: FrameVariant = tr.activeAnimTimer > 0 ? 'active' : 'idle0';
      const isLifted = tr.uid === liftedUid;
      const mat = new THREE.MeshStandardMaterial({
        map: spriteAtlas.getTexture(def.spriteId, variant),
        transparent: true,
        alphaTest: 0.4,
        roughness: 0.75,
        opacity: isLifted ? 0.22 : tr.disarmed ? 0.35 : 1,
      });

      if (def.placement === 'floor') {
        const mesh = new THREE.Mesh(this.trapPlaneGeo, mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.rotation.z = -tr.dir * (Math.PI / 2);
        mesh.position.set(tr.x, 0.02, tr.z);
        mesh.receiveShadow = true;
        this.trapGroup.add(mesh);
      } else {
        const backVec = DIR_VECTORS[((tr.dir + 2) % 4) as Direction];
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), mat);
        mesh.position.set(tr.x + backVec.x * 0.4, 0.34, tr.z + backVec.z * 0.4);
        mesh.castShadow = true;
        this.trapGroup.add(mesh);
        this.wallTrapBillboards.push(mesh);

        if (tr.defId === 'TRAP_FLAME_VENT' && tr.activeAnimTimer > 0) {
          const fVec = DIR_VECTORS[tr.dir];
          const fMat = new THREE.MeshBasicMaterial({
            map: spriteAtlas.getTexture('trap_flame_vent', 'active'),
            transparent: true,
            alphaTest: 0.4,
            side: THREE.DoubleSide,
          });
          const jet = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 2.0), fMat);
          jet.rotation.x = -Math.PI / 2;
          jet.rotation.z = -tr.dir * (Math.PI / 2);
          jet.position.set(tr.x + fVec.x * 0.95, 0.22, tr.z + fVec.z * 0.95);
          this.trapGroup.add(jet);
        }
      }
    }
  }

  private syncBfsPath(): void {
    const state = useGameStore.getState();
    const show = state.phase === 'BUILD_PHASE';
    const sig = `${show}:${state.bfsConnected}:${state.bfsPath.map((p) => `${p.x},${p.z}`).join(';')}`;
    if (sig === this.lastBfsSignature) return;
    this.lastBfsSignature = sig;

    this.clearGroup(this.pathGroup);
    if (!show || !state.bfsConnected || state.bfsPath.length < 2) return;

    const points = state.bfsPath.map((p) => new THREE.Vector3(p.x, 0.05, p.z));
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineDashedMaterial({
      color: '#38BDF8',
      dashSize: 0.3,
      gapSize: 0.2,
      transparent: true,
      opacity: 0.78,
    });
    const line = new THREE.Line(geo, mat);
    line.computeLineDistances();
    this.pathGroup.add(line);
  }

  private addPreviewCell(
    x: number,
    z: number,
    valid: boolean,
    opts?: { fill?: string; edge?: string; staticFill?: number; staticEdge?: number },
  ): void {
    const fillColor = opts?.fill ?? (valid ? '#10B981' : '#EF4444');
    const edgeColor = opts?.edge ?? (valid ? '#6EE7B7' : '#FCA5A5');

    const mat = new THREE.MeshBasicMaterial({
      color: fillColor,
      transparent: true,
      opacity: opts?.staticFill ?? 0.38,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    if (opts?.staticFill === undefined) {
      this.previewPulseItems.push({ mat, minOp: 0.24, maxOp: 0.48 });
    }
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92), mat);
    quad.rotation.x = -Math.PI / 2;
    quad.position.set(x, 0.04, z);
    this.previewGroup.add(quad);

    const hw = 0.47;
    const borderGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(x - hw, 0.075, z - hw),
      new THREE.Vector3(x + hw, 0.075, z - hw),
      new THREE.Vector3(x + hw, 0.075, z + hw),
      new THREE.Vector3(x - hw, 0.075, z + hw),
    ]);
    const borderMat = new THREE.LineBasicMaterial({
      color: edgeColor,
      depthTest: false,
      transparent: true,
      opacity: opts?.staticEdge ?? 0.9,
    });
    if (opts?.staticEdge === undefined) {
      this.previewPulseItems.push({ mat: borderMat, minOp: 0.58, maxOp: 1.0 });
    }
    const border = new THREE.LineLoop(borderGeo, borderMat);
    border.renderOrder = 12;
    this.previewGroup.add(border);
  }

  private buildDirectionArrow(
    x: number,
    z: number,
    dir: Direction,
    valid: boolean,
  ): void {
    const vec = DIR_VECTORS[dir];
    const group = new THREE.Group();
    group.position.set(x, 0.22, z);
    group.rotation.y = Math.atan2(vec.x, vec.z);

    const arrowMat = new THREE.MeshBasicMaterial({
      color: valid ? '#FDE047' : '#FCA5A5',
      transparent: true,
      opacity: 0.85,
      depthTest: false,
    });
    this.previewPulseItems.push({ mat: arrowMat, minOp: 0.58, maxOp: 0.98 });

    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.34), arrowMat);
    shaft.position.set(0, 0, 0.14);
    shaft.renderOrder = 15;
    group.add(shaft);

    const head = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.28, 4), arrowMat);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 0, 0.42);
    head.renderOrder = 15;
    group.add(head);

    this.previewGroup.add(group);
  }

  private addGhostSprite(
    spriteId: string,
    x: number,
    z: number,
    valid: boolean,
    opts?: {
      flat?: boolean;
      isFloor?: boolean;
      dir?: Direction;
      wallBack?: boolean;
      liftedY?: number;
      isOrigin?: boolean;
    },
  ): void {
    const isOrigin = Boolean(opts?.isOrigin);
    const mat = new THREE.MeshBasicMaterial({
      map: spriteAtlas.getTexture(spriteId, 'idle0'),
      color: isOrigin ? '#FFFDF7' : valid ? '#BBF7D0' : '#FCA5A5',
      transparent: true,
      alphaTest: 0.15,
      opacity: isOrigin ? 0.24 : 0.5,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    if (!isOrigin) {
      this.previewPulseItems.push({ mat, minOp: 0.42, maxOp: 0.62 });
    }

    const dir = opts?.dir ?? 0;
    if (opts?.flat) {
      const size = opts.isFloor ? 0.92 : 0.86;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
      mesh.rotation.x = -Math.PI / 2;
      if (!opts.isFloor) {
        mesh.rotation.z = -dir * (Math.PI / 2);
      }
      mesh.position.set(x, 0.048 + (opts.liftedY ?? 0), z);
      mesh.renderOrder = 11;
      this.previewGroup.add(mesh);
      return;
    }

    if (opts?.wallBack) {
      const backVec = DIR_VECTORS[((dir + 2) % 4) as Direction];
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.54), mat);
      const offset = valid ? 0.36 : 0;
      mesh.position.set(
        x + backVec.x * offset,
        0.34 + (opts.liftedY ?? 0.08),
        z + backVec.z * offset,
      );
      mesh.renderOrder = 13;
      this.previewGroup.add(mesh);
      this.previewBillboards.push(mesh);
      return;
    }

    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), mat);
    mesh.position.set(x, 0.35 + (opts?.liftedY ?? 0.08), z);
    mesh.renderOrder = 13;
    this.previewGroup.add(mesh);
    this.previewBillboards.push(mesh);
  }

  private syncPreview(): void {
    const state = useGameStore.getState();
    const sel = state.selection;
    const rot = state.rotation;
    const inspected = state.inspectedUnit;
    const mv = state.moveSelection;

    if (!sel && !mv) {
      this.lastPreviewTile = null;
    }

    const tile =
      this.hoverTile ??
      (sel?.category === 'trap' && TRAP_MAP[sel.id]?.directional
        ? this.lastPreviewTile
        : null);

    const inspectedTrapDir =
      inspected?.kind === 'trap'
        ? state.traps.find((t) => t.uid === inspected.uid)?.dir ?? -1
        : -1;

    const showPlacement =
      (state.phase === 'BUILD_PHASE' ||
        (state.phase === 'INVASION_PHASE' && sel?.category === 'skill')) &&
      tile !== null &&
      sel !== null;
    const showInspectRing = state.phase === 'BUILD_PHASE' && inspected !== null;
    const showMoveMarkers =
      state.phase === 'BUILD_PHASE' && state.moveModeActive && mv === null;
    const showMoving = state.phase === 'BUILD_PHASE' && mv !== null;

    const sig =
      showPlacement || showInspectRing || showMoveMarkers || showMoving
        ? `${state.phase}:${this.hoverTile?.x ?? -1},${this.hoverTile?.z ?? -1}:${tile?.x ?? -1},${tile?.z ?? -1}:${sel?.category ?? ''}:${sel?.id ?? ''}:${rot}:${state.moveModeActive ? 1 : 0}:${mv?.uid ?? ''}:${inspected?.uid ?? ''},${inspected?.x ?? -1},${inspected?.z ?? -1}:${inspectedTrapDir}:${state.traps.length}:${state.monsters.length}:${state.chests.length}:${state.bfsPath.length}`
        : 'none';
    if (sig === this.lastPreviewSignature) return;
    this.lastPreviewSignature = sig;

    this.clearGroup(this.previewGroup);
    this.previewPulseItems = [];
    this.previewBillboards = [];
    this.previewFloatMarkers = [];

    // A. Move Mode highlights + floating diamond markers above movable units
    if (showMoveMarkers) {
      const markerGeo = new THREE.OctahedronGeometry(0.09, 0);
      const markerMat = new THREE.MeshBasicMaterial({
        color: '#38BDF8',
        transparent: true,
        opacity: 0.9,
      });
      this.previewPulseItems.push({ mat: markerMat, minOp: 0.5, maxOp: 0.98 });

      const addMovableMarker = (ux: number, uz: number) => {
        this.addPreviewCell(ux, uz, true, {
          fill: '#38BDF8',
          edge: '#BAE6FD',
        });
        const diamond = new THREE.Mesh(markerGeo, markerMat);
        diamond.position.set(ux, 0.85, uz);
        this.previewGroup.add(diamond);
        this.previewFloatMarkers.push({ mesh: diamond, baseY: 0.85 });
      };

      for (const m of state.monsters) addMovableMarker(m.x, m.z);
      for (const c of state.chests) addMovableMarker(c.x, c.z);
      for (const tr of state.traps) addMovableMarker(tr.x, tr.z);
      return;
    }

    // B. Active Move Selection: origin shadow + lifted cursor-following ghost
    if (showMoving && mv) {
      let spriteId = 'mon_slime';
      let trapPlacement: 'floor' | 'wall' | null = null;
      let trapDirectional = false;
      let trapDefId = '';

      if (mv.kind === 'monster') {
        const m = state.monsters.find((item) => item.uid === mv.uid);
        if (m) spriteId = MONSTER_MAP[m.defId].spriteId;
      } else if (mv.kind === 'chest') {
        const c = state.chests.find((item) => item.uid === mv.uid);
        if (c) spriteId = CHEST_MAP[c.defId].spriteId;
      } else {
        const tr = state.traps.find((item) => item.uid === mv.uid);
        if (tr) {
          const def = TRAP_MAP[tr.defId];
          spriteId = def.spriteId;
          trapPlacement = def.placement;
          trapDirectional = def.directional;
          trapDefId = tr.defId;
        }
      }

      // Origin low-opacity silhouette
      this.addPreviewCell(mv.origX, mv.origZ, true, {
        fill: '#F59E0B',
        edge: '#FDE68A',
        staticFill: 0.18,
        staticEdge: 0.55,
      });
      this.addGhostSprite(spriteId, mv.origX, mv.origZ, true, {
        flat: trapPlacement === 'floor',
        wallBack: trapPlacement === 'wall',
        dir: rot,
        isOrigin: true,
      });

      const dest = this.hoverTile;
      if (dest && (dest.x !== mv.origX || dest.z !== mv.origZ)) {
        let valid = true;
        let resolvedDir = rot;
        if (mv.kind === 'monster') {
          valid = canPlaceMonster(
            state.grid,
            state.monsters.filter((m) => m.uid !== mv.uid),
            state.chests,
            dest.x,
            dest.z,
          ).ok;
        } else if (mv.kind === 'chest') {
          valid = canPlaceChest(
            state.grid,
            state.traps,
            state.monsters,
            state.chests.filter((c) => c.uid !== mv.uid),
            dest.x,
            dest.z,
          ).ok;
        } else if (trapDefId) {
          const check = canPlaceTrap(
            state.grid,
            state.traps.filter((tr) => tr.uid !== mv.uid),
            state.chests,
            trapDefId as PlacedTrap['defId'],
            dest.x,
            dest.z,
            rot,
          );
          valid = check.ok;
          resolvedDir = check.resolvedDir;
        }

        this.addPreviewCell(dest.x, dest.z, valid);
        this.addGhostSprite(spriteId, dest.x, dest.z, valid, {
          flat: trapPlacement === 'floor',
          wallBack: trapPlacement === 'wall',
          dir: resolvedDir,
          liftedY: 0.16,
        });
        if (trapDirectional) {
          this.buildDirectionArrow(dest.x, dest.z, resolvedDir, valid);
        }
      } else {
        // Floating slightly elevated over origin ready for 2nd tap destination
        this.addGhostSprite(spriteId, mv.origX, mv.origZ, true, {
          flat: trapPlacement === 'floor',
          wallBack: trapPlacement === 'wall',
          dir: rot,
          liftedY: 0.32,
        });
        if (trapDirectional) {
          this.buildDirectionArrow(mv.origX, mv.origZ, rot, true);
        }
      }
      return;
    }

    // C. Inspected Placed Unit Ring + Live Trap Direction Arrow
    if (showInspectRing && inspected) {
      this.addPreviewCell(inspected.x, inspected.z, true, {
        fill: '#FBBF24',
        edge: '#FEF08A',
      });
      if (inspected.kind === 'trap') {
        const tr = state.traps.find((t) => t.uid === inspected.uid);
        if (tr && TRAP_MAP[tr.defId]?.directional) {
          this.buildDirectionArrow(tr.x, tr.z, tr.dir, true);
        }
      }
    }

    if (!showPlacement || !tile || !sel) return;

    // D. Active Build Brush Ghost + Pulse + 3D Direction Arrow
    if (sel.category === 'floor') {
      const brush = FLOOR_BRUSH_MAP[sel.id];
      const valid = brush ? canPaintFloor(state.grid, brush.id, tile.x, tile.z).ok : false;
      this.addPreviewCell(tile.x, tile.z, valid);
      if (brush) {
        this.addGhostSprite(brush.spriteId, tile.x, tile.z, valid, {
          flat: true,
          isFloor: true,
        });
      }
      return;
    }

    let valid = true;
    let dir = rot;
    let ghostSpriteId = '';
    let isFlatTrap = false;
    let isWallTrap = false;

    if (sel.category === 'trap') {
      const def = TRAP_MAP[sel.id];
      const check = canPlaceTrap(
        state.grid,
        state.traps,
        state.chests,
        sel.id,
        tile.x,
        tile.z,
        rot,
      );
      valid = check.ok;
      dir = check.resolvedDir;
      if (def) {
        ghostSpriteId = def.spriteId;
        isFlatTrap = def.placement === 'floor';
        isWallTrap = def.placement === 'wall';
      }
    } else if (sel.category === 'monster') {
      valid = canPlaceMonster(state.grid, state.monsters, state.chests, tile.x, tile.z).ok;
      ghostSpriteId = MONSTER_MAP[sel.id]?.spriteId ?? '';
    } else if (sel.category === 'chest') {
      valid = canPlaceChest(
        state.grid,
        state.traps,
        state.monsters,
        state.chests,
        tile.x,
        tile.z,
      ).ok;
      ghostSpriteId = CHEST_MAP[sel.id]?.spriteId ?? '';
    } else if (sel.category === 'skill') {
      valid = state.grid[tile.z]?.[tile.x] !== 'VOID';
    }

    this.addPreviewCell(tile.x, tile.z, valid);

    if (ghostSpriteId) {
      this.addGhostSprite(ghostSpriteId, tile.x, tile.z, valid, {
        flat: isFlatTrap,
        wallBack: isWallTrap,
        dir,
      });
    }

    if (sel.category === 'trap' && TRAP_MAP[sel.id]?.directional) {
      this.buildDirectionArrow(tile.x, tile.z, dir, valid);
    }
  }

  private getOrCreateBillboard(uid: string): THREE.Mesh {
    let mesh = this.dynamicMeshPool.get(uid);
    if (!mesh) {
      const mat = new THREE.MeshStandardMaterial({
        transparent: true,
        alphaTest: 0.5,
        roughness: 0.75,
        side: THREE.DoubleSide,
      });
      mesh = new THREE.Mesh(this.billboardGeo, mat);
      mesh.castShadow = true;
      this.dynamicMeshPool.set(uid, mesh);
      this.dynamicGroup.add(mesh);
    }
    return mesh;
  }

  private animate = (nowMs: number): void => {
    if (this.destroyed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const dt = Math.min(0.1, (nowMs - this.lastFrameMs) / 1000);
    this.lastFrameMs = nowMs;
    this.elapsed += dt;

    const initialStore = useGameStore.getState();

    // Smooth 4-way isometric yaw Lerp
    const targetYaw = Math.PI / 4 + initialStore.cameraAngleIndex * (Math.PI / 2);
    let yawDiff = targetYaw - this.currentYaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    if (Math.abs(yawDiff) > 0.0005) {
      this.currentYaw += yawDiff * Math.min(1, dt * 11);
      this.updateCameraTransform();
    }

    // Camera-relative keyboard pan
    let panRight = 0;
    let panFwd = 0;
    if (this.keysHeld.has('w') || this.keysHeld.has('arrowup')) panFwd += 1;
    if (this.keysHeld.has('s') || this.keysHeld.has('arrowdown')) panFwd -= 1;
    if (this.keysHeld.has('d') || this.keysHeld.has('arrowright')) panRight += 1;
    if (this.keysHeld.has('a') || this.keysHeld.has('arrowleft')) panRight -= 1;
    if (panRight !== 0 || panFwd !== 0) {
      const speed = 7.5 / this.zoom;
      this.panCamera(panRight * speed * dt, panFwd * speed * dt);
    }

    if (initialStore.phase === 'INVASION_PHASE') {
      initialStore.tickSimulation(dt);
    }

    const latest = useGameStore.getState();

    // Placement bounce & snap-back shake animation tracking
    if (latest.lastPlacedTile && latest.lastPlacedTile.seq !== this.lastSeenPlacedSeq) {
      this.lastSeenPlacedSeq = latest.lastPlacedTile.seq;
      this.tileBounceTimers.set(
        `${latest.lastPlacedTile.x},${latest.lastPlacedTile.z}`,
        0.32,
      );
    }
    if (latest.lastMoveSnapBack && latest.lastMoveSnapBack.seq !== this.lastSeenSnapBackSeq) {
      this.lastSeenSnapBackSeq = latest.lastMoveSnapBack.seq;
      this.snapBackTimers.set(
        `${latest.lastMoveSnapBack.x},${latest.lastMoveSnapBack.z}`,
        0.35,
      );
    }
    for (const [k, rem] of Array.from(this.tileBounceTimers.entries())) {
      const next = rem - dt;
      if (next <= 0) this.tileBounceTimers.delete(k);
      else this.tileBounceTimers.set(k, next);
    }
    for (const [k, rem] of Array.from(this.snapBackTimers.entries())) {
      const next = rem - dt;
      if (next <= 0) this.snapBackTimers.delete(k);
      else this.snapBackTimers.set(k, next);
    }

    // Bright sunny sky/daylight vs Overlord Darkness skill
    const isDark = latest.darknessTimer > 0;
    this.ambientLight.intensity = isDark ? 0.42 : 1.35;
    this.hemiLight.intensity = isDark ? 0.18 : 0.45;
    this.dirLight.intensity = isDark ? 0.35 : 0.95;
    (this.scene.background as THREE.Color).set(isDark ? '#2E2648' : '#9BD4E8');

    // Animate torches & Demon Core bobbing
    const torchFrameIdx = Math.floor(this.elapsed * 7) % 3;
    const torchVar: FrameVariant =
      torchFrameIdx === 0 ? 'idle0' : torchFrameIdx === 1 ? 'extra' : 'extra2';
    const torchTex = spriteAtlas.getTexture('obj_torch_wall', torchVar);

    for (const tr of this.torches) {
      const flicker =
        Math.sin(this.elapsed * 9.5 + tr.phase) * 0.35 +
        Math.sin(this.elapsed * 17 + tr.phase) * 0.16;
      tr.light.intensity = (isDark ? 1.8 : 1.15) + flicker * 0.4;
      tr.light.position.x = tr.baseX + Math.sin(this.elapsed * 8 + tr.phase) * 0.03;
      const mat = tr.mesh.material as THREE.MeshBasicMaterial;
      if (mat.map !== torchTex) {
        mat.map = torchTex;
        mat.needsUpdate = true;
      }
      tr.mesh.lookAt(this.camera.position.x, tr.mesh.position.y, this.camera.position.z);
    }

    for (const wt of this.wallTrapBillboards) {
      wt.lookAt(this.camera.position.x, wt.position.y, this.camera.position.z);
    }

    const idleToggle = Math.floor(this.elapsed * 3.2) % 2 === 0;

    if (this.coreMesh) {
      this.coreMesh.position.y = 0.56 + Math.sin(this.elapsed * 2.2) * 0.05;
      const coreTex = spriteAtlas.getTexture('obj_demon_core', idleToggle ? 'idle0' : 'idle1');
      const mat = this.coreMesh.material as THREE.MeshStandardMaterial;
      if (mat.map !== coreTex) {
        mat.map = coreTex;
        mat.needsUpdate = true;
      }
      this.coreMesh.lookAt(this.camera.position.x, this.coreMesh.position.y, this.camera.position.z);
    }
    if (this.coreLight) {
      this.coreLight.intensity = 1.25 + Math.sin(this.elapsed * 3.5) * 0.25;
    }
    if (this.overlordMesh) {
      const oTex = spriteAtlas.getTexture('obj_overlord', idleToggle ? 'idle0' : 'idle1');
      const mat = this.overlordMesh.material as THREE.MeshStandardMaterial;
      if (mat.map !== oTex) {
        mat.map = oTex;
        mat.needsUpdate = true;
      }
      this.overlordMesh.lookAt(
        this.camera.position.x,
        this.overlordMesh.position.y,
        this.camera.position.z,
      );
    }

    this.syncStaticDungeon();
    this.syncTraps(latest.traps, latest.moveSelection?.uid);
    this.syncBfsPath();
    this.syncPreview();

    // Smooth breathing pulse & billboard facing for 3D previews
    const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 4.2);
    for (const item of this.previewPulseItems) {
      item.mat.opacity = item.minOp + (item.maxOp - item.minOp) * pulse;
    }
    for (const pb of this.previewBillboards) {
      pb.lookAt(this.camera.position.x, pb.position.y, this.camera.position.z);
    }
    for (const fm of this.previewFloatMarkers) {
      fm.mesh.position.y = fm.baseY + Math.sin(this.elapsed * 4.5) * 0.08;
    }

    // Sync Emergency Seal barriers
    const activeSealKeys = new Set<string>(latest.sealedTiles.keys());
    for (const [k, mesh] of Array.from(this.sealMeshes.entries())) {
      if (!activeSealKeys.has(k)) {
        this.dynamicGroup.remove(mesh);
        this.sealMeshes.delete(k);
      }
    }
    for (const k of activeSealKeys) {
      if (!this.sealMeshes.has(k)) {
        const [sx, sz] = k.split(',').map(Number);
        const mesh = new THREE.Mesh(
          this.sealGeo,
          new THREE.MeshStandardMaterial({
            color: '#9D4EDD',
            emissive: '#5A189A',
            transparent: true,
            opacity: 0.78,
          }),
        );
        mesh.position.set(sx, 0.22, sz);
        this.dynamicGroup.add(mesh);
        this.sealMeshes.set(k, mesh);
      }
    }

    // Sync Projectiles
    const activeProjIds = new Set<string>();
    for (const p of latest.projectiles) {
      activeProjIds.add(p.uid);
      let mesh = this.projectileMeshes.get(p.uid);
      if (!mesh) {
        mesh = new THREE.Mesh(
          this.projGeo,
          new THREE.MeshBasicMaterial({ color: p.color }),
        );
        this.projectileMeshes.set(p.uid, mesh);
        this.dynamicGroup.add(mesh);
      }
      mesh.position.set(p.x, 0.34, p.z);
    }
    for (const [uid, mesh] of Array.from(this.projectileMeshes.entries())) {
      if (!activeProjIds.has(uid)) {
        this.dynamicGroup.remove(mesh);
        this.projectileMeshes.delete(uid);
      }
    }

    // Sync Dynamic Billboards (Chests, Monsters, Adventurers)
    const activeBillboards = new Set<string>();
    const overlayEntities: ProjectedOverlay['entities'] = [];

    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const projectPoint = (wx: number, wy: number, wz: number) => {
      const v = new THREE.Vector3(wx, wy, wz).project(this.camera);
      return {
        x: (v.x * 0.5 + 0.5) * w,
        y: (-v.y * 0.5 + 0.5) * h,
        visible: v.z < 1 && v.x >= -1.2 && v.x <= 1.2 && v.y >= -1.2 && v.y <= 1.2,
      };
    };

    const getBounce = (gx: number, gz: number) => {
      const k = `${Math.round(gx)},${Math.round(gz)}`;
      const rem = this.tileBounceTimers.get(k);
      const sb = this.snapBackTimers.get(k);
      let jumpY = 0;
      let sx = 1;
      let sy = 1;
      let wiggleX = 0;
      if (rem) {
        const p = 1 - rem / 0.32;
        jumpY += Math.sin(p * Math.PI) * 0.26;
        sx = 1 + Math.sin(p * Math.PI * 2) * 0.18;
        sy = 1 - Math.sin(p * Math.PI * 2) * 0.14;
      }
      if (sb) {
        const sp = 1 - sb / 0.35;
        jumpY += Math.sin(sp * Math.PI) * 0.16;
        wiggleX = Math.sin(sp * Math.PI * 4) * 0.2 * (1 - sp);
      }
      return { jumpY, sx, sy, wiggleX };
    };

    // Chests
    for (const ch of latest.chests) {
      if (ch.defId === 'CHEST_MIMIC' && ch.triggered) continue;
      activeBillboards.add(ch.uid);
      const mesh = this.getOrCreateBillboard(ch.uid);
      const def = CHEST_MAP[ch.defId];
      const tex = spriteAtlas.getTexture(def.spriteId, ch.opened ? 'active' : 'idle0');
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (mat.map !== tex) {
        mat.map = tex;
        mat.needsUpdate = true;
      }
      mat.opacity = latest.moveSelection?.uid === ch.uid ? 0.22 : 1;
      const b = getBounce(ch.x, ch.z);
      mesh.position.set(ch.x + b.wiggleX, 0.3 + b.jumpY, ch.z);
      mesh.scale.set(0.86 * b.sx, 0.86 * b.sy, 1);
      mesh.lookAt(this.camera.position.x, mesh.position.y, this.camera.position.z);

      if (ch.openingProgress > 0 && !ch.opened) {
        const scr = projectPoint(ch.x, 0.78, ch.z);
        if (scr.visible) {
          overlayEntities.push({
            uid: ch.uid,
            x: scr.x,
            y: scr.y,
            hp: 1,
            maxHp: 1,
            isAlly: true,
            openingProgress: ch.openingProgress,
          });
        }
      }
    }

    // Monsters
    for (const mon of latest.monsters) {
      if (!mon.alive) continue;
      activeBillboards.add(mon.uid);
      const mesh = this.getOrCreateBillboard(mon.uid);
      const def = MONSTER_MAP[mon.defId];
      const spriteId = mon.isConvertedMimic ? 'chest_mimic' : def.spriteId;
      let variant: FrameVariant = idleToggle ? 'idle0' : 'idle1';
      if (mon.isConvertedMimic) variant = 'active';
      else if (mon.hitFlashTimer > 0) variant = 'hit';
      else if (mon.defId === 'MON_GARGOYLE') {
        variant = mon.disguised ? 'idle0' : 'active';
      }

      const tex = spriteAtlas.getTexture(spriteId, variant);
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (mat.map !== tex) {
        mat.map = tex;
        mat.needsUpdate = true;
      }
      mat.opacity = latest.moveSelection?.uid === mon.uid ? 0.22 : 1;
      const scale = mon.isMiniSlime ? 0.65 : 0.96;
      const b = getBounce(mon.x, mon.z);
      const hop =
        latest.phase === 'INVASION_PHASE' && (!mon.disguised || mon.defId !== 'MON_GARGOYLE')
          ? Math.abs(Math.sin(this.elapsed * 10.5 + mon.x * 0.7 + mon.z * 1.1)) * 0.07
          : 0;
      mesh.scale.set(scale * b.sx, scale * b.sy, 1);
      mesh.position.set(mon.worldX + b.wiggleX, 0.34 * scale + hop + b.jumpY, mon.worldZ);
      mesh.lookAt(this.camera.position.x, mesh.position.y, this.camera.position.z);

      if (latest.phase === 'INVASION_PHASE' && mon.hp < mon.maxHp) {
        const scr = projectPoint(mon.worldX, 0.78, mon.worldZ);
        if (scr.visible) {
          overlayEntities.push({
            uid: mon.uid,
            x: scr.x,
            y: scr.y,
            hp: mon.hp,
            maxHp: mon.maxHp,
            isAlly: true,
          });
        }
      }
    }

    // Adventurers & Heroes
    for (const adv of latest.adventurers) {
      if (!adv.spawned || adv.hp <= 0 || adv.fled) continue;
      activeBillboards.add(adv.uid);
      const mesh = this.getOrCreateBillboard(adv.uid);
      let variant: FrameVariant = idleToggle ? 'idle0' : 'idle1';
      if (adv.sylvieTrappedTimer > 0 && adv.classId === 'hero_sylvie') {
        variant = 'extra';
      } else if (adv.hitFlashTimer > 0) {
        variant = 'hit';
      }

      const tex = spriteAtlas.getTexture(adv.spriteId, variant);
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (mat.map !== tex) {
        mat.map = tex;
        mat.needsUpdate = true;
      }
      const scale = adv.classId.startsWith('hero_') ? 1.12 : 0.96;
      mesh.scale.set(scale, scale, 1);
      const wobble =
        adv.classId === 'hero_barnaby' && adv.pauseTimer > 0
          ? Math.sin(this.elapsed * 18) * 0.14
          : 0;
      const hop =
        adv.pauseTimer <= 0 && adv.sylvieTrappedTimer <= 0
          ? Math.abs(Math.sin(this.elapsed * 11 + adv.worldX + adv.worldZ)) * 0.075
          : 0;
      mesh.position.set(adv.worldX + wobble, 0.34 * scale + hop, adv.worldZ);
      mesh.lookAt(this.camera.position.x, mesh.position.y, this.camera.position.z);

      const scr = projectPoint(adv.worldX, 0.84, adv.worldZ);
      if (scr.visible) {
        overlayEntities.push({
          uid: adv.uid,
          x: scr.x,
          y: scr.y,
          hp: adv.hp,
          maxHp: adv.maxHp,
          isAlly: false,
          shielded: adv.shielded,
          traits: adv.traits,
        });
      }
    }

    // Remove stale billboards
    for (const [uid, mesh] of Array.from(this.dynamicMeshPool.entries())) {
      if (!activeBillboards.has(uid)) {
        this.dynamicGroup.remove(mesh);
        (mesh.material as THREE.Material).dispose();
        this.dynamicMeshPool.delete(uid);
      }
    }

    // Project speech bubbles & floating texts
    const projectedBubbles: ProjectedOverlay['bubbles'] = [];
    for (const b of latest.bubbles) {
      const scr = projectPoint(b.worldX, 1.05, b.worldZ);
      if (scr.visible) {
        projectedBubbles.push({
          uid: b.uid,
          x: scr.x,
          y: scr.y,
          text: b.text,
          tone: b.tone,
        });
      }
    }

    const projectedFloats: ProjectedOverlay['floats'] = [];
    for (const f of latest.floatingTexts) {
      const scr = projectPoint(f.worldX, 0.95, f.worldZ);
      if (scr.visible) {
        projectedFloats.push({
          uid: f.uid,
          x: scr.x,
          y: scr.y,
          text: f.text,
          color: f.color,
        });
      }
    }

    this.overlayAccum += dt;
    const isEmptyOverlay =
      overlayEntities.length === 0 &&
      projectedBubbles.length === 0 &&
      projectedFloats.length === 0;

    if (this.overlayAccum >= 0.05 && !(isEmptyOverlay && this.lastOverlayEmpty)) {
      this.overlayAccum = 0;
      this.lastOverlayEmpty = isEmptyOverlay;
      this.onOverlayUpdate({
        entities: overlayEntities,
        bubbles: projectedBubbles,
        floats: projectedFloats,
      });
    }

    if (latest.tiltShiftEnabled && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  };

  public dispose(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.unbindEvents();
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
