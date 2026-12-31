import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// الملفات راهي مباشرة في الجذر (Root) تاع المستودع (مش داخل models/)
const MODEL_PATHS = {
  doblo: './doblo.glb',
  mercedes: './gclass.glb', // ملف المرسيدس اللي تسمّى gclass.glb بالغلط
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

document.getElementById('btn-to-garage').onclick = () => {
  sound.initAudio();
  document.getElementById('welcome-screen').classList.add('hidden');
  document.getElementById('garage-screen').classList.remove('hidden');
};

document.getElementById('btn-start-game').onclick = () => {
  sound.initAudio();
  document.getElementById('garage-screen').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  document.getElementById('car-name-hud').textContent = selectedCar.name;
  startGame();
};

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

  gltfLoader.load(
    path,
    (gltf) => {
      modelCache.set(path, gltf.scene);
      onReady(normalizeModel(gltf.scene, spec));
    },
    undefined,
    () => {
      modelCache.set(path, 'FAILED');
      onReady(buildFallbackCar(spec));
    }
  );
}

function createRoadTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1e2229';
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(18, 0, 10, 512);
  ctx.fillRect(484, 0, 10, 512);
  [136, 256, 376].forEach(x => {
    ctx.fillRect(x - 4, 40, 8, 160);
    ctx.fillRect(x - 4, 300, 8, 160);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 45);
  return tex;
}

function startGame() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1e293b);
  scene.fog = new THREE.FogExp2(0x283548, 0.0045);

  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 600);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  document.body.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xffedd5, 0x1e293b, 1.35));
  const sunLight = new THREE.DirectionalLight(0xfb923c, 2.2);
  sunLight.position.set(-40, 55, -80);
  scene.add(sunLight);

  const roadTex = createRoadTexture();
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 1200),
    new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.55, metalness: 0.15 })
  );
  road.rotation.x = -Math.PI / 2;
  scene.add(road);

  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 1200),
    new THREE.MeshStandardMaterial({ color: 0x0c4a6e, roughness: 0.2, metalness: 0.8 })
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(-208, -0.4, 0);
  scene.add(sea);

  const propsGroup = new THREE.Group();
  const bMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });
  for (let i = 0; i < 40; i++) {
    const z = -i * 28;
    const h = 10 + (i % 4) * 5;
    const b = new THREE.Mesh(new THREE.BoxGeometry(14, h, 18), bMat);
    b.position.set(18, h / 2, z);
    propsGroup.add(b);
  }
  scene.add(propsGroup);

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
    el.addEventListener('touchstart', e => { e.preventDefault(); input[key] = true; el.classList.add('active'); });
    el.addEventListener('touchend', e => { e.preventDefault(); input[key] = false; el.classList.remove('active'); });
  };
  bindBtn('btn-left', 'left');
  bindBtn('btn-right', 'right');
  bindBtn('btn-gas', 'gas');
  bindBtn('btn-brake', 'brake');

  document.getElementById('btn-horn').addEventListener('touchstart', e => {
    e.preventDefault();
    sound.playHorn();
    const blocker = traffic.find(t => Math.abs(t.mesh.position.x - playerHolder.position.x) < 2.2 && t.mesh.position.z < 0 && t.mesh.position.z > -38);
    if (blocker) sound.speak('واش راك حاب وسمك؟ راك حاب نهبط نثقبك؟');
  });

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

    document.getElementById('speed-display').textContent = Math.round(speed);
    sound.updateEngine(speed / selectedCar.maxSpeed);
    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
}
