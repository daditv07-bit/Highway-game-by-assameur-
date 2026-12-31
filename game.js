import * as THREE from 'three';

// --- 1. بيانات السيارات الـ 6 (بما فيها الدوبلو الجزائري) ---
const CARS = [
  { id: 'doblo', name: 'Fiat Doblò (الجزائر)', tag: '1.6 HDi • نفعية وعائلية', maxSpeed: 175, accel: 34, handling: 0.85, roll: 0.09, color: 0xf8fafc, height: 1.85, width: 1.88, length: 4.4, type: 'van' },
  { id: 'gclass', name: 'Mercedes G-Class G63', tag: 'V8 Biturbo • وحش الطريق', maxSpeed: 235, accel: 58, handling: 0.82, roll: 0.08, color: 0x111827, height: 1.96, width: 1.98, length: 4.7, type: 'suv' },
  { id: 'leon', name: 'SEAT Leon FR (آخر طراز)', tag: '2.0 TDI • ثبات رياضي', maxSpeed: 230, accel: 52, handling: 1.15, roll: 0.03, color: 0xdc2626, height: 1.44, width: 1.80, length: 4.35, type: 'hatch' },
  { id: 'arona', name: 'SEAT Arona FR', tag: 'SUV مدمجة • خفيفة وسريعة', maxSpeed: 205, accel: 45, handling: 1.05, roll: 0.05, color: 0x2563eb, height: 1.55, width: 1.78, length: 4.15, type: 'crossover' },
  { id: 'bmw', name: 'BMW Série 3 M-Sport', tag: 'دفع خلفي • أداء عالي', maxSpeed: 250, accel: 62, handling: 1.18, roll: 0.03, color: 0x1e3a8a, height: 1.43, width: 1.82, length: 4.65, type: 'sedan' },
  { id: 'mercedes', name: 'Mercedes Classe C AMG', tag: 'فخامة وسرعة فائقة', maxSpeed: 250, accel: 60, handling: 1.14, roll: 0.035, color: 0x94a3b8, height: 1.44, width: 1.82, length: 4.68, type: 'sedan' }
];

let selectedCar = CARS[0];

// --- 2. نظام الصوت والنطق السلس (Web Audio + SpeechSynthesis) ---
class SoundManager {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.lastSpeechTime = 0;
    this.arabicVoice = null;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = () => this.loadVoice();
      this.loadVoice();
    }
  }

  loadVoice() {
    const voices = window.speechSynthesis.getVoices();
    this.arabicVoice = voices.find(v => v.lang.includes('ar')) || null;
  }

  initAudio() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();

    // صوت المحرك المستمر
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
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.25);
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
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.35);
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
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.35);
    });
  }

  speak(text) {
    const bubble = document.getElementById('voice-bubble');
    bubble.textContent = text;
    bubble.classList.add('show');
    clearTimeout(this.bubbleTimer);
    this.bubbleTimer = setTimeout(() => bubble.classList.remove('show'), 2800);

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

// --- 3. إعداد واجهة القائمة ---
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

// --- 4. بناء عالم الجزائر العاصمة 3D ---
function buildCarMesh(spec) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: spec.color, metalness: 0.65, roughness: 0.25 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.9, roughness: 0.1 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 });

  // الهيكل السفلي
  const lower = new THREE.Mesh(new THREE.BoxGeometry(spec.width, spec.height * 0.52, spec.length), bodyMat);
  lower.position.y = spec.height * 0.35;
  lower.castShadow = true;
  group.add(lower);

  // المقصورة العلوية (الدوبلو والـ G-Class صندوقية أكثر)
  const cabinLen = spec.type === 'van' || spec.type === 'suv' ? spec.length * 0.72 : spec.length * 0.52;
  const cabinZ = spec.type === 'van' ? -0.25 : -0.15;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.9, spec.height * 0.45, cabinLen), bodyMat);
  cabin.position.set(0, spec.height * 0.78, cabinZ);
  group.add(cabin);

  // الزجاج الأمامي والخلفي
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.86, spec.height * 0.36, cabinLen + 0.04), glassMat);
  windshield.position.set(0, spec.height * 0.77, cabinZ);
  group.add(windshield);

  // الأضواء الأمامية والخلفية
  const headMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff1e1e });
  [-spec.width * 0.34, spec.width * 0.34].forEach(x => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), headMat);
    hl.position.set(x, spec.height * 0.38, -spec.length / 2 - 0.01);
    group.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.08), tailMat);
    tl.position.set(x, spec.height * 0.42, spec.length / 2 + 0.01);
    group.add(tl);
  });

  // العجلات
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  [[-spec.width / 2, -spec.length * 0.32], [spec.width / 2, -spec.length * 0.32],
   [-spec.width / 2, spec.length * 0.32], [spec.width / 2, spec.length * 0.32]].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, 0.36, wz);
    group.add(w);
  });

  return group;
}

function createRoadTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1e2229';
  ctx.fillRect(0, 0, 512, 512);
  // خطوط بيضاء جانبية
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(18, 0, 10, 512);
  ctx.fillRect(484, 0, 10, 512);
  // خطوط المسارات المتقطعة (4 مسارات)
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

  // إضاءة الغروب الساحلية للعاصمة
  const hemiLight = new THREE.HemisphereLight(0xffedd5, 0x1e293b, 1.3);
  scene.add(hemiLight);
  const sunLight = new THREE.DirectionalLight(0xfb923c, 2.2);
  sunLight.position.set(-40, 55, -80);
  scene.add(sunLight);

  // الطريق السريع (الواجهة البحرية - الجزائر العاصمة)
  const roadTex = createRoadTexture();
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 1200),
    new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.55, metalness: 0.15 })
  );
  road.rotation.x = -Math.PI / 2;
  scene.add(road);

  // البحر المتوسط على اليسار
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 1200),
    new THREE.MeshStandardMaterial({ color: 0x0c4a6e, roughness: 0.2, metalness: 0.8 })
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(-208, -0.4, 0);
  scene.add(sea);

  // بنايات الجزائر البيضاء على اليمين + أعمدة إنارة
  const propsGroup = new THREE.Group();
  const bMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  for (let i = 0; i < 40; i++) {
    const z = -i * 28;
    // عمارة بيضاء عاصمية
    const h = 10 + (i % 4) * 5;
    const b = new THREE.Mesh(new THREE.BoxGeometry(14, h, 18), bMat);
    b.position.set(18, h / 2, z);
    propsGroup.add(b);

    // عمود إنارة
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 7), poleMat);
    pole.position.set(-8.4, 3.5, z);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.35), lampMat);
    bulb.position.set(-7.6, 6.8, z);
    propsGroup.add(pole, bulb);
  }
  scene.add(propsGroup);

  // مقام الشهيد في الأفق
  const maqam = new THREE.Group();
  const palmMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9 });
  for (let a = 0; a < 3; a++) {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(2.5, 42, 4), palmMat);
    leaf.position.y = 21;
    leaf.rotation.y = (a * Math.PI * 2) / 3;
    leaf.rotation.z = 0.15;
    maqam.add(leaf);
  }
  maqam.position.set(45, 0, -290);
  scene.add(maqam);

  // سيارة اللاعب
  const playerMesh = buildCarMesh(selectedCar);
  scene.add(playerMesh);

  // سيارات المرور (Clio, Ibiza, Doblò...)
  const traffic = [];
  const lanes = [-5.5, -1.8, 1.8, 5.5];
  const trafficColors = [0xffffff, 0x334155, 0x991b1b, 0x1d4ed8, 0x64748b];
  for (let i = 0; i < 9; i++) {
    const tSpec = { width: 1.78, height: 1.5, length: 4.2, color: trafficColors[i % trafficColors.length], type: i % 3 === 0 ? 'van' : 'hatch' };
    const mesh = buildCarMesh(tSpec);
    mesh.position.set(lanes[i % 4], 0, -45 - i * 48);
    scene.add(mesh);
    traffic.push({ mesh, speed: 55 + (i % 3) * 18, warned: false });
  }

  // التحكم باللمس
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

  // زر الكلاكسون + جملة "واش راك حاب وسمك؟ راك حاب نهبط نثقبك؟"
  document.getElementById('btn-horn').addEventListener('touchstart', e => {
    e.preventDefault();
    sound.playHorn();
    const blocker = traffic.find(t => Math.abs(t.mesh.position.x - playerMesh.position.x) < 2.2 && t.mesh.position.z < 0 && t.mesh.position.z > -38);
    if (blocker) {
      sound.speak('واش راك حاب وسمك؟ راك حاب نهبط نثقبك؟');
    }
  });

  // حلقة اللعب الرئيسية
  let speed = 40;
  let targetX = 1.8;
  let prevTime = performance.now();

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - prevTime) / 1000, 0.05);
    prevTime = now;

    // التسارع والفرملة
    if (input.gas) {
      speed = Math.min(selectedCar.maxSpeed, speed + selectedCar.accel * dt);
    } else if (input.brake) {
      if (speed > 60) sound.playBrakeSound();
      speed = Math.max(0, speed - 95 * dt);
    } else {
      speed = Math.max(25, speed - 18 * dt);
    }

    // التوجيه والميلان الفيزيائي (Body Roll)
    const steerSpeed = 8.5 * selectedCar.handling;
    if (input.left) targetX = Math.max(-6.4, targetX - steerSpeed * dt);
    if (input.right) targetX = Math.min(6.4, targetX + steerSpeed * dt);

    const dx = targetX - playerMesh.position.x;
    playerMesh.position.x += dx * 10 * dt;
    playerMesh.rotation.z = -dx * selectedCar.roll * 4;
    playerMesh.rotation.y = -dx * 0.06;

    // تحريك الطريق والديكور
    const worldSpeed = speed * 0.38;
    roadTex.offset.y -= worldSpeed * dt * 0.038;
    propsGroup.children.forEach(obj => {
      obj.position.z += worldSpeed * dt;
      if (obj.position.z > 30) obj.position.z -= 40 * 28;
    });

    // حركة المرور + التنبيه التلقائي "ودنا يا وسمك" عند الاقتراب بسرعة
    traffic.forEach(t => {
      t.mesh.position.z += (worldSpeed - t.speed * 0.38) * dt;
      if (t.mesh.position.z > 25) {
        t.mesh.position.z = -380 - Math.random() * 80;
        t.mesh.position.x = lanes[Math.floor(Math.random() * lanes.length)];
        t.warned = false;
      }

      const distZ = playerMesh.position.z - t.mesh.position.z;
      const distX = Math.abs(playerMesh.position.x - t.mesh.position.x);

      // إذا كان لاعب يجري وواحد قدامو يعيق طريقو
      if (!t.warned && speed > 95 && distX < 1.9 && distZ > 8 && distZ < 26) {
        t.warned = true;
        sound.speak('ودنا يا وسمك!');
      }

      // التصادم
      if (distX < 1.65 && Math.abs(distZ) < 3.8) {
        sound.playCrashSound();
        speed = Math.max(20, speed * 0.45);
        t.mesh.position.z -= 12;
      }
    });

    // تحديث الكاميرا والعداد
    camera.position.set(playerMesh.position.x * 0.65, selectedCar.height + 1.55, 6.2 + (speed / 250) * 1.4);
    camera.lookAt(playerMesh.position.x * 0.8, 1.1, -18);

    document.getElementById('speed-display').textContent = Math.round(speed);
    sound.updateEngine(speed / selectedCar.maxSpeed);

    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
}
