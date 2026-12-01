import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ANIMATION_PRESETS,
  DEFAULT_MANUAL_POSE,
  buildRiggedCharacter,
  evaluateRigAnimation,
  bakeAnimationClip,
} from './rigSystem.js';

const STORAGE_KEY_CHOSEN = 'selector-modelos-3d:chosen-id';
const TARGET_MODEL_HEIGHT = 1.85;
const COMPARE_SPACING = 1.48;

const MODELS = [
  {
    id: 'man-character',
    title: 'Personaje Base',
    subtitle: 'Tripo · 5 dedos por mano',
    filename: 'man character 3d model.glb',
    url: './models/man-character.glb',
    originalPath: 'C:\\Users\\mesia\\Downloads\\man character 3d model.glb',
    sizeMB: 0.69,
    hasTextures: false,
  },
  {
    id: 'tripo-highres',
    title: 'Escultura Detallada',
    subtitle: 'Tripo · 5 dedos por mano',
    filename: '4ee67c73-abd1-428f-8c76-1b6273f7b1fd.glb',
    url: './models/4ee67c73-abd1-428f-8c76-1b6273f7b1fd.glb',
    originalPath: 'C:\\Users\\mesia\\Downloads\\4ee67c73-abd1-428f-8c76-1b6273f7b1fd.glb',
    sizeMB: 4.18,
    hasTextures: false,
  },
  {
    id: 'sample-pbr',
    title: 'Modelo Texturizado PBR',
    subtitle: 'Trimesh · Texturas WebP · 4 dedos',
    filename: 'sample_2026-11-26T094235.663.glb',
    url: './models/sample_2026-11-26T094235.663.glb',
    originalPath: 'C:\\Users\\mesia\\Downloads\\sample_2026-11-26T094235.663.glb',
    sizeMB: 10.31,
    hasTextures: true,
  },
];

// DOM
const canvas = document.getElementById('viewport');
const stageContainer = document.getElementById('stageContainer');
const modelListEl = document.getElementById('modelList');
const modeSingleBtn = document.getElementById('modeSingleBtn');
const modeCompareBtn = document.getElementById('modeCompareBtn');
const tabAnimBtn = document.getElementById('tabAnimBtn');
const tabDetailsBtn = document.getElementById('tabDetailsBtn');
const animPanelEl = document.getElementById('animPanel');
const detailsPanelEl = document.getElementById('detailsPanel');
const animPresetGridEl = document.getElementById('animPresetGrid');
const boneCountBadgeEl = document.getElementById('boneCountBadge');
const playPauseBtn = document.getElementById('playPauseBtn');
const toggleSkeletonSideBtn = document.getElementById('toggleSkeletonSideBtn');
const toggleSkeletonBtn = document.getElementById('toggleSkeletonBtn');
const speedRange = document.getElementById('speedRange');
const speedLabel = document.getElementById('speedLabel');
const manualControlsEl = document.getElementById('manualControls');
const rowRingSliderEl = document.getElementById('rowRingSlider');
const exportRiggedBtn = document.getElementById('exportRiggedBtn');

const compareHintEl = document.getElementById('compareHint');
const activeBadgeEl = document.getElementById('activeBadge');
const statTrianglesEl = document.getElementById('statTriangles');
const statVerticesEl = document.getElementById('statVertices');
const statSizeEl = document.getElementById('statSize');
const statTexturesEl = document.getElementById('statTextures');
const statOriginalPathEl = document.getElementById('statOriginalPath');
const chooseBtn = document.getElementById('chooseBtn');
const chooseBtnLabel = document.getElementById('chooseBtnLabel');
const chooseBtnQuick = document.getElementById('chooseBtnQuick');
const chooseBtnQuickLabel = document.getElementById('chooseBtnQuickLabel');
const copyPathBtn = document.getElementById('copyPathBtn');
const chosenBannerEl = document.getElementById('chosenBanner');
const chosenModelTitleEl = document.getElementById('chosenModelTitle');
const focusChosenBtn = document.getElementById('focusChosenBtn');
const downloadChosenLink = document.getElementById('downloadChosenLink');
const toggleRotateBtn = document.getElementById('toggleRotateBtn');
const toggleGridBtn = document.getElementById('toggleGridBtn');
const lightingSelect = document.getElementById('lightingSelect');
const exposureRange = document.getElementById('exposureRange');
const screenshotBtn = document.getElementById('screenshotBtn');
const loaderOverlay = document.getElementById('loaderOverlay');
const loaderText = document.getElementById('loaderText');
const loaderBar = document.getElementById('loaderBar');
const dropOverlay = document.getElementById('dropOverlay');
const fileInput = document.getElementById('fileInput');
const toastEl = document.getElementById('toast');

// Manual Pose Sliders
const manualSliders = {
  armRaise: document.getElementById('slArmRaise'),
  armForward: document.getElementById('slArmForward'),
  elbowBend: document.getElementById('slElbowBend'),
  wristRoll: document.getElementById('slWristRoll'),
  fist: document.getElementById('slFist'),
  thumb: document.getElementById('slThumb'),
  index: document.getElementById('slIndex'),
  middle: document.getElementById('slMiddle'),
  ring: document.getElementById('slRing'),
  pinky: document.getElementById('slPinky'),
};

// App state
const state = {
  viewMode: 'single', // 'single' | 'compare'
  activeId: MODELS[2].id, // Start on the textured PBR model (or switch anytime with 1/2/3)
  chosenId: loadSavedChoice(),
  shading: 'original',
  autoRotate: false,
  showGrid: true,
  showSkeleton: false,
  lighting: 'studio',
  loadingCount: 0,
  animPreset: 'wave',
  animPlaying: true,
  animSpeed: 1.0,
  animTime: 0,
  manualPose: { ...DEFAULT_MANUAL_POSE },
};

const modelCache = new Map();

function loadSavedChoice() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_CHOSEN);
    return MODELS.some((m) => m.id === saved) ? saved : null;
  } catch {
    return null;
  }
}

// ============================================================
// Three.js Studio Setup
// ============================================================
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = Number(exposureRange.value);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();

const pmremGenerator = new THREE.PMREMGenerator(renderer);
const roomEnv = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = roomEnv;
scene.environmentIntensity = 0.8;

const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 100);
camera.position.set(1.5, 1.4, 3.6);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.minDistance = 0.45;
controls.maxDistance = 16;
controls.maxPolarAngle = Math.PI * 0.495;
controls.target.set(0, 0.96, 0);
controls.autoRotate = state.autoRotate;
controls.autoRotateSpeed = 1.25;

// Studio 3-point lights
const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.65);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xffffff, 2.05);
keyLight.position.set(3.2, 5.2, 3.6);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 16;
const d = 4.2;
keyLight.shadow.camera.left = -d;
keyLight.shadow.camera.right = d;
keyLight.shadow.camera.top = d;
keyLight.shadow.camera.bottom = -d;
keyLight.shadow.bias = -0.0004;
keyLight.shadow.normalBias = 0.02;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.8);
fillLight.position.set(-3.5, 2.4, 2.0);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.9);
rimLight.position.set(0.2, 2.8, -3.8);
scene.add(rimLight);

// Ground shadow catcher + studio grid + active pedestal ring
const floorGroup = new THREE.Group();
scene.add(floorGroup);

const shadowPlane = new THREE.Mesh(
  new THREE.CircleGeometry(7.5, 64),
  new THREE.ShadowMaterial({ opacity: 0.36 })
);
shadowPlane.rotation.x = -Math.PI / 2;
shadowPlane.receiveShadow = true;
floorGroup.add(shadowPlane);

const gridHelper = new THREE.GridHelper(10, 24, 0x38bdf8, 0x1e293b);
gridHelper.position.y = 0.001;
gridHelper.material.opacity = 0.32;
gridHelper.material.transparent = true;
floorGroup.add(gridHelper);

const ringGeo = new THREE.RingGeometry(0.46, 0.51, 64);
const ringMat = new THREE.MeshBasicMaterial({
  color: 0x38bdf8,
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.78,
});
const selectionRing = new THREE.Mesh(ringGeo, ringMat);
selectionRing.rotation.x = -Math.PI / 2;
selectionRing.position.y = 0.004;
scene.add(selectionRing);

const modelsRoot = new THREE.Group();
scene.add(modelsRoot);

// Shared override materials (support skeletal skinning natively in Three.js r174)
const clayMaterial = new THREE.MeshStandardMaterial({
  color: 0xc6cdd8,
  roughness: 0.62,
  metalness: 0.05,
});
const wireframeMaterial = new THREE.MeshStandardMaterial({
  color: 0x38bdf8,
  roughness: 0.45,
  metalness: 0.1,
  wireframe: true,
});
const normalMaterial = new THREE.MeshNormalMaterial();

// Smooth camera animation state
const cameraAnim = {
  active: false,
  startPos: new THREE.Vector3(),
  endPos: new THREE.Vector3(),
  startTarget: new THREE.Vector3(),
  endTarget: new THREE.Vector3(),
  startTime: 0,
  duration: 450,
};

function animateCameraTo(pos, target, instant = false) {
  if (instant) {
    cameraAnim.active = false;
    camera.position.copy(pos);
    controls.target.copy(target);
    controls.update();
    return;
  }
  cameraAnim.startPos.copy(camera.position);
  cameraAnim.endPos.copy(pos);
  cameraAnim.startTarget.copy(controls.target);
  cameraAnim.endTarget.copy(target);
  cameraAnim.startTime = performance.now();
  cameraAnim.active = true;
}

controls.addEventListener('start', () => {
  cameraAnim.active = false;
});

// ============================================================
// Lighting Presets
// ============================================================
function applyLightingPreset(preset) {
  state.lighting = preset;
  switch (preset) {
    case 'warm':
      hemiLight.color.setHex(0xffedd5);
      hemiLight.groundColor.setHex(0x271e19);
      hemiLight.intensity = 0.68;
      keyLight.color.setHex(0xffe4b5);
      keyLight.intensity = 2.25;
      fillLight.color.setHex(0xfdba74);
      fillLight.intensity = 0.72;
      rimLight.color.setHex(0xf59e0b);
      rimLight.intensity = 0.95;
      scene.environmentIntensity = 0.72;
      break;
    case 'cool':
      hemiLight.color.setHex(0xe0f2fe);
      hemiLight.groundColor.setHex(0x0f172a);
      hemiLight.intensity = 0.72;
      keyLight.color.setHex(0xe0f2fe);
      keyLight.intensity = 2.1;
      fillLight.color.setHex(0x38bdf8);
      fillLight.intensity = 0.9;
      rimLight.color.setHex(0x818cf8);
      rimLight.intensity = 1.05;
      scene.environmentIntensity = 0.85;
      break;
    case 'contrast':
      hemiLight.color.setHex(0xffffff);
      hemiLight.groundColor.setHex(0x090b10);
      hemiLight.intensity = 0.25;
      keyLight.color.setHex(0xffffff);
      keyLight.intensity = 2.85;
      fillLight.color.setHex(0x64748b);
      fillLight.intensity = 0.35;
      rimLight.color.setHex(0x38bdf8);
      rimLight.intensity = 1.45;
      scene.environmentIntensity = 0.52;
      break;
    case 'studio':
    default:
      hemiLight.color.setHex(0xdbeafe);
      hemiLight.groundColor.setHex(0x1e293b);
      hemiLight.intensity = 0.65;
      keyLight.color.setHex(0xffffff);
      keyLight.intensity = 2.05;
      fillLight.color.setHex(0x93c5fd);
      fillLight.intensity = 0.8;
      rimLight.color.setHex(0x38bdf8);
      rimLight.intensity = 0.9;
      scene.environmentIntensity = 0.8;
      break;
  }
}

// ============================================================
// Model Loading + Skeletal Rigging
// ============================================================
const gltfLoader = new GLTFLoader();

function showLoader(message, percent = 10) {
  loaderText.textContent = message;
  loaderBar.style.width = `${Math.max(6, Math.min(100, percent))}%`;
  loaderOverlay.classList.remove('hidden');
}

function hideLoader() {
  loaderOverlay.classList.add('hidden');
}

function formatNumber(n) {
  return new Intl.NumberFormat('es-ES').format(n);
}

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('visible');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toastEl.classList.remove('visible');
  }, 2500);
}

async function ensureModelLoaded(modelDef) {
  if (modelCache.has(modelDef.id)) {
    return modelCache.get(modelDef.id);
  }

  state.loadingCount += 1;
  showLoader(`Cargando ${modelDef.title}…`, 12);

  try {
    const gltf = await new Promise((resolve, reject) => {
      gltfLoader.load(
        modelDef.url,
        resolve,
        (xhr) => {
          if (xhr.total > 0) {
            const pct = Math.round((xhr.loaded / xhr.total) * 82);
            showLoader(`Cargando ${modelDef.title} (${pct}%)…`, pct);
          }
        },
        reject
      );
    });

    showLoader(`Generando esqueleto de brazos y dedos…`, 92);
    // Yield 1 frame so progress UI renders smoothly before skin-weight computation
    await new Promise((r) => setTimeout(r, 15));

    const entry = buildRiggedCharacter(gltf.scene, modelDef, TARGET_MODEL_HEIGHT);
    entry.skeletonHelper.visible = state.showSkeleton;
    entry.jointMarkers.setVisible(state.showSkeleton);

    modelCache.set(modelDef.id, entry);
    applyShadingToEntry(entry, state.shading);
    evaluateRigAnimation(entry, state.animPreset, state.animTime, state.manualPose);

    return entry;
  } finally {
    state.loadingCount = Math.max(0, state.loadingCount - 1);
    if (state.loadingCount === 0) {
      hideLoader();
    }
  }
}

function applyShadingToEntry(entry, mode) {
  entry.skinnedMeshes.forEach((mesh) => {
    if (mode === 'original') {
      mesh.material = entry.originalMaterials.get(mesh);
    } else if (mode === 'clay') {
      mesh.material = clayMaterial;
    } else if (mode === 'wireframe') {
      mesh.material = wireframeMaterial;
    } else if (mode === 'normals') {
      mesh.material = normalMaterial;
    }
  });
}

function applyShadingAll(mode) {
  state.shading = mode;
  modelCache.forEach((entry) => applyShadingToEntry(entry, mode));
  document.querySelectorAll('[data-shading]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.shading === mode);
  });
}

function setSkeletonVisibility(visible) {
  state.showSkeleton = visible;
  modelCache.forEach((entry) => {
    entry.skeletonHelper.visible = visible;
    entry.jointMarkers.setVisible(visible);
  });
  toggleSkeletonBtn.classList.toggle('active', visible);
  toggleSkeletonSideBtn.classList.toggle('active', visible);
  toggleSkeletonSideBtn.textContent = visible ? '🦴 Ocultar esqueleto' : '🦴 Ver esqueleto';
}

// ============================================================
// Scene Sync (Single vs Compare)
// ============================================================
function clearModelsFromScene() {
  while (modelsRoot.children.length > 0) {
    modelsRoot.remove(modelsRoot.children[0]);
  }
}

function getCompareX(index, total) {
  return (index - (total - 1) / 2) * COMPARE_SPACING;
}

function updateSelectionRingPosition() {
  const activeDef = MODELS.find((m) => m.id === state.activeId);
  if (!activeDef) return;

  const isChosen = state.chosenId === state.activeId;
  ringMat.color.set(isChosen ? '#10b981' : '#38bdf8');

  if (state.viewMode === 'single') {
    selectionRing.position.set(0, 0.004, 0);
  } else {
    const idx = MODELS.findIndex((m) => m.id === state.activeId);
    selectionRing.position.set(getCompareX(idx, MODELS.length), 0.004, 0);
  }
}

let hasInitialFramed = false;

async function syncScene({ resetCamera = false } = {}) {
  if (state.viewMode === 'single') {
    compareHintEl.classList.add('hidden');
    const modelDef = MODELS.find((m) => m.id === state.activeId) || MODELS[0];
    state.activeId = modelDef.id;
    renderSidebar();

    try {
      const entry = await ensureModelLoaded(modelDef);
      clearModelsFromScene();
      entry.group.position.set(0, 0, 0);
      entry.group.rotation.set(0, 0, 0);
      modelsRoot.add(entry.group);
      updateSelectionRingPosition();
      renderSidebar();
      updateInspector(modelDef, entry);
      if (resetCamera) {
        setCameraPreset('threeQuarter', !hasInitialFramed);
        hasInitialFramed = true;
      }
    } catch (err) {
      console.error(err);
      showToast(`Error al cargar ${modelDef.filename}`);
    }
  } else {
    compareHintEl.classList.remove('hidden');
    renderSidebar();
    try {
      const entries = [];
      for (const def of MODELS) {
        entries.push(await ensureModelLoaded(def));
      }
      clearModelsFromScene();
      entries.forEach((entry, idx) => {
        entry.group.position.set(getCompareX(idx, entries.length), 0, 0);
        entry.group.rotation.set(0, 0, 0);
        modelsRoot.add(entry.group);
      });
      updateSelectionRingPosition();
      renderSidebar();
      const activeDef = MODELS.find((m) => m.id === state.activeId) || MODELS[0];
      updateInspector(activeDef, modelCache.get(activeDef.id));
      if (resetCamera) {
        setCameraPreset('front');
      }
    } catch (err) {
      console.error(err);
      showToast('Error al cargar los modelos para comparar');
    }
  }
}

// ============================================================
// Camera Presets (auto-fitted to bounds + viewport aspect)
// ============================================================
function getSceneBounds() {
  const isCompare = state.viewMode === 'compare';
  const totalWidth = isCompare ? (MODELS.length - 1) * COMPARE_SPACING + 1.45 : 1.38;
  return {
    size: new THREE.Vector3(totalWidth, TARGET_MODEL_HEIGHT, 0.55),
    center: new THREE.Vector3(0, TARGET_MODEL_HEIGHT * 0.51, 0),
  };
}

function computeFittedDistance(width, height, depth, padding = 1.55) {
  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const aspect = Math.max(camera.aspect, 0.45);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);

  const distV = (height / 2) / Math.tan(vFov / 2);
  const distH = (width / 2) / Math.tan(hFov / 2);
  return Math.max(distV, distH) * padding + depth * 0.5;
}

function setCameraPreset(preset, instant = false) {
  const { size, center } = getSceneBounds();
  const isCompare = state.viewMode === 'compare';
  const target = new THREE.Vector3(center.x, center.y, center.z);
  const pos = new THREE.Vector3();

  if (preset === 'hands') {
    // Close-up framing the chest, arms, and hands of the active model
    const activeX = isCompare
      ? getCompareX(MODELS.findIndex((m) => m.id === state.activeId), MODELS.length)
      : 0;
    target.set(activeX - 0.14, 1.24, 0.24);
    pos.set(activeX - 0.05, 1.30, 1.48);
  } else if (preset === 'front') {
    const dist = computeFittedDistance(size.x, size.y, size.z, isCompare ? 1.24 : 1.56);
    pos.set(target.x, target.y + 0.04, target.z + dist);
  } else if (preset === 'back') {
    const dist = computeFittedDistance(size.x, size.y, size.z, isCompare ? 1.24 : 1.56);
    pos.set(target.x, target.y + 0.04, target.z - dist);
  } else if (preset === 'side') {
    const dist = computeFittedDistance(size.z, size.y, size.x, isCompare ? 1.5 : 1.56);
    pos.set(target.x + dist, target.y + 0.05, target.z + 0.08);
  } else {
    const projectedWidth = size.x * 0.94 + size.z * 0.4;
    const dist = computeFittedDistance(projectedWidth, size.y, size.z, isCompare ? 1.28 : 1.58);
    const dir = new THREE.Vector3(isCompare ? 0.24 : 0.36, 0.16, 1.0).normalize();
    pos.copy(target).addScaledVector(dir, dist);
  }

  controls.maxDistance = Math.max(16, pos.distanceTo(target) * 3);
  animateCameraTo(pos, target, instant);

  document.querySelectorAll('[data-camera]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.camera === preset);
  });
}

// ============================================================
// UI Rendering
// ============================================================
function renderAnimationPresets() {
  animPresetGridEl.innerHTML = '';
  ANIMATION_PRESETS.forEach((preset) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `anim-btn${state.animPreset === preset.id ? ' active' : ''}`;
    btn.innerHTML = `<span class="anim-icon" aria-hidden="true">${preset.icon}</span><span>${escapeHtml(preset.label)}</span>`;
    btn.addEventListener('click', () => {
      state.animPreset = preset.id;
      state.animTime = 0;
      if (preset.id !== 'rest' && preset.id !== 'manual') {
        state.animPlaying = true;
        playPauseBtn.textContent = '⏸ Pausar';
      }
      manualControlsEl.classList.toggle('hidden', preset.id !== 'manual');
      renderAnimationPresets();
      // Immediately update visible models
      modelCache.forEach((entry) => {
        evaluateRigAnimation(entry, state.animPreset, state.animTime, state.manualPose);
      });
    });
    animPresetGridEl.appendChild(btn);
  });
}

function renderSidebar() {
  modelListEl.innerHTML = '';

  MODELS.forEach((model, idx) => {
    const cached = modelCache.get(model.id);
    const isActive = state.activeId === model.id;
    const isChosen = state.chosenId === model.id;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `model-card${isActive ? ' active' : ''}${isChosen ? ' chosen' : ''}`;
    btn.setAttribute('role', 'option');
    btn.setAttribute('aria-selected', String(isActive));

    const texBadge = model.hasTextures
      ? '<span class="pill pill-pbr">Textura PBR</span>'
      : '<span class="pill pill-clay">Sin textura</span>';

    const chosenBadge = isChosen ? '<span class="pill pill-chosen">✓ Elegido</span>' : '';
    const rigChip = cached
      ? `${cached.stats.bones} huesos · ${cached.stats.fingersPerHand}d`
      : model.id === 'sample-pbr'
        ? '4 dedos/mano'
        : '5 dedos/mano';

    btn.innerHTML = `
      <div class="card-top">
        <div class="card-title-row">
          <span class="index-chip">${idx + 1}</span>
          <span class="card-title">${escapeHtml(model.title)}</span>
        </div>
        ${chosenBadge}
      </div>
      <div class="card-filename" title="${escapeHtml(model.filename)}">${escapeHtml(model.filename)}</div>
      <div class="card-meta">
        <span class="pill pill-neutral">${model.sizeMB.toFixed(2)} MB</span>
        <span class="pill pill-neutral">${escapeHtml(rigChip)}</span>
        ${texBadge}
      </div>
    `;

    btn.addEventListener('click', () => {
      selectActiveModel(model.id);
    });

    modelListEl.appendChild(btn);
  });

  if (state.chosenId) {
    const chosenDef = MODELS.find((m) => m.id === state.chosenId);
    if (chosenDef) {
      chosenBannerEl.classList.remove('hidden');
      chosenModelTitleEl.textContent = `${chosenDef.title} (${chosenDef.filename})`;
      downloadChosenLink.href = chosenDef.url;
      downloadChosenLink.download = chosenDef.filename;
    }
  } else {
    chosenBannerEl.classList.add('hidden');
  }
}

function updateInspector(modelDef, entry) {
  const isChosen = state.chosenId === modelDef.id;
  activeBadgeEl.textContent = isChosen ? '✓ Elegido' : 'Activo';
  activeBadgeEl.className = `pill ${isChosen ? 'pill-chosen' : 'pill-neutral'}`;

  statSizeEl.textContent = `${modelDef.sizeMB.toFixed(2)} MB`;
  statOriginalPathEl.textContent = modelDef.originalPath;
  statOriginalPathEl.title = modelDef.originalPath;

  if (entry) {
    statTrianglesEl.textContent = formatNumber(entry.stats.triangles);
    statVerticesEl.textContent = formatNumber(entry.stats.vertices);
    statTexturesEl.textContent = `${entry.stats.bones} huesos · ${
      entry.stats.textures > 0 ? `${entry.stats.textures} PBR` : 'Sólida'
    }`;
    boneCountBadgeEl.textContent = `${entry.stats.bones} huesos · ${entry.stats.fingersPerHand} dedos`;
    rowRingSliderEl.classList.toggle('hidden', !entry.rig.hasRingFinger);
  } else {
    statTrianglesEl.textContent = '…';
    statVerticesEl.textContent = '…';
    statTexturesEl.textContent = '…';
    boneCountBadgeEl.textContent = 'Rig listo';
  }

  chooseBtn.classList.toggle('is-chosen', isChosen);
  chooseBtnLabel.textContent = isChosen ? 'Modelo elegido' : 'Elegir este modelo';
  chooseBtnQuick.classList.toggle('is-chosen', isChosen);
  chooseBtnQuickLabel.textContent = isChosen ? 'Modelo elegido' : 'Elegir este modelo';
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

async function selectActiveModel(id) {
  state.activeId = id;
  if (state.viewMode === 'single') {
    await syncScene({ resetCamera: false });
  } else {
    renderSidebar();
    updateSelectionRingPosition();
    const def = MODELS.find((m) => m.id === id);
    if (def) {
      updateInspector(def, modelCache.get(id));
    }
  }
}

function setChosenModel(id) {
  state.chosenId = id;
  try {
    localStorage.setItem(STORAGE_KEY_CHOSEN, id);
  } catch {
    // ignore storage errors
  }
  const def = MODELS.find((m) => m.id === id);
  renderSidebar();
  updateSelectionRingPosition();
  if (def) {
    updateInspector(def, modelCache.get(id));
    showToast(`Elegiste: ${def.title}`);
  }
}

// ============================================================
// Export Rigged + Animated GLB
// ============================================================
function exportActiveRiggedGlb() {
  const entry = modelCache.get(state.activeId);
  const def = MODELS.find((m) => m.id === state.activeId);
  if (!entry || !def) {
    showToast('Espera a que cargue el modelo');
    return;
  }

  showToast('Exportando .glb con esqueleto y animación…');
  const exporter = new GLTFExporter();

  // Temporarily hide helper overlays during export
  const prevSkelVis = state.showSkeleton;
  entry.skeletonHelper.visible = false;
  entry.jointMarkers.setVisible(false);

  const exportGroup = new THREE.Group();
  exportGroup.name = `${def.id}_rigged`;

  // Temporarily move rootBone and skinnedMeshes into a clean export root? Better: export entry.group with helper removed temporarily
  entry.group.remove(entry.skeletonHelper);
  const clip = bakeAnimationClip(entry, state.animPreset, state.manualPose, 30);

  exporter.parse(
    entry.group,
    (result) => {
      entry.group.add(entry.skeletonHelper);
      entry.skeletonHelper.visible = prevSkelVis;
      entry.jointMarkers.setVisible(prevSkelVis);

      const blob = new Blob([result], { type: 'model/gltf-binary' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${def.id}-esqueleto-${state.animPreset}.glb`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      showToast(`Exportado: ${a.download}`);
    },
    (err) => {
      entry.group.add(entry.skeletonHelper);
      entry.skeletonHelper.visible = prevSkelVis;
      entry.jointMarkers.setVisible(prevSkelVis);
      console.error(err);
      showToast('Error al exportar el .glb');
    },
    { binary: true, animations: [clip] }
  );
}

// ============================================================
// Raycasting in Compare Mode (click model to pick)
// ============================================================
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerDownPos = { x: 0, y: 0 };

canvas.addEventListener('pointerdown', (e) => {
  pointerDownPos = { x: e.clientX, y: e.clientY };
});

canvas.addEventListener('pointerup', (e) => {
  if (state.viewMode !== 'compare') return;
  const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  if (dist > 6) return;

  const rect = canvas.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  const hits = raycaster.intersectObjects(modelsRoot.children, true);
  if (hits.length > 0) {
    const hitId = hits[0].object.userData.modelId;
    if (hitId) {
      selectActiveModel(hitId);
      const def = MODELS.find((m) => m.id === hitId);
      if (def) showToast(`Inspeccionando: ${def.title}`);
    }
  }
});

// ============================================================
// Event Listeners
// ============================================================
modeSingleBtn.addEventListener('click', () => {
  if (state.viewMode === 'single') return;
  state.viewMode = 'single';
  modeSingleBtn.classList.add('active');
  modeSingleBtn.setAttribute('aria-selected', 'true');
  modeCompareBtn.classList.remove('active');
  modeCompareBtn.setAttribute('aria-selected', 'false');
  syncScene({ resetCamera: true });
});

modeCompareBtn.addEventListener('click', () => {
  if (state.viewMode === 'compare') return;
  state.viewMode = 'compare';
  modeCompareBtn.classList.add('active');
  modeCompareBtn.setAttribute('aria-selected', 'true');
  modeSingleBtn.classList.remove('active');
  modeSingleBtn.setAttribute('aria-selected', 'false');
  if (state.autoRotate) {
    state.autoRotate = false;
    controls.autoRotate = false;
    toggleRotateBtn.classList.remove('active');
  }
  syncScene({ resetCamera: true });
});

tabAnimBtn.addEventListener('click', () => {
  tabAnimBtn.classList.add('active');
  tabAnimBtn.setAttribute('aria-selected', 'true');
  tabDetailsBtn.classList.remove('active');
  tabDetailsBtn.setAttribute('aria-selected', 'false');
  animPanelEl.classList.remove('hidden');
  detailsPanelEl.classList.add('hidden');
});

tabDetailsBtn.addEventListener('click', () => {
  tabDetailsBtn.classList.add('active');
  tabDetailsBtn.setAttribute('aria-selected', 'true');
  tabAnimBtn.classList.remove('active');
  tabAnimBtn.setAttribute('aria-selected', 'false');
  detailsPanelEl.classList.remove('hidden');
  animPanelEl.classList.add('hidden');
});

playPauseBtn.addEventListener('click', () => {
  state.animPlaying = !state.animPlaying;
  playPauseBtn.textContent = state.animPlaying ? '⏸ Pausar' : '▶ Reproducir';
});

speedRange.addEventListener('input', (e) => {
  state.animSpeed = Number(e.target.value);
  speedLabel.textContent = `${state.animSpeed.toFixed(2).replace(/0$/, '')}×`;
});

toggleSkeletonBtn.addEventListener('click', () => setSkeletonVisibility(!state.showSkeleton));
toggleSkeletonSideBtn.addEventListener('click', () => setSkeletonVisibility(!state.showSkeleton));
exportRiggedBtn.addEventListener('click', exportActiveRiggedGlb);

Object.entries(manualSliders).forEach(([key, input]) => {
  input.addEventListener('input', () => {
    state.manualPose[key] = Number(input.value);
    if (key === 'fist') {
      ['thumb', 'index', 'middle', 'ring', 'pinky'].forEach((fk) => {
        state.manualPose[fk] = state.manualPose.fist;
        manualSliders[fk].value = String(state.manualPose.fist);
      });
    }
    if (state.animPreset !== 'manual') {
      state.animPreset = 'manual';
      manualControlsEl.classList.remove('hidden');
      renderAnimationPresets();
    }
    modelCache.forEach((entry) => {
      evaluateRigAnimation(entry, 'manual', state.animTime, state.manualPose);
    });
  });
});

chooseBtn.addEventListener('click', () => setChosenModel(state.activeId));
chooseBtnQuick.addEventListener('click', () => setChosenModel(state.activeId));

focusChosenBtn.addEventListener('click', () => {
  if (!state.chosenId) return;
  selectActiveModel(state.chosenId);
});

copyPathBtn.addEventListener('click', async () => {
  const def = MODELS.find((m) => m.id === state.activeId);
  if (!def) return;
  try {
    await navigator.clipboard.writeText(def.originalPath);
    showToast('Ruta original copiada al portapapeles');
  } catch {
    showToast(def.originalPath);
  }
});

document.querySelectorAll('[data-camera]').forEach((btn) => {
  btn.addEventListener('click', () => setCameraPreset(btn.dataset.camera));
});

document.querySelectorAll('[data-shading]').forEach((btn) => {
  btn.addEventListener('click', () => applyShadingAll(btn.dataset.shading));
});

toggleRotateBtn.addEventListener('click', () => {
  state.autoRotate = !state.autoRotate;
  controls.autoRotate = state.autoRotate;
  toggleRotateBtn.classList.toggle('active', state.autoRotate);
});

toggleGridBtn.addEventListener('click', () => {
  state.showGrid = !state.showGrid;
  gridHelper.visible = state.showGrid;
  toggleGridBtn.classList.toggle('active', state.showGrid);
});

lightingSelect.addEventListener('change', (e) => {
  applyLightingPreset(e.target.value);
});

exposureRange.addEventListener('input', (e) => {
  renderer.toneMappingExposure = Number(e.target.value);
});

screenshotBtn.addEventListener('click', () => {
  renderer.render(scene, camera);
  const link = document.createElement('a');
  const activeDef = MODELS.find((m) => m.id === state.activeId);
  const slug = state.viewMode === 'compare' ? 'comparativa-3-modelos' : `${activeDef?.id || 'modelo'}-${state.animPreset}`;
  link.download = `${slug}.png`;
  link.href = renderer.domElement.toDataURL('image/png');
  link.click();
  showToast('Captura PNG guardada');
});

// Drag & Drop / local file input for extra GLBs
function addLocalGlbFile(file) {
  if (!file || !/\.(glb|gltf)$/i.test(file.name)) {
    showToast('Selecciona un archivo .glb o .gltf válido');
    return;
  }
  const url = URL.createObjectURL(file);
  const id = `custom-${Date.now()}`;
  const cleanTitle = file.name.replace(/\.(glb|gltf)$/i, '');
  const def = {
    id,
    title: cleanTitle,
    subtitle: 'Archivo local riggeado',
    filename: file.name,
    url,
    originalPath: file.name,
    sizeMB: file.size / (1024 * 1024),
    hasTextures: false,
  };
  MODELS.push(def);
  selectActiveModel(id).then(() => {
    const loaded = modelCache.get(id);
    if (loaded) {
      def.hasTextures = loaded.stats.textures > 0;
      renderSidebar();
      updateInspector(def, loaded);
    }
    showToast(`Modelo cargado con esqueleto: ${file.name}`);
  });
}

fileInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (file) addLocalGlbFile(file);
  fileInput.value = '';
});

let dragDepth = 0;
window.addEventListener('dragenter', (e) => {
  e.preventDefault();
  dragDepth += 1;
  dropOverlay.classList.remove('hidden');
});
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('dragleave', () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) dropOverlay.classList.add('hidden');
});
window.addEventListener('drop', (e) => {
  e.preventDefault();
  dragDepth = 0;
  dropOverlay.classList.add('hidden');
  const file = e.dataTransfer?.files?.[0];
  if (file) addLocalGlbFile(file);
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target?.tagName)) return;
  const num = Number(e.key);
  if (num >= 1 && num <= MODELS.length) {
    selectActiveModel(MODELS[num - 1].id);
    return;
  }
  if (e.code === 'Space') {
    e.preventDefault();
    playPauseBtn.click();
  } else if (e.key === 'ArrowRight') {
    const idx = MODELS.findIndex((m) => m.id === state.activeId);
    selectActiveModel(MODELS[(idx + 1) % MODELS.length].id);
  } else if (e.key === 'ArrowLeft') {
    const idx = MODELS.findIndex((m) => m.id === state.activeId);
    selectActiveModel(MODELS[(idx - 1 + MODELS.length) % MODELS.length].id);
  } else if (e.key.toLowerCase() === 'b') {
    setSkeletonVisibility(!state.showSkeleton);
  } else if (e.key.toLowerCase() === 'r') {
    toggleRotateBtn.click();
  } else if (e.key.toLowerCase() === 'g') {
    toggleGridBtn.click();
  } else if (e.key.toLowerCase() === 'w') {
    applyShadingAll(state.shading === 'wireframe' ? 'original' : 'wireframe');
  } else if (e.key.toLowerCase() === 's') {
    screenshotBtn.click();
  }
});

// ============================================================
// Resize & Render Loop
// ============================================================
function resizeRenderer() {
  const width = stageContainer.clientWidth;
  const height = stageContainer.clientHeight;
  if (width === 0 || height === 0) return;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}

const resizeObserver = new ResizeObserver(resizeRenderer);
resizeObserver.observe(stageContainer);
resizeRenderer();

let lastFrameTime = performance.now();

function renderLoop(now) {
  requestAnimationFrame(renderLoop);

  const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
  lastFrameTime = now;

  if (state.animPlaying && state.animPreset !== 'rest' && state.animPreset !== 'manual') {
    state.animTime += dt * state.animSpeed;
    if (state.viewMode === 'single') {
      const entry = modelCache.get(state.activeId);
      if (entry) evaluateRigAnimation(entry, state.animPreset, state.animTime, state.manualPose);
    } else {
      modelCache.forEach((entry) => {
        evaluateRigAnimation(entry, state.animPreset, state.animTime, state.manualPose);
      });
    }
  }

  if (cameraAnim.active) {
    const t = Math.min(1, (now - cameraAnim.startTime) / cameraAnim.duration);
    const ease = 1 - Math.pow(1 - t, 3);
    camera.position.lerpVectors(cameraAnim.startPos, cameraAnim.endPos, ease);
    controls.target.lerpVectors(cameraAnim.startTarget, cameraAnim.endTarget, ease);
    if (t >= 1) cameraAnim.active = false;
  }

  controls.update();
  renderer.render(scene, camera);
}

// ============================================================
// Init
// ============================================================
applyLightingPreset('studio');
renderAnimationPresets();
renderSidebar();
syncScene({ resetCamera: true });
requestAnimationFrame(renderLoop);
