import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// الملفات راهي مباشرة في الجذر (Root) تاع المستودع
const MODEL_PATHS = {
  doblo: './doblo.glb',
  mercedes: './gclass.glb',
  arona: './gtd.glb',
  bmw: './bmw.glb'
};

const CARS = [
  { id: 'doblo', name: 'Fiat Doblò (الجزائر)', tag: '1.6 HDi • نفعية وعائلية', maxSpeed: 175, accel: 34, handling: 0.85, roll: 0.09, color: 0xf8fafc, height: 1.85, width: 1.88, length: 4.4, type: 'van' },
  { id: 'mercedes', name: 'Mercedes (gclass.glb)', tag: 'فخامة وسرعة فائقة', maxSpeed: 250, accel: 60, handling: 1.14, roll: 0.035, color: 0x94a3b8, height: 1.48, width: 1.85, length: 4.68, type: 'sedan' },
  { id: 'arona', name: 'SEAT / GTD (gtd.glb)', tag: 'ثبات واستجابة سريعة', maxSpeed: 225, accel: 50, handling: 1.08, roll: 0.045, color: 0x2563eb, height: 1.52, width: 1.80, length: 4.25, type: 'hatch' },
  { id: 'bmw', name: 'BMW (bmw.glb)', tag: 'دفع خلفي • سرعة عالية', maxSpeed: 250, accel: 62, handling: 1.18, roll: 0.03, color: 0x1e3a8a, height: 1.43, width: 1.82, length: 4.65, type: 'sedan' }
];

let selectedCar = CARS[0];
const gltfLoader = new GLTFLoader();
const modelCache = new Map();

class SoundManager {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.lastSpeechTime = 0;
    this.bubbleTimer = null;
    this.arabicVoice = null;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = () => this.loadVoice();
      this.loadVoice();
    }
  }
  loadVoice() {
    const voices = window.speechSynthesis.getVoices();
    this.arabicVoice = voices.find(v => v.lang && v.lang.toLowerCase().includes('ar')) || null;
  }
  initAudio() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();
    this.engineOsc = this.ctx.createOscillator();
    this.engineGain = this.ctx.createGain();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;
    this.engineGain.gain.value = 0.04;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;
    this.engineOsc.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.ctx.destination);
    this.engineOsc.start();
  }
  updateEngine(speedRatio) {
    if (!this.ctx || !this.engineOsc) return;
    this.engineOsc.frequency.setTargetAtTime(50 + speedRatio * 140, this.ctx.currentTime, 0.08);
    this.engineGain.gain.setTargetAtTime(0.03 + speedRatio * 0.06, this.ctx.currentTime, 0.08);
  }
  playBrakeSound() {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(950, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(320, this.ctx.currentTime + 0.25);
    gain.gain.setValueAtTime(0.06, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.25);
    osc.connect(gain); gain.connect(this.ctx.destination);
    osc.start(); osc.stop(this.ctx.currentTime + 0.25);
  }
  playCrashSound() {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(140, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(35, this.ctx.currentTime + 0.35);
    gain.gain.setValueAtTime(0.22, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.35);
    osc.connect(gain); gain.connect(this.ctx.destination);
    osc.start(); osc.stop(this.ctx.currentTime + 0.35);
  }
  playHorn() {
    if (!this.ctx) return;
    [420, 520].forEach(freq => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.35);
      osc.connect(gain); gain.connect(this.ctx.destination);
      osc.start(); osc.stop(this.ctx.currentTime + 0.35);
    });
  }
  speak(text) {
    const bubble = document.getElementById('voice-bubble');
    if (bubble) {
      bubble.textContent = text;
      bubble.classList.add('show');
      clearTimeout(this.bubbleTimer);
      this.bubbleTimer = setTimeout(() => bubble.classList.remove('show'), 2800);
    }

    const now = Date.now();
    if (now - this.lastSpeechTime < 2200) return;
    this.lastSpeechTime = now;

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      if (this.arabicVoice) utter.voice = this.arabicVoice;
      utter.lang = 'ar-DZ';
      utter.rate = 1.02;
      utter.pitch = 0.95;
      window.speechSynthesis.speak(utter);
    }
  }
}

const sound = new SoundManager();

const carsListEl = document.getElementById('cars-list');
if (carsListEl) {
  CARS.forEach((car, idx) => {
    const card = document.createElement('div');
    card.className = 'car-card' + (idx === 0 ? ' selected' : '');
    card.innerHTML = `
      <div class="car-title">${car.name}</div>
      <span class="car-tag">${car.tag}</span>
      <div style="font-size:11px;color:#cbd5e1;">السرعة: ${car.maxSpeed} كم/سا</div>
      <div class="stat-bar"><div class="stat-fill" style="width:${(car.maxSpeed / 260) * 100}%"></div></div>
    `;
    card.onclick = () => {
      document.querySelectorAll('.car-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      selectedCar = car;
    };
    carsListEl.appendChild(card);
  });
}

const btnToGarage = document.getElementById('btn-to-garage');
if (btnToGarage) {
  btnToGarage.onclick = () => {
    sound.initAudio();
    document.getElementById('welcome-screen')?.classList.add('hidden');
    document.getElementById('garage-screen')?.classList.remove('hidden');
  };
}

const btnStartGame = document.getElementById('btn-start-game');
if (btnStartGame) {
  btnStartGame.onclick = () => {
    sound.initAudio();
    document.getElementById('garage-screen')?.classList.add('hidden');
    document.getElementById('hud')?.classList.remove('hidden');
    const nameHud = document.getElementById('car-name-hud');
    if (nameHud) nameHud.textContent = selectedCar.name;
    startGame();
  };
}

function setStatus(msg) {
  let el = document.getElementById('model-status');
  if (!el) {
    el = document.createElement('div');
    el.id = 'model-status';
    el.style.cssText = 'position:fixed;top:118px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,0.8);color:#facc15;padding:6px 12px;border-radius:10px;font-size:12px;z-index:30;';
    document.body.appendChild(el);
  }
  el.textContent = msg;
}

function buildFallbackCar(spec) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: spec.color, metalness: 0.6, roughness: 0.3 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(spec.width, spec.height * 0.6, spec.length), bodyMat);
  body.position.y = spec.height * 0.45;
  group.add(body);
  return group;
}

function normalizeModel(template, spec) {
  const model = template.clone(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  box.getSize(size);
  if (size.z > 0) {
    model.scale.setScalar(spec.length / size.z);
  }
  const scaledBox = new THREE.Box3().setFromObject(model);
  model.position.y -= scaledBox.min.y;
  model.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = false;
      child.receiveShadow = false;
    }
  });
  return model;
}

function loadCarModel(spec, onReady) {
  const path = MODEL_PATHS[spec.id];
  if (!path) return onReady(buildFallbackCar(spec));

  if (modelCache.has(path)) {
    const cached = modelCache.get(path);
    if (cached === 'FAILED') return onReady(buildFallbackCar(spec));
    return onReady(normalizeModel(cached, spec));
  }

  setStatus(`جاري تحميل ${path}...`);
  gltfLoader.load(
    path,
    (gltf) => {
      modelCache.set(path, gltf.scene);
      setStatus(`تم تحميل ${path}`);
      onReady(normalizeModel(gltf.scene, spec));
    },
    undefined,
    (err) => {
      console.error('GLTF load error:', path, err);
      modelCache.set(path, 'FAILED');
      setStatus(`تعذر تحميل ${path}`);
      onReady(buildFallbackCar(spec));
    }
  );
}

function createRoadTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#2a303a');
  grad.addColorStop(0.5, '#1b1f26');
  grad.addColorStop(1, '#2a303a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = '#facc15';
  ctx.fillRect(14, 0, 8, 512);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(490, 0, 10, 512);

  [136, 256, 376].forEach(x => {
    ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
    ctx.fillRect(x - 4, 30, 8, 150);
    ctx.fillRect(x - 4, 290, 8, 150);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 50);
  return tex;
}

function createBuildingTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#e8e2d5';
  ctx.fillRect(0, 0, 256, 512);

  for (let y = 24; y < 480; y += 56) {
    for (let x = 20; x < 232; x += 54) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(x, y, 32, 34);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x, y + 34, 32, 5);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createAlgiersLandmarks(scene) {
  const landmarks = new THREE.Group();

  // 1. مقام الشهيد (ألوان حجرية فاتحة مع لمسة إضاءة دافئة)
  const maqam = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xebe6dc, roughness: 0.72, metalness: 0.05 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x78350f, emissiveIntensity: 0.35, roughness: 0.5 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(34, 10, 34), stoneMat);
  base.position.y = 5;
  maqam.add(base);

  [-8.5, 0, 8.5].forEach((xOffset) => {
    const legA = new THREE.Mesh(new THREE.BoxGeometry(3.2, 46, 3.6), stoneMat);
    legA.position.set(xOffset - 2.6, 31, 0);
    legA.rotation.z = 0.08;
    const legB = new THREE.Mesh(new THREE.BoxGeometry(3.2, 46, 3.6), stoneMat);
    legB.position.set(xOffset + 2.6, 31, 0);
    legB.rotation.z = -0.08;
    const flame = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 12), accentMat);
    flame.position.set(xOffset, 56, 0);
    maqam.add(legA, legB, flame);
  });
  maqam.position.set(84, 16, -320);
  landmarks.add(maqam);

  // 2. الجامع الكبير (أبيض كريمي + قبة فاتحة + لمسة فيروزية + منارة عالية)
  const mosque = new THREE.Group();
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.62, metalness: 0.08 });
  const domeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, metalness: 0.25 });
  const turquoiseMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35, metalness: 0.4 });

  const hall = new THREE.Mesh(new THREE.BoxGeometry(56, 16, 42), creamMat);
  hall.position.y = 8;

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(15, 22, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    domeMat
  );
  dome.position.y = 16;

  const trim = new THREE.Mesh(new THREE.BoxGeometry(57, 2.2, 43), turquoiseMat);
  trim.position.y = 15.5;

  const minaret = new THREE.Mesh(new THREE.BoxGeometry(8, 86, 8), creamMat);
  minaret.position.set(-34, 43, 8);

  const minaretCap = new THREE.Mesh(new THREE.BoxGeometry(9.5, 4, 9.5), turquoiseMat);
  minaretCap.position.set(-34, 86, 8);

  mosque.add(hall, dome, trim, minaret, minaretCap);
  mosque.position.set(66, 0, -560);
  landmarks.add(mosque);

  scene.add(landmarks);
  return landmarks;
}

function startGame() {
  const scene = new THREE.Scene();
  // سماء غروب/نهار دافئة وواضحة بدل الرمادي الداكن
  scene.background = new THREE.Color(0x38bdf8);
  scene.fog = new THREE.FogExp2(0x7dd3fc, 0.0026);

  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 900);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  document.body.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xfff7ed, 0x0369a1, 1.4));
  const sunLight = new THREE.DirectionalLight(0xfdba74, 2.1);
  sunLight.position.set(-50, 65, -90);
  scene.add(sunLight);

  const roadTex = createRoadTexture();
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 1400),
    new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.55, metalness: 0.15 })
  );
  road.rotation.x = -Math.PI / 2;
  scene.add(road);

  // بحر أزرق واضح مش أسود
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(600, 1400),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.25, metalness: 0.55 })
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(-308, -0.4, 0);
  scene.add(sea);

  const propsGroup = new THREE.Group();
  const bMat = new THREE.MeshStandardMaterial({ map: createBuildingTexture(), roughness: 0.72 });
  for (let i = 0; i < 40; i++) {
    const z = -i * 28;
    const h = 12 + (i % 4) * 6;
    const b = new THREE.Mesh(new THREE.BoxGeometry(16, h, 20), bMat);
    b.position.set(20, h / 2, z);
    propsGroup.add(b);
  }
  scene.add(propsGroup);

  const landmarks = createAlgiersLandmarks(scene);

  const playerHolder = new THREE.Group();
  playerHolder.position.set(1.8, 0, 0);
  scene.add(playerHolder);

  let currentCarMesh = buildFallbackCar(selectedCar);
  playerHolder.add(currentCarMesh);
  loadCarModel(selectedCar, (loaded) => {
    playerHolder.remove(currentCarMesh);
    currentCarMesh = loaded;
    playerHolder.add(currentCarMesh);
  });

  const traffic = [];
  const lanes = [-5.5, -1.8, 1.8, 5.5];
  const trafficPool = [CARS[0], CARS[1], CARS[2], CARS[3]];
  for (let i = 0; i < 8; i++) {
    const spec = trafficPool[i % trafficPool.length];
    const holder = new THREE.Group();
    holder.position.set(lanes[i % 4], 0, -45 - i * 52);
    const fallback = buildFallbackCar(spec);
    holder.add(fallback);
    scene.add(holder);

    const item = { mesh: holder, speed: 55 + (i % 3) * 18, warned: false };
    traffic.push(item);

    loadCarModel(spec, (loaded) => {
      holder.remove(fallback);
      holder.add(loaded);
    });
  }

  const input = { left: false, right: false, gas: false, brake: false };
  const bindBtn = (id, key) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('touchstart', e => { e.preventDefault(); input[key] = true; el.classList.add('active'); });
    el.addEventListener('touchend', e => { e.preventDefault(); input[key] = false; el.classList.remove('active'); });
  };
  bindBtn('btn-left', 'left');
  bindBtn('btn-right', 'right');
  bindBtn('btn-gas', 'gas');
  bindBtn('btn-brake', 'brake');

  window.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft' || e.key === 'a') input.left = true;
    if (e.key === 'ArrowRight' || e.key === 'd') input.right = true;
    if (e.key === 'ArrowUp' || e.key === 'w') input.gas = true;
    if (e.key === 'ArrowDown' || e.key === 's') input.brake = true;
    if (e.key === 'h') sound.playHorn();
  });
  window.addEventListener('keyup', e => {
    if (e.key === 'ArrowLeft' || e.key === 'a') input.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd') input.right = false;
    if (e.key === 'ArrowUp' || e.key === 'w') input.gas = false;
    if (e.key === 'ArrowDown' || e.key === 's') input.brake = false;
  });

  const hornBtn = document.getElementById('btn-horn');
  if (hornBtn) {
    hornBtn.addEventListener('touchstart', e => {
      e.preventDefault();
      sound.playHorn();
      const blocker = traffic.find(t => Math.abs(t.mesh.position.x - playerHolder.position.x) < 2.2 && t.mesh.position.z < 0 && t.mesh.position.z > -38);
      if (blocker) sound.speak('واش راك حاب وسمك؟ راك حاب نهبط نثقبك؟');
    });
  }

  let speed = 40;
  let targetX = 1.8;
  let prevTime = performance.now();

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - prevTime) / 1000, 0.05);
    prevTime = now;

    if (input.gas) speed = Math.min(selectedCar.maxSpeed, speed + selectedCar.accel * dt);
    else if (input.brake) {
      if (speed > 60) sound.playBrakeSound();
      speed = Math.max(0, speed - 95 * dt);
    } else speed = Math.max(25, speed - 18 * dt);

    const steerSpeed = 8.5 * selectedCar.handling;
    if (input.left) targetX = Math.max(-6.4, targetX - steerSpeed * dt);
    if (input.right) targetX = Math.min(6.4, targetX + steerSpeed * dt);

    const dx = targetX - playerHolder.position.x;
    playerHolder.position.x += dx * 10 * dt;
    playerHolder.rotation.z = -dx * selectedCar.roll * 4;
    playerHolder.rotation.y = -dx * 0.06;

    const worldSpeed = speed * 0.38;
    roadTex.offset.y -= worldSpeed * dt * 0.038;

    propsGroup.children.forEach(obj => {
      obj.position.z += worldSpeed * dt;
      if (obj.position.z > 30) obj.position.z -= 40 * 28;
    });

    landmarks.position.z += worldSpeed * 0.22 * dt;
    if (landmarks.position.z > 240) landmarks.position.z = -580;

    traffic.forEach(t => {
      t.mesh.position.z += (worldSpeed - t.speed * 0.38) * dt;
      if (t.mesh.position.z > 25) {
        t.mesh.position.z = -380 - Math.random() * 80;
        t.mesh.position.x = lanes[Math.floor(Math.random() * lanes.length)];
        t.warned = false;
      }
      const distZ = playerHolder.position.z - t.mesh.position.z;
      const distX = Math.abs(playerHolder.position.x - t.mesh.position.x);
      if (!t.warned && speed > 95 && distX < 1.9 && distZ > 8 && distZ < 26) {
        t.warned = true;
        sound.speak('ودنا يا وسمك!');
      }
      if (distX < 1.65 && Math.abs(distZ) < 3.8) {
        sound.playCrashSound();
        speed = Math.max(20, speed * 0.45);
        t.mesh.position.z -= 12;
      }
    });

    camera.position.set(playerHolder.position.x * 0.65, selectedCar.height + 1.55, 6.2 + (speed / 250) * 1.4);
    camera.lookAt(playerHolder.position.x * 0.8, 1.1, -18);

    const spdEl = document.getElementById('speed-display');
    if (spdEl) spdEl.textContent = Math.round(speed);
    sound.updateEngine(speed / selectedCar.maxSpeed);
    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
}
