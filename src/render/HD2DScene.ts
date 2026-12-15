import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { FrameVariant, spriteAtlas } from '../assets/spriteAtlas';
import { CHEST_MAP } from '../data/chests';
import { MONSTER_MAP } from '../data/monsters';
import { ROOM_MAP } from '../data/rooms';
import { TRAP_MAP } from '../data/traps';
import { Direction, GridPos, PlacedTrap } from '../data/types';
import {
  canPlaceChest,
  canPlaceMonster,
  canPlaceRoom,
  canPlaceTrap,
  computeWallTiles,
  CORE_POS,
  DIR_VECTORS,
  getRoomWorldCells,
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
  mobileAnchor: { x: number; y: number } | null;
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
  private wallGeo = new THREE.BoxGeometry(1, 1.25, 1);
  private tileGeo = new THREE.PlaneGeometry(1, 1);
  private trapPlaneGeo = new THREE.PlaneGeometry(0.92, 0.92);
  private billboardGeo = new THREE.PlaneGeometry(0.92, 0.92);
  private coreGeo = new THREE.PlaneGeometry(1.45, 1.45);
  private sealGeo = new THREE.BoxGeometry(0.85, 0.9, 0.28);

  private dynamicMeshPool = new Map<string, THREE.Mesh>();
  private sealMeshes = new Map<string, THREE.Mesh>();
  private projectileMeshes = new Map<string, THREE.Mesh>();
  private projGeo = new THREE.SphereGeometry(0.11, 8, 8);

  // Camera & Input state
  private targetX = 8;
  private targetZ = 8;
  private zoom = 1.05;
  private readonly pitchRad = (48 * Math.PI) / 180;
  private readonly baseDist = 14.5;

  private keysHeld = new Set<string>();
  private hoverTile: GridPos | null = null;
  private isRightDragging = false;
  private didRightDrag = false;
  private dragStart = { x: 0, y: 0 };

  // Touch state
  private touchMode: 'none' | 'pan' | 'pinch' | 'place' = 'none';
  private lastTouchPos = { x: 0, y: 0 };
  private lastPinchDist = 0;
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

    // Portrait mobile framing: pull back slightly so side room margins are immediately visible
    if (width / height < 0.8) {
      this.zoom = 0.84;
      this.targetZ = 8.4;
    }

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
    this.scene.background = new THREE.Color('#120F1E');
    this.scene.fog = new THREE.FogExp2('#161324', 0.021);

    this.camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 100);
    this.updateCameraTransform();

    // Base cold indigo ambient + hemisphere sky fill + front-top directional light so sprites aren't backlit
    this.ambientLight = new THREE.AmbientLight('#3B365C', 0.72);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight('#A8A2E0', '#1E1A30', 0.68);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight('#DDD8FF', 1.15);
    this.dirLight.position.set(12, 19, 17);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.left = -12;
    this.dirLight.shadow.camera.right = 12;
    this.dirLight.shadow.camera.top = 12;
    this.dirLight.shadow.camera.bottom = -12;
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 42;
    this.dirLight.target.position.set(8, 0, 8);
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    // Subtle dark abyss floor below 16x16 grid
    const abyssMat = new THREE.MeshStandardMaterial({
      color: '#0B0914',
      roughness: 1.0,
    });
    const abyss = new THREE.Mesh(new THREE.PlaneGeometry(48, 48), abyssMat);
    abyss.rotation.x = -Math.PI / 2;
    abyss.position.set(8, -0.06, 8);
    abyss.receiveShadow = true;
    this.scene.add(abyss);

    this.scene.add(
      this.dungeonGroup,
      this.trapGroup,
      this.pathGroup,
      this.previewGroup,
      this.dynamicGroup,
      this.torchGroup,
    );

    // Setup Postprocessing Tilt-Shift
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
    const zOffset = Math.cos(this.pitchRad) * dist;
    this.camera.position.set(this.targetX, y, this.targetZ + zOffset);
    this.camera.lookAt(this.targetX, 0.25, this.targetZ);
  }

  private handleResize(): void {
    if (this.destroyed) return;
    const width = Math.max(320, this.container.clientWidth);
    const height = Math.max(240, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.tiltPass) {
      this.tiltPass.uniforms.uResolution.value.set(width, height);
    }
  }

  private screenToTile(clientX: number, clientY: number, offsetTilesNorth = 0): GridPos | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    if (this.raycaster.ray.intersectPlane(this.groundPlane, this.rayHit)) {
      const gx = Math.round(this.rayHit.x);
      const gz = Math.round(this.rayHit.z - offsetTilesNorth);
      if (inBounds(gx, gz)) return { x: gx, z: gz };
    }
    return null;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    this.keysHeld.add(e.key.toLowerCase());
    const store = useGameStore.getState();

    if (e.key === 'r' || e.key === 'R') {
      if (store.phase === 'BUILD_PHASE') store.rotateSelection();
    } else if (e.key === 'Escape') {
      store.setSelection(null);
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
    // Ignore synthetic mousedown events emitted right after mobile touch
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
        useGameStore.getState().handleTileClick(tile.x, tile.z);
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
      const dx = (rawDx * 0.022) / this.zoom;
      const dy = (rawDy * 0.026) / this.zoom;
      this.dragStart = { x: e.clientX, y: e.clientY };
      this.targetX = THREE.MathUtils.clamp(this.targetX - dx, 2, 14);
      this.targetZ = THREE.MathUtils.clamp(this.targetZ - dy, 1, 14);
      this.updateCameraTransform();
      return;
    }
    this.hoverTile = this.screenToTile(e.clientX, e.clientY);
  };

  private onPointerUp = () => {
    this.isRightDragging = false;
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
    if (!this.didRightDrag) {
      useGameStore.getState().setSelection(null);
    }
    this.didRightDrag = false;
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const delta = -Math.sign(e.deltaY) * 0.1;
    this.zoom = THREE.MathUtils.clamp(this.zoom + delta, 0.7, 1.6);
    this.updateCameraTransform();
  };

  private onTouchStart = (e: TouchEvent) => {
    this.lastTouchTimestamp = performance.now();
    if (e.touches.length === 2) {
      this.touchMode = 'pinch';
      this.lastPinchDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY,
      );
      return;
    }
    if (e.touches.length === 1) {
      const t = e.touches[0];
      this.lastTouchPos = { x: t.clientX, y: t.clientY };
      const store = useGameStore.getState();

      if (
        store.phase === 'BUILD_PHASE' &&
        store.selection &&
        store.selection.category !== 'tool'
      ) {
        e.preventDefault();
        this.touchMode = 'place';
        // Offset 1.2 tiles north so finger doesn't occlude placement (Spec 05)
        const tile = this.screenToTile(t.clientX, t.clientY, 1.2);
        if (tile) {
          this.hoverTile = tile;
          store.setMobilePending({
            x: tile.x,
            z: tile.z,
            selection: store.selection,
            rotation: store.rotation,
          });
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
      const delta = (dist - this.lastPinchDist) * 0.004;
      this.lastPinchDist = dist;
      this.zoom = THREE.MathUtils.clamp(this.zoom + delta, 0.7, 1.6);
      this.updateCameraTransform();
      return;
    }

    if (e.touches.length === 1) {
      const t = e.touches[0];
      if (this.touchMode === 'place') {
        e.preventDefault();
        const store = useGameStore.getState();
        if (store.selection && store.selection.category !== 'tool') {
          const tile = this.screenToTile(t.clientX, t.clientY, 1.2);
          if (tile) {
            this.hoverTile = tile;
            store.setMobilePending({
              x: tile.x,
              z: tile.z,
              selection: store.selection,
              rotation: store.rotation,
            });
          }
        }
      } else if (this.touchMode === 'pan') {
        const dx = (t.clientX - this.lastTouchPos.x) * 0.025 / this.zoom;
        const dy = (t.clientY - this.lastTouchPos.y) * 0.028 / this.zoom;
        this.lastTouchPos = { x: t.clientX, y: t.clientY };
        this.targetX = THREE.MathUtils.clamp(this.targetX - dx, 2, 14);
        this.targetZ = THREE.MathUtils.clamp(this.targetZ - dy, 1, 14);
        this.updateCameraTransform();
      }
    }
  };

  private onTouchEnd = (e: TouchEvent) => {
    this.lastTouchTimestamp = performance.now();
    if (e.touches.length === 0) {
      if (this.touchMode === 'pan') {
        const store = useGameStore.getState();
        if (store.phase === 'INVASION_PHASE' && store.selection?.category === 'skill') {
          const tile = this.screenToTile(this.lastTouchPos.x, this.lastTouchPos.y);
          if (tile) store.handleTileClick(tile.x, tile.z);
        } else if (store.phase === 'BUILD_PHASE' && store.selection?.category === 'tool') {
          const tile = this.screenToTile(this.lastTouchPos.x, this.lastTouchPos.y);
          if (tile) store.handleTileClick(tile.x, tile.z);
        }
      }
      this.touchMode = 'none';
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

    const stoneMat = new THREE.MeshStandardMaterial({
      map: spriteAtlas.getTexture('tile_floor_stone'),
      roughness: 0.9,
      metalness: 0.05,
    });
    const carpetMat = new THREE.MeshStandardMaterial({
      map: spriteAtlas.getTexture('tile_floor_carpet'),
      roughness: 0.85,
    });
    const swampMat = new THREE.MeshStandardMaterial({
      map: spriteAtlas.getTexture('tile_floor_swamp'),
      roughness: 0.55,
    });
    const entranceMat = new THREE.MeshStandardMaterial({
      map: spriteAtlas.getTexture('tile_floor_entrance'),
      roughness: 0.85,
    });
    const wallMat = new THREE.MeshStandardMaterial({
      map: spriteAtlas.getTexture('tile_wall_brick'),
      roughness: 0.9,
    });

    const gridLinePoints: number[] = [];
    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const cell = grid[z][x];
        if (cell === 'VOID') continue;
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

        // Crisp subtle grid lines around walkable tiles
        const x0 = x - 0.5;
        const x1 = x + 0.5;
        const z0 = z - 0.5;
        const z1 = z + 0.5;
        gridLinePoints.push(
          x0, 0.014, z0, x1, 0.014, z0,
          x1, 0.014, z0, x1, 0.014, z1,
          x1, 0.014, z1, x0, 0.014, z1,
          x0, 0.014, z1, x0, 0.014, z0,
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
        color: '#A7A1DF',
        transparent: true,
        opacity: 0.18,
      });
      this.dungeonGroup.add(new THREE.LineSegments(gridGeo, gridMat));
    }

    const walls = computeWallTiles(grid);
    const torchCandidates: Array<{ x: number; z: number; nx: number; nz: number }> = [];
    const faceOrder: Array<[number, number]> = [
      [0, 1], // South (+Z, facing camera)
      [1, 0], // East (+X)
      [-1, 0], // West (-X)
      [0, -1], // North (-Z)
    ];

    for (const w of walls) {
      const mesh = new THREE.Mesh(this.wallGeo, wallMat);
      mesh.position.set(w.x, 0.625, w.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.dungeonGroup.add(mesh);

      if ((w.x + w.z * 2) % 4 === 0) {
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

    // Cap flickering torch lights at 10 for smooth WebGL shader compilation + 60fps
    const maxTorches = 10;
    const stride = Math.max(1, Math.floor(torchCandidates.length / maxTorches));
    let torchCount = 0;
    for (let i = 0; i < torchCandidates.length && torchCount < maxTorches; i += stride) {
      const pos = torchCandidates[i];
      const lightX = pos.x + pos.nx * 0.45;
      const lightZ = pos.z + pos.nz * 0.45;
      const light = new THREE.PointLight('#FFAA4C', 3.4, 6.8, 1.5);
      light.position.set(lightX, 1.05, lightZ);
      this.torchGroup.add(light);

      const tMat = new THREE.MeshBasicMaterial({
        map: spriteAtlas.getTexture('obj_torch_wall', 'idle0'),
        transparent: true,
        alphaTest: 0.5,
      });
      const tMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.72), tMat);
      tMesh.position.set(pos.x + pos.nx * 0.56, 0.88, pos.z + pos.nz * 0.56);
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

    // Demon Core 64x64 Crystal & Purple Point Light
    const coreMat = new THREE.MeshStandardMaterial({
      map: spriteAtlas.getTexture('obj_demon_core', 'idle0'),
      transparent: true,
      alphaTest: 0.5,
      roughness: 0.4,
      emissive: new THREE.Color('#4A1575'),
      emissiveIntensity: 0.35,
    });
    this.coreMesh = new THREE.Mesh(this.coreGeo, coreMat);
    this.coreMesh.position.set(CORE_POS.x, 0.78, CORE_POS.z);
    this.coreMesh.castShadow = true;
    this.dungeonGroup.add(this.coreMesh);

    this.coreLight = new THREE.PointLight('#9D4EDD', 3.0, 5.5, 2);
    this.coreLight.position.set(CORE_POS.x, 1.35, CORE_POS.z);
    this.dungeonGroup.add(this.coreLight);

    // Overlord sitting near Demon Core throne
    const overlordMat = new THREE.MeshStandardMaterial({
      map: spriteAtlas.getTexture('obj_overlord', 'idle0'),
      transparent: true,
      alphaTest: 0.5,
      roughness: 0.7,
    });
    this.overlordMesh = new THREE.Mesh(this.billboardGeo, overlordMat);
    this.overlordMesh.position.set(CORE_POS.x - 0.85, 0.46, CORE_POS.z + 0.35);
    this.overlordMesh.castShadow = true;
    this.dungeonGroup.add(this.overlordMesh);
  }

  private syncTraps(traps: PlacedTrap[]): void {
    const sig = traps
      .map(
        (t) =>
          `${t.uid}:${t.x},${t.z}:${t.dir}:${t.activeAnimTimer > 0 ? 1 : 0}:${t.disarmed ? 1 : 0}`,
      )
      .join('|');
    if (sig === this.lastTrapsSignature) return;
    this.lastTrapsSignature = sig;

    this.clearGroup(this.trapGroup);
    for (const tr of traps) {
      const def = TRAP_MAP[tr.defId];
      const variant: FrameVariant = tr.activeAnimTimer > 0 ? 'active' : 'idle0';
      const mat = new THREE.MeshStandardMaterial({
        map: spriteAtlas.getTexture(def.spriteId, variant),
        transparent: true,
        alphaTest: 0.5,
        roughness: 0.75,
        opacity: tr.disarmed ? 0.35 : 1,
      });

      if (def.placement === 'floor') {
        // Spec 05: floor traps lie flat at Y = 0.02
        const mesh = new THREE.Mesh(this.trapPlaneGeo, mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.rotation.z = -tr.dir * (Math.PI / 2);
        mesh.position.set(tr.x, 0.02, tr.z);
        mesh.receiveShadow = true;
        this.trapGroup.add(mesh);
      } else {
        // Wall-mounted nozzle facing corridor
        const backVec = DIR_VECTORS[((tr.dir + 2) % 4) as Direction];
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), mat);
        mesh.position.set(tr.x + backVec.x * 0.44, 0.48, tr.z + backVec.z * 0.44);
        mesh.castShadow = true;
        this.trapGroup.add(mesh);

        if (tr.defId === 'TRAP_FLAME_VENT' && tr.activeAnimTimer > 0) {
          const fVec = DIR_VECTORS[tr.dir];
          const fMat = new THREE.MeshBasicMaterial({
            map: spriteAtlas.getTexture('trap_flame_vent', 'active'),
            transparent: true,
            alphaTest: 0.4,
            side: THREE.DoubleSide,
          });
          const jet = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 2.2), fMat);
          jet.rotation.x = -Math.PI / 2;
          jet.rotation.z = -tr.dir * (Math.PI / 2);
          jet.position.set(tr.x + fVec.x * 1.0, 0.25, tr.z + fVec.z * 1.0);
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
      color: '#7CE8FF',
      dashSize: 0.3,
      gapSize: 0.2,
      transparent: true,
      opacity: 0.55,
    });
    const line = new THREE.Line(geo, mat);
    line.computeLineDistances();
    this.pathGroup.add(line);
  }

  private addPreviewCell(x: number, z: number, valid: boolean, isPending: boolean): void {
    const fillColor = valid ? '#22C55E' : '#EF4444';
    const edgeColor = valid ? '#86EFAC' : '#FCA5A5';

    const mat = new THREE.MeshBasicMaterial({
      color: fillColor,
      transparent: true,
      opacity: isPending ? 0.48 : 0.4,
      side: THREE.DoubleSide,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92), mat);
    quad.rotation.x = -Math.PI / 2;
    quad.position.set(x, 0.06, z);
    this.previewGroup.add(quad);

    const hw = 0.47;
    const borderGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(x - hw, 0.09, z - hw),
      new THREE.Vector3(x + hw, 0.09, z - hw),
      new THREE.Vector3(x + hw, 0.09, z + hw),
      new THREE.Vector3(x - hw, 0.09, z + hw),
    ]);
    const borderMat = new THREE.LineBasicMaterial({
      color: edgeColor,
      depthTest: false,
      transparent: true,
      opacity: 0.95,
    });
    const border = new THREE.LineLoop(borderGeo, borderMat);
    border.renderOrder = 12;
    this.previewGroup.add(border);
  }

  private syncPreview(): void {
    const state = useGameStore.getState();
    const pending = state.mobilePending;
    const tile = pending ? { x: pending.x, z: pending.z } : this.hoverTile;
    const sel = pending ? pending.selection : state.selection;
    const rot = pending ? pending.rotation : state.rotation;
    const isPending = Boolean(pending);

    const show =
      (state.phase === 'BUILD_PHASE' ||
        (state.phase === 'INVASION_PHASE' && sel?.category === 'skill')) &&
      tile !== null &&
      sel !== null;

    const sig = show
      ? `${state.phase}:${tile!.x},${tile!.z}:${sel!.category}:${sel!.id}:${rot}:${isPending}:${state.moveSelection?.uid ?? ''}:${state.traps.length}:${state.monsters.length}:${state.chests.length}:${state.bfsPath.length}`
      : 'none';
    if (sig === this.lastPreviewSignature) return;
    this.lastPreviewSignature = sig;

    this.clearGroup(this.previewGroup);
    if (!show || !tile || !sel) return;

    if (sel.category === 'room') {
      const bp = ROOM_MAP[sel.id];
      if (!bp) return;
      const valid = canPlaceRoom(state.grid, bp, tile.x, tile.z, rot);
      const cells = getRoomWorldCells(bp, tile.x, tile.z, rot);
      for (const c of cells) {
        this.addPreviewCell(c.x, c.z, valid, isPending);
      }
      return;
    }

    let valid = true;
    let dir = rot;
    if (sel.category === 'trap') {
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
    } else if (sel.category === 'monster') {
      valid = canPlaceMonster(state.grid, state.monsters, state.chests, tile.x, tile.z).ok;
    } else if (sel.category === 'chest') {
      valid = canPlaceChest(
        state.grid,
        state.traps,
        state.monsters,
        state.chests,
        tile.x,
        tile.z,
      ).ok;
    } else if (sel.category === 'skill') {
      valid = state.grid[tile.z]?.[tile.x] !== 'VOID';
    }

    this.addPreviewCell(tile.x, tile.z, valid, isPending);

    if (sel.category === 'trap' && TRAP_MAP[sel.id]?.directional) {
      const vec = DIR_VECTORS[dir];
      const arrowMat = new THREE.MeshBasicMaterial({
        color: '#FFF3B0',
        transparent: true,
        opacity: 0.92,
      });
      const arrow = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.58), arrowMat);
      arrow.position.set(tile.x + vec.x * 0.45, 0.14, tile.z + vec.z * 0.45);
      arrow.rotation.y = Math.atan2(vec.x, vec.z);
      this.previewGroup.add(arrow);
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

    // Camera keyboard pan
    let panX = 0;
    let panZ = 0;
    if (this.keysHeld.has('w') || this.keysHeld.has('arrowup')) panZ -= 1;
    if (this.keysHeld.has('s') || this.keysHeld.has('arrowdown')) panZ += 1;
    if (this.keysHeld.has('a') || this.keysHeld.has('arrowleft')) panX -= 1;
    if (this.keysHeld.has('d') || this.keysHeld.has('arrowright')) panX += 1;
    if (panX !== 0 || panZ !== 0) {
      const speed = 7.5 / this.zoom;
      this.targetX = THREE.MathUtils.clamp(this.targetX + panX * speed * dt, 2, 14);
      this.targetZ = THREE.MathUtils.clamp(this.targetZ + panZ * speed * dt, 1, 14);
      this.updateCameraTransform();
    }

    const store = useGameStore.getState();
    if (store.phase === 'INVASION_PHASE') {
      store.tickSimulation(dt);
    }

    const latest = useGameStore.getState();

    // Update ambient & hemisphere light for Darkness skill
    const isDark = latest.darknessTimer > 0;
    this.ambientLight.intensity = isDark ? 0.28 : 0.72;
    this.hemiLight.intensity = isDark ? 0.22 : 0.68;

    // Animate torches & Demon Core bobbing
    const torchFrameIdx = Math.floor(this.elapsed * 7) % 3;
    const torchVar: FrameVariant =
      torchFrameIdx === 0 ? 'idle0' : torchFrameIdx === 1 ? 'extra' : 'extra2';
    const torchTex = spriteAtlas.getTexture('obj_torch_wall', torchVar);

    for (const tr of this.torches) {
      const flicker =
        Math.sin(this.elapsed * 9.5 + tr.phase) * 0.35 +
        Math.sin(this.elapsed * 17 + tr.phase) * 0.16;
      tr.light.intensity = (isDark ? 1.4 : 3.4) + flicker;
      tr.light.position.x = tr.baseX + Math.sin(this.elapsed * 8 + tr.phase) * 0.04;
      const mat = tr.mesh.material as THREE.MeshBasicMaterial;
      if (mat.map !== torchTex) {
        mat.map = torchTex;
        mat.needsUpdate = true;
      }
      tr.mesh.lookAt(this.camera.position.x, tr.mesh.position.y, this.camera.position.z);
    }

    const idleToggle = Math.floor(this.elapsed * 3.2) % 2 === 0;

    if (this.coreMesh) {
      this.coreMesh.position.y = 0.78 + Math.sin(this.elapsed * 2.2) * 0.07;
      const coreTex = spriteAtlas.getTexture('obj_demon_core', idleToggle ? 'idle0' : 'idle1');
      const mat = this.coreMesh.material as THREE.MeshStandardMaterial;
      if (mat.map !== coreTex) {
        mat.map = coreTex;
        mat.needsUpdate = true;
      }
      this.coreMesh.lookAt(this.camera.position.x, this.coreMesh.position.y, this.camera.position.z);
    }
    if (this.coreLight) {
      this.coreLight.intensity = 2.8 + Math.sin(this.elapsed * 3.5) * 0.4;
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
    this.syncTraps(latest.traps);
    this.syncBfsPath();
    this.syncPreview();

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
        mesh.position.set(sx, 0.45, sz);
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
      mesh.position.set(p.x, 0.46, p.z);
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

    // Chests
    for (const ch of latest.chests) {
      if (ch.defId === 'CHEST_MIMIC' && ch.triggered) continue; // transformed into monster
      activeBillboards.add(ch.uid);
      const mesh = this.getOrCreateBillboard(ch.uid);
      const def = CHEST_MAP[ch.defId];
      const tex = spriteAtlas.getTexture(def.spriteId, ch.opened ? 'active' : 'idle0');
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (mat.map !== tex) {
        mat.map = tex;
        mat.needsUpdate = true;
      }
      mesh.position.set(ch.x, 0.42, ch.z);
      mesh.scale.set(0.88, 0.88, 1);
      mesh.lookAt(this.camera.position.x, mesh.position.y, this.camera.position.z);

      if (ch.openingProgress > 0 && !ch.opened) {
        const scr = projectPoint(ch.x, 1.05, ch.z);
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
      const scale = mon.isMiniSlime ? 0.62 : 0.96;
      mesh.scale.set(scale, scale, 1);
      mesh.position.set(mon.worldX, 0.44 * scale, mon.worldZ);
      mesh.lookAt(this.camera.position.x, mesh.position.y, this.camera.position.z);

      if (latest.phase === 'INVASION_PHASE' && mon.hp < mon.maxHp) {
        const scr = projectPoint(mon.worldX, 1.02, mon.worldZ);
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
        variant = 'extra'; // hero_sylvie_trapped!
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
      // Barnaby tipsy wobble when drinking
      const wobble =
        adv.classId === 'hero_barnaby' && adv.pauseTimer > 0
          ? Math.sin(this.elapsed * 18) * 0.14
          : 0;
      mesh.position.set(adv.worldX + wobble, 0.45 * scale, adv.worldZ);
      mesh.lookAt(this.camera.position.x, mesh.position.y, this.camera.position.z);

      const scr = projectPoint(adv.worldX, 1.08, adv.worldZ);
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

    // Project speech bubbles & floating texts & mobile anchor
    const projectedBubbles: ProjectedOverlay['bubbles'] = [];
    for (const b of latest.bubbles) {
      const scr = projectPoint(b.worldX, 1.38, b.worldZ);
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
      const scr = projectPoint(f.worldX, 1.25, f.worldZ);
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

    let mobileAnchor: ProjectedOverlay['mobileAnchor'] = null;
    if (latest.mobilePending) {
      const scr = projectPoint(latest.mobilePending.x, 1.15, latest.mobilePending.z);
      if (scr.visible) {
        mobileAnchor = { x: scr.x, y: scr.y };
      }
    }

    this.overlayAccum += dt;
    const isEmptyOverlay =
      overlayEntities.length === 0 &&
      projectedBubbles.length === 0 &&
      projectedFloats.length === 0 &&
      mobileAnchor === null;

    if (this.overlayAccum >= 0.05 && !(isEmptyOverlay && this.lastOverlayEmpty)) {
      this.overlayAccum = 0;
      this.lastOverlayEmpty = isEmptyOverlay;
      this.onOverlayUpdate({
        entities: overlayEntities,
        bubbles: projectedBubbles,
        floats: projectedFloats,
        mobileAnchor,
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
