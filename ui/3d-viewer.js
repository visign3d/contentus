import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createArchitecturalMaterials } from '/3d-viewer/materials.js';
import { ELEMENT_CATALOG, getDefaultParams } from '/3d-viewer/generators.js';
import { createThreeGamepadController } from '/3d-viewer/gamepad3d.js';

const root = document.getElementById('viewerRoot');
const statusEl = document.getElementById('viewerStatus');
const dimsEl = document.getElementById('viewerDims');
const btnReset = document.getElementById('btnResetView');
const btnOrbit = document.getElementById('btnAutoRotate');
const btnWire = document.getElementById('btnWireframe');
const btnTex = document.getElementById('btnTextured');
const btnToggleParams = document.getElementById('btnToggleParams');
const btnResetParams = document.getElementById('btnResetParams');
const paramsPanel = document.getElementById('paramsPanel');
const paramsBody = document.getElementById('paramsBody');
const gamepadChip = document.getElementById('viewerGamepadChip');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
root.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf4f1ea);

const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 220);
camera.position.set(5.2, 3.8, 6.2);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.autoRotate = true;
controls.autoRotateSpeed = 1.0;

// Bright Swiss editorial daylight studio lighting (matching Creator 3D Studio)
scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d2c6, 1.25));

const keyLight = new THREE.DirectionalLight(0xfffaf0, 2.1);
keyLight.position.set(12, 18, 14);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 80;
const sBound = 24;
keyLight.shadow.camera.left = -sBound;
keyLight.shadow.camera.right = sBound;
keyLight.shadow.camera.top = sBound;
keyLight.shadow.camera.bottom = -sBound;
keyLight.shadow.bias = -0.0004;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xe6eefc, 0.9);
fillLight.position.set(-12, 9, -10);
scene.add(fillLight);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(80, 80),
  new THREE.ShadowMaterial({ opacity: 0.16 })
);
ground.rotation.x = -Math.PI * 0.5;
ground.receiveShadow = true;
scene.add(ground);

const grid = new THREE.GridHelper(32, 32, 0xb8b2a6, 0xdad4c8);
grid.position.y = 0.001;
scene.add(grid);

let currentModel = null;
let homeTarget = new THREE.Vector3(0, 1.5, 0);
let homeCamPos = new THREE.Vector3(5.2, 3.8, 6.2);
let wireframe = false;
let textured = true;
let materials = createArchitecturalMaterials({ textured: true });
let activeElementId = '';
let activeParams = {};
let initialParams = {};

function resize() {
  const w = Math.max(1, root.clientWidth);
  const h = Math.max(1, root.clientHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
new ResizeObserver(resize).observe(root);
resize();

function disposeObject(obj) {
  if (!obj) return;
  obj.traverse((o) => {
    if (o.isMesh && o.geometry) o.geometry.dispose();
  });
}

function applyWireframe() {
  if (!currentModel) return;
  currentModel.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (m && 'wireframe' in m) m.wireframe = wireframe;
    }
  });
}

function frameObject(obj, { updateCamera = true } = {}) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  obj.position.x -= center.x;
  obj.position.z -= center.z;
  obj.position.y -= box.min.y;

  const box2 = new THREE.Box3().setFromObject(obj);
  box2.getCenter(center);
  box2.getSize(size);

  dimsEl.innerHTML = `<b>${size.x.toFixed(2)} × ${size.y.toFixed(2)} × ${size.z.toFixed(2)} m</b>`;

  if (updateCamera) {
    const radius = Math.max(1.0, size.length() * 0.56);
    homeTarget.copy(center);
    homeCamPos.set(center.x + radius * 1.25, center.y + radius * 0.72, center.z + radius * 1.45);
    controls.target.copy(homeTarget);
    camera.position.copy(homeCamPos);
    controls.update();
  }
}

function rebuildProcedural({ refit = false } = {}) {
  const entry = ELEMENT_CATALOG[activeElementId];
  if (!entry) return;
  if (currentModel) {
    scene.remove(currentModel);
    disposeObject(currentModel);
  }
  currentModel = entry.build(activeParams, materials);
  scene.add(currentModel);
  applyWireframe();
  frameObject(currentModel, { updateCamera: refit });
  statusEl.hidden = true;
}

function renderParamSliders() {
  const entry = ELEMENT_CATALOG[activeElementId];
  if (!entry || !paramsBody) return;
  paramsBody.innerHTML = '';
  for (const field of entry.schema) {
    const val = activeParams[field.key] ?? field.default;
    const row = document.createElement('div');
    row.className = 'param-row';
    const decimals = field.step >= 1 ? 0 : field.step >= 0.1 ? 1 : field.step >= 0.01 ? 2 : 3;
    const fmt = (v) =>
      Array.isArray(field.options)
        ? (field.options[Math.round(Number(v))] ?? String(v))
        : `${Number(v).toFixed(decimals)}${field.unit ? ' ' + field.unit : ''}`;
    row.innerHTML = `<div class="param-head"><span>${field.label}</span><output>${fmt(val)}</output></div><input type="range" min="${field.min}" max="${field.max}" step="${field.step}" value="${val}">`;
    const input = row.querySelector('input');
    const out = row.querySelector('output');
    input.addEventListener('input', () => {
      const next = Number(input.value);
      activeParams[field.key] = next;
      out.textContent = fmt(next);
      rebuildProcedural({ refit: false });
    });
    paramsBody.appendChild(row);
  }
}

btnReset.addEventListener('click', () => {
  controls.target.copy(homeTarget);
  camera.position.copy(homeCamPos);
  controls.update();
});

btnOrbit.addEventListener('click', () => {
  controls.autoRotate = !controls.autoRotate;
  btnOrbit.setAttribute('aria-pressed', String(controls.autoRotate));
});

btnWire.addEventListener('click', () => {
  wireframe = !wireframe;
  btnWire.setAttribute('aria-pressed', String(wireframe));
  applyWireframe();
});

btnTex?.addEventListener('click', () => {
  textured = !textured;
  btnTex.setAttribute('aria-pressed', String(textured));
  materials = createArchitecturalMaterials({ textured });
  rebuildProcedural({ refit: false });
});

btnToggleParams?.addEventListener('click', () => {
  const open = paramsPanel.hidden;
  paramsPanel.hidden = !open;
  btnToggleParams.setAttribute('aria-pressed', String(open));
});

btnResetParams?.addEventListener('click', () => {
  activeParams = { ...initialParams };
  renderParamSliders();
  rebuildProcedural({ refit: true });
});

// Notify parent player when user interacts with the 3D scene or parameter controls
let interactionEndTimer = null;
function notifyParentInteraction(state) {
  if (window.parent === window) return;
  try {
    window.parent.postMessage({ type: 'contentus-3d-interaction', state }, '*');
  } catch {}
}
function markInteractionPulse(endDelayMs = 250) {
  clearTimeout(interactionEndTimer);
  notifyParentInteraction('active');
  interactionEndTimer = setTimeout(() => notifyParentInteraction('ended'), endDelayMs);
}
controls.addEventListener('start', () => {
  clearTimeout(interactionEndTimer);
  notifyParentInteraction('active');
});
controls.addEventListener('end', () => {
  clearTimeout(interactionEndTimer);
  notifyParentInteraction('ended');
});
renderer.domElement.addEventListener('wheel', () => markInteractionPulse(350), { passive: true });
paramsPanel?.addEventListener('pointerdown', () => {
  clearTimeout(interactionEndTimer);
  notifyParentInteraction('active');
});
paramsPanel?.addEventListener('input', () => markInteractionPulse(350));
paramsPanel?.addEventListener('change', () => {
  clearTimeout(interactionEndTimer);
  notifyParentInteraction('ended');
});
for (const btn of [btnReset, btnOrbit, btnWire, btnTex, btnToggleParams, btnResetParams].filter(Boolean)) {
  btn.addEventListener('click', () => markInteractionPulse(250));
}

function safeModelUrl(raw) {
  if (!raw) return '';
  try {
    const u = new URL(raw, window.location.href);
    return ['http:', 'https:'].includes(u.protocol) ? u.href : '';
  } catch {
    return '';
  }
}

// Parse URL params: prefer procedural Three.js engine when ?element= matches catalog
const qs = new URLSearchParams(window.location.search);
const elParam = (qs.get('element') || '').trim();
const srcUrl = safeModelUrl(qs.get('src') || '');
let parsedParams = {};
try {
  if (qs.get('params')) parsedParams = JSON.parse(qs.get('params'));
} catch {}

if (elParam && ELEMENT_CATALOG[elParam]) {
  activeElementId = elParam;
  activeParams = { ...getDefaultParams(elParam), ...(parsedParams || {}) };
  initialParams = { ...activeParams };
  btnTex.hidden = false;
  btnToggleParams.hidden = false;
  // Open parameters panel automatically on wide viewports
  if (window.innerWidth >= 680) {
    paramsPanel.hidden = false;
    btnToggleParams.setAttribute('aria-pressed', 'true');
  }
  renderParamSliders();
  rebuildProcedural({ refit: true });
} else if (srcUrl) {
  const loader = new GLTFLoader();
  loader.load(
    srcUrl,
    (gltf) => {
      currentModel = gltf.scene || gltf.scenes?.[0];
      if (!currentModel) {
        statusEl.textContent = 'Model file contained no 3D scene.';
        statusEl.classList.add('err');
        return;
      }
      currentModel.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      scene.add(currentModel);
      frameObject(currentModel, { updateCamera: true });
      statusEl.hidden = true;
    },
    undefined,
    (err) => {
      statusEl.textContent = `Unable to load 3D model (${err?.message || 'network or format error'}).`;
      statusEl.classList.add('err');
    }
  );
} else {
  statusEl.textContent = 'No 3D procedural element or GLB URL provided.';
}

function isViewerGamepadActive() {
  if (document.hidden) return false;
  if (window.self === window.top) return true;
  try {
    const fe = window.frameElement;
    const parentDoc = window.parent?.document;
    if (parentDoc) {
      const fsEl = parentDoc.fullscreenElement;
      const widget = fe?.closest?.('[data-widget]');
      if (fsEl && fsEl !== widget && !fsEl.contains(fe)) return false;
      const enteredWidget = parentDoc.querySelector?.('[data-widget].creator-gp-entered');
      if (enteredWidget && enteredWidget !== widget) return false;
      const activeEl = parentDoc.activeElement;
      if (activeEl?.tagName === 'IFRAME' && activeEl !== fe) return false;
      if (widget) {
        const isFs = fsEl === widget || Boolean(fsEl && fsEl.contains(fe));
        const isEntered = widget.classList.contains('creator-gp-entered');
        const isFocusedFrame = activeEl === fe;
        return Boolean(isFs || isEntered || isFocusedFrame);
      }
      if (fe?.classList.contains('tid-map-iframe')) return activeEl === fe;
      if (fe?.id === 'infographicModalFrame') {
        const modal = parentDoc.getElementById('infographicModal');
        return Boolean(modal && !modal.classList.contains('hidden'));
      }
    }
    if (fe?.classList.contains('tid-map-iframe') && !document.hasFocus()) return false;
  } catch {
    if (!document.hasFocus()) return false;
  }
  return true;
}

const gamepad = createThreeGamepadController({
  THREE,
  camera,
  controls,
  getSliders: () => (paramsBody ? [...paramsBody.querySelectorAll('input[type="range"]')] : []),
  isActive: isViewerGamepadActive,
  onToggleWireframe: () => btnWire.click(),
  onTogglePbr: () => { if (!btnTex.hidden) btnTex.click(); },
  onToggleParams: () => { if (!btnToggleParams.hidden) btnToggleParams.click(); },
  onOpenParams: () => {
    if (!btnToggleParams.hidden && paramsPanel.hidden) {
      paramsPanel.hidden = false;
      btnToggleParams.setAttribute('aria-pressed', 'true');
    }
  },
  onToggleAutoRotate: () => btnOrbit.click(),
  onAutoRotateInterrupted: () => btnOrbit.setAttribute('aria-pressed', 'false'),
  onResetView: () => btnReset.click(),
  onResetParams: () => { if (activeElementId) btnResetParams?.click(); },
  onConnectionChange: (connected, label) => {
    if (!gamepadChip) return;
    gamepadChip.hidden = !connected;
    if (connected) {
      const shortName = /xbox/i.test(label) ? 'Xbox' : 'Controller';
      gamepadChip.innerHTML = `<b>🎮 ${shortName}</b> · LS Orbit · RS Pan · LT/RT Zoom · D-Pad Params · X Wire · Y PBR · LB Params · RB Orbit · R3 Reset`;
    }
  },
});

let lastFrameMs = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameMs) / 1000));
  lastFrameMs = now;
  gamepad.update(now);
  controls.update();
  if (currentModel?.userData?.updateAnimation) {
    currentModel.userData.updateAnimation(now * 0.001, dt);
  }
  if (currentModel?.userData?.updateCameraVisibility) {
    currentModel.userData.updateCameraVisibility(camera);
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);
