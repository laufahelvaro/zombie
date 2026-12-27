import * as THREE from 'three';

// ================= AUTO UPDATE CHECKER (WEB & APK) =================
const GAME_VERSION = '1.2.0';
async function checkForUpdate() {
  try {
    const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const info = await res.json();
    if (info && info.version && info.version !== GAME_VERSION) {
      document.getElementById('updTitle').textContent = `🚀 UPDATE v${info.version} TERSEDIA!`;
      document.getElementById('updNotes').textContent = info.notes || 'Ketuk UPDATE untuk memuat versi terbaru.';
      document.getElementById('updateBanner').classList.remove('hidden');
    }
  } catch {}
}
document.getElementById('updBtn').onclick = () => {
  const url = new URL(window.location.href);
  url.searchParams.set('v', Date.now());
  window.location.replace(url.toString());
};
document.getElementById('updClose').onclick = () => {
  document.getElementById('updateBanner').classList.add('hidden');
};
checkForUpdate();
setInterval(() => { if (mode !== 'playing') checkForUpdate(); }, 60000);

// ================= AUDIO SFX & BACKGROUND MUSIC =================
let audioCtx = null;
let musicMuted = false;
let musicTimer = null;
let musicStep = 0;

function initAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  startMusicLoop();
}

function playKick(t) {
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(125, t);
  o.frequency.exponentialRampToValueAtTime(38, t + 0.14);
  g.gain.setValueAtTime(0.14, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
  o.connect(g); g.connect(audioCtx.destination);
  o.start(t); o.stop(t + 0.19);
}

function playBass(t, freq, dur = 0.22) {
  const o = audioCtx.createOscillator();
  const f = audioCtx.createBiquadFilter();
  const g = audioCtx.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(freq, t);
  f.type = 'lowpass';
  f.frequency.setValueAtTime(420, t);
  g.gain.setValueAtTime(0.055, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(f); f.connect(g); g.connect(audioCtx.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

function playLead(t, freq) {
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.032, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
  o.connect(g); g.connect(audioCtx.destination);
  o.start(t); o.stop(t + 0.22);
}

const BASS_LINE = [55, 55, 65.4, 55, 49, 49, 58.3, 49]; // A1-C2-G1-Bb1 dark synth groove
const ARP_LINE  = [220, 261.6, 329.6, 261.6, 196, 246.9, 293.7, 246.9];

function startMusicLoop() {
  if (musicTimer) return;
  musicTimer = setInterval(() => {
    if (!audioCtx || musicMuted || audioCtx.state !== 'running') return;
    const t = audioCtx.currentTime;
    const idx = musicStep % 8;
    const intensity = mode === 'playing' ? 1.0 : 0.45;
    if (mode === 'playing') {
      if (idx % 2 === 0) playKick(t);
      if (idx === 1 || idx === 5) playLead(t, ARP_LINE[idx]);
      playLead(t, ARP_LINE[idx] * (wave >= 3 ? 1.5 : 1.0));
    }
    if (idx % 2 === 0 || mode === 'playing') {
      const o = audioCtx.createOscillator();
      const f = audioCtx.createBiquadFilter();
      const g = audioCtx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(BASS_LINE[idx], t);
      f.type = 'lowpass';
      f.frequency.setValueAtTime(mode === 'playing' ? 460 : 240, t);
      g.gain.setValueAtTime(0.055 * intensity, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      o.connect(f); f.connect(g); g.connect(audioCtx.destination);
      o.start(t); o.stop(t + 0.24);
    }
    musicStep += 1;
  }, 240);
}

function sfx(freq, dur, type = 'sawtooth', vol = 0.08, endFreq = null) {
  if (!audioCtx) return;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, audioCtx.currentTime);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, audioCtx.currentTime + dur);
  g.gain.setValueAtTime(vol, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
  o.connect(g); g.connect(audioCtx.destination);
  o.start(); o.stop(audioCtx.currentTime + dur);
}

// ================= FIREBASE REALTIME DB (CLOUD SAVE, MABAR, LEADERBOARD) =================
const DB_URL = 'https://zombie-9ab42-default-rtdb.asia-southeast1.firebasedatabase.app';
const MY_ID = localStorage.getItem('deadline_pid') || ('p_' + Math.random().toString(36).slice(2, 10));
localStorage.setItem('deadline_pid', MY_ID);

let playerName = localStorage.getItem('deadline_nick') || 'Survivor';
let roomCode = '';
let lastSyncTime = 0;
let lastPollTime = 0;
const remotePlayers = {}; // [id] = { mesh, targetPos, targetYaw, name, hp }

const nickInput = document.getElementById('nickInput');
const passInput = document.getElementById('passInput');
const authStatus = document.getElementById('authStatus');
const logoutBtn = document.getElementById('logoutBtn');
const loginBtn = document.getElementById('loginBtn');
const regBtn = document.getElementById('regBtn');
const roomInput = document.getElementById('roomInput');
const roomStatus = document.getElementById('roomStatus');
const teamHud = document.getElementById('teamHud');
let loggedInUser = localStorage.getItem('deadline_account') || '';
nickInput.value = loggedInUser || playerName;

async function hashPassword(pw) {
  const buf = new TextEncoder().encode('deadline_salt_v1_' + pw);
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function acctKey(name) {
  return safeName(name).toLowerCase().replace(/\s+/g, '_');
}

function updateAuthUI() {
  if (loggedInUser) {
    authStatus.textContent = `✓ Akun aktif: ${playerName} (Cloud Save ON)`;
    authStatus.style.color = '#4ade80';
    nickInput.disabled = true; passInput.disabled = true;
    loginBtn.classList.add('hidden'); regBtn.classList.add('hidden');
    logoutBtn.classList.remove('hidden');
  } else {
    authStatus.textContent = 'Guest Mode • Daftar/Masuk biar progres aman lintas HP!';
    authStatus.style.color = '#93c5fd';
    nickInput.disabled = false; passInput.disabled = false;
    loginBtn.classList.remove('hidden'); regBtn.classList.remove('hidden');
    logoutBtn.classList.add('hidden');
  }
}
updateAuthUI();

regBtn.onclick = async () => {
  initAudio();
  const u = safeName(nickInput.value);
  const pw = passInput.value;
  if (u.length < 2) { authStatus.textContent = 'Username min 2 huruf!'; return; }
  if (pw.length < 4) { authStatus.textContent = 'Sandi min 4 karakter!'; return; }
  const k = acctKey(u);
  authStatus.textContent = 'Mendaftarkan...';
  const existing = await fbGet(`accounts/${k}`);
  if (existing) { authStatus.textContent = '⚠ Username sudah dipakai! Klik MASUK.'; return; }
  const hash = await hashPassword(pw);
  await fbPut(`accounts/${k}`, {
    name: u, passHash: hash, bestWave: best.wave, bestScore: best.score, created: Date.now(),
  });
  playerName = u; loggedInUser = u;
  localStorage.setItem('deadline_nick', u);
  localStorage.setItem('deadline_account', u);
  passInput.value = '';
  updateAuthUI();
  saveCloudProgress();
};

loginBtn.onclick = async () => {
  initAudio();
  const u = safeName(nickInput.value);
  const pw = passInput.value;
  if (!u || !pw) { authStatus.textContent = 'Isi Username & Sandi dulu!'; return; }
  const k = acctKey(u);
  authStatus.textContent = 'Mengecek akun...';
  const acc = await fbGet(`accounts/${k}`);
  if (!acc) { authStatus.textContent = '⚠ Akun tidak ditemukan! Klik DAFTAR.'; return; }
  const hash = await hashPassword(pw);
  if (acc.passHash !== hash) { authStatus.textContent = '⚠ Sandi salah!'; return; }
  playerName = acc.name || u; loggedInUser = playerName;
  best.wave = Math.max(best.wave, acc.bestWave || 1);
  best.score = Math.max(best.score, acc.bestScore || 0);
  if (acc.profile) profile = { ...profile, ...acc.profile };
  saveLocal();
  localStorage.setItem('deadline_nick', playerName);
  localStorage.setItem('deadline_account', playerName);
  document.getElementById('startWave').textContent = best.wave;
  document.getElementById('startScore').textContent = best.score;
  passInput.value = '';
  updateAuthUI();
};

logoutBtn.onclick = () => {
  loggedInUser = '';
  localStorage.removeItem('deadline_account');
  updateAuthUI();
};

async function fbPut(path, data) {
  try {
    await fetch(`${DB_URL}/${path}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  } catch {}
}
async function fbGet(path) {
  try {
    const res = await fetch(`${DB_URL}/${path}.json`);
    return await res.json();
  } catch { return null; }
}
async function fbDelete(path) {
  try { await fetch(`${DB_URL}/${path}.json`, { method: 'DELETE' }); } catch {}
}

function safeName(s) {
  return (s || 'Survivor').trim().replace(/[^a-zA-Z0-9_\- ]/g, '').slice(0, 16) || 'Survivor';
}

function makeRemoteMesh(colorHex = 0x38bdf8) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.4, 0.55), new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.25 }));
  body.position.y = 1.65;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.65, 0.65), new THREE.MeshStandardMaterial({ color: 0xffe0bd }));
  head.position.y = 2.68;
  const gun = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.85), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
  gun.position.set(0.55, 1.7, -0.55);
  g.add(body, head, gun);
  scene.add(g);
  return g;
}

function syncRoomState() {
  if (!roomCode) return;
  fbPut(`rooms/${roomCode}/players/${MY_ID}`, {
    name: playerName,
    x: +px.toFixed(2),
    z: +pz.toFixed(2),
    yaw: +yaw.toFixed(2),
    hp: Math.max(0, Math.ceil(hp)),
    wave,
    ts: Date.now(),
  });
}

async function pollRoom() {
  if (!roomCode) return;
  const data = await fbGet(`rooms/${roomCode}/players`);
  if (!data) return;
  const now = Date.now();
  const activeIds = {};
  const hudLines = [`<div class="mate-tag">📡 ROOM: ${roomCode}</div>`];

  Object.entries(data).forEach(([id, p]) => {
    if (id === MY_ID || !p || (now - (p.ts || 0)) > 10000) return;
    activeIds[id] = true;
    hudLines.push(`<div class="mate-tag">👥 ${safeName(p.name)} • HP ${p.hp ?? 100}</div>`);
    if (!remotePlayers[id]) {
      remotePlayers[id] = { mesh: makeRemoteMesh(0x38bdf8), targetPos: new THREE.Vector3(p.x || 0, 0, p.z || 0), targetYaw: p.yaw || 0 };
    }
    remotePlayers[id].targetPos.set(p.x || 0, 0, p.z || 0);
    remotePlayers[id].targetYaw = p.yaw || 0;
  });

  // Remove disconnected teammates
  Object.keys(remotePlayers).forEach((id) => {
    if (!activeIds[id]) {
      scene.remove(remotePlayers[id].mesh);
      delete remotePlayers[id];
    }
  });
  teamHud.innerHTML = hudLines.join('');
}

async function saveCloudProgress() {
  const key = acctKey(playerName);
  const existing = await fbGet(`leaderboard/${key}`);
  const nextWave = Math.max(best.wave, existing?.wave || 1);
  const nextScore = Math.max(best.score, existing?.score || 0);
  await fbPut(`leaderboard/${key}`, {
    name: playerName,
    wave: nextWave,
    score: nextScore,
    updated: Date.now(),
  });
  if (loggedInUser) {
    const acc = await fbGet(`accounts/${acctKey(loggedInUser)}`);
    if (acc) {
      acc.bestWave = Math.max(best.wave, acc.bestWave || 1);
      acc.bestScore = Math.max(best.score, acc.bestScore || 0);
      acc.profile = profile;
      await fbPut(`accounts/${acctKey(loggedInUser)}`, acc);
    }
  }
}

async function loadLeaderboard() {
  const list = document.getElementById('lbList');
  list.innerHTML = 'Memuat dari Firebase...';
  const data = await fbGet('leaderboard');
  if (!data) { list.innerHTML = '<div class="lb-row">Belum ada data (atau cek Rules Realtime DB).</div>'; return; }
  const rows = Object.values(data).sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 10);
  list.innerHTML = rows.map((r, i) => `<div class="lb-row"><span>#${i + 1} ${safeName(r.name)} (Wave ${r.wave || 1})</span><strong>${r.score || 0}</strong></div>`).join('');
}

document.getElementById('createRoomBtn').onclick = () => {
  initAudio();
  playerName = safeName(nickInput.value);
  localStorage.setItem('deadline_nick', playerName);
  roomCode = Math.random().toString(36).slice(2, 6).toUpperCase();
  roomInput.value = roomCode;
  roomStatus.textContent = `✓ Room ${roomCode} dibuat! Bagikan kode ini ke temanmu.`;
};
document.getElementById('joinRoomBtn').onclick = () => {
  initAudio();
  playerName = safeName(nickInput.value);
  localStorage.setItem('deadline_nick', playerName);
  const code = roomInput.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!code) { roomStatus.textContent = 'Masukkan kode room dulu!'; return; }
  roomCode = code;
  roomStatus.textContent = `✓ Siap gabung ke Room ${roomCode}! Klik MULAI SURVIVE.`;
};
document.getElementById('lbBtn').onclick = () => {
  initAudio();
  document.getElementById('lbOverlay').classList.remove('hidden');
  loadLeaderboard();
};
document.getElementById('lbClose').onclick = () => {
  document.getElementById('lbOverlay').classList.add('hidden');
};
window.addEventListener('beforeunload', () => {
  if (roomCode) fbDelete(`rooms/${roomCode}/players/${MY_ID}`);
});

// ================= BEST SAVE & PERSISTENT LOADOUT =================
const SAVE_KEY = 'deadline_fps_best_v2';
let best = { wave: 1, score: 0 };
let profile = {
  cash: 150,
  owned: { 0: true, 1: false, 2: false, 3: false },
  armorLv: 0,      // +25 Max HP per level (max 3)
  startGren: 2,    // starting grenades per match (max 5)
  startWeap: 0,
};
try {
  const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
  if (s) {
    best = s.best || best;
    profile = { ...profile, ...(s.profile || {}) };
  }
} catch {}
function saveLocal() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ best, profile })); } catch {}
}
document.getElementById('startWave').textContent = best.wave;
document.getElementById('startScore').textContent = best.score;

// ================= WEAPONS =================
const WEAPONS = [
  { id: 0, name: 'PISTOL',  cost: 0,   dmg: 32, rate: 0.24,  mag: 12, reload: 1.0,  pellets: 1, spread: 0.012, color: 0x94a3b8 },
  { id: 1, name: 'SMG',     cost: 250, dmg: 22, rate: 0.085, mag: 30, reload: 1.25, pellets: 1, spread: 0.032, color: 0xfacc15 },
  { id: 2, name: 'SHOTGUN', cost: 500, dmg: 26, rate: 0.62,  mag: 8,  reload: 1.5,  pellets: 6, spread: 0.085, color: 0xef4444 },
  { id: 3, name: 'RIFLE',   cost: 950, dmg: 44, rate: 0.13,  mag: 28, reload: 1.3,  pellets: 1, spread: 0.016, color: 0x38bdf8 },
];

// ================= THREE.JS SCENE =================
const ARENA = 34;
const canvas = document.getElementById('gameCanvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x23171d); // moody sunset apocalypse sky
scene.fog = new THREE.FogExp2(0x23171d, 0.022);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 180);
scene.add(camera);

// Lighting
scene.add(new THREE.HemisphereLight(0xffb4a2, 0x1b1926, 0.95));
const moonSun = new THREE.DirectionalLight(0xffd6a5, 1.15);
moonSun.position.set(24, 38, -28);
moonSun.castShadow = true;
scene.add(moonSun);

// Asphalt ground + street markings
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(ARENA * 2.2, ARENA * 2.2),
  new THREE.MeshStandardMaterial({ color: 0x26262b, roughness: 0.92 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

for (let z = -26; z <= 26; z += 8) {
  const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 3.8), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.45 }));
  dash.rotation.x = -Math.PI / 2;
  dash.position.set(0, 0.02, z);
  scene.add(dash);
}

// Perimeter ruined walls & skyline
for (let i = 0; i < 4; i++) {
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(i < 2 ? ARENA * 2 : 2, 5.5, i < 2 ? 2 : ARENA * 2),
    new THREE.MeshStandardMaterial({ color: 0x3b353c, roughness: 0.95 })
  );
  if (i === 0) wall.position.set(0, 2.75, -ARENA);
  if (i === 1) wall.position.set(0, 2.75, ARENA);
  if (i === 2) wall.position.set(-ARENA, 2.75, 0);
  if (i === 3) wall.position.set(ARENA, 2.75, 0);
  wall.receiveShadow = true;
  scene.add(wall);
}

// City buildings backdrop
for (let i = 0; i < 18; i++) {
  const a = (i / 18) * Math.PI * 2;
  const h = 16 + Math.random() * 28;
  const b = new THREE.Mesh(
    new THREE.BoxGeometry(10 + Math.random() * 8, h, 10 + Math.random() * 8),
    new THREE.MeshStandardMaterial({ color: 0x18151d, roughness: 0.9 })
  );
  b.position.set(Math.cos(a) * 58, h / 2, Math.sin(a) * 58);
  scene.add(b);
}

// Cover barricades & eerie streetlamps
const coverPositions = [[-12, -10], [12, -10], [-12, 10], [12, 10], [0, -18], [0, 18]];
coverPositions.forEach(([x, z]) => {
  const crate = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 1.8, 1.4),
    new THREE.MeshStandardMaterial({ color: 0x5c4a38, roughness: 0.9 })
  );
  crate.position.set(x, 0.9, z);
  crate.castShadow = true; crate.receiveShadow = true;
  scene.add(crate);
});

[[-22, -22], [22, -22], [-22, 22], [22, 22]].forEach(([x, z]) => {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 9, 6), new THREE.MeshStandardMaterial({ color: 0x2a2d34 }));
  pole.position.set(x, 4.5, z); scene.add(pole);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffd166 }));
  bulb.position.set(x, 9.2, z); scene.add(bulb);
  const pl = new THREE.PointLight(0xffb703, 18, 22);
  pl.position.set(x, 8.6, z); scene.add(pl);
});

// ================= FIRST-PERSON 3D GUN VIEWMODEL =================
const gunGroup = new THREE.Group();
const gunBody = new THREE.Mesh(
  new THREE.BoxGeometry(0.16, 0.18, 0.65),
  new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.65, roughness: 0.3 })
);
const gunBarrel = new THREE.Mesh(
  new THREE.CylinderGeometry(0.032, 0.032, 0.45, 8),
  new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8 })
);
gunBarrel.rotation.x = Math.PI / 2;
gunBarrel.position.set(0, 0.04, -0.45);
const gunGrip = new THREE.Mesh(
  new THREE.BoxGeometry(0.12, 0.26, 0.14),
  new THREE.MeshStandardMaterial({ color: 0x1f2937 })
);
gunGrip.position.set(0, -0.18, 0.15);
gunGrip.rotation.x = 0.22;
const muzzleFlash = new THREE.Mesh(
  new THREE.SphereGeometry(0.14, 8, 8),
  new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0 })
);
muzzleFlash.position.set(0, 0.04, -0.72);
gunGroup.add(gunBody, gunBarrel, gunGrip, muzzleFlash);
gunGroup.position.set(0.32, -0.28, -0.58);
camera.add(gunGroup);

// ================= GAME STATE =================
let mode = 'menu'; // menu | lobby | playing | over
let yaw = 0, pitch = 0;
let px = 0, pz = 0;
let maxHp = 100, hp = 100, cash = 0, score = 0, kills = 0, wave = 1;
let waveLeft = 6, spawnCd = 0.6;
let grenades = 2;
let owned = { 0: true, 1: false, 2: false, 3: false };
let wIdx = 0;
let ammo = WEAPONS[0].mag;
let reloading = 0;
let fireCd = 0;
let recoil = 0;
let shake = 0;
let autoAim = true;

const zombies = [];
const fx = [];

// ================= ZOMBIE BUILDER =================
function spawnZombie(type = 'walker') {
  const angle = Math.random() * Math.PI * 2;
  const dist = ARENA - 3.5;
  const g = new THREE.Group();
  const isBrute = type === 'brute';
  const isRunner = type === 'runner';
  const scale = isBrute ? 1.55 : isRunner ? 0.92 : 1.0;

  const skinMat = new THREE.MeshStandardMaterial({ color: isBrute ? 0x365314 : isRunner ? 0x4d7c0f : 0x65a30d, roughness: 0.8 });
  const clothMat = new THREE.MeshStandardMaterial({ color: isBrute ? 0x450a0a : isRunner ? 0x1e293b : 0x374151, roughness: 0.9 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, 0.55), clothMat);
  torso.position.y = 1.65; torso.castShadow = true;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.68), skinMat);
  head.position.y = 2.68; head.castShadow = true;
  head.userData.isHead = true;

  // Glowing zombie eyes
  [-0.16, 0.16].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), new THREE.MeshBasicMaterial({ color: isRunner || isBrute ? 0xef4444 : 0xfde047 }));
    eye.position.set(ex, 2.72, 0.35);
    g.add(eye);
  });

  // Outstretched arms & legs
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.95, 0.28), skinMat);
  armL.position.set(-0.62, 1.85, 0.38); armL.rotation.x = -1.35;
  const armR = armL.clone(); armR.position.x = 0.62;
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.98, 0.32), clothMat);
  legL.position.set(-0.26, 0.49, 0);
  const legR = legL.clone(); legR.position.x = 0.26;

  g.add(torso, head, armL, armR, legL, legR);
  g.scale.setScalar(scale);
  g.position.set(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
  scene.add(g);

  const z = {
    mesh: g, head, armL, armR, legL, legR, type,
    hp: (isBrute ? 210 : isRunner ? 42 : 64) * (1 + (wave - 1) * 0.18),
    speed: isBrute ? 3.2 : isRunner ? 7.8 + Math.min(3, wave * 0.25) : 4.2 + Math.min(2.5, wave * 0.2),
    dmg: isBrute ? 24 : isRunner ? 12 : 14,
    reward: isBrute ? 90 : isRunner ? 35 : 25,
    atkCd: 0,
    phase: Math.random() * 10,
  };
  g.traverse((c) => { c.userData.zombie = z; });
  zombies.push(z);
}

function spawnSpark(pos, color, count = 8) {
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), new THREE.MeshBasicMaterial({ color, transparent: true }));
    m.position.copy(pos);
    const vel = new THREE.Vector3((Math.random() - 0.5) * 9, Math.random() * 6 + 2, (Math.random() - 0.5) * 9);
    scene.add(m);
    fx.push({ mesh: m, vel, life: 0.38 });
  }
}

function showPop(txt, col = '#fde047') {
  const el = document.getElementById('popMsg');
  el.textContent = txt;
  el.style.color = col;
  el.classList.remove('hidden');
  clearTimeout(showPop._t);
  showPop._t = setTimeout(() => el.classList.add('hidden'), 650);
}

// ================= ACTIONS =================
function updateHUD() {
  document.getElementById('waveText').textContent = wave;
  document.getElementById('leftText').textContent = zombies.length + waveLeft;
  document.getElementById('cashText').textContent = '$' + cash;
  document.getElementById('scoreText').textContent = score;
  document.getElementById('hpText').textContent = `${Math.max(0, Math.ceil(hp))}/${maxHp}`;
  document.getElementById('hpFill').style.width = `${Math.max(0, (hp / maxHp) * 100)}%`;
  document.getElementById('ammoText').textContent = reloading > 0 ? 'RELOAD...' : `${ammo} / ${WEAPONS[wIdx].mag}`;
  document.getElementById('grenCount').textContent = grenades;

  [0, 1, 2, 3].forEach((i) => {
    const b = document.getElementById('w' + (i + 1));
    if (!b) return;
    b.classList.toggle('active', wIdx === i);
    b.textContent = owned[i] ? `[${i + 1}] ${WEAPONS[i].name}` : `[${i + 1}] ${WEAPONS[i].name} ($${WEAPONS[i].cost})`;
  });
}

function selectWeapon(idx) {
  if (!owned[idx]) {
    if (cash < WEAPONS[idx].cost) { showPop('Uang kurang!', '#fb7185'); return; }
    cash -= WEAPONS[idx].cost;
    owned[idx] = true;
    sfx(540, 0.2, 'triangle', 0.08, 880);
  }
  wIdx = idx;
  ammo = WEAPONS[idx].mag;
  reloading = 0;
  gunBody.material.color.setHex(WEAPONS[idx].color);
  updateHUD();
}

function startReload() {
  if (reloading > 0 || ammo === WEAPONS[wIdx].mag) return;
  reloading = WEAPONS[wIdx].reload;
  sfx(220, 0.16, 'square', 0.06, 140);
  updateHUD();
}

function throwGrenade() {
  if (grenades <= 0 || mode !== 'playing') return;
  grenades -= 1;
  sfx(140, 0.45, 'sawtooth', 0.12, 42);
  shake = 0.65;
  const fwd = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(0, yaw, 0));
  const blastPos = new THREE.Vector3(px, 1.0, pz).addScaledVector(fwd, 9);
  spawnSpark(blastPos, 0xf97316, 26);
  showPop('BOOM!', '#fb923c');
  for (let i = zombies.length - 1; i >= 0; i--) {
    const z = zombies[i];
    if (z.mesh.position.distanceTo(blastPos) < 11) {
      damageZombie(z, i, 180, false);
    }
  }
  updateHUD();
}

function damageZombie(z, idx, dmg, isHead) {
  z.hp -= dmg;
  const hm = document.getElementById('hitMark');
  hm.style.opacity = '1';
  setTimeout(() => { hm.style.opacity = '0'; }, 80);

  if (isHead) {
    showPop('HEADSHOT! x2.5', '#fde047');
    sfx(960, 0.07, 'triangle', 0.08, 1280);
  }
  if (z.hp <= 0) {
    spawnSpark(z.mesh.position.clone().setY(1.8), 0x84cc16, 14);
    cash += z.reward;
    score += z.reward * (isHead ? 2 : 1);
    kills += 1;
    scene.remove(z.mesh);
    zombies.splice(idx, 1);
  }
}

const raycaster = new THREE.Raycaster();
function fireWeapon() {
  if (mode !== 'playing' || reloading > 0 || fireCd > 0) return;
  if (ammo <= 0) { startReload(); return; }
  const w = WEAPONS[wIdx];
  ammo -= 1;
  fireCd = w.rate;
  recoil = 0.14;
  shake = Math.max(shake, w.id === 2 ? 0.18 : 0.06);
  muzzleFlash.material.opacity = 1;
  sfx(w.id === 2 ? 150 : 280, w.id === 2 ? 0.16 : 0.09, 'sawtooth', 0.09, 60);

  for (let p = 0; p < w.pellets; p++) {
    raycaster.setFromCamera(
      new THREE.Vector2((Math.random() - 0.5) * w.spread * 2, (Math.random() - 0.5) * w.spread * 2),
      camera
    );
    const hits = raycaster.intersectObjects(zombies.map((z) => z.mesh), true);
    if (hits.length > 0) {
      const hit = hits[0];
      const z = hit.object.userData.zombie;
      if (z) {
        const isHead = !!hit.object.userData.isHead;
        const idx = zombies.indexOf(z);
        if (idx >= 0) {
          spawnSpark(hit.point, isHead ? 0xfde047 : 0xef4444, 5);
          damageZombie(z, idx, w.dmg * (isHead ? 2.5 : 1), isHead);
        }
      }
    }
  }
  if (ammo <= 0) startReload();
  updateHUD();
}

function resetGame() {
  zombies.forEach((z) => scene.remove(z.mesh));
  zombies.length = 0;
  fx.forEach((f) => scene.remove(f.mesh));
  fx.length = 0;
  px = 0; pz = 0; yaw = 0; pitch = 0;
  maxHp = 100 + (profile.armorLv || 0) * 25;
  hp = maxHp;
  cash = profile.cash || 0;
  score = 0; kills = 0; wave = 1;
  waveLeft = 6; spawnCd = 0.5;
  grenades = profile.startGren || 2;
  owned = { ...profile.owned };
  selectWeapon(owned[profile.startWeap] ? profile.startWeap : 0);
  document.getElementById('startOverlay').classList.add('hidden');
  document.getElementById('lobbyOverlay').classList.add('hidden');
  document.getElementById('overOverlay').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  mode = 'playing';
  updateHUD();
}

function openLobby() {
  mode = 'lobby';
  if (document.pointerLockElement) document.exitPointerLock();
  document.getElementById('startOverlay').classList.add('hidden');
  document.getElementById('overOverlay').classList.add('hidden');
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('lobbyOverlay').classList.remove('hidden');
  document.getElementById('lobbyTitle').textContent = `SELAMAT DATANG, ${playerName.toUpperCase()}`;
  document.getElementById('lobbyCash').textContent = '$' + (profile.cash || 0);
  document.getElementById('lobbyRoom').textContent = roomCode ? `ROOM: ${roomCode}` : 'Solo Mode';
  renderLobbyShop();
  if (roomCode) {
    syncRoomState();
    fbGet(`rooms/${roomCode}/players`).then((data) => {
      const box = document.getElementById('lobbyMates');
      if (!data) { box.classList.add('hidden'); return; }
      const now = Date.now();
      const names = Object.values(data).filter((p) => p && (now - (p.ts || 0)) < 15000).map((p) => `👥 ${safeName(p.name)}`);
      if (names.length > 0) {
        box.textContent = `Siap di Room ${roomCode}: ` + names.join('  •  ');
        box.classList.remove('hidden');
      }
    });
  } else {
    document.getElementById('lobbyMates').classList.add('hidden');
  }
}

function renderLobbyShop() {
  const shop = document.getElementById('lobbyShop');
  shop.innerHTML = '';
  document.getElementById('lobbyCash').textContent = '$' + (profile.cash || 0);

  // Weapons
  WEAPONS.forEach((w) => {
    const isOwned = !!profile.owned[w.id];
    const isEq = profile.startWeap === w.id;
    const card = document.createElement('div');
    card.className = 'shop-card' + (isOwned ? ' owned' : '');
    card.innerHTML = `
      <div>
        <div class="shop-name">🔫 ${w.name}</div>
        <div class="shop-desc">DMG ${w.dmg}${w.pellets > 1 ? '×' + w.pellets : ''} • Mag ${w.mag}</div>
      </div>
      <button class="shop-btn ${isEq ? 'dis' : isOwned ? 'eq' : ''}">${isEq ? 'DIPAKAI' : isOwned ? 'PAKAI' : '$' + w.cost}</button>
    `;
    card.querySelector('.shop-btn').onclick = () => {
      initAudio();
      if (isEq) return;
      if (isOwned) {
        profile.startWeap = w.id;
      } else {
        if (profile.cash < w.cost) { showPop('Cash kurang!', '#fb7185'); return; }
        profile.cash -= w.cost;
        profile.owned[w.id] = true;
        profile.startWeap = w.id;
        sfx(560, 0.2, 'triangle', 0.08, 920);
      }
      saveLocal(); saveCloudProgress(); renderLobbyShop();
    };
    shop.appendChild(card);
  });

  // Armor Vest Upgrade
  const armorCost = 200 + profile.armorLv * 250;
  const armorMax = profile.armorLv >= 3;
  const ac = document.createElement('div');
  ac.className = 'shop-card' + (armorMax ? ' owned' : '');
  ac.innerHTML = `
    <div>
      <div class="shop-name">🛡 ARMOR VEST Lv.${profile.armorLv}/3</div>
      <div class="shop-desc">Max HP: ${100 + profile.armorLv * 25} (+25 HP/lv)</div>
    </div>
    <button class="shop-btn ${armorMax ? 'dis' : ''}">${armorMax ? 'MAX' : '$' + armorCost}</button>
  `;
  ac.querySelector('.shop-btn').onclick = () => {
    initAudio();
    if (armorMax) return;
    if (profile.cash < armorCost) { showPop('Cash kurang!', '#fb7185'); return; }
    profile.cash -= armorCost;
    profile.armorLv += 1;
    sfx(520, 0.2, 'triangle', 0.08, 860);
    saveLocal(); saveCloudProgress(); renderLobbyShop();
  };
  shop.appendChild(ac);

  // Starting Grenades Upgrade
  const gMax = profile.startGren >= 5;
  const gCost = 120;
  const gc = document.createElement('div');
  gc.className = 'shop-card' + (gMax ? ' owned' : '');
  gc.innerHTML = `
    <div>
      <div class="shop-name">💣 GRANAT AWAL (${profile.startGren}/5)</div>
      <div class="shop-desc">Mulai tiap match lebih banyak granat</div>
    </div>
    <button class="shop-btn ${gMax ? 'dis' : ''}">${gMax ? 'MAX' : '$' + gCost}</button>
  `;
  gc.querySelector('.shop-btn').onclick = () => {
    initAudio();
    if (gMax) return;
    if (profile.cash < gCost) { showPop('Cash kurang!', '#fb7185'); return; }
    profile.cash -= gCost;
    profile.startGren += 1;
    sfx(480, 0.16, 'triangle', 0.08, 760);
    saveLocal(); saveCloudProgress(); renderLobbyShop();
  };
  shop.appendChild(gc);
}

function die() {
  mode = 'over';
  if (document.pointerLockElement) document.exitPointerLock();
  // Save earned cash & unlocked weapons back to permanent profile!
  profile.cash = cash;
  profile.owned = { ...owned };
  if (wave > best.wave) best.wave = wave;
  if (score > best.score) best.score = score;
  saveLocal();
  saveCloudProgress();
  if (roomCode) fbDelete(`rooms/${roomCode}/players/${MY_ID}`);
  document.getElementById('endWave').textContent = wave;
  document.getElementById('endScore').textContent = score;
  document.getElementById('endKills').textContent = kills;
  document.getElementById('endBestWave').textContent = best.wave;
  document.getElementById('endBestScore').textContent = best.score;
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('overOverlay').classList.remove('hidden');
}

// ================= INPUT (PC, NO-MOUSE, & MOBILE) =================
const keys = {};
let firing = false;
let isTouch = window.matchMedia('(hover: none) and (pointer: coarse)').matches || ('ontouchstart' in window);
let joyVec = { x: 0, z: 0 };
let joyId = null, aimId = null, lastAim = { x: 0, y: 0 };

if (isTouch) document.getElementById('mobileUI').classList.remove('hidden');

const autoBtn = document.getElementById('autoBtn');
autoBtn.onclick = () => {
  initAudio(); autoAim = !autoAim;
  autoBtn.className = 'stat ' + (autoAim ? 'toggle-on' : 'toggle-off');
  const at = document.getElementById('autoText');
  at.textContent = autoAim ? 'ON' : 'OFF';
  at.className = 'v ' + (autoAim ? 'green' : 'pink');
};
document.getElementById('muteBtn').onclick = () => {
  initAudio();
  musicMuted = !musicMuted;
  const mt = document.getElementById('muteText');
  mt.textContent = musicMuted ? 'OFF' : 'ON';
  mt.className = 'v ' + (musicMuted ? 'red' : 'green');
};

document.getElementById('playBtn').onclick = () => {
  initAudio();
  playerName = safeName(nickInput.value);
  localStorage.setItem('deadline_nick', playerName);
  openLobby();
};
document.getElementById('startMatchBtn').onclick = () => { initAudio(); resetGame(); };
document.getElementById('lobbyBackBtn').onclick = () => {
  mode = 'menu';
  if (roomCode) fbDelete(`rooms/${roomCode}/players/${MY_ID}`);
  document.getElementById('lobbyOverlay').classList.add('hidden');
  document.getElementById('startOverlay').classList.remove('hidden');
};
document.getElementById('toLobbyBtn').onclick = () => { initAudio(); openLobby(); };
document.getElementById('hudLobbyBtn').onclick = () => {
  initAudio();
  profile.cash = cash;
  profile.owned = { ...owned };
  if (wave > best.wave) best.wave = wave;
  if (score > best.score) best.score = score;
  saveLocal();
  saveCloudProgress();
  openLobby();
};
document.getElementById('retryBtn').onclick = () => { initAudio(); resetGame(); };
[0, 1, 2, 3].forEach((i) => {
  const wb = document.getElementById('w' + (i + 1));
  if (wb) wb.onclick = () => { initAudio(); selectWeapon(i); };
});
document.getElementById('buyHeal').onclick = () => {
  initAudio();
  if (cash < 150) { showPop('Uang kurang!', '#fb7185'); return; }
  cash -= 150; hp = Math.min(maxHp, hp + 50); grenades += 1;
  showPop('+50 HP & +1 💣', '#4ade80');
  updateHUD();
};

window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'KeyR') startReload();
  if (e.code === 'KeyG') throwGrenade();
  if (e.code === 'Digit1') selectWeapon(0);
  if (e.code === 'Digit2') selectWeapon(1);
  if (e.code === 'Digit3') selectWeapon(2);
  if (e.code === 'Digit4') selectWeapon(3);
  if (e.code === 'Space') firing = true;
});
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.code === 'Space') firing = false;
});

canvas.addEventListener('mousedown', () => {
  initAudio();
  if (mode === 'playing') {
    firing = true;
    if (!isTouch && !autoAim && document.pointerLockElement !== canvas) {
      canvas.requestPointerLock?.();
    }
  }
});
window.addEventListener('mouseup', () => { firing = false; });
window.addEventListener('mousemove', (e) => {
  if (mode !== 'playing' || document.pointerLockElement !== canvas) return;
  yaw -= e.movementX * 0.0024;
  pitch = Math.max(-0.55, Math.min(0.55, pitch - e.movementY * 0.0024));
});

// Touch controls
const joyBase = document.getElementById('joyBase');
const joyKnob = document.getElementById('joyKnob');
function updJoy(t) {
  const r = joyBase.getBoundingClientRect();
  const maxR = r.width * 0.36;
  let dx = t.clientX - (r.left + r.width / 2);
  let dy = t.clientY - (r.top + r.height / 2);
  const l = Math.hypot(dx, dy);
  if (l > maxR) { dx = dx / l * maxR; dy = dy / l * maxR; }
  joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  joyVec.x = dx / maxR; joyVec.z = dy / maxR;
}
joyBase.addEventListener('touchstart', (e) => { e.preventDefault(); initAudio(); if (joyId === null) { joyId = e.changedTouches[0].identifier; updJoy(e.changedTouches[0]); } }, { passive: false });
joyBase.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === joyId) updJoy(t); }, { passive: false });
const endJoy = (e) => { for (const t of e.changedTouches) if (t.identifier === joyId) { joyId = null; joyVec.x = 0; joyVec.z = 0; joyKnob.style.transform = 'translate(-50%,-50%)'; } };
joyBase.addEventListener('touchend', endJoy); joyBase.addEventListener('touchcancel', endJoy);

canvas.addEventListener('touchstart', (e) => {
  initAudio();
  for (const t of e.changedTouches) {
    if (aimId === null && t.clientX > window.innerWidth * 0.35) { aimId = t.identifier; lastAim = { x: t.clientX, y: t.clientY }; }
  }
}, { passive: true });
canvas.addEventListener('touchmove', (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === aimId) {
      yaw -= (t.clientX - lastAim.x) * 0.0055;
      pitch = Math.max(-0.5, Math.min(0.5, pitch - (t.clientY - lastAim.y) * 0.004));
      lastAim = { x: t.clientX, y: t.clientY };
    }
  }
}, { passive: true });
canvas.addEventListener('touchend', (e) => { for (const t of e.changedTouches) if (t.identifier === aimId) aimId = null; });
document.getElementById('mFire').addEventListener('touchstart', (e) => { e.preventDefault(); initAudio(); firing = true; }, { passive: false });
document.getElementById('mFire').addEventListener('touchend', () => { firing = false; });
document.getElementById('mReload').addEventListener('touchstart', (e) => { e.preventDefault(); initAudio(); startReload(); }, { passive: false });
document.getElementById('mGren').addEventListener('touchstart', (e) => { e.preventDefault(); initAudio(); throwGrenade(); }, { passive: false });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ================= MAIN LOOP =================
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if (mode !== 'playing') {
    camera.position.set(Math.sin(t * 0.2) * 20, 9, Math.cos(t * 0.2) * 20);
    camera.lookAt(0, 2, 0);
    renderer.render(scene, camera);
    return;
  }

  // Turn with arrow keys (no mouse friendly!)
  if (keys.ArrowLeft) yaw += dt * 2.2;
  if (keys.ArrowRight) yaw -= dt * 2.2;

  // Smart auto-aim: smoothly tracks nearest zombie anywhere so it always feels snappy!
  if (autoAim && zombies.length > 0 && document.pointerLockElement !== canvas) {
    let nearest = zombies[0], bd = Infinity;
    zombies.forEach((z) => {
      const d = Math.hypot(z.mesh.position.x - px, z.mesh.position.z - pz);
      if (d < bd) { bd = d; nearest = z; }
    });
    const tx = nearest.mesh.position.x - px;
    const tz = nearest.mesh.position.z - pz;
    const targetYaw = Math.atan2(-tx, -tz);
    const diff = ((targetYaw - yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    yaw += diff * Math.min(1, dt * 7.5);
    pitch += (0 - pitch) * Math.min(1, dt * 5);
  }

  // Move player relative to facing direction
  const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const rgt = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const moveF = ((keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0)) - joyVec.z;
  const moveR = ((keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0)) + joyVec.x;
  const mv = new THREE.Vector3().addScaledVector(fwd, moveF).addScaledVector(rgt, moveR);
  const moving = mv.lengthSq() > 0.01;
  if (moving) {
    if (mv.lengthSq() > 1) mv.normalize();
    px = Math.max(-ARENA + 2, Math.min(ARENA - 2, px + mv.x * 11.5 * dt));
    pz = Math.max(-ARENA + 2, Math.min(ARENA - 2, pz + mv.z * 11.5 * dt));
  }

  // Cooldowns & reload
  fireCd = Math.max(0, fireCd - dt);
  recoil = Math.max(0, recoil - dt * 1.1);
  shake = Math.max(0, shake - dt * 1.6);
  muzzleFlash.material.opacity = Math.max(0, muzzleFlash.material.opacity - dt * 18);
  if (reloading > 0) {
    reloading -= dt;
    if (reloading <= 0) { reloading = 0; ammo = WEAPONS[wIdx].mag; updateHUD(); }
  }

  if (firing || (autoAim && zombies.length > 0)) fireWeapon();

  // Wave spawner
  spawnCd -= dt;
  if (waveLeft > 0 && spawnCd <= 0) {
    spawnCd = Math.max(0.45, 1.35 - wave * 0.08);
    const r = Math.random();
    if (r < 0.14 && wave >= 2) spawnZombie('brute');
    else if (r < 0.36 && wave >= 2) spawnZombie('runner');
    else spawnZombie('walker');
    waveLeft -= 1;
    updateHUD();
  } else if (waveLeft <= 0 && zombies.length === 0) {
    wave += 1;
    waveLeft = 6 + wave * 3;
    grenades += 1;
    showPop(`WAVE ${wave}! +1 💣`, '#4ade80');
    sfx(440, 0.28, 'triangle', 0.09, 780);
    updateHUD();
  }

  // Rear zombie warning indicator (alerts when any zombie is behind you within 18m!)
  let rearDanger = false;
  for (let i = 0; i < zombies.length; i++) {
    const z = zombies[i];
    const tx = z.mesh.position.x - px;
    const tz = z.mesh.position.z - pz;
    const d = Math.hypot(tx, tz);
    if (d < 18) {
      const tYaw = Math.atan2(-tx, -tz);
      const ang = Math.abs((((tYaw - yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI));
      if (ang > 1.85) { rearDanger = true; break; }
    }
  }
  const rw = document.getElementById('rearWarn');
  if (rw) rw.classList.toggle('hidden', !rearDanger);

  // Update zombies
  for (let i = zombies.length - 1; i >= 0; i--) {
    const z = zombies[i];
    const dx = px - z.mesh.position.x;
    const dz = pz - z.mesh.position.z;
    const d = Math.hypot(dx, dz);
    if (d > 1.8) {
      z.mesh.position.x += (dx / d) * z.speed * dt;
      z.mesh.position.z += (dz / d) * z.speed * dt;
      z.mesh.rotation.y = Math.atan2(dx, dz);
      // Shambling leg/arm animation
      const sw = Math.sin(t * (z.type === 'runner' ? 11 : 6) + z.phase);
      z.legL.rotation.x = sw * 0.55;
      z.legR.rotation.x = -sw * 0.55;
      z.armL.rotation.x = -1.35 + sw * 0.18;
      z.armR.rotation.x = -1.35 - sw * 0.18;
    } else {
      z.atkCd -= dt;
      if (z.atkCd <= 0) {
        z.atkCd = 0.85;
        hp -= z.dmg;
        shake = 0.32;
        sfx(110, 0.18, 'sawtooth', 0.1, 55);
        const df = document.getElementById('damageFlash');
        df.style.opacity = '1';
        setTimeout(() => { df.style.opacity = '0'; }, 140);
        updateHUD();
        if (hp <= 0) { die(); return; }
      }
    }
  }

  // Particles
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i];
    f.life -= dt;
    f.mesh.position.addScaledVector(f.vel, dt);
    f.vel.y -= 18 * dt;
    f.mesh.material.opacity = Math.max(0, f.life / 0.38);
    if (f.life <= 0) { scene.remove(f.mesh); fx.splice(i, 1); }
  }

  // Update FPS camera & viewmodel gun bob + recoil
  const bob = moving ? Math.sin(t * 10) * 0.08 : 0;
  camera.position.set(
    px + (Math.random() - 0.5) * shake,
    2.55 + bob + (Math.random() - 0.5) * shake,
    pz
  );
  camera.rotation.order = 'YXZ';
  camera.rotation.y = yaw;
  camera.rotation.x = pitch + recoil * 0.35;

  gunGroup.position.set(0.32 + (moving ? Math.cos(t * 5) * 0.015 : 0), -0.28 + bob * 0.15 - (reloading > 0 ? 0.25 : 0), -0.58 + recoil * 0.4);
  gunGroup.rotation.x = recoil * 0.55 - (reloading > 0 ? 0.5 : 0);

  // Sync & interpolate online Mabar teammates!
  if (roomCode) {
    if (t - lastSyncTime > 0.25) { lastSyncTime = t; syncRoomState(); }
    if (t - lastPollTime > 0.35) { lastPollTime = t; pollRoom(); }
    Object.values(remotePlayers).forEach((rp) => {
      rp.mesh.position.lerp(rp.targetPos, Math.min(1, dt * 10));
      rp.mesh.rotation.y = rp.targetYaw;
    });
  }

  renderer.render(scene, camera);
}

animate();
