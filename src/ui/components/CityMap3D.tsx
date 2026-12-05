import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  FloodZoneArea,
  GraphData,
  HospitalNode,
  IntersectionNode,
  ResidentialZoneNode,
  SchoolNode,
  TransformerNode,
  UrbanEdge,
  UrbanNode,
} from '../../types/graph';
import { SimulationResult } from '../../types/sim';
import { LayerVisibility } from './LayerControls';
import { City3DTextures, createCity3DTextures } from './city3dTextures';
import {
  Compass,
  Eye,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';

interface CityMap3DProps {
  graph: GraphData;
  simulationResult: SimulationResult;
  layers: LayerVisibility;
  selectedId: string | null;
  onSelect: (item: { type: 'node' | 'edge'; data: UrbanNode | UrbanEdge } | null) => void;
  failingIds?: string[];
  timeOfDay?: 'day' | 'night';
  isSidebarOpen?: boolean;
  onConstructBuilding?: (
    facilityType: 'Hospital' | 'School' | 'ResidentialZone' | 'DrainageNode',
    position: { x: number; y: number },
    parcelId?: string
  ) => void;
}

interface TooltipState {
  visible: boolean;
  x: number;
  y: number;
  title: string;
  subtitle: string;
  badge: string;
  badgeColor: string;
  details: Array<{ label: string; value: string }>;
}

interface InteractiveMeta {
  kind: 'node' | 'edge' | 'parcel';
  id: string;
  data: any;
  tooltip: Omit<TooltipState, 'visible' | 'x' | 'y'>;
}

interface TrafficAgent {
  mesh: THREE.Object3D;
  start: THREE.Vector3;
  end: THREE.Vector3;
  progress: number;
  speed: number;
  direction: 1 | -1;
}

interface PulseItem {
  mesh: THREE.Mesh;
  baseScale: number;
  speed: number;
  phase: number;
  kind: 'ring' | 'beacon' | 'water' | 'rotor';
  baseY: number;
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function getStatusBadge(status: string) {
  switch (status) {
    case 'healthy':
      return { text: 'HEALTHY', color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40' };
    case 'overloaded':
      return { text: 'OVERLOADED', color: 'bg-amber-500/20 text-amber-400 border-amber-500/40' };
    case 'damaged':
      return { text: 'DAMAGED', color: 'bg-rose-500/20 text-rose-400 border-rose-500/40' };
    case 'failed':
      return { text: 'FAILED', color: 'bg-red-950 text-rose-300 border-rose-600' };
    default:
      return { text: status.toUpperCase(), color: 'bg-slate-700 text-slate-300 border-slate-600' };
  }
}

function disposeObject3D(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const disposeMat = (m: THREE.Material) => {
        const std = m as THREE.MeshStandardMaterial;
        if (std.map && !std.map.userData?.shared) {
          std.map.dispose();
        }
        if (std.emissiveMap && !std.emissiveMap.userData?.shared) {
          std.emissiveMap.dispose();
        }
        m.dispose();
      };
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach(disposeMat);
      } else {
        disposeMat(mesh.material);
      }
    }
  });
}

function createTreeGroup(scale = 1, isDay = false): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55 * scale, 0.85 * scale, 3.0 * scale, 6),
    new THREE.MeshStandardMaterial({ color: isDay ? '#78350f' : '#451a03', roughness: 0.9 })
  );
  trunk.position.y = 1.5 * scale;
  trunk.castShadow = true;

  const crown = new THREE.Mesh(
    new THREE.DodecahedronGeometry(2.8 * scale, 0),
    new THREE.MeshStandardMaterial({
      color: isDay ? '#16a34a' : '#047857',
      roughness: 0.85,
    })
  );
  crown.position.y = 4.6 * scale;
  crown.castShadow = true;

  tree.add(trunk, crown);
  return tree;
}

function createVehicleGroup(bodyColor: string, isEmergency = false): THREE.Group {
  const car = new THREE.Group();
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 1.1, 4.6),
    new THREE.MeshStandardMaterial({
      color: isEmergency ? '#f8fafc' : bodyColor,
      roughness: 0.35,
      metalness: 0.4,
    })
  );
  chassis.position.y = 0.75;
  car.add(chassis);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.95, 2.4),
    new THREE.MeshStandardMaterial({
      color: isEmergency ? '#ef4444' : '#0f172a',
      roughness: 0.2,
      metalness: 0.6,
    })
  );
  cabin.position.set(0, 1.65, -0.3);
  car.add(cabin);

  const headMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' });
  const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.2), headMat);
  hlL.position.set(-0.8, 0.8, 2.35);
  const hlR = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.2), headMat);
  hlR.position.set(0.8, 0.8, 2.35);
  car.add(hlL, hlR);

  const tailMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
  const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.2), tailMat);
  tlL.position.set(-0.8, 0.8, -2.35);
  const tlR = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.2), tailMat);
  tlR.position.set(0.8, 0.8, -2.35);
  car.add(tlL, tlR);

  if (isEmergency) {
    const beacon = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 0.4, 0.6),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    beacon.position.set(0, 2.3, 0.2);
    car.add(beacon);
  }

  return car;
}

export const CityMap3D: React.FC<CityMap3DProps> = ({
  graph,
  simulationResult,
  layers,
  selectedId,
  onSelect,
  failingIds = [],
  timeOfDay = 'night',
  isSidebarOpen = true,
  onConstructBuilding,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const dirLightRef = useRef<THREE.DirectionalLight | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
  const cityGroupRef = useRef<THREE.Group | null>(null);
  const terrainMeshRef = useRef<THREE.Mesh | null>(null);
  const rainPointsRef = useRef<THREE.LineSegments | null>(null);
  const ghostGroupRef = useRef<THREE.Group | null>(null);
  const texturesRef = useRef<City3DTextures | null>(null);

  const interactiveMeshesRef = useRef<THREE.Object3D[]>([]);
  const parcelMeshesRef = useRef<THREE.Object3D[]>([]);
  const trafficAgentsRef = useRef<TrafficAgent[]>([]);
  const pulseItemsRef = useRef<PulseItem[]>([]);
  const rainVelocitiesRef = useRef<Float32Array | null>(null);

  const [isBuildMode, setIsBuildMode] = useState(false);
  const [selectedBuildType, setSelectedBuildType] = useState<
    'Hospital' | 'School' | 'ResidentialZone' | 'DrainageNode'
  >('Hospital');
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [toastNotice, setToastNotice] = useState<{ text: string; type: 'success' | 'info' } | null>(
    null
  );
  const [quickBuildPopover, setQuickBuildPopover] = useState<{
    parcelId: string;
    parcelName: string;
    center: { x: number; y: number };
    screenPos: { x: number; y: number };
  } | null>(null);
  const [cameraMode, setCameraMode] = useState<'iso' | 'top' | 'street'>('iso');

  const isBuildModeRef = useRef(isBuildMode);
  isBuildModeRef.current = isBuildMode;
  const selectedBuildTypeRef = useRef(selectedBuildType);
  selectedBuildTypeRef.current = selectedBuildType;
  const graphRef = useRef(graph);
  graphRef.current = graph;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const onConstructRef = useRef(onConstructBuilding);
  onConstructRef.current = onConstructBuilding;

  const pointerDownPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastBoundsRef = useRef<string>('');

  const getGroundY = useCallback(
    (x: number, y: number, explicitElev?: number): number => {
      if (explicitElev !== undefined) {
        return explicitElev * 0.45;
      }
      const w = graph.bounds.width || 1400;
      const h = graph.bounds.height || 1000;
      const norm = 1.0 - 0.5 * (x / w) - 0.5 * (y / h) + 0.1 * Math.sin((x + y) / 180);
      return Math.max(2, norm * 45) * 0.45;
    },
    [graph.bounds.width, graph.bounds.height]
  );

  const toWorld3D = useCallback(
    (pos: { x: number; y: number }, explicitElev?: number): THREE.Vector3 => {
      const w = graph.bounds.width || 1400;
      const h = graph.bounds.height || 1000;
      const wx = pos.x - w / 2;
      const wz = pos.y - h / 2;
      const wy = getGroundY(pos.x, pos.y, explicitElev);
      return new THREE.Vector3(wx, wy, wz);
    },
    [graph.bounds.width, graph.bounds.height, getGroundY]
  );

  const placeBuildingAt = useCallback(
    (
      type: 'Hospital' | 'School' | 'ResidentialZone' | 'DrainageNode',
      worldPos2D: { x: number; y: number },
      parcelId?: string
    ) => {
      if (!onConstructRef.current) return;
      onConstructRef.current(type, worldPos2D, parcelId);
      setToastNotice({
        text: `Constructed ${type} at (${Math.round(worldPos2D.x)}, ${Math.round(
          worldPos2D.y
        )})${parcelId ? ` in ${parcelId.toUpperCase()}` : ''}`,
        type: 'success',
      });
      setQuickBuildPopover(null);
      setTimeout(() => setToastNotice(null), 3500);
    },
    []
  );

  const applyCameraPreset = useCallback(
    (preset: 'iso' | 'top' | 'street') => {
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (!camera || !controls) return;
      const maxDim = Math.max(graph.bounds.width, graph.bounds.height);
      setCameraMode(preset);

      if (preset === 'iso') {
        camera.position.set(-maxDim * 0.46, maxDim * 0.56, maxDim * 0.56);
        controls.target.set(0, 8, 0);
      } else if (preset === 'top') {
        camera.position.set(0, maxDim * 0.96, 25);
        controls.target.set(0, 0, 0);
      } else if (preset === 'street') {
        camera.position.set(-maxDim * 0.25, maxDim * 0.15, maxDim * 0.36);
        controls.target.set(40, 14, -20);
      }
      controls.update();
    },
    [graph.bounds.width, graph.bounds.height]
  );

  const zoomCamera = useCallback((factor: number) => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    const offset = camera.position.clone().sub(controls.target);
    offset.multiplyScalar(factor);
    const len = offset.length();
    if (len > 140 && len < 2600) {
      camera.position.copy(controls.target).add(offset);
      controls.update();
    }
  }, []);

  // 1. Initialize WebGL Scene, Camera, Lighting, Controls & Animation Loop
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#050a14');
    scene.fog = new THREE.FogExp2('#050a14', 0.00032);
    sceneRef.current = scene;

    const textures = createCity3DTextures();
    texturesRef.current = textures;

    const width = container.clientWidth || 1200;
    const height = container.clientHeight || 800;

    const camera = new THREE.PerspectiveCamera(42, width / height, 5, 6000);
    const maxDim = Math.max(graphRef.current.bounds.width, graphRef.current.bounds.height);
    camera.position.set(-maxDim * 0.46, maxDim * 0.56, maxDim * 0.56);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minPolarAngle = 0.08;
    controls.minDistance = 160;
    controls.maxDistance = 2600;
    controls.target.set(0, 8, 0);
    controls.update();
    controlsRef.current = controls;

    // Atmospheric Lights (dynamically adjusted for Day / Night)
    const hemiLight = new THREE.HemisphereLight('#7dd3fc', '#0f172a', 0.9);
    scene.add(hemiLight);
    hemiLightRef.current = hemiLight;

    const dirLight = new THREE.DirectionalLight('#f8fafc', 1.45);
    dirLight.position.set(450, 750, 380);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 100;
    dirLight.shadow.camera.far = 2400;
    const d = 1150;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);
    dirLightRef.current = dirLight;

    const rimLight = new THREE.DirectionalLight('#38bdf8', 0.45);
    rimLight.position.set(-500, 300, -500);
    scene.add(rimLight);
    rimLightRef.current = rimLight;

    const cityGroup = new THREE.Group();
    scene.add(cityGroup);
    cityGroupRef.current = cityGroup;

    // Build mode ghost preview
    const ghostGroup = new THREE.Group();
    ghostGroup.visible = false;
    const ghostBox = new THREE.Mesh(
      new THREE.BoxGeometry(24, 34, 24),
      new THREE.MeshStandardMaterial({
        color: '#10b981',
        emissive: '#059669',
        emissiveIntensity: 0.7,
        transparent: true,
        opacity: 0.65,
      })
    );
    ghostBox.position.y = 17;
    const ghostRing = new THREE.Mesh(
      new THREE.RingGeometry(20, 25, 32),
      new THREE.MeshBasicMaterial({
        color: '#34d399',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      })
    );
    ghostRing.rotation.x = -Math.PI / 2;
    ghostRing.position.y = 1;
    ghostGroup.add(ghostBox, ghostRing);
    scene.add(ghostGroup);
    ghostGroupRef.current = ghostGroup;

    const handleResize = () => {
      if (!container || !rendererRef.current || !cameraRef.current) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const getPointerNDC = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
    };

    const handlePointerMove = (e: PointerEvent) => {
      getPointerNDC(e.clientX, e.clientY);
      raycaster.setFromCamera(pointer, camera);

      if (isBuildModeRef.current && ghostGroupRef.current) {
        const targets: THREE.Object3D[] = [...parcelMeshesRef.current];
        if (terrainMeshRef.current) targets.push(terrainMeshRef.current);
        const hits = raycaster.intersectObjects(targets, false);
        if (hits.length > 0) {
          const hit = hits[0];
          const meta = hit.object.userData?.meta as InteractiveMeta | undefined;
          if (meta && meta.kind === 'parcel') {
            const p = meta.data;
            const w = graphRef.current.bounds.width || 1400;
            const h = graphRef.current.bounds.height || 1000;
            ghostGroupRef.current.position.set(p.cx - w / 2, hit.point.y, p.cy - h / 2);
          } else {
            ghostGroupRef.current.position.copy(hit.point);
          }
          ghostGroupRef.current.visible = true;
          setTooltip(null);
          return;
        }
        ghostGroupRef.current.visible = false;
      } else if (ghostGroupRef.current) {
        ghostGroupRef.current.visible = false;
      }

      const hits = raycaster.intersectObjects(interactiveMeshesRef.current, true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        let meta: InteractiveMeta | undefined;
        while (obj && !meta) {
          meta = obj.userData?.meta as InteractiveMeta | undefined;
          obj = obj.parent;
        }
        if (meta) {
          renderer.domElement.style.cursor = 'pointer';
          setTooltip({
            visible: true,
            x: e.clientX,
            y: e.clientY,
            ...meta.tooltip,
          });
          return;
        }
      }

      renderer.domElement.style.cursor = isBuildModeRef.current ? 'crosshair' : 'grab';
      setTooltip(null);
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(
        e.clientX - pointerDownPosRef.current.x,
        e.clientY - pointerDownPosRef.current.y
      );
      if (dist > 6) return;

      getPointerNDC(e.clientX, e.clientY);
      raycaster.setFromCamera(pointer, camera);

      if (isBuildModeRef.current) {
        const targets: THREE.Object3D[] = [...parcelMeshesRef.current];
        if (terrainMeshRef.current) targets.push(terrainMeshRef.current);
        const hits = raycaster.intersectObjects(targets, false);
        if (hits.length > 0) {
          const hit = hits[0];
          const meta = hit.object.userData?.meta as InteractiveMeta | undefined;
          const w = graphRef.current.bounds.width || 1400;
          const h = graphRef.current.bounds.height || 1000;
          if (meta && meta.kind === 'parcel') {
            const p = meta.data;
            placeBuildingAt(selectedBuildTypeRef.current, { x: p.cx, y: p.cy }, p.id);
          } else {
            const gx = Math.max(40, Math.min(w - 40, hit.point.x + w / 2));
            const gy = Math.max(40, Math.min(h - 40, hit.point.z + h / 2));
            placeBuildingAt(selectedBuildTypeRef.current, { x: gx, y: gy });
          }
        }
        return;
      }

      const hits = raycaster.intersectObjects(interactiveMeshesRef.current, true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        let meta: InteractiveMeta | undefined;
        while (obj && !meta) {
          meta = obj.userData?.meta as InteractiveMeta | undefined;
          obj = obj.parent;
        }
        if (meta) {
          if (meta.kind === 'parcel') {
            const p = meta.data;
            setQuickBuildPopover({
              parcelId: p.id,
              parcelName: `BLK ${p.row + 1}-${p.col + 1}`,
              center: { x: Math.round(p.cx), y: Math.round(p.cy) },
              screenPos: { x: e.clientX, y: e.clientY },
            });
            return;
          }
          setQuickBuildPopover(null);
          onSelectRef.current({ type: meta.kind, data: meta.data });
          return;
        }
      }

      setQuickBuildPopover(null);
      onSelectRef.current(null);
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;

      controls.update();

      for (const agent of trafficAgentsRef.current) {
        if (agent.speed <= 0) continue;
        agent.progress += agent.speed * dt * agent.direction;
        if (agent.progress > 1) {
          agent.progress = 0;
        } else if (agent.progress < 0) {
          agent.progress = 1;
        }
        agent.mesh.position.lerpVectors(agent.start, agent.end, agent.progress);
      }

      for (const item of pulseItemsRef.current) {
        const t = elapsed * item.speed + item.phase;
        if (item.kind === 'ring') {
          const cycle = (t % 1 + 1) % 1;
          const s = item.baseScale * (0.7 + cycle * 1.45);
          item.mesh.scale.set(s, s, 1);
          const mat = item.mesh.material as THREE.MeshBasicMaterial;
          mat.opacity = 0.85 * (1 - cycle);
        } else if (item.kind === 'beacon') {
          const mat = item.mesh.material as THREE.MeshBasicMaterial;
          mat.opacity = 0.25 + 0.15 * Math.sin(t * 4);
        } else if (item.kind === 'water') {
          item.mesh.position.y = item.baseY + Math.sin(t * 2.2) * 0.45;
        } else if (item.kind === 'rotor') {
          item.mesh.rotation.y = t * 2.5;
        }
      }

      if (rainPointsRef.current && rainVelocitiesRef.current) {
        const posAttr = rainPointsRef.current.geometry.getAttribute(
          'position'
        ) as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const vels = rainVelocitiesRef.current;
        for (let i = 0; i < vels.length; i++) {
          const idx = i * 6;
          const fall = vels[i] * dt;
          arr[idx + 1] -= fall;
          arr[idx + 4] -= fall;
          if (arr[idx + 4] < 0) {
            const topY = 260 + (i % 90);
            arr[idx + 1] = topY + 14;
            arr[idx + 4] = topY;
          }
        }
        posAttr.needsUpdate = true;
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      if (cityGroupRef.current) disposeObject3D(cityGroupRef.current);
      disposeObject3D(ghostGroup);
      texturesRef.current?.disposeAll();
      texturesRef.current = null;
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [placeBuildingAt]);

  // 2. Rebuild 3D City Scene on data, layers, selection, or Day/Night change
  useEffect(() => {
    const scene = sceneRef.current;
    const cityGroup = cityGroupRef.current;
    if (!scene || !cityGroup) return;

    disposeObject3D(cityGroup);
    cityGroup.clear();
    interactiveMeshesRef.current = [];
    parcelMeshesRef.current = [];
    trafficAgentsRef.current = [];
    pulseItemsRef.current = [];
    terrainMeshRef.current = null;
    rainPointsRef.current = null;
    rainVelocitiesRef.current = null;

    const w = graph.bounds.width || 1400;
    const h = graph.bounds.height || 1000;
    const rainfallMmH = graph.config.rainfallIntensityMmPerHour || 0;
    const isDay = timeOfDay === 'day';
    const tex = texturesRef.current;

    const boundsKey = `${w}x${h}`;
    if (lastBoundsRef.current && lastBoundsRef.current !== boundsKey) {
      applyCameraPreset(cameraMode);
    }
    lastBoundsRef.current = boundsKey;

    // --- ATMOSPHERE & LIGHTING FOR DAY / NIGHT / STORM ---
    if (rendererRef.current) {
      rendererRef.current.toneMappingExposure = isDay ? 0.92 : 1.15;
    }
    if (isDay) {
      const skyColor = rainfallMmH >= 40 ? '#64748b' : rainfallMmH > 0 ? '#93a8bd' : '#bfd8ee';
      scene.background = new THREE.Color(skyColor);
      scene.fog = new THREE.FogExp2(skyColor, rainfallMmH >= 40 ? 0.00042 : 0.00022);
      if (hemiLightRef.current) {
        hemiLightRef.current.color.set(rainfallMmH >= 40 ? '#cbd5e1' : '#e0f2fe');
        hemiLightRef.current.groundColor.set('#3f5546');
        hemiLightRef.current.intensity = rainfallMmH >= 40 ? 0.65 : 0.62;
      }
      if (dirLightRef.current) {
        dirLightRef.current.color.set('#fff7ed');
        dirLightRef.current.intensity = rainfallMmH >= 40 ? 0.85 : 1.05;
        dirLightRef.current.position.set(520, 820, 420);
      }
      if (rimLightRef.current) {
        rimLightRef.current.color.set('#bae6fd');
        rimLightRef.current.intensity = 0.25;
      }
    } else {
      const nightSky = rainfallMmH >= 50 ? '#061024' : '#050a14';
      scene.background = new THREE.Color(nightSky);
      scene.fog = new THREE.FogExp2(nightSky, rainfallMmH >= 50 ? 0.00045 : 0.00032);
      if (hemiLightRef.current) {
        hemiLightRef.current.color.set('#7dd3fc');
        hemiLightRef.current.groundColor.set('#0b1120');
        hemiLightRef.current.intensity = 0.85;
      }
      if (dirLightRef.current) {
        dirLightRef.current.color.set('#e2e8f0');
        dirLightRef.current.intensity = 1.35;
        dirLightRef.current.position.set(450, 750, 380);
      }
      if (rimLightRef.current) {
        rimLightRef.current.color.set('#38bdf8');
        rimLightRef.current.intensity = 0.45;
      }
    }

    // --- A. CLEAN SCULPTED 3D TERRAIN ---
    const terrainW = w + 380;
    const terrainH = h + 380;
    const terrainGeo = new THREE.PlaneGeometry(terrainW, terrainH, 56, 42);
    terrainGeo.rotateX(-Math.PI / 2);

    const posAttr = terrainGeo.getAttribute('position') as THREE.BufferAttribute;
    const colors = new Float32Array(posAttr.count * 3);
    const highColor = new THREE.Color(isDay ? '#74917a' : '#0d172a');
    const lowColor = new THREE.Color(isDay ? '#516c5c' : '#070e1c');
    const tmpColor = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const wx = posAttr.getX(i);
      const wz = posAttr.getZ(i);
      const gx = wx + w / 2;
      const gy = wz + h / 2;
      const elevY = getGroundY(gx, gy);
      posAttr.setY(i, elevY);

      const t = Math.min(1, Math.max(0, (elevY - 1) / 22));
      tmpColor.copy(lowColor).lerp(highColor, t);
      colors[i * 3] = tmpColor.r;
      colors[i * 3 + 1] = tmpColor.g;
      colors[i * 3 + 2] = tmpColor.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMesh = new THREE.Mesh(
      terrainGeo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.92,
        metalness: 0.05,
      })
    );
    terrainMesh.receiveShadow = true;
    cityGroup.add(terrainMesh);
    terrainMeshRef.current = terrainMesh;

    const gridHelper = new THREE.GridHelper(
      Math.max(w, h) + 320,
      36,
      isDay ? '#64748b' : '#132038',
      isDay ? '#7f9888' : '#0b1322'
    );
    gridHelper.position.y = 0.5;
    cityGroup.add(gridHelper);

    const registerInteractive = (obj: THREE.Object3D, meta: InteractiveMeta) => {
      obj.userData.meta = meta;
      interactiveMeshesRef.current.push(obj);
    };

    const addPulseRing = (pos: THREE.Vector3, radius: number, colorHex: string, speed = 0.9) => {
      const ringGeo = new THREE.RingGeometry(radius * 0.72, radius, 36);
      const ringMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(pos.x, pos.y + 1.8, pos.z);
      cityGroup.add(ring);
      pulseItemsRef.current.push({
        mesh: ring,
        baseScale: 1,
        speed,
        phase: Math.random(),
        kind: 'ring',
        baseY: pos.y + 1.8,
      });
    };

    const addVerticalBeacon = (pos: THREE.Vector3, height: number, colorHex: string) => {
      const beamGeo = new THREE.CylinderGeometry(1.2, 4.0, height, 12, 1, true);
      const beamMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.3,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(pos.x, pos.y + height / 2, pos.z);
      cityGroup.add(beam);
      pulseItemsRef.current.push({
        mesh: beam,
        baseScale: 1,
        speed: 1.4,
        phase: Math.random() * 2,
        kind: 'beacon',
        baseY: pos.y + height / 2,
      });
    };

    // --- B. SUBTLE CITY PARCELS (Clean Plinth Pads, no noisy wireframes) ---
    if (graph.parcels) {
      for (const parcel of graph.parcels) {
        const pPos = toWorld3D({ x: parcel.cx, y: parcel.cy });
        let parcelColor = isDay ? '#8fa199' : '#0c1526';
        let borderColor = isDay ? '#64748b' : '#1e293b';
        if (parcel.parcelType === 'hospital') {
          parcelColor = isDay ? '#a39ba4' : '#190e18';
          borderColor = isDay ? '#fb7185' : '#4c1d30';
        } else if (parcel.parcelType === 'school') {
          parcelColor = isDay ? '#889fb3' : '#0d1930';
          borderColor = isDay ? '#38bdf8' : '#1e3a8a';
        } else if (parcel.parcelType === 'utility') {
          parcelColor = isDay ? '#a69e8a' : '#18150e';
          borderColor = isDay ? '#f59e0b' : '#452b09';
        }

        const pWidth = Math.max(12, parcel.width - 6);
        const pDepth = Math.max(12, parcel.height - 6);
        const parcelGeo = new THREE.BoxGeometry(pWidth, 0.9, pDepth);
        const parcelMat = new THREE.MeshStandardMaterial({
          color: parcelColor,
          roughness: 0.9,
          metalness: 0.05,
        });
        const parcelMesh = new THREE.Mesh(parcelGeo, parcelMat);
        parcelMesh.position.set(pPos.x, pPos.y + 0.15, pPos.z);
        parcelMesh.receiveShadow = true;

        const edgesGeo = new THREE.EdgesGeometry(parcelGeo);
        const lineMat = new THREE.LineBasicMaterial({
          color: borderColor,
          transparent: true,
          opacity: isDay ? 0.45 : 0.28,
        });
        parcelMesh.add(new THREE.LineSegments(edgesGeo, lineMat));

        cityGroup.add(parcelMesh);
        parcelMeshesRef.current.push(parcelMesh);

        registerInteractive(parcelMesh, {
          kind: 'parcel',
          id: parcel.id,
          data: parcel,
          tooltip: {
            title: `City Parcel BLK ${parcel.row + 1}-${parcel.col + 1}`,
            subtitle: `Zoning: ${parcel.parcelType.toUpperCase()} · Click to construct`,
            badge: 'AVAILABLE',
            badgeColor: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40',
            details: [
              { label: 'Parcel ID', value: parcel.id },
              { label: 'Center', value: `(${Math.round(parcel.cx)}, ${Math.round(parcel.cy)})` },
              {
                label: 'Area',
                value: `${Math.round((parcel.width * parcel.height) / 100)} sq units`,
              },
            ],
          },
        });
      }
    }

    // --- C. LOW-LYING SWAMP / WETLAND RETENTION BASINS & FLOOD ZONES ---
    const showFlood = layers.drainage || rainfallMmH > 0;
    if (showFlood) {
      Object.values(graph.floodZones).forEach((fz: FloodZoneArea) => {
        const fPos = toWorld3D(fz.position);
        const isFailing = failingIds.includes(fz.id);
        const isSelected = selectedId === fz.id;
        const hasFlood = fz.waterLevelMm > 0;
        const waterDepth3D = hasFlood ? Math.max(3.2, Math.min(26, fz.waterLevelMm * 0.12)) : 1.6;

        const swampGroup = new THREE.Group();
        swampGroup.position.copy(fPos);

        // Mossy wetland marsh bed + concrete embankment rim
        const marshBed = new THREE.Mesh(
          new THREE.CylinderGeometry(fz.radius * 1.02, fz.radius * 1.08, 0.9, 36),
          new THREE.MeshStandardMaterial({
            color: isDay ? '#2d4f3e' : '#0b221c',
            roughness: 0.95,
          })
        );
        marshBed.position.y = 0.55;
        marshBed.receiveShadow = true;
        swampGroup.add(marshBed);

        const bankColor =
          fz.waterLevelMm > fz.criticalThresholdMm
            ? '#ef4444'
            : hasFlood
            ? '#0ea5e9'
            : fz.riskLevel === 'severe'
            ? '#0d9488'
            : '#0f766e';

        // Swamp / rising floodwater surface
        const waterGeo = new THREE.CylinderGeometry(
          hasFlood ? fz.radius * 1.05 : fz.radius * 0.88,
          fz.radius * 0.96,
          waterDepth3D,
          36
        );
        const waterMat = new THREE.MeshStandardMaterial({
          color: bankColor,
          emissive: hasFlood ? '#0369a1' : '#115e59',
          emissiveIntensity: isDay ? (hasFlood ? 0.2 : 0.06) : hasFlood ? 0.52 : 0.22,
          transparent: true,
          opacity: hasFlood ? 0.68 : 0.55,
          roughness: 0.12,
          metalness: 0.35,
        });
        const waterMesh = new THREE.Mesh(waterGeo, waterMat);
        const baseWaterY = waterDepth3D * 0.5 + 0.6;
        waterMesh.position.y = baseWaterY;
        swampGroup.add(waterMesh);

        if (hasFlood) {
          pulseItemsRef.current.push({
            mesh: waterMesh,
            baseScale: 1,
            speed: 1.1,
            phase: Math.random() * 3,
            kind: 'water',
            baseY: baseWaterY,
          });
        }

        // Marsh bank rocks / wetland trees around perimeter
        const reedCount = 6;
        for (let r = 0; r < reedCount; r++) {
          const ang = (r / reedCount) * Math.PI * 2 + hashString(fz.id) * 2;
          const rr = fz.radius * 0.9;
          const mTree = createTreeGroup(0.7, isDay);
          mTree.position.set(Math.cos(ang) * rr, 0.7, Math.sin(ang) * rr);
          swampGroup.add(mTree);
        }

        // Basin perimeter warning ring
        const rimGeo = new THREE.RingGeometry(fz.radius - 1.4, fz.radius + 1.0, 40);
        const rimMat = new THREE.MeshBasicMaterial({
          color: isSelected ? '#38bdf8' : bankColor,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.72,
        });
        const rimMesh = new THREE.Mesh(rimGeo, rimMat);
        rimMesh.rotation.x = -Math.PI / 2;
        rimMesh.position.y = 1.4;
        swampGroup.add(rimMesh);

        cityGroup.add(swampGroup);

        if (isFailing) {
          addPulseRing(fPos, fz.radius + 14, '#ef4444', 0.85);
        }

        registerInteractive(swampGroup, {
          kind: 'node',
          id: fz.id,
          data: fz,
          tooltip: {
            title: fz.name,
            subtitle: `${fz.riskLevel.toUpperCase()} Wetland / Flood Retention Basin`,
            badge: fz.status.toUpperCase(),
            badgeColor: getStatusBadge(fz.status).color,
            details: [
              { label: 'Water Depth', value: `${fz.waterLevelMm} mm` },
              { label: 'Critical Threshold', value: `${fz.criticalThresholdMm} mm` },
              { label: 'Drainage Pumping', value: `${fz.drainageRateLps} L/s` },
            ],
          },
        });
      });
    }

    // --- D. POWER SUPPLY ARCS ---
    if (layers.electricity) {
      Object.values(graph.edges)
        .filter((e) => e.type === 'POWER_SUPPLY')
        .forEach((edge) => {
          const fromNode = graph.nodes[edge.from];
          const toNode = graph.nodes[edge.to];
          if (!fromNode || !toNode) return;

          const p1 = toWorld3D(fromNode.position);
          const p2 = toWorld3D(toNode.position);
          p1.y += fromNode.type === 'Substation' ? 24 : 12;
          p2.y += 10;

          const mid = p1.clone().lerp(p2, 0.5);
          mid.y += Math.min(26, p1.distanceTo(p2) * 0.14);

          const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
          const tubeGeo = new THREE.TubeGeometry(curve, 14, edge.capacity > 5000 ? 1.0 : 0.6, 6, false);
          const isDeenergized = fromNode.status === 'failed' || edge.status === 'failed';
          const tubeMat = new THREE.MeshBasicMaterial({
            color: isDeenergized ? '#64748b' : '#f59e0b',
            transparent: true,
            opacity: isDeenergized ? 0.35 : isDay ? 0.72 : 0.82,
          });
          cityGroup.add(new THREE.Mesh(tubeGeo, tubeMat));
        });
    }

    // --- E. DRAINAGE & SELECTED ACCESS LINES ---
    Object.values(graph.edges)
      .filter(
        (e) =>
          (layers.drainage && e.type === 'DRAINS') ||
          (e.type === 'ACCESS' && selectedId && (e.from === selectedId || e.to === selectedId))
      )
      .forEach((edge) => {
        const fromNode = graph.nodes[edge.from];
        const toNode = graph.nodes[edge.to];
        if (!fromNode || !toNode) return;
        const p1 = toWorld3D(fromNode.position);
        const p2 = toWorld3D(toNode.position);
        p1.y += 3;
        p2.y += 3;
        const lineGeo = new THREE.BufferGeometry().setFromPoints([p1, p2]);
        const lineMat = new THREE.LineBasicMaterial({
          color: edge.type === 'DRAINS' ? '#0284c7' : '#38bdf8',
          transparent: true,
          opacity: edge.type === 'DRAINS' ? 0.45 : 0.85,
        });
        cityGroup.add(new THREE.Line(lineGeo, lineMat));
      });

    // --- F. SLEEK ROADS, SIDEWALKS, CROSSWALKS & VEHICLES ---
    if (layers.transport) {
      const roadEdges = Object.values(graph.edges).filter((e) => e.type === 'ROAD');

      for (const road of roadEdges) {
        const fromNode = graph.nodes[road.from] as IntersectionNode | undefined;
        const toNode = graph.nodes[road.to] as IntersectionNode | undefined;
        if (!fromNode || !toNode) continue;

        const p1 = toWorld3D(fromNode.position, fromNode.elevation);
        const p2 = toWorld3D(toNode.position, toNode.elevation);
        p1.y += 0.9;
        p2.y += 0.9;

        const diff = p2.clone().sub(p1);
        const len = diff.length();
        if (len < 1) continue;

        const isMain = road.roadType === 'main';
        const isSelected = selectedId === road.id;
        const isFailing = failingIds.includes(road.id);
        const ratio = simulationResult.roadCongestionRatios[road.id] || 0;
        const delayMins = simulationResult.roadTravelTimes[road.id] || 1;

        let statusColor = '#10b981';
        if (road.isClosed || road.status === 'failed') {
          statusColor = '#ef4444';
        } else if (ratio >= 1.0) {
          statusColor = '#f43f5e';
        } else if (ratio >= 0.75) {
          statusColor = '#f59e0b';
        }

        const carriageWidth = isMain ? (isSelected ? 12.5 : 10.5) : isSelected ? 7.8 : 6.0;
        const sidewalkWidth = isMain ? 2.0 : 1.3;
        const totalWidth = carriageWidth + sidewalkWidth * 2;
        const roadGroup = new THREE.Group();
        const mid = p1.clone().add(p2).multiplyScalar(0.5);
        roadGroup.position.copy(mid);
        roadGroup.lookAt(p2);

        // Raised sidewalk curb base
        const curbMesh = new THREE.Mesh(
          new THREE.BoxGeometry(totalWidth, 1.3, len),
          new THREE.MeshStandardMaterial({
            color: isSelected ? '#38bdf8' : isDay ? '#94a3b8' : '#1e293b',
            roughness: 0.85,
          })
        );
        curbMesh.receiveShadow = true;
        roadGroup.add(curbMesh);

        // Smooth asphalt surface
        let roadMap: THREE.CanvasTexture | undefined;
        if (tex) {
          const baseTex = isDay
            ? isMain
              ? tex.roadMainDay
              : tex.roadLocalDay
            : isMain
            ? tex.roadMainNight
            : tex.roadLocalNight;
          roadMap = baseTex.clone();
          roadMap.repeat.set(1, Math.max(1, len / 36));
          roadMap.needsUpdate = true;
        }
        const asphaltGeo = new THREE.PlaneGeometry(carriageWidth, len * 0.98);
        asphaltGeo.rotateX(-Math.PI / 2);
        const asphaltMesh = new THREE.Mesh(
          asphaltGeo,
          new THREE.MeshStandardMaterial({
            color: road.isClosed ? '#45121b' : '#ffffff',
            map: roadMap,
            roughness: 0.75,
            metalness: 0.08,
          })
        );
        asphaltMesh.position.y = 0.72;
        asphaltMesh.receiveShadow = true;
        roadGroup.add(asphaltMesh);

        // Subtle glowing telemetry edge strips along curbs
        const stripGeo = new THREE.BoxGeometry(0.45, 0.28, len * 0.96);
        const stripMat = new THREE.MeshStandardMaterial({
          color: statusColor,
          emissive: statusColor,
          emissiveIntensity: road.isClosed || ratio >= 1.0 ? 0.95 : isDay ? 0.3 : 0.65,
        });
        const leftStrip = new THREE.Mesh(stripGeo, stripMat);
        leftStrip.position.set(-carriageWidth / 2 - 0.25, 0.76, 0);
        const rightStrip = new THREE.Mesh(stripGeo, stripMat);
        rightStrip.position.set(carriageWidth / 2 + 0.25, 0.76, 0);
        roadGroup.add(leftStrip, rightStrip);

        // Crosswalks & warm streetlights on main arterials
        if (isMain && len > 45) {
          const zebraMat = new THREE.MeshBasicMaterial({
            color: isDay ? '#f8fafc' : '#94a3b8',
          });
          const stripeGeo = new THREE.PlaneGeometry(0.9, 3.8);
          stripeGeo.rotateX(-Math.PI / 2);
          for (const zOff of [len / 2 - 12, -len / 2 + 12]) {
            for (let sx = -carriageWidth * 0.35; sx <= carriageWidth * 0.35; sx += 2.0) {
              const stripe = new THREE.Mesh(stripeGeo, zebraMat);
              stripe.position.set(sx, 0.74, zOff);
              roadGroup.add(stripe);
            }
          }

          const poleMat = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.6 });
          const lampMat = new THREE.MeshBasicMaterial({
            color: isDay ? '#e2e8f0' : '#fef08a',
          });
          const lampStep = 65;
          const lampCount = Math.max(1, Math.floor((len - 35) / lampStep));
          for (let li = 0; li < lampCount; li++) {
            const zPos = -len / 2 + 24 + li * lampStep;
            const side = li % 2 === 0 ? 1 : -1;
            const lx = side * (carriageWidth / 2 + sidewalkWidth * 0.5);

            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 7.0, 6), poleMat);
            post.position.set(lx, 4.1, zPos);
            const arm = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.22, 0.22), poleMat);
            arm.position.set(lx - side * 0.9, 7.5, zPos);
            const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), lampMat);
            bulb.position.set(lx - side * 1.8, 7.3, zPos);
            roadGroup.add(post, arm, bulb);
          }
        }

        if ((road.floodDepthMm || 0) > 0) {
          const floodMesh = new THREE.Mesh(
            new THREE.BoxGeometry(totalWidth * 1.05, 1.8, len * 0.96),
            new THREE.MeshStandardMaterial({
              color: '#0ea5e9',
              emissive: '#0284c7',
              emissiveIntensity: isDay ? 0.15 : 0.45,
              transparent: true,
              opacity: 0.6,
              roughness: 0.15,
            })
          );
          floodMesh.position.y = 1.0;
          roadGroup.add(floodMesh);
        }

        if (road.isClosed) {
          const barrierMat = new THREE.MeshStandardMaterial({
            color: '#ef4444',
            emissive: '#dc2626',
            emissiveIntensity: 0.85,
          });
          const stripeMat = new THREE.MeshBasicMaterial({ color: '#fbbf24' });
          const barrierA = new THREE.Mesh(new THREE.BoxGeometry(carriageWidth * 1.02, 3.0, 2.0), barrierMat);
          barrierA.position.set(0, 2.2, 3.5);
          const cap = new THREE.Mesh(new THREE.BoxGeometry(carriageWidth * 1.04, 0.6, 2.1), stripeMat);
          cap.position.set(0, 3.8, 3.5);
          roadGroup.add(barrierA, cap);
        }

        cityGroup.add(roadGroup);

        if (isFailing) {
          addPulseRing(mid, 18, '#f43f5e', 1.1);
          addVerticalBeacon(mid, 45, '#f43f5e');
        }

        if (!road.isClosed && road.status !== 'failed') {
          const agentCount = isMain ? 3 : 1;
          const speed = Math.max(0.06, Math.min(0.45, 0.38 / Math.max(0.5, delayMins)));
          const carColor = ratio >= 1.0 ? '#fb7185' : ratio >= 0.75 ? '#fbbf24' : '#38bdf8';
          const rightOffset = new THREE.Vector3()
            .subVectors(p2, p1)
            .cross(new THREE.Vector3(0, 1, 0))
            .normalize()
            .multiplyScalar(carriageWidth * 0.24);

          for (let k = 0; k < agentCount; k++) {
            const dir: 1 | -1 = k % 2 === 0 ? 1 : -1;
            const offset = dir === 1 ? rightOffset : rightOffset.clone().negate();
            const startV = p1.clone().add(offset).add(new THREE.Vector3(0, 0.85, 0));
            const endV = p2.clone().add(offset).add(new THREE.Vector3(0, 0.85, 0));
            const isAmbulance = isMain && k === 2 && hashString(road.id) > 0.65;
            const carGroup = createVehicleGroup(carColor, isAmbulance);
            const tInit = (k + 0.25) / agentCount;
            carGroup.position.lerpVectors(startV, endV, tInit);
            carGroup.lookAt(dir === 1 ? endV : startV);
            cityGroup.add(carGroup);
            trafficAgentsRef.current.push({
              mesh: carGroup,
              start: startV,
              end: endV,
              progress: tInit,
              speed,
              direction: dir,
            });
          }
        }

        registerInteractive(roadGroup, {
          kind: 'edge',
          id: road.id,
          data: road,
          tooltip: {
            title: `Road ${road.id} (${isMain ? 'Arterial' : 'Local'})`,
            subtitle: `${road.lanes} lanes · ${road.length} meters`,
            badge: road.isClosed
              ? 'CLOSED'
              : ratio >= 1.0
              ? 'CONGESTED'
              : 'OPERATIONAL',
            badgeColor: road.isClosed
              ? 'bg-red-950 text-rose-300 border-rose-600'
              : ratio >= 1.0
              ? 'bg-rose-500/20 text-rose-400 border-rose-500/40'
              : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40',
            details: [
              { label: 'Volume / Cap', value: `${road.currentLoad} / ${road.capacity} veh/h` },
              { label: 'Congestion (v/c)', value: `${(ratio * 100).toFixed(0)}%` },
              { label: 'Travel Time', value: `${delayMins.toFixed(1)} mins` },
              { label: 'Speed', value: `${road.freeFlowSpeed} km/h` },
              ...(road.floodDepthMm
                ? [{ label: 'Flood Depth', value: `${road.floodDepthMm} mm` }]
                : []),
            ],
          },
        });
      }

      // --- G. INTERSECTIONS & TRAFFIC SIGNALS ---
      Object.values(graph.nodes)
        .filter((n): n is IntersectionNode => n.type === 'Intersection')
        .forEach((inter) => {
          const iPos = toWorld3D(inter.position, inter.elevation);
          const isSelected = selectedId === inter.id;
          const isFailing = failingIds.includes(inter.id);
          const padRadius = inter.isMainIntersection ? 9.5 : 6.0;

          const interGroup = new THREE.Group();
          interGroup.position.copy(iPos);

          const curbRing = new THREE.Mesh(
            new THREE.CylinderGeometry(padRadius + 1.0, padRadius + 1.4, 1.4, 20),
            new THREE.MeshStandardMaterial({
              color: isSelected ? '#38bdf8' : isDay ? '#94a3b8' : '#334155',
              roughness: 0.75,
            })
          );
          curbRing.position.y = 0.75;
          interGroup.add(curbRing);

          const pad = new THREE.Mesh(
            new THREE.CylinderGeometry(padRadius, padRadius, 1.6, 20),
            new THREE.MeshStandardMaterial({
              color: isSelected ? '#1e3a5f' : isDay ? '#334155' : '#0f172a',
              roughness: 0.7,
            })
          );
          pad.position.y = 0.85;
          pad.receiveShadow = true;
          interGroup.add(pad);

          if (inter.hasTrafficSignal) {
            const metalMat = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.65 });
            const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 10.5, 8), metalMat);
            mast.position.set(padRadius * 0.7, 6.0, padRadius * 0.7);
            const arm = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.4, 0.4), metalMat);
            arm.position.set(padRadius * 0.7 - 3.0, 11.0, padRadius * 0.7);
            const housing = new THREE.Mesh(
              new THREE.BoxGeometry(1.6, 3.2, 1.2),
              new THREE.MeshStandardMaterial({ color: '#0f172a' })
            );
            housing.position.set(padRadius * 0.7 - 5.0, 9.8, padRadius * 0.7);
            const sigColor = inter.trafficSignalWorking ? '#22c55e' : '#ef4444';
            const bulb = new THREE.Mesh(
              new THREE.SphereGeometry(1.05, 12, 12),
              new THREE.MeshStandardMaterial({
                color: sigColor,
                emissive: sigColor,
                emissiveIntensity: 1.2,
              })
            );
            bulb.position.set(padRadius * 0.7 - 5.0, 9.8, padRadius * 0.7);
            interGroup.add(mast, arm, housing, bulb);
          }

          cityGroup.add(interGroup);
          if (isFailing) addPulseRing(iPos, 16, '#ef4444', 1.1);

          registerInteractive(interGroup, {
            kind: 'node',
            id: inter.id,
            data: inter,
            tooltip: {
              title: inter.name,
              subtitle: inter.isMainIntersection ? 'Primary Arterial Junction' : 'Local Intersection',
              badge: inter.hasTrafficSignal
                ? inter.trafficSignalWorking
                  ? 'SIGNALS ONLINE'
                  : 'SIGNALS DARK'
                : 'UNSIGNALIZED',
              badgeColor: inter.trafficSignalWorking
                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                : 'bg-rose-500/20 text-rose-400 border-rose-500/40',
              details: [
                { label: 'Capacity', value: `${inter.capacity} veh/h` },
                { label: 'Elevation', value: `${inter.elevation} m` },
                {
                  label: 'Signal Power',
                  value: inter.hasTrafficSignal
                    ? inter.trafficSignalWorking
                      ? 'Active Grid'
                      : 'Cut (Blackout)'
                    : 'N/A',
                },
              ],
            },
          });
        });

      // --- H. SLEEK CURVED BUS STOPS ---
      Object.values(graph.nodes)
        .filter((n) => n.type === 'BusStop')
        .forEach((bus) => {
          const bPos = toWorld3D(bus.position);
          const isSelected = selectedId === bus.id;
          const busGroup = new THREE.Group();
          busGroup.position.copy(bPos);

          const pad = new THREE.Mesh(
            new THREE.BoxGeometry(9.5, 0.8, 5.5),
            new THREE.MeshStandardMaterial({ color: isDay ? '#94a3b8' : '#1e293b' })
          );
          pad.position.y = 0.5;
          const glass = new THREE.Mesh(
            new THREE.BoxGeometry(7.5, 4.5, 0.6),
            new THREE.MeshStandardMaterial({
              color: '#6366f1',
              transparent: true,
              opacity: 0.55,
              roughness: 0.15,
            })
          );
          glass.position.set(0, 3.0, -1.6);
          const roof = new THREE.Mesh(
            new THREE.BoxGeometry(9.0, 0.7, 4.6),
            new THREE.MeshStandardMaterial({
              color: isSelected ? '#38bdf8' : '#818cf8',
              emissive: '#6366f1',
              emissiveIntensity: isDay ? 0.15 : 0.45,
            })
          );
          roof.position.set(0, 5.5, 0);
          const totem = new THREE.Mesh(
            new THREE.BoxGeometry(1.2, 7.0, 0.8),
            new THREE.MeshStandardMaterial({
              color: '#4f46e5',
              emissive: '#6366f1',
              emissiveIntensity: isDay ? 0.2 : 0.7,
            })
          );
          totem.position.set(4.5, 3.8, 1.5);
          busGroup.add(pad, glass, roof, totem);
          cityGroup.add(busGroup);

          registerInteractive(busGroup, {
            kind: 'node',
            id: bus.id,
            data: bus,
            tooltip: {
              title: bus.name,
              subtitle: 'Public Bus Transit Stop',
              badge: 'OPERATIONAL',
              badgeColor: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40',
              details: [
                { label: 'Transit Lines', value: (bus as any).routeIds?.join(', ') || 'Line 1' },
                { label: 'Access Point', value: (bus as any).nearestIntersectionId },
              ],
            },
          });
        });
    }

    // --- I. ARCHITECTURAL RESIDENTIAL DISTRICTS (Distinct High/Mid/Low-Density Typologies) ---
    if (layers.population) {
      Object.values(graph.nodes)
        .filter((n): n is ResidentialZoneNode => n.type === 'ResidentialZone')
        .forEach((zone) => {
          const zPos = toWorld3D(zone.position, zone.elevation);
          const isSelected = selectedId === zone.id;
          const isFailing = failingIds.includes(zone.id);
          const isNew = zone.id.startsWith('new_');
          const isCompromised = isFailing || zone.status !== 'healthy';
          const zoneMetric = simulationResult.zoneHospitalMetrics[zone.id];

          const zoneGroup = new THREE.Group();
          zoneGroup.position.copy(zPos);

          let accentColor =
            zone.density === 'high'
              ? '#818cf8'
              : zone.density === 'medium'
              ? '#38bdf8'
              : '#34d399';
          let facadeTex = isDay ? tex?.glassCurtainDay : tex?.glassCurtainNight;
          let shellColor = isDay ? '#e2e8f0' : '#475569';

          if (isNew) {
            accentColor = '#10b981';
            facadeTex = tex?.glassEmerald;
            shellColor = '#10b981';
          } else if (zone.status === 'failed') {
            accentColor = '#ef4444';
            facadeTex = tex?.glassDark;
            shellColor = '#7f1d1d';
          } else if (zone.status === 'overloaded' || zone.status === 'damaged') {
            accentColor = '#f59e0b';
            facadeTex = tex?.glassWarning;
            shellColor = '#b45309';
          } else if (zone.density === 'medium') {
            facadeTex = isDay ? tex?.glassCurtainDay : tex?.glassRibbonWarm;
            shellColor = isDay ? '#cbd5e1' : '#64748b';
          }

          // Subtle landscaped plaza base
          const auraGeo = new THREE.CylinderGeometry(zone.radius, zone.radius, 0.8, 32);
          const auraMat = new THREE.MeshStandardMaterial({
            color: isCompromised
              ? accentColor
              : isDay
              ? '#9bb8a8'
              : '#111b2e',
            emissive: isCompromised ? accentColor : '#0f172a',
            emissiveIntensity: isSelected ? 0.45 : isCompromised ? 0.28 : 0.05,
            transparent: true,
            opacity: isSelected ? 0.72 : 0.55,
            roughness: 0.9,
          });
          const auraMesh = new THREE.Mesh(auraGeo, auraMat);
          auraMesh.position.y = 0.5;
          auraMesh.receiveShadow = true;
          zoneGroup.add(auraMesh);

          const seedHash = hashString(zone.id);
          const emissiveLevel = zone.status === 'failed' ? 0.12 : isDay ? 0.08 : isNew ? 0.55 : 0.34;

          const towerMat = new THREE.MeshStandardMaterial({
            color: shellColor,
            map: facadeTex,
            emissive: accentColor,
            emissiveMap: facadeTex,
            emissiveIntensity: emissiveLevel,
            roughness: 0.35,
            metalness: 0.25,
          });
          const concreteMat = new THREE.MeshStandardMaterial({
            color: isDay ? '#cbd5e1' : '#334155',
            roughness: 0.7,
          });

          if (zone.density === 'high') {
            // HIGH-DENSITY: Twin / Triple Modern Setback Skyscrapers + Skybridge + Illuminated Crown
            const count = 3;
            for (let b = 0; b < count; b++) {
              const angle = (b / count) * Math.PI * 2 + seedHash * Math.PI;
              const dist = b === 0 ? 4 : zone.radius * 0.44;
              const bx = Math.cos(angle) * dist;
              const bz = Math.sin(angle) * dist;
              const bh = 28 + hashString(`${zone.id}_${b}_hi`) * 24;
              const bw = 9.5 + (b % 2) * 2;
              const bd = 9.5;

              const podium = new THREE.Mesh(new THREE.BoxGeometry(bw + 3, 4.5, bd + 3), concreteMat);
              podium.position.set(bx, 3.0, bz);
              podium.castShadow = true;

              const shaft = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), towerMat);
              shaft.position.set(bx, bh / 2 + 1.0, bz);
              shaft.castShadow = true;
              shaft.receiveShadow = true;

              // Upper setback tier + rooftop spire
              const upperH = bh * 0.32;
              const upper = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.68, upperH, bd * 0.68), towerMat);
              upper.position.set(bx, bh + upperH / 2 + 0.8, bz);
              upper.castShadow = true;

              const crown = new THREE.Mesh(
                new THREE.BoxGeometry(bw * 0.72, 0.9, bd * 0.72),
                new THREE.MeshBasicMaterial({ color: accentColor })
              );
              crown.position.set(bx, bh + upperH + 1.2, bz);

              const spire = new THREE.Mesh(
                new THREE.CylinderGeometry(0.15, 0.45, 7, 6),
                concreteMat
              );
              spire.position.set(bx, bh + upperH + 5.0, bz);

              zoneGroup.add(podium, shaft, upper, crown, spire);
            }
          } else if (zone.density === 'medium') {
            // MEDIUM-DENSITY: Modern L-Shaped & Courtyard Mid-Rise Apartments
            const count = 4;
            for (let b = 0; b < count; b++) {
              const angle = (b / count) * Math.PI * 2 + seedHash * 2;
              const dist = zone.radius * 0.42;
              const bx = Math.cos(angle) * dist;
              const bz = Math.sin(angle) * dist;
              const bh = 12 + hashString(`${zone.id}_${b}_mid`) * 10;

              const block = new THREE.Mesh(new THREE.BoxGeometry(10.5, bh, 7.5), towerMat);
              block.position.set(bx, bh / 2 + 1.0, bz);
              block.rotation.y = angle;
              block.castShadow = true;
              block.receiveShadow = true;

              const roofCap = new THREE.Mesh(new THREE.BoxGeometry(11.0, 1.0, 8.0), concreteMat);
              roofCap.position.set(bx, bh + 1.2, bz);
              roofCap.rotation.y = angle;

              zoneGroup.add(block, roofCap);
            }
          } else {
            // LOW-DENSITY: Suburban Pitched-Roof Villas & Green Gardens
            const count = 4;
            const villaWallMat = new THREE.MeshStandardMaterial({
              color: isNew ? '#10b981' : isCompromised ? accentColor : isDay ? '#f1f5f9' : '#94a3b8',
              roughness: 0.75,
            });
            const pitchedRoofMat = new THREE.MeshStandardMaterial({
              color: isNew ? '#047857' : isCompromised ? '#991b1b' : isDay ? '#b45309' : '#475569',
              roughness: 0.7,
            });

            for (let b = 0; b < count; b++) {
              const angle = (b / count) * Math.PI * 2 + seedHash * 1.5;
              const dist = zone.radius * 0.44;
              const bx = Math.cos(angle) * dist;
              const bz = Math.sin(angle) * dist;
              const bh = 5.5 + hashString(`${zone.id}_${b}_lo`) * 3.0;

              const house = new THREE.Mesh(new THREE.BoxGeometry(8.5, bh, 7.5), villaWallMat);
              house.position.set(bx, bh / 2 + 0.9, bz);
              house.castShadow = true;
              house.receiveShadow = true;

              const roof = new THREE.Mesh(new THREE.ConeGeometry(6.6, 4.2, 4), pitchedRoofMat);
              roof.position.set(bx, bh + 3.0, bz);
              roof.rotation.y = Math.PI / 4;
              roof.castShadow = true;

              zoneGroup.add(house, roof);
            }
          }

          // Perimeter trees
          const treeCount = zone.density === 'low' ? 4 : 2;
          for (let t = 0; t < treeCount; t++) {
            const ta = (t / treeCount) * Math.PI * 2 + 0.6;
            const tr = zone.radius * 0.78;
            const tree = createTreeGroup(0.85, isDay);
            tree.position.set(Math.cos(ta) * tr, 0.8, Math.sin(ta) * tr);
            zoneGroup.add(tree);
          }

          if (isSelected) {
            const selRing = new THREE.Mesh(
              new THREE.RingGeometry(zone.radius + 2, zone.radius + 5, 36),
              new THREE.MeshBasicMaterial({ color: '#38bdf8', side: THREE.DoubleSide })
            );
            selRing.rotation.x = -Math.PI / 2;
            selRing.position.y = 1.6;
            zoneGroup.add(selRing);
          }

          cityGroup.add(zoneGroup);

          if (isFailing) {
            addPulseRing(zPos, zone.radius + 10, isNew ? '#10b981' : '#ef4444', 0.9);
            addVerticalBeacon(zPos, 55, isNew ? '#10b981' : '#ef4444');
          }

          registerInteractive(zoneGroup, {
            kind: 'node',
            id: zone.id,
            data: zone,
            tooltip: {
              title: zone.name,
              subtitle: `${zone.density.toUpperCase()} DENSITY RESIDENTIAL`,
              badge: isNew ? 'NEW HOUSING' : zone.status.toUpperCase(),
              badgeColor: isNew
                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                : getStatusBadge(zone.status).color,
              details: [
                { label: 'Population', value: `${zone.population.toLocaleString()} residents` },
                {
                  label: 'Hospital Access',
                  value: zoneMetric?.reachable
                    ? `${zoneMetric.travelTimeMinutes} mins`
                    : 'UNREACHABLE',
                },
                { label: 'Elevation', value: `${zone.elevation} m` },
                { label: 'Power Feed', value: zone.dependencies[0] || 'None' },
              ],
            },
          });
        });
    }

    // --- J. DETAILED SCHOOL CAMPUSES: PITCHED ROOFS + TRACK FIELD + PORTICO + CLOCK TOWER ---
    if (layers.education) {
      Object.values(graph.nodes)
        .filter((n): n is SchoolNode => n.type === 'School')
        .forEach((school) => {
          const sPos = toWorld3D(school.position);
          const isSelected = selectedId === school.id;
          const isFailing = failingIds.includes(school.id);
          const isNew = school.id.startsWith('new_');
          const isCompromised = isFailing || school.status !== 'healthy';

          const sGroup = new THREE.Group();
          sGroup.position.copy(sPos);

          const accentBlue = isNew ? '#10b981' : isCompromised ? '#ef4444' : '#2563eb';
          const brickColor = isNew ? '#059669' : isCompromised ? '#991b1b' : isDay ? '#cbd5e1' : '#334155';
          const pitchedRoofColor = isNew ? '#047857' : isCompromised ? '#7f1d1d' : isDay ? '#1d4ed8' : '#0284c7';

          // Courtyard paved quad + adjacent athletic track field
          const quad = new THREE.Mesh(
            new THREE.BoxGeometry(36, 1.0, 22),
            new THREE.MeshStandardMaterial({
              color: isDay ? '#cbd5e1' : '#1e293b',
              roughness: 0.85,
            })
          );
          quad.position.set(0, 0.5, -5);
          quad.receiveShadow = true;
          sGroup.add(quad);

          const trackField = new THREE.Mesh(
            new THREE.BoxGeometry(28, 1.05, 18),
            new THREE.MeshStandardMaterial({
              color: '#ffffff',
              map: tex?.campusField,
              roughness: 0.9,
            })
          );
          trackField.position.set(0, 0.55, 13);
          trackField.receiveShadow = true;
          sGroup.add(trackField);

          const wallMat = new THREE.MeshStandardMaterial({
            color: brickColor,
            map: isDay ? tex?.glassCurtainDay : tex?.glassCurtainNight,
            emissive: accentBlue,
            emissiveMap: isDay ? tex?.glassCurtainDay : tex?.glassCurtainNight,
            emissiveIntensity: isDay ? 0.06 : isCompromised ? 0.45 : 0.25,
            roughness: 0.45,
          });
          const roofMat = new THREE.MeshStandardMaterial({
            color: pitchedRoofColor,
            emissive: pitchedRoofColor,
            emissiveIntensity: isDay ? 0.08 : 0.25,
            roughness: 0.55,
          });
          const trimMat = new THREE.MeshStandardMaterial({
            color: isDay ? '#f1f5f9' : '#94a3b8',
            roughness: 0.5,
          });

          // Main 2-story academic hall + pitched hip roof
          const mainWing = new THREE.Mesh(new THREE.BoxGeometry(28, 9.5, 10), wallMat);
          mainWing.position.set(0, 5.7, -8);
          mainWing.castShadow = true;
          const mainRoof = new THREE.Mesh(new THREE.ConeGeometry(16.5, 4.5, 4), roofMat);
          mainRoof.position.set(0, 12.6, -8);
          mainRoof.rotation.y = Math.PI / 4;
          mainRoof.scale.set(1.25, 1, 0.55);
          mainRoof.castShadow = true;

          // Left & right classroom wings with pitched roofs
          const leftWing = new THREE.Mesh(new THREE.BoxGeometry(8, 8.0, 13), wallMat);
          leftWing.position.set(-10.5, 5.0, 2);
          leftWing.castShadow = true;
          const leftRoof = new THREE.Mesh(new THREE.ConeGeometry(7.6, 3.8, 4), roofMat);
          leftRoof.position.set(-10.5, 10.8, 2);
          leftRoof.rotation.y = Math.PI / 4;
          leftRoof.scale.set(0.85, 1, 1.2);

          const rightWing = new THREE.Mesh(new THREE.BoxGeometry(8, 8.0, 13), wallMat);
          rightWing.position.set(10.5, 5.0, 2);
          rightWing.castShadow = true;
          const rightRoof = new THREE.Mesh(new THREE.ConeGeometry(7.6, 3.8, 4), roofMat);
          rightRoof.position.set(10.5, 10.8, 2);
          rightRoof.rotation.y = Math.PI / 4;
          rightRoof.scale.set(0.85, 1, 1.2);

          // Front Entrance Portico with 4 crisp white columns
          const porticoRoof = new THREE.Mesh(new THREE.BoxGeometry(10, 1.0, 4.2), trimMat);
          porticoRoof.position.set(0, 6.2, -1.5);
          for (const cx of [-3.6, -1.2, 1.2, 3.6]) {
            const col = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 5.2, 8), trimMat);
            col.position.set(cx, 3.5, 0.1);
            sGroup.add(col);
          }

          // Glazed Library Rotunda & Dome in central courtyard
          const rotunda = new THREE.Mesh(
            new THREE.CylinderGeometry(4.8, 5.2, 6.5, 20),
            new THREE.MeshStandardMaterial({
              color: '#38bdf8',
              emissive: '#0284c7',
              emissiveIntensity: isDay ? 0.1 : 0.4,
              roughness: 0.2,
              metalness: 0.3,
            })
          );
          rotunda.position.set(0, 4.2, 2.5);
          const dome = new THREE.Mesh(
            new THREE.SphereGeometry(4.7, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
            roofMat
          );
          dome.position.set(0, 7.3, 2.5);

          // Clock Tower with illuminated clock faces & copper spire
          const spireBase = new THREE.Mesh(new THREE.BoxGeometry(4.8, 17, 4.8), trimMat);
          spireBase.position.set(0, 9.5, -8);
          spireBase.castShadow = true;
          const clockFace = new THREE.Mesh(
            new THREE.CylinderGeometry(1.5, 1.5, 5.1, 16),
            new THREE.MeshBasicMaterial({ color: '#fef9c3' })
          );
          clockFace.rotation.x = Math.PI / 2;
          clockFace.position.set(0, 15.5, -8);
          const spireCone = new THREE.Mesh(new THREE.ConeGeometry(3.8, 7.0, 4), roofMat);
          spireCone.position.set(0, 21.5, -8);
          spireCone.rotation.y = Math.PI / 4;

          // Parked Yellow School Bus out front
          const schoolBus = createVehicleGroup('#facc15', false);
          schoolBus.position.set(-15, 1.0, 6);
          schoolBus.scale.set(1.0, 1.25, 1.35);

          sGroup.add(
            mainWing,
            mainRoof,
            leftWing,
            leftRoof,
            rightWing,
            rightRoof,
            porticoRoof,
            rotunda,
            dome,
            spireBase,
            clockFace,
            spireCone,
            schoolBus
          );

          const t1 = createTreeGroup(0.85, isDay);
          t1.position.set(-16, 1, -13);
          const t2 = createTreeGroup(0.85, isDay);
          t2.position.set(16, 1, -13);
          const t3 = createTreeGroup(0.8, isDay);
          t3.position.set(16, 1, 15);
          sGroup.add(t1, t2, t3);

          if (isSelected) {
            const selRing = new THREE.Mesh(
              new THREE.RingGeometry(20, 23, 28),
              new THREE.MeshBasicMaterial({ color: '#38bdf8', side: THREE.DoubleSide })
            );
            selRing.rotation.x = -Math.PI / 2;
            selRing.position.y = 1.6;
            sGroup.add(selRing);
          }

          cityGroup.add(sGroup);

          if (isFailing) {
            addPulseRing(sPos, 24, isNew ? '#10b981' : '#ef4444', 1.0);
            addVerticalBeacon(sPos, 48, isNew ? '#10b981' : '#ef4444');
          }

          registerInteractive(sGroup, {
            kind: 'node',
            id: school.id,
            data: school,
            tooltip: {
              title: school.name,
              subtitle: `${school.schoolType || 'Educational'} Facility`,
              badge: isNew ? 'NEW CAMPUS' : school.status.toUpperCase(),
              badgeColor: isNew
                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                : getStatusBadge(school.status).color,
              details: [
                { label: 'Enrollment Cap', value: `${school.capacity} students` },
                { label: 'Current Load', value: `${school.currentLoad} enrolled` },
              ],
            },
          });
        });
    }

    // --- K. HOSPITALS: MULTI-TIER CRUCIFORM GLASS CAMPUS + PODIUM + AMBULANCE BAY + HELIPAD ---
    if (layers.healthcare) {
      Object.values(graph.nodes)
        .filter((n): n is HospitalNode => n.type === 'Hospital')
        .forEach((hosp) => {
          const hPos = toWorld3D(hosp.position);
          const isSelected = selectedId === hosp.id;
          const isFailing = failingIds.includes(hosp.id);
          const isNew = hosp.id.startsWith('new_');
          const alloc = simulationResult.hospitalAllocations[hosp.id];
          const ratio = alloc?.loadRatio || 0;
          const isOverloaded = ratio >= 1.0;

          const hGroup = new THREE.Group();
          hGroup.position.copy(hPos);

          const towerHeight = hosp.tier === 'Tertiary' ? 36 : hosp.tier === 'Secondary' ? 28 : 20;
          const facadeTex = isNew
            ? tex?.glassEmerald
            : isOverloaded || hosp.status === 'failed'
            ? tex?.glassWarning
            : isDay
            ? tex?.glassCurtainDay
            : tex?.glassCurtainNight;
          const emergencyAccent = isNew ? '#10b981' : isOverloaded || hosp.status === 'failed' ? '#f43f5e' : '#fb7185';

          // Concentric medical catchment rings
          const ringColor = isNew ? '#10b981' : isOverloaded ? '#f43f5e' : '#10b981';
          const auraInner = new THREE.Mesh(
            new THREE.RingGeometry(24, 25.5, 48),
            new THREE.MeshBasicMaterial({
              color: ringColor,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: isOverloaded ? 0.65 : 0.35,
            })
          );
          auraInner.rotation.x = -Math.PI / 2;
          auraInner.position.y = 1.2;
          const auraOuter = new THREE.Mesh(
            new THREE.RingGeometry(42, 43.2, 48),
            new THREE.MeshBasicMaterial({
              color: ringColor,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: isOverloaded ? 0.4 : 0.18,
            })
          );
          auraOuter.rotation.x = -Math.PI / 2;
          auraOuter.position.y = 1.1;
          hGroup.add(auraInner, auraOuter);

          // Landscaped hospital plaza
          const plaza = new THREE.Mesh(
            new THREE.BoxGeometry(36, 1.2, 32),
            new THREE.MeshStandardMaterial({
              color: isDay ? '#cbd5e1' : '#1e293b',
              roughness: 0.85,
            })
          );
          plaza.position.y = 0.6;
          plaza.receiveShadow = true;
          hGroup.add(plaza);

          // 2-story clinical podium base + glazed entrance atrium
          const podium = new THREE.Mesh(
            new THREE.BoxGeometry(30, 8.0, 24),
            new THREE.MeshStandardMaterial({
              color: isNew ? '#065f46' : isDay ? '#e2e8f0' : '#334155',
              roughness: 0.55,
            })
          );
          podium.position.y = 5.0;
          podium.castShadow = true;
          hGroup.add(podium);

          // Emergency ambulance bay canopy + 2 ambulances
          const canopy = new THREE.Mesh(
            new THREE.BoxGeometry(12, 0.9, 6.5),
            new THREE.MeshStandardMaterial({
              color: emergencyAccent,
              emissive: emergencyAccent,
              emissiveIntensity: isDay ? 0.15 : 0.45,
            })
          );
          canopy.position.set(0, 5.2, 13.5);
          hGroup.add(canopy);
          for (const ax of [-3.5, 3.5]) {
            const amb = createVehicleGroup('#ffffff', true);
            amb.position.set(ax, 1.2, 14.5);
            hGroup.add(amb);
          }

          // Cruciform (+ shaped) windowed Medical Tower (keeps architectural detail even when overloaded!)
          const towerMat = new THREE.MeshStandardMaterial({
            color: isNew ? '#6ee7b7' : isDay ? '#f1f5f9' : '#cbd5e1',
            map: facadeTex,
            emissive: isOverloaded ? '#e11d48' : isNew ? '#10b981' : '#38bdf8',
            emissiveMap: facadeTex,
            emissiveIntensity: isOverloaded ? 0.65 : isDay ? 0.08 : 0.28,
            roughness: 0.28,
            metalness: 0.2,
          });
          const wingNS = new THREE.Mesh(new THREE.BoxGeometry(10.5, towerHeight, 23), towerMat);
          wingNS.position.y = towerHeight / 2 + 8.0;
          wingNS.castShadow = true;
          const wingEW = new THREE.Mesh(new THREE.BoxGeometry(23, towerHeight, 10.5), towerMat);
          wingEW.position.y = towerHeight / 2 + 8.0;
          wingEW.castShadow = true;
          hGroup.add(wingNS, wingEW);

          // Glowing status crown band near roof
          const bandMat = new THREE.MeshBasicMaterial({
            color: isNew ? '#34d399' : isOverloaded ? '#f43f5e' : '#fb7185',
          });
          const bandNS = new THREE.Mesh(new THREE.BoxGeometry(11.0, 1.5, 23.4), bandMat);
          bandNS.position.y = towerHeight + 6.5;
          const bandEW = new THREE.Mesh(new THREE.BoxGeometry(23.4, 1.5, 11.0), bandMat);
          bandEW.position.y = towerHeight + 6.5;
          hGroup.add(bandNS, bandEW);

          // Rooftop HVAC penthouse + Helipad Deck with corner beacons
          const hvac = new THREE.Mesh(
            new THREE.BoxGeometry(6, 3.0, 6),
            new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.6 })
          );
          hvac.position.set(7.5, towerHeight + 9.5, 0);
          hGroup.add(hvac);

          const helipad = new THREE.Mesh(
            new THREE.CylinderGeometry(6.8, 7.2, 1.0, 24),
            new THREE.MeshStandardMaterial({ color: '#ffffff', map: tex?.helipad, roughness: 0.5 })
          );
          helipad.position.y = towerHeight + 8.5;
          hGroup.add(helipad);

          // Elevated glowing 3D '+' Medical Beacon Sign
          const crossMat = new THREE.MeshBasicMaterial({
            color: isNew ? '#34d399' : isOverloaded ? '#f43f5e' : '#ef4444',
          });
          const crossPole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.4, 0.4, 5, 8),
            new THREE.MeshStandardMaterial({ color: '#94a3b8' })
          );
          crossPole.position.set(-8, towerHeight + 10.5, 0);
          const crossH = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.8, 1.0), crossMat);
          crossH.position.set(-8, towerHeight + 13.5, 0);
          const crossV = new THREE.Mesh(new THREE.BoxGeometry(1.8, 5.5, 1.0), crossMat);
          crossV.position.set(-8, towerHeight + 13.5, 0);
          hGroup.add(crossPole, crossH, crossV);

          // Perimeter campus trees
          const ht1 = createTreeGroup(0.85, isDay);
          ht1.position.set(-15, 1, -13);
          const ht2 = createTreeGroup(0.85, isDay);
          ht2.position.set(15, 1, -13);
          hGroup.add(ht1, ht2);

          if (hosp.hasBackupGenerator) {
            const genBox = new THREE.Mesh(
              new THREE.BoxGeometry(5.5, 4.2, 5.0),
              new THREE.MeshStandardMaterial({
                color: hosp.backup?.active ? '#f59e0b' : '#475569',
                emissive: hosp.backup?.active ? '#f59e0b' : '#000000',
                emissiveIntensity: hosp.backup?.active ? 0.9 : 0,
              })
            );
            genBox.position.set(-14, 3.0, 12);
            hGroup.add(genBox);
          }

          if (isSelected) {
            const selRing = new THREE.Mesh(
              new THREE.RingGeometry(27, 30, 36),
              new THREE.MeshBasicMaterial({ color: '#38bdf8', side: THREE.DoubleSide })
            );
            selRing.rotation.x = -Math.PI / 2;
            selRing.position.y = 1.8;
            hGroup.add(selRing);
          }

          cityGroup.add(hGroup);

          if (isFailing || isOverloaded) {
            addPulseRing(hPos, 30, isNew ? '#10b981' : '#f43f5e', 0.95);
            if (isFailing) {
              addVerticalBeacon(hPos, 68, isNew ? '#10b981' : '#f43f5e');
            }
          }

          registerInteractive(hGroup, {
            kind: 'node',
            id: hosp.id,
            data: hosp,
            tooltip: {
              title: hosp.name,
              subtitle: `${hosp.tier} Healthcare Facility · ${hosp.beds} beds`,
              badge: isNew ? 'NEW FACILITY' : hosp.status.toUpperCase(),
              badgeColor: isNew
                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                : getStatusBadge(hosp.status).color,
              details: [
                { label: 'Emergency Intake', value: `${hosp.currentLoad} / ${hosp.capacity} pts` },
                { label: 'Utilization', value: `${(ratio * 100).toFixed(0)}%` },
                {
                  label: 'Overflow Diverted',
                  value: alloc?.overflow > 0 ? `${alloc.overflow} patients` : 'None',
                },
                {
                  label: 'Backup Generator',
                  value: hosp.hasBackupGenerator
                    ? hosp.backup?.active
                      ? 'ACTIVE (Diesel Reserve)'
                      : 'Standby'
                    : 'None (Grid dependent)',
                },
              ],
            },
          });
        });
    }

    // --- L. ELECTRICITY: STEEL LATTICE PYLONS & TRANSFORMER YARDS ---
    if (layers.electricity) {
      Object.values(graph.nodes)
        .filter((n) => n.type === 'Substation' || n.type === 'Transformer')
        .forEach((pNode) => {
          const pPos = toWorld3D(pNode.position);
          const isSelected = selectedId === pNode.id;
          const isFailing = failingIds.includes(pNode.id);
          const isSub = pNode.type === 'Substation';
          const isFailed = pNode.status === 'failed';

          const pGroup = new THREE.Group();
          pGroup.position.copy(pPos);

          if (isSub) {
            const pad = new THREE.Mesh(
              new THREE.BoxGeometry(30, 1.8, 28),
              new THREE.MeshStandardMaterial({ color: isDay ? '#64748b' : '#1e293b', roughness: 0.88 })
            );
            pad.position.y = 0.9;
            pGroup.add(pad);

            // Tapered steel transmission lattice pylon
            const steelMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.7, roughness: 0.3 });
            const pylon = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 4.8, 24, 4, 1, true), steelMat);
            pylon.position.set(0, 13, -7);
            pylon.rotation.y = Math.PI / 4;
            const arm1 = new THREE.Mesh(new THREE.BoxGeometry(16, 0.9, 0.9), steelMat);
            arm1.position.set(0, 22, -7);
            const arm2 = new THREE.Mesh(new THREE.BoxGeometry(11, 0.8, 0.8), steelMat);
            arm2.position.set(0, 17, -7);
            pGroup.add(pylon, arm1, arm2);

            for (let i = -1; i <= 1; i++) {
              const cyl = new THREE.Mesh(
                new THREE.CylinderGeometry(3.0, 3.3, 11, 14),
                new THREE.MeshStandardMaterial({
                  color: isFailed ? '#7f1d1d' : '#d97706',
                  emissive: isFailed ? '#dc2626' : '#f59e0b',
                  emissiveIntensity: isFailed ? 0.65 : isDay ? 0.15 : 0.4,
                  metalness: 0.5,
                })
              );
              cyl.position.set(i * 7.5, 7, 4);
              cyl.castShadow = true;
              pGroup.add(cyl);
            }

            const core = new THREE.Mesh(
              new THREE.SphereGeometry(2.8, 16, 16),
              new THREE.MeshBasicMaterial({ color: isFailed ? '#ef4444' : '#fde047' })
            );
            core.position.set(0, 26, -7);
            pGroup.add(core);
          } else {
            const pad = new THREE.Mesh(
              new THREE.CylinderGeometry(7.5, 8.2, 1.2, 8),
              new THREE.MeshStandardMaterial({ color: isDay ? '#64748b' : '#1e293b' })
            );
            pad.position.y = 0.6;
            const tank = new THREE.Mesh(
              new THREE.CylinderGeometry(4.5, 4.8, 10.5, 8),
              new THREE.MeshStandardMaterial({
                color: isFailed ? '#7f1d1d' : '#ca8a04',
                emissive: isFailed ? '#ef4444' : '#eab308',
                emissiveIntensity: isFailed ? 0.85 : isDay ? 0.15 : 0.45,
                metalness: 0.45,
              })
            );
            tank.position.y = 6.2;
            tank.castShadow = true;
            const halo = new THREE.Mesh(
              new THREE.TorusGeometry(5.8, 0.45, 8, 24),
              new THREE.MeshBasicMaterial({ color: isFailed ? '#ef4444' : '#fde047' })
            );
            halo.rotation.x = Math.PI / 2;
            halo.position.y = 12.2;
            pGroup.add(pad, tank, halo);
          }

          if (isSelected) {
            const selRing = new THREE.Mesh(
              new THREE.RingGeometry(15, 18, 24),
              new THREE.MeshBasicMaterial({ color: '#38bdf8', side: THREE.DoubleSide })
            );
            selRing.rotation.x = -Math.PI / 2;
            selRing.position.y = 1.6;
            pGroup.add(selRing);
          }

          cityGroup.add(pGroup);

          if (isFailing) {
            addPulseRing(pPos, 24, '#f59e0b', 1.1);
            addVerticalBeacon(pPos, 56, '#ef4444');
          }

          registerInteractive(pGroup, {
            kind: 'node',
            id: pNode.id,
            data: pNode,
            tooltip: {
              title: pNode.name,
              subtitle: isSub ? '132kV Primary Substation' : '11kV Distribution Transformer',
              badge: pNode.status.toUpperCase(),
              badgeColor: getStatusBadge(pNode.status).color,
              details: [
                { label: 'Load / Capacity', value: `${pNode.currentLoad} / ${pNode.capacity} kW` },
                {
                  label: 'Utilization',
                  value: `${((pNode.currentLoad / Math.max(1, pNode.capacity)) * 100).toFixed(0)}%`,
                },
                {
                  label: isSub ? 'Transformers' : 'Consumers',
                  value: isSub
                    ? `${(pNode as any).transformerIds?.length || 0} units`
                    : `${(pNode as TransformerNode).servicedConsumerIds?.length || 0} assets`,
                },
              ],
            },
          });
        });
    }

    // --- M. DRAINAGE STATIONS: TWIN HYDRAULIC SILOS & TURBINE ---
    if (layers.drainage) {
      Object.values(graph.nodes)
        .filter((n) => n.type === 'DrainageNode')
        .forEach((drain) => {
          const dPos = toWorld3D(drain.position);
          const isSelected = selectedId === drain.id;
          const isFailing = failingIds.includes(drain.id);

          const dGroup = new THREE.Group();
          dGroup.position.copy(dPos);

          const base = new THREE.Mesh(
            new THREE.CylinderGeometry(12, 13, 1.4, 24),
            new THREE.MeshStandardMaterial({ color: isDay ? '#64748b' : '#1e293b' })
          );
          base.position.y = 0.7;

          const mainSilo = new THREE.Mesh(
            new THREE.CylinderGeometry(7.2, 8.2, 11, 20),
            new THREE.MeshStandardMaterial({
              color: drain.status === 'overloaded' ? '#991b1b' : '#0284c7',
              emissive: drain.status === 'overloaded' ? '#ef4444' : '#0ea5e9',
              emissiveIntensity: isDay ? 0.15 : 0.45,
              roughness: 0.35,
            })
          );
          mainSilo.position.set(-2.5, 6.2, 0);
          mainSilo.castShadow = true;

          const auxSilo = new THREE.Mesh(
            new THREE.CylinderGeometry(4.5, 4.5, 8.5, 16),
            new THREE.MeshStandardMaterial({ color: isDay ? '#cbd5e1' : '#334155', roughness: 0.5 })
          );
          auxSilo.position.set(6.5, 5.0, 2);

          const domeCap = new THREE.Mesh(
            new THREE.SphereGeometry(7.0, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
            new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.25 })
          );
          domeCap.position.set(-2.5, 11.5, 0);

          const rotor = new THREE.Mesh(
            new THREE.BoxGeometry(12, 1.2, 2.2),
            new THREE.MeshBasicMaterial({ color: '#bae6fd' })
          );
          rotor.position.set(-2.5, 16.5, 0);

          dGroup.add(base, mainSilo, auxSilo, domeCap, rotor);
          pulseItemsRef.current.push({
            mesh: rotor,
            baseScale: 1,
            speed: drain.status === 'overloaded' ? 3.5 : 1.5,
            phase: 0,
            kind: 'rotor',
            baseY: 16.5,
          });

          if (isSelected) {
            const selRing = new THREE.Mesh(
              new THREE.RingGeometry(14, 17, 24),
              new THREE.MeshBasicMaterial({ color: '#38bdf8', side: THREE.DoubleSide })
            );
            selRing.rotation.x = -Math.PI / 2;
            selRing.position.y = 1.6;
            dGroup.add(selRing);
          }

          cityGroup.add(dGroup);
          if (isFailing) addPulseRing(dPos, 20, '#ef4444', 1.0);

          registerInteractive(dGroup, {
            kind: 'node',
            id: drain.id,
            data: drain,
            tooltip: {
              title: drain.name,
              subtitle: 'Stormwater Pumping Station',
              badge: drain.status.toUpperCase(),
              badgeColor: getStatusBadge(drain.status).color,
              details: [
                { label: 'Capacity', value: `${drain.capacity} L/s` },
                { label: 'Current Load', value: `${drain.currentLoad} L/s` },
                { label: 'Status', value: drain.status },
              ],
            },
          });
        });
    }

    // --- N. 3D FALLING RAIN PARTICLE SYSTEM ---
    if (rainfallMmH > 0) {
      const dropCount = Math.min(1800, 350 + Math.round(rainfallMmH * 14));
      const positions = new Float32Array(dropCount * 6);
      const velocities = new Float32Array(dropCount);

      for (let i = 0; i < dropCount; i++) {
        const rx = (Math.random() - 0.5) * (w + 260);
        const rz = (Math.random() - 0.5) * (h + 260);
        const ry = Math.random() * 280;
        const idx = i * 6;
        positions[idx] = rx;
        positions[idx + 1] = ry + 14;
        positions[idx + 2] = rz;
        positions[idx + 3] = rx - 1.5;
        positions[idx + 4] = ry;
        positions[idx + 5] = rz;
        velocities[i] = 240 + Math.random() * 160;
      }

      const rainGeo = new THREE.BufferGeometry();
      rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const rainMat = new THREE.LineBasicMaterial({
        color: isDay ? '#38bdf8' : '#7dd3fc',
        transparent: true,
        opacity: Math.min(0.65, 0.25 + rainfallMmH / 160),
      });
      const rainLines = new THREE.LineSegments(rainGeo, rainMat);
      cityGroup.add(rainLines);
      rainPointsRef.current = rainLines;
      rainVelocitiesRef.current = velocities;
    }
  }, [
    graph,
    simulationResult,
    layers,
    selectedId,
    failingIds,
    timeOfDay,
    getGroundY,
    toWorld3D,
    applyCameraPreset,
    cameraMode,
  ]);

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none ${
        isBuildMode ? 'cursor-crosshair' : ''
      } ${timeOfDay === 'day' ? 'bg-sky-100' : 'bg-[#050a14]'}`}
    >
      {/* WebGL Canvas Mount */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Sleek Floating Build Mode & Camera Toolbar (positioned below top bar to prevent overlap) */}
      <div
        className={`absolute top-16 z-20 flex items-center gap-2 transition-all duration-300 ${
          isSidebarOpen ? 'right-[416px]' : 'right-4'
        }`}
      >
        {!isBuildMode ? (
          <button
            onClick={() => {
              setIsBuildMode(true);
              setQuickBuildPopover(null);
            }}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#090f1c]/88 backdrop-blur-xl border border-emerald-500/40 text-emerald-400 hover:text-emerald-300 hover:border-emerald-400/70 shadow-xl transition-all text-xs font-semibold cursor-pointer"
          >
            <span>🏗️</span>
            <span>Place Building Mode</span>
          </button>
        ) : (
          <div className="px-3 py-1.5 rounded-xl bg-[#090f1c]/95 border border-emerald-500/70 shadow-2xl flex items-center gap-2 backdrop-blur-xl">
            <span className="flex items-center gap-1.5 text-emerald-400 font-bold text-[11px] pr-2 border-r border-white/10">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              Click Block
            </span>
            <div className="flex items-center gap-1">
              {(['Hospital', 'School', 'ResidentialZone', 'DrainageNode'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setSelectedBuildType(t)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                    selectedBuildType === t
                      ? 'bg-emerald-500 text-slate-950 shadow'
                      : 'text-slate-300 hover:bg-white/5'
                  }`}
                >
                  {t === 'ResidentialZone' ? 'Housing' : t === 'DrainageNode' ? 'Drainage' : t}
                </button>
              ))}
            </div>
            <button
              onClick={() => setIsBuildMode(false)}
              className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
              title="Exit Build Mode"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Compact Horizontal Camera Controls Pill (like inspiration mockups!) */}
        <div className="flex items-center gap-0.5 p-1 rounded-xl bg-[#090f1c]/85 backdrop-blur-xl border border-white/10 shadow-xl">
          <button
            onClick={() => zoomCamera(0.82)}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
            title="Zoom In"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => zoomCamera(1.22)}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
            title="Zoom Out"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-4 bg-white/10 mx-0.5" />
          <button
            onClick={() => applyCameraPreset('iso')}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              cameraMode === 'iso'
                ? 'bg-cyan-500/20 text-cyan-300'
                : 'hover:bg-white/10 text-slate-300 hover:text-white'
            }`}
            title="Isometric 3D View"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => applyCameraPreset('top')}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              cameraMode === 'top'
                ? 'bg-cyan-500/20 text-cyan-300'
                : 'hover:bg-white/10 text-slate-300 hover:text-white'
            }`}
            title="Top-Down Aerial View"
          >
            <Compass className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => applyCameraPreset('street')}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              cameraMode === 'street'
                ? 'bg-cyan-500/20 text-cyan-300'
                : 'hover:bg-white/10 text-slate-300 hover:text-white'
            }`}
            title="Low-Angle Flyover"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => applyCameraPreset('iso')}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
            title="Reset Camera"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Quick-Build Popover on Clicked 3D Parcel */}
      {quickBuildPopover && (
        <div
          className="absolute z-30 transform -translate-x-1/2 -translate-y-full mb-3 pointer-events-auto"
          style={{
            left: Math.max(120, Math.min(window.innerWidth - 140, quickBuildPopover.screenPos.x)),
            top: Math.max(80, quickBuildPopover.screenPos.y - 20),
          }}
        >
          <div className="p-3 rounded-2xl border border-cyan-500/40 bg-[#090f1c]/95 shadow-2xl space-y-2.5 min-w-[220px] backdrop-blur-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
              <span className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                <span>🏗️</span> Build on {quickBuildPopover.parcelName}
              </span>
              <button
                onClick={() => setQuickBuildPopover(null)}
                className="text-slate-400 hover:text-white p-0.5 rounded hover:bg-white/10 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() =>
                  placeBuildingAt('Hospital', quickBuildPopover.center, quickBuildPopover.parcelId)
                }
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 text-[11px] font-semibold transition-all cursor-pointer"
              >
                <span>🏥</span> <span>Hospital</span>
              </button>
              <button
                onClick={() =>
                  placeBuildingAt('School', quickBuildPopover.center, quickBuildPopover.parcelId)
                }
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 border border-blue-500/30 text-[11px] font-semibold transition-all cursor-pointer"
              >
                <span>🏫</span> <span>School</span>
              </button>
              <button
                onClick={() =>
                  placeBuildingAt(
                    'ResidentialZone',
                    quickBuildPopover.center,
                    quickBuildPopover.parcelId
                  )
                }
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 border border-purple-500/30 text-[11px] font-semibold transition-all cursor-pointer"
              >
                <span>🏢</span> <span>Housing</span>
              </button>
              <button
                onClick={() =>
                  placeBuildingAt(
                    'DrainageNode',
                    quickBuildPopover.center,
                    quickBuildPopover.parcelId
                  )
                }
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 text-[11px] font-semibold transition-all cursor-pointer"
              >
                <span>💧</span> <span>Drainage</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notice */}
      {toastNotice && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 pointer-events-none animate-bounce">
          <div className="px-4 py-2 rounded-xl bg-emerald-950/95 border border-emerald-500/60 text-emerald-200 text-xs font-bold shadow-2xl backdrop-blur-md">
            {toastNotice.text}
          </div>
        </div>
      )}

      {/* Hover Floating Tooltip */}
      {tooltip && (
        <div
          className="map-tooltip"
          style={{
            left: Math.min(window.innerWidth - 280, tooltip.x + 14),
            top: Math.min(window.innerHeight - 200, tooltip.y + 14),
          }}
        >
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="font-bold text-slate-100 text-xs truncate">{tooltip.title}</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[9px] font-semibold tracking-wider border ${tooltip.badgeColor}`}
            >
              {tooltip.badge}
            </span>
          </div>
          <div className="text-[10px] text-slate-400 mb-2">{tooltip.subtitle}</div>
          <div className="space-y-1 border-t border-slate-700/80 pt-1.5">
            {tooltip.details.map((d, i) => (
              <div key={i} className="flex justify-between text-[10px]">
                <span className="text-slate-400">{d.label}</span>
                <span className="font-medium text-slate-200">{d.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
