import * as THREE from 'three';

// ================= AUTO UPDATE CHECKER (WEB & APK) =================
const GAME_VERSION = '1.4.7';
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

function isAdmin() {
  return acctKey(loggedInUser || '') === 'soru2';
}

function updateAuthUI() {
  if (loggedInUser) {
    const adm = isAdmin();
    authStatus.textContent = adm ? `👑 OWNER/ADMIN aktif: ${playerName}` : `✓ Akun aktif: ${playerName} (Cloud Save ON)`;
    authStatus.style.color = adm ? '#fde047' : '#4ade80';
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
  const la = document.getElementById('lobbyAdminBtn');
  const ha = document.getElementById('hudAdminBtn');
  if (la) la.classList.toggle('hidden', !isAdmin());
  if (ha) ha.classList.toggle('hidden', !isAdmin());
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
  const armorMat = new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.22, roughness: 0.35, metalness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.3 });
  // Tapered tactical torso
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 1.15, 10), armorMat);
  body.position.y = 1.65;
  // Rounded shoulder pauldrons
  [-0.48, 0.48].forEach((sx) => {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), armorMat);
    sh.position.set(sx, 2.08, 0); g.add(sh);
  });
  // Backpack
  const pack = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.65, 8), darkMat);
  pack.position.set(0, 1.72, 0.38);
  // Rounded tactical helmet + glowing visor
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 12), darkMat);
  head.position.y = 2.62;
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.30, 10, 10, 0, Math.PI, 0, Math.PI * 0.5), new THREE.MeshBasicMaterial({ color: 0x67e8f9 }));
  visor.rotation.x = Math.PI * 0.5; visor.position.set(0, 2.64, -0.16);
  // Legs
  [-0.18, 0.18].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.65, 6, 8), darkMat);
    leg.position.set(lx, 0.56, 0); g.add(leg);
  });
  // Cylindrical rifle
  const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.05, 8), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.65 }));
  gun.rotation.x = Math.PI / 2; gun.position.set(0.5, 1.75, -0.45);
  g.add(body, pack, head, visor, gun);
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
  owned: { 0: true, 1: false, 2: false, 3: false, 4: false, 5: false },
  armorLv: 0,      // +25 Max HP per level (max 3)
  startGren: 2,    // starting grenades per match (max 5)
  startWeap: 0,
  mapId: 'natal',
  usedCodes: {},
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
  { id: 0, name: 'PISTOL',  cost: 0,    dmg: 32,  rate: 0.24,  mag: 12, reload: 1.0,  pellets: 1, spread: 0.012, color: 0x94a3b8 },
  { id: 1, name: 'SMG',     cost: 250,  dmg: 22,  rate: 0.085, mag: 30, reload: 1.25, pellets: 1, spread: 0.032, color: 0xfacc15 },
  { id: 2, name: 'SHOTGUN', cost: 500,  dmg: 26,  rate: 0.62,  mag: 8,  reload: 1.5,  pellets: 6, spread: 0.085, color: 0xef4444 },
  { id: 3, name: 'RIFLE',   cost: 950,  dmg: 44,  rate: 0.13,  mag: 28, reload: 1.3,  pellets: 1, spread: 0.016, color: 0x38bdf8 },
  { id: 4, name: 'SNIPER',  cost: 1600, dmg: 185, rate: 0.85,  mag: 5,  reload: 1.55, pellets: 1, spread: 0.002, color: 0xa855f7 },
  { id: 5, name: 'MINIGUN', cost: 2800, dmg: 26,  rate: 0.055, mag: 80, reload: 2.0,  pellets: 1, spread: 0.042, color: 0x22c55e },
];

// ================= MAPS & REDEEM CODES =================
const MAPS = {
  natal: { name: 'Natal Salju',  bg: 0x0e223d, ground: 0xe6f2ff, wall: 0x9fc2de, fog: 0.017 },
  kota:  { name: 'Kota Malam',   bg: 0x23171d, ground: 0x26262b, wall: 0x3b353c, fog: 0.022 },
  gurun: { name: 'Gurun Kering', bg: 0x6b4423, ground: 0xc2955d, wall: 0x8d6338, fog: 0.018 },
  hutan: { name: 'Hutan Gelap',  bg: 0x0f241c, ground: 0x1e3f2a, wall: 0x2d4a34, fog: 0.026 },
};
const wallMeshes = [];
const christmasDecor = new THREE.Group();
const kotaDecor = new THREE.Group();
const gurunDecor = new THREE.Group();
const hutanDecor = new THREE.Group();
let snowPoints = null;
let fireflyPoints = null;
let roadLines = null;
function applyMap(mapId) {
  const m = MAPS[mapId] || MAPS.natal;
  profile.mapId = MAPS[mapId] ? mapId : 'natal';
  scene.background.setHex(m.bg);
  scene.fog.color.setHex(m.bg);
  scene.fog.density = m.fog;
  ground.material.color.setHex(m.ground);
  wallMeshes.forEach((w) => w.material.color.setHex(m.wall));
  christmasDecor.visible = (profile.mapId === 'natal');
  kotaDecor.visible = (profile.mapId === 'kota');
  gurunDecor.visible = (profile.mapId === 'gurun');
  hutanDecor.visible = (profile.mapId === 'hutan');
  if (snowPoints) snowPoints.visible = (profile.mapId === 'natal');
  if (fireflyPoints) fireflyPoints.visible = (profile.mapId === 'hutan');
  if (roadLines) roadLines.visible = (profile.mapId === 'kota');
  document.querySelectorAll('.map-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.map === profile.mapId);
  });
}

const REDEEM_CODES = {
  NATAL2026:   { label: '🎄 +$1200 Cash & +1 Granat Awal!', apply: () => { profile.cash += 1200; profile.startGren = Math.min(5, (profile.startGren || 2) + 1); } },
  DEADLINE130: { label: '+$500 Cash & +2 Granat Awal!',     apply: () => { profile.cash += 500; profile.startGren = Math.min(5, (profile.startGren || 2) + 2); } },
  BOSSUPDATE:  { label: '+$750 Cash & +1 Armor Vest!',      apply: () => { profile.cash += 750; profile.armorLv = Math.min(3, (profile.armorLv || 0) + 1); } },
  NUSANTARA:   { label: '+$1000 Cash!',                     apply: () => { profile.cash += 1000; } },
};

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

roadLines = new THREE.Group();
for (let z = -26; z <= 26; z += 8) {
  const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 3.8), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.45 }));
  dash.rotation.x = -Math.PI / 2;
  dash.position.set(0, 0.02, z);
  roadLines.add(dash);
}
scene.add(roadLines);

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
  wallMeshes.push(wall);
  scene.add(wall);
}
// ================= CHRISTMAS DECORATIONS & FALLING SNOW =================
function buildChristmasTree(x, z, sc = 1) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 2.2, 8), new THREE.MeshStandardMaterial({ color: 0x5c3a21 }));
  trunk.position.y = 1.1; tree.add(trunk);
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.85, flatShading: true });
  [0, 1, 2, 3].forEach((i) => {
    const tier = new THREE.Mesh(new THREE.ConeGeometry(2.9 - i * 0.55, 2.6, 9), pineMat);
    tier.position.y = 2.8 + i * 1.65; tier.castShadow = true; tree.add(tier);
  });
  // Glowing golden star topper
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.65), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
  star.position.y = 9.3; tree.add(star);
  // Colorful glowing ornaments
  const ornColors = [0xef4444, 0xfacc15, 0x38bdf8, 0xf472b6, 0x4ade80];
  for (let i = 0; i < 14; i++) {
    const tierIdx = i % 3;
    const ang = (i / 14) * Math.PI * 2 * 2.5;
    const rad = (2.3 - tierIdx * 0.52);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), new THREE.MeshBasicMaterial({ color: ornColors[i % ornColors.length] }));
    orb.position.set(Math.cos(ang) * rad, 2.5 + tierIdx * 1.65, Math.sin(ang) * rad);
    tree.add(orb);
  }
  // Gift boxes beneath tree
  [[1.8, 0.8, 0xdc2626], [-1.7, 1.0, 0x2563eb], [0.5, -1.9, 0x16a34a]].forEach(([gx, gz, col]) => {
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.1), new THREE.MeshStandardMaterial({ color: col }));
    box.position.set(gx, 0.45, gz); tree.add(box);
    const rib = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.2, 0.25), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
    rib.position.set(gx, 0.92, gz); tree.add(rib);
  });
  tree.position.set(x, 0, z); tree.scale.setScalar(sc);
  christmasDecor.add(tree);
}
buildChristmasTree(-18, -16, 1.35);
buildChristmasTree(18, -16, 1.35);
buildChristmasTree(0, -27, 1.75);
// Festive string light orbs along walls
const bulbCols = [0xef4444, 0x4ade80, 0xfacc15, 0x38bdf8];
for (let i = -28; i <= 28; i += 7) {
  const col = bulbCols[Math.abs(i / 7) % bulbCols.length];
  const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 6), new THREE.MeshBasicMaterial({ color: col }));
  b1.position.set(i, 5.8, -ARENA + 1.2); christmasDecor.add(b1);
  const b2 = b1.clone(); b2.position.set(i, 5.8, ARENA - 1.2); christmasDecor.add(b2);
}
scene.add(christmasDecor);

// Falling 3D snow particles
{
  const count = 420;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * ARENA * 2.2;
    positions[i * 3 + 1] = Math.random() * 28;
    positions[i * 3 + 2] = (Math.random() - 0.5) * ARENA * 2.2;
  }
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const sMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.28, transparent: true, opacity: 0.88 });
  snowPoints = new THREE.Points(sGeo, sMat);
  scene.add(snowPoints);
}

// === UNIQUE 3D SCENERY PER MAP ===
// 1. KOTA: Ruined skyline, wooden barricades, streetlamps & burning oil barrels!
for (let i = 0; i < 18; i++) {
  const a = (i / 18) * Math.PI * 2;
  const h = 16 + Math.random() * 28;
  const b = new THREE.Mesh(
    new THREE.BoxGeometry(10 + Math.random() * 8, h, 10 + Math.random() * 8),
    new THREE.MeshStandardMaterial({ color: 0x18151d, roughness: 0.9 })
  );
  b.position.set(Math.cos(a) * 58, h / 2, Math.sin(a) * 58);
  kotaDecor.add(b);
}
[[-12, -10], [12, -10], [-12, 10], [12, 10], [0, -18], [0, 18]].forEach(([x, z]) => {
  const crate = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.8, 1.4), new THREE.MeshStandardMaterial({ color: 0x5c4a38, roughness: 0.9 }));
  crate.position.set(x, 0.9, z); crate.castShadow = true; crate.receiveShadow = true;
  kotaDecor.add(crate);
});
[[-22, -22], [22, -22], [-22, 22], [22, 22]].forEach(([x, z]) => {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 9, 6), new THREE.MeshStandardMaterial({ color: 0x2a2d34 }));
  pole.position.set(x, 4.5, z); kotaDecor.add(pole);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffd166 }));
  bulb.position.set(x, 9.2, z); kotaDecor.add(bulb);
});
// Burning oil barrels in Kota
[[-8, -22], [16, -4], [-16, 6]].forEach(([x, z]) => {
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.5, 10), new THREE.MeshStandardMaterial({ color: 0x991b1b, metalness: 0.6 }));
  drum.position.set(x, 0.75, z); kotaDecor.add(drum);
  const fire = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.2, 7), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
  fire.position.set(x, 1.9, z); kotaDecor.add(fire);
});
scene.add(kotaDecor);

// 2. GURUN: Giant Cacti, Sandstone Ruin Pillars, Pyramids & Sand Dunes!
const cactusMat = new THREE.MeshStandardMaterial({ color: 0x2f855a, roughness: 0.85, flatShading: true });
[[-15, -14], [15, -12], [-20, 8], [20, 12], [-8, -24], [12, 22], [24, -20], [-25, -4]].forEach(([x, z]) => {
  const c = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(0.48, 3.6, 6, 8), cactusMat);
  trunk.position.y = 2.2; c.add(trunk);
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.4, 5, 7), cactusMat);
  arm.position.set(0.75, 2.8, 0); arm.rotation.z = -0.6; c.add(arm);
  c.position.set(x, 0, z); gurunDecor.add(c);
});
// Distant pyramids
[[-50, -52, 24], [52, -46, 20], [0, -64, 28]].forEach(([x, z, sz]) => {
  const pyr = new THREE.Mesh(new THREE.ConeGeometry(sz, sz * 0.9, 4), new THREE.MeshStandardMaterial({ color: 0xc2955d, roughness: 0.95, flatShading: true }));
  pyr.position.set(x, sz * 0.45, z); gurunDecor.add(pyr);
});
// Sandstone ruins & dunes
[[-12, 2], [11, -20], [-22, -22], [22, 20]].forEach(([x, z]) => {
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(2.2, 0), new THREE.MeshStandardMaterial({ color: 0xa16207, flatShading: true }));
  rock.position.set(x, 0.9, z); rock.scale.set(1.4, 0.8, 1.1); gurunDecor.add(rock);
});
scene.add(gurunDecor);

// 3. HUTAN: Dense Dark Pine Trees, Mossy Boulders & Glowing Fireflies!
const barkMat = new THREE.MeshStandardMaterial({ color: 0x4a321f, roughness: 0.95 });
const pineDark = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.9, flatShading: true });
for (let i = 0; i < 18; i++) {
  const a = (i / 18) * Math.PI * 2 + 0.15;
  const rad = 18 + (i % 3) * 6;
  const tr = new THREE.Group();
  const tk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 4.5, 7), barkMat);
  tk.position.y = 2.25; tr.add(tk);
  [0, 1, 2].forEach((k) => {
    const cn = new THREE.Mesh(new THREE.ConeGeometry(2.8 - k * 0.55, 3.2, 8), pineDark);
    cn.position.y = 4.6 + k * 2.0; tr.add(cn);
  });
  tr.position.set(Math.cos(a) * rad, 0, Math.sin(a) * rad);
  hutanDecor.add(tr);
}
[[-10, -8], [11, 9], [-14, 14], [14, -14]].forEach(([x, z]) => {
  const mRock = new THREE.Mesh(new THREE.IcosahedronGeometry(1.9, 0), new THREE.MeshStandardMaterial({ color: 0x365314, flatShading: true }));
  mRock.position.set(x, 0.8, z); mRock.scale.y = 0.65; hutanDecor.add(mRock);
});
scene.add(hutanDecor);

// Floating glowing fireflies for Hutan
{
  const fCount = 120;
  const fp = new Float32Array(fCount * 3);
  for (let i = 0; i < fCount; i++) {
    fp[i * 3] = (Math.random() - 0.5) * ARENA * 1.9;
    fp[i * 3 + 1] = 1 + Math.random() * 10;
    fp[i * 3 + 2] = (Math.random() - 0.5) * ARENA * 1.9;
  }
  const fGeo = new THREE.BufferGeometry();
  fGeo.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  fireflyPoints = new THREE.Points(fGeo, new THREE.PointsMaterial({ color: 0xbef264, size: 0.36, transparent: true, opacity: 0.85 }));
  scene.add(fireflyPoints);
}

applyMap(profile.mapId || 'natal');

// ================= DETAILED NON-BOXY FIRST-PERSON 3D WEAPONS =================
const gunGroup = new THREE.Group();
const gunMeshHolder = new THREE.Group();
const muzzleFlash = new THREE.Mesh(
  new THREE.SphereGeometry(0.16, 10, 10),
  new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0 })
);
muzzleFlash.position.set(0, 0.05, -0.78);
gunGroup.add(gunMeshHolder, muzzleFlash);
gunGroup.position.set(0.32, -0.27, -0.56);
camera.add(gunGroup);

function buildWeaponModel(idx) {
  while (gunMeshHolder.children.length) gunMeshHolder.remove(gunMeshHolder.children[0]);
  const w = WEAPONS[idx] || WEAPONS[0];
  const metalDark = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.25 });
  const accentMat = new THREE.MeshStandardMaterial({ color: w.color, metalness: 0.65, roughness: 0.3, emissive: w.color, emissiveIntensity: 0.16 });
  const glowMat = new THREE.MeshBasicMaterial({ color: idx === 4 ? 0xc084fc : idx === 5 ? 0x4ade80 : 0x38bdf8 });

  // Rounded ergonomic grip
  const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.16, 6, 8), metalDark);
  grip.position.set(0, -0.15, 0.14); grip.rotation.x = 0.25; gunMeshHolder.add(grip);

  if (idx === 0) {
    // Sleek Tactical Pistol
    const slide = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.48, 8), accentMat);
    slide.rotation.x = Math.PI / 2; slide.position.set(0, 0.04, -0.12);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.32, 10), metalDark);
    bar.rotation.x = Math.PI / 2; bar.position.set(0, 0.04, -0.4);
    muzzleFlash.position.set(0, 0.04, -0.6);
    gunMeshHolder.add(slide, bar);
  } else if (idx === 1) {
    // Compact SMG with curved mag & reflex sight
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.56, 10), accentMat);
    body.rotation.x = Math.PI / 2; body.position.set(0, 0.03, -0.15);
    const mag = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.22, 6, 8), metalDark);
    mag.position.set(0, -0.16, -0.18); mag.rotation.x = -0.18;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.38, 10), metalDark);
    bar.rotation.x = Math.PI / 2; bar.position.set(0, 0.03, -0.52);
    const sight = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.01, 6, 12), glowMat);
    sight.position.set(0, 0.13, -0.08);
    muzzleFlash.position.set(0, 0.03, -0.74);
    gunMeshHolder.add(body, mag, bar, sight);
  } else if (idx === 2) {
    // Heavy Dual-Tube Combat Shotgun
    const rec = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.095, 0.58, 10), accentMat);
    rec.rotation.x = Math.PI / 2; rec.position.set(0, 0.02, -0.14);
    const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.04, 0.58, 12), metalDark);
    topBar.rotation.x = Math.PI / 2; topBar.position.set(0, 0.06, -0.5);
    const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.34, 10), accentMat);
    pump.rotation.x = Math.PI / 2; pump.position.set(0, -0.03, -0.44);
    muzzleFlash.position.set(0, 0.06, -0.84);
    gunMeshHolder.add(rec, topBar, pump);
  } else if (idx === 3) {
    // Modern Tactical Assault Rifle with holographic scope
    const rec = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.088, 0.68, 10), accentMat);
    rec.rotation.x = Math.PI / 2; rec.position.set(0, 0.03, -0.18);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.58, 10), metalDark);
    bar.rotation.x = Math.PI / 2; bar.position.set(0, 0.04, -0.62);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.28, 10), metalDark);
    scope.rotation.x = Math.PI / 2; scope.position.set(0, 0.14, -0.1);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.035, 10), glowMat);
    lens.position.set(0, 0.14, 0.042);
    const mag = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.2, 6, 8), metalDark);
    mag.position.set(0, -0.16, -0.2); mag.rotation.x = -0.28;
    muzzleFlash.position.set(0, 0.04, -0.94);
    gunMeshHolder.add(rec, bar, scope, lens, mag);
  } else if (idx === 4) {
    // Long-Barrel Futuristic Sniper Rifle
    const rec = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.082, 0.72, 10), accentMat);
    rec.rotation.x = Math.PI / 2; rec.position.set(0, 0.03, -0.16);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, 0.85, 12), metalDark);
    bar.rotation.x = Math.PI / 2; bar.position.set(0, 0.04, -0.78);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.048, 0.44, 12), metalDark);
    scope.rotation.x = Math.PI / 2; scope.position.set(0, 0.15, -0.18);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.01, 6, 12), glowMat);
    ring.position.set(0, 0.15, 0.04);
    muzzleFlash.position.set(0, 0.04, -1.24);
    gunMeshHolder.add(rec, bar, scope, ring);
  } else {
    // Rotary 6-Barrel Minigun!
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.46, 12), accentMat);
    core.rotation.x = Math.PI / 2; core.position.set(0, -0.02, -0.18);
    for (let b = 0; b < 6; b++) {
      const ang = (b / 6) * Math.PI * 2;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.78, 8), metalDark);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(Math.cos(ang) * 0.085, -0.02 + Math.sin(ang) * 0.085, -0.68);
      gunMeshHolder.add(bar);
    }
    const clamp = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 8, 16), glowMat);
    clamp.position.set(0, -0.02, -0.82);
    muzzleFlash.position.set(0, -0.02, -1.12);
    gunMeshHolder.add(core, clamp);
  }
}
buildWeaponModel(0);

// ================= GAME STATE =================
let mode = 'menu'; // menu | lobby | playing | over
let yaw = 0, pitch = 0;
let px = 0, pz = 0;
let maxHp = 100, hp = 100, cash = 0, score = 0, kills = 0, wave = 1;
let waveLeft = 6, spawnCd = 0.6;
let grenades = 2;
let owned = { 0: true, 1: false, 2: false, 3: false, 4: false, 5: false };
let wIdx = 0;
let ammo = WEAPONS[0].mag;
let reloading = 0;
let fireCd = 0;
let recoil = 0;
let shake = 0;
let autoAim = true;
let activeBoss = null;
let rapidTimer = 0;
let shieldTimer = 0;

const zombies = [];
const fx = [];
const powerups = [];

function spawnPowerup(pos, forcedKind = null) {
  const list = [
    { kind: 'heal',   color: 0x4ade80, label: '💚 +45 HP' },
    { kind: 'rapid',  color: 0xfacc15, label: '⚡ RAPID 7s' },
    { kind: 'shield', color: 0x67e8f9, label: '🛡 SHIELD 6s' },
    { kind: 'cash',   color: 0xfde047, label: '💰 +$150' },
  ];
  const pick = forcedKind ? (list.find((p) => p.kind === forcedKind) || list[0]) : list[Math.floor(Math.random() * list.length)];
  const m = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.62),
    new THREE.MeshBasicMaterial({ color: pick.color })
  );
  m.position.set(pos.x, 1.2, pos.z);
  scene.add(m);
  powerups.push({ mesh: m, ...pick, life: 14 });
}

// ================= ZOMBIE BUILDER =================
function spawnZombie(type = 'walker') {
  const angle = Math.random() * Math.PI * 2;
  const dist = ARENA - 3.5;
  const g = new THREE.Group();
  const isBoss = type === 'boss';
  const isBrute = type === 'brute';
  const isRunner = type === 'runner';
  const scale = isBoss ? 2.45 : isBrute ? 1.55 : isRunner ? 0.92 : 1.0;

  const skinMat = new THREE.MeshStandardMaterial({ color: isBoss ? 0x7f1d1d : isBrute ? 0x365314 : isRunner ? 0x4d7c0f : 0x65a30d, emissive: isBoss ? 0x450a0a : 0x000000, roughness: 0.65 });
  const clothMat = new THREE.MeshStandardMaterial({ color: isBoss ? 0x1c1917 : isBrute ? 0x450a0a : isRunner ? 0x1e293b : (profile.mapId === 'natal' ? 0x991b1b : 0x374151), roughness: 0.85 });

  // Sculpted tapered torso & rounded shoulders (non-boxy!)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.36, 1.25, 10), clothMat);
  torso.position.y = 1.68; torso.castShadow = true;
  [-0.52, 0.52].forEach((sx) => {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 10), clothMat);
    sh.position.set(sx, 2.15, 0); g.add(sh);
  });

  // Rounded sculpted skull/head + jaw
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 12), skinMat);
  head.position.y = 2.68; head.castShadow = true;
  head.userData.isHead = true;
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), skinMat);
  jaw.position.set(0, 2.45, 0.14); jaw.scale.y = 0.72; jaw.userData.isHead = true; g.add(jaw);

  // Festive Santa Hat on Natal map (and Boss!)
  if (profile.mapId === 'natal' || isBoss) {
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.1, 8, 16), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 }));
    brim.rotation.x = Math.PI / 2; brim.position.y = 2.98; g.add(brim);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.82, 10), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.8 }));
    hat.position.set(0, 3.38, -0.08); hat.rotation.x = -0.25; g.add(hat);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    pom.position.set(0, 3.74, -0.26); g.add(pom);
  }

  // Glowing zombie eyes
  [-0.15, 0.15].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), new THREE.MeshBasicMaterial({ color: isRunner || isBrute || isBoss ? 0xef4444 : 0xfde047 }));
    eye.position.set(ex, 2.72, 0.36);
    g.add(eye);
  });

  // Glowing chest core on Boss
  if (isBoss) {
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 10), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    core.position.set(0, 1.82, 0.42); g.add(core);
  }

  // Smooth capsule arms & legs
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.72, 6, 8), skinMat);
  armL.position.set(-0.62, 1.88, 0.38); armL.rotation.x = -1.35;
  const armR = armL.clone(); armR.position.x = 0.62;
  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.68, 6, 8), clothMat);
  legL.position.set(-0.24, 0.52, 0);
  const legR = legL.clone(); legR.position.x = 0.24;

  g.add(torso, head, armL, armR, legL, legR);
  if (isBoss) {
    // Glowing golden-red boss horns/spikes!
    [-0.55, 0.55].forEach((sx) => {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.85, 5), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
      sp.position.set(sx, 2.55, 0);
      g.add(sp);
    });
    document.getElementById('bossBarWrap').classList.remove('hidden');
    document.getElementById('bossName').textContent = `⚠ MUTANT BOSS • WAVE ${wave}`;
    sfx(110, 0.6, 'sawtooth', 0.14, 58);
  }
  g.scale.setScalar(scale);
  g.position.set(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
  scene.add(g);

  const zHp = (isBoss ? 780 : isBrute ? 210 : isRunner ? 42 : 64) * (1 + (wave - 1) * 0.2);
  const z = {
    mesh: g, head, armL, armR, legL, legR, type,
    hp: zHp, maxHp: zHp,
    speed: isBoss ? 3.5 : isBrute ? 3.2 : isRunner ? 7.8 + Math.min(3, wave * 0.25) : 4.2 + Math.min(2.5, wave * 0.2),
    dmg: isBoss ? 30 : isBrute ? 24 : isRunner ? 12 : 14,
    reward: isBoss ? 350 : isBrute ? 90 : isRunner ? 35 : 25,
    atkCd: 0,
    phase: Math.random() * 10,
  };
  g.traverse((c) => { c.userData.zombie = z; });
  zombies.push(z);
  if (isBoss) activeBoss = z;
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

  [0, 1, 2, 3, 4, 5].forEach((i) => {
    const b = document.getElementById('w' + (i + 1));
    if (!b) return;
    b.classList.toggle('active', wIdx === i);
    b.textContent = owned[i] ? `[${i + 1}] ${WEAPONS[i].name}` : `[${i + 1}] ${WEAPONS[i].name} ($${WEAPONS[i].cost})`;
  });
  if (activeBoss) {
    document.getElementById('bossFill').style.width = `${Math.max(0, (activeBoss.hp / activeBoss.maxHp) * 100)}%`;
  }
  const pb = document.getElementById('puBanner');
  if (pb) {
    if (shieldTimer > 0) { pb.textContent = `🛡 SHIELD ${shieldTimer.toFixed(1)}s`; pb.classList.remove('hidden'); }
    else if (rapidTimer > 0) { pb.textContent = `⚡ RAPID FIRE ${rapidTimer.toFixed(1)}s`; pb.classList.remove('hidden'); }
    else { pb.classList.add('hidden'); }
  }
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
  buildWeaponModel(idx);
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
    spawnSpark(z.mesh.position.clone().setY(1.8), z.type === 'boss' ? 0xfacc15 : 0x84cc16, z.type === 'boss' ? 30 : 14);
    const mult = doubleCashEvent ? 2 : 1;
    cash += z.reward * mult;
    score += z.reward * (isHead ? 2 : 1);
    kills += 1;
    if (z.type === 'boss') {
      grenades += 2;
      showPop('BOSS KALAH! +$350 +2💣', '#fde047');
      spawnPowerup(z.mesh.position, 'heal');
      activeBoss = null;
      document.getElementById('bossBarWrap').classList.add('hidden');
    } else if (Math.random() < 0.16) {
      spawnPowerup(z.mesh.position);
    }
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
  fireCd = rapidTimer > 0 ? w.rate * 0.5 : w.rate;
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
  powerups.forEach((p) => scene.remove(p.mesh));
  powerups.length = 0;
  activeBoss = null; rapidTimer = 0; shieldTimer = 0;
  document.getElementById('bossBarWrap').classList.add('hidden');
  applyMap(profile.mapId || 'natal');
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

// ================= ADMIN PANEL (ONLY FOR ACCOUNT: soru2) =================
let doubleCashEvent = false;
let doubleCashEndsAt = 0;
let lastAnnounceTs = Number(localStorage.getItem('dl_last_ann') || 0);
let lastGiftTs = Number(localStorage.getItem('dl_last_gift') || 0);
let lastBossTs = Number(localStorage.getItem('dl_last_boss') || 0);
const adminOverlay = document.getElementById('adminOverlay');

function updateEventBadge() {
  const badge = document.getElementById('eventBadge');
  const timer = document.getElementById('eventTimer');
  if (!badge || !timer) return;
  const rem = Math.max(0, doubleCashEndsAt - Date.now());
  if (rem > 0) {
    doubleCashEvent = true;
    const sec = Math.ceil(rem / 1000);
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    timer.textContent = `${m}:${s}`;
    badge.classList.remove('hidden');
  } else {
    doubleCashEvent = false;
    badge.classList.add('hidden');
  }
}
setInterval(updateEventBadge, 1000);

async function setDoubleCashDuration(minutes) {
  if (!isAdmin()) return;
  if (minutes <= 0) {
    doubleCashEndsAt = 0;
    doubleCashEvent = false;
    await fbPut('rooms/__global__/serverEvent', { doubleCash: false, endsAt: 0, ts: Date.now() });
    showPop('Event 2x Cash dimatikan', '#cbd5e1');
  } else {
    doubleCashEndsAt = Date.now() + minutes * 60 * 1000;
    doubleCashEvent = true;
    await fbPut('rooms/__global__/serverEvent', { doubleCash: true, endsAt: doubleCashEndsAt, ts: Date.now() });
    showPop(`🔥 EVENT 2X CASH AKTIF (${minutes} MENIT)!`, '#fde047');
  }
  updateEventBadge();
}

function openAdmin() {
  if (!isAdmin()) return;
  adminOverlay.classList.remove('hidden');
}
document.getElementById('lobbyAdminBtn').onclick = () => { initAudio(); openAdmin(); };
document.getElementById('hudAdminBtn').onclick = () => { initAudio(); openAdmin(); };
document.getElementById('admClose').onclick = () => adminOverlay.classList.add('hidden');

document.getElementById('admCash').onclick = () => {
  if (!isAdmin()) return;
  profile.cash = (Number(profile.cash) || 0) + 10000;
  cash = (Number(cash) || 0) + 10000;
  saveLocal(); saveCloudProgress(); renderLobbyShop(); updateHUD();
  showPop(`👑 +$10,000! Total: $${profile.cash}`, '#fde047');
  sfx(620, 0.16, 'triangle', 0.08, 980);
};
document.getElementById('admAll').onclick = () => {
  if (!isAdmin()) return;
  [0, 1, 2, 3, 4, 5].forEach((i) => { profile.owned[i] = true; owned[i] = true; });
  profile.armorLv = 3; profile.startGren = 5; grenades = 5; maxHp = 175; hp = maxHp;
  saveLocal(); saveCloudProgress(); renderLobbyShop(); updateHUD();
  showPop('👑 All Weapons + Max Armor!', '#4ade80');
};
document.getElementById('admGiftAll').onclick = async () => {
  if (!isAdmin()) return;
  const ts = Date.now();
  await fbPut('rooms/__global__/globalGift', { amount: 1000, ts });
  showPop('🎁 Gift +$1,000 dikirim ke SEMUA pemain!', '#4ade80');
  pollGlobalEvents();
};
document.getElementById('admBoss').onclick = async () => {
  if (!isAdmin()) return;
  adminOverlay.classList.add('hidden');
  await fbPut('rooms/__global__/globalBoss', { ts: Date.now() });
  if (mode !== 'playing') resetGame();
  spawnZombie('boss');
  updateHUD();
  showPop('👑 BOSS di-spawn untuk SEMUA pemain!', '#f87171');
};
document.getElementById('admWave').onclick = () => {
  if (!isAdmin() || mode !== 'playing') { showPop('Masuk match dulu!', '#fb7185'); return; }
  wave += 1; waveLeft = 6 + wave * 3; updateHUD();
  showPop(`👑 Skip ke Wave ${wave}!`, '#c4b5fd');
};
document.getElementById('admHeal').onclick = () => {
  if (!isAdmin()) return;
  hp = maxHp; updateHUD(); showPop('👑 HP FULL!', '#4ade80');
};
document.getElementById('admEvent').onclick = () => setDoubleCashDuration(5);
document.getElementById('admEv5').onclick = () => setDoubleCashDuration(5);
document.getElementById('admEv10').onclick = () => setDoubleCashDuration(10);
document.getElementById('admEv15').onclick = () => setDoubleCashDuration(15);
document.getElementById('admEvOff').onclick = () => setDoubleCashDuration(0);
document.getElementById('admSendMsg').onclick = async () => {
  if (!isAdmin()) return;
  const txt = document.getElementById('admMsgInput').value.trim();
  if (!txt) return;
  await fbPut('rooms/__global__/announcement', { text: txt, ts: Date.now() });
  document.getElementById('admMsgInput').value = '';
  showPop('✓ Pengumuman terkirim!', '#4ade80');
  pollGlobalEvents();
};
document.getElementById('admResetLb').onclick = async () => {
  if (!isAdmin()) return;
  if (!confirm('Yakin reset SEMUA skor di Leaderboard?')) return;
  await fbDelete('leaderboard');
  showPop('✓ Leaderboard di-reset!', '#fca5a5');
};

// Poll global announcements, 2x Cash event, Global Gift Cash & Global Boss Spawn every 3.5s!
async function pollGlobalEvents() {
  const globalData = await fbGet('rooms/__global__');
  if (!globalData) return;

  // 1. 2x Cash Event
  const ev = globalData.serverEvent;
  if (ev) {
    doubleCashEndsAt = (ev.doubleCash && ev.endsAt) ? ev.endsAt : 0;
    updateEventBadge();
  }

  // 2. Global Announcement (always visible above every screen/modal!)
  const ann = globalData.announcement;
  if (ann && ann.text && ann.ts && ann.ts !== lastAnnounceTs && (Date.now() - ann.ts) < 180000) {
    lastAnnounceTs = ann.ts;
    try { localStorage.setItem('dl_last_ann', String(ann.ts)); } catch {}
    document.getElementById('announceText').textContent = ann.text;
    const ab = document.getElementById('announceBanner');
    ab.classList.remove('hidden');
    setTimeout(() => ab.classList.add('hidden'), 8000);
  }

  // 3. Global Gift Cash (+$1,000 to EVERY online player!)
  const gift = globalData.globalGift;
  if (gift && gift.amount && gift.ts && gift.ts > lastGiftTs && (Date.now() - gift.ts) < 180000) {
    lastGiftTs = gift.ts;
    try { localStorage.setItem('dl_last_gift', String(gift.ts)); } catch {}
    profile.cash = (Number(profile.cash) || 0) + gift.amount;
    cash = (Number(cash) || 0) + gift.amount;
    saveLocal(); saveCloudProgress(); renderLobbyShop(); updateHUD();
    showPop(`🎁 GIFT ADMIN: +$${gift.amount}!`, '#4ade80');
    sfx(620, 0.2, 'triangle', 0.09, 1020);
  }

  // 4. Global Boss Spawn (spawns Boss in every active match!)
  const bossEv = globalData.globalBoss;
  if (bossEv && bossEv.ts && bossEv.ts > lastBossTs && (Date.now() - bossEv.ts) < 60000) {
    lastBossTs = bossEv.ts;
    try { localStorage.setItem('dl_last_boss', String(bossEv.ts)); } catch {}
    if (mode === 'playing' && !isAdmin()) {
      spawnZombie('boss');
      updateHUD();
      showPop('⚠ ADMIN SPAWN BOSS!', '#f87171');
    }
  }
}
pollGlobalEvents();
setInterval(pollGlobalEvents, 3500);
[0, 1, 2, 3, 4, 5].forEach((i) => {
  const wb = document.getElementById('w' + (i + 1));
  if (wb) wb.onclick = () => { initAudio(); selectWeapon(i); };
});
document.querySelectorAll('.map-btn').forEach((btn) => {
  btn.onclick = () => {
    initAudio();
    applyMap(btn.dataset.map);
    saveLocal();
    sfx(520, 0.08, 'sine', 0.06, 700);
  };
});
document.getElementById('redeemBtn').onclick = () => {
  initAudio();
  const code = document.getElementById('codeInput').value.trim().toUpperCase();
  const st = document.getElementById('codeStatus');
  if (!REDEEM_CODES[code]) { st.textContent = '⚠ Kode tidak valid!'; st.style.color = '#fb7185'; return; }
  profile.usedCodes = profile.usedCodes || {};
  if (profile.usedCodes[code]) { st.textContent = '⚠ Kode sudah pernah diklaim!'; st.style.color = '#fbbf24'; return; }
  profile.usedCodes[code] = true;
  REDEEM_CODES[code].apply();
  saveLocal(); saveCloudProgress(); renderLobbyShop();
  st.textContent = `✓ Berhasil! ${REDEEM_CODES[code].label}`;
  st.style.color = '#4ade80';
  document.getElementById('codeInput').value = '';
  sfx(560, 0.22, 'triangle', 0.09, 980);
};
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
  if (e.code === 'Digit5') selectWeapon(4);
  if (e.code === 'Digit6') selectWeapon(5);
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
joyBase.addEventListener('touchstart', (e) => { if (editingHud) return; e.preventDefault(); initAudio(); if (joyId === null) { joyId = e.changedTouches[0].identifier; updJoy(e.changedTouches[0]); } }, { passive: false });
joyBase.addEventListener('touchmove', (e) => { if (editingHud) return; e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === joyId) updJoy(t); }, { passive: false });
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
document.getElementById('mFire').addEventListener('touchstart', (e) => { if (editingHud) return; e.preventDefault(); initAudio(); firing = true; }, { passive: false });
document.getElementById('mFire').addEventListener('touchend', () => { firing = false; });
document.getElementById('mReload').addEventListener('touchstart', (e) => { if (editingHud) return; e.preventDefault(); initAudio(); startReload(); }, { passive: false });
document.getElementById('mGren').addEventListener('touchstart', (e) => { if (editingHud) return; e.preventDefault(); initAudio(); throwGrenade(); }, { passive: false });

// ================= CUSTOM HUD LAYOUT EDITOR (DRAG & RESIZE FOR HP / TABLET) =================
const HUD_LAYOUT_KEY = 'deadline_hud_layout_v1';
let editingHud = false;
let hudPrevMode = 'lobby';
const hudCtrlMap = {
  joy:    { el: document.getElementById('joyBase'), name: 'Analog' },
  fire:   { el: document.getElementById('mFire'),   name: 'Tombol FIRE' },
  reload: { el: document.getElementById('mReload'), name: 'Tombol RELOAD' },
  gren:   { el: document.getElementById('mGren'),   name: 'Tombol GRANAT' },
};
let hudLayout = {};
let selectedCtrl = 'joy';
try {
  const saved = JSON.parse(localStorage.getItem(HUD_LAYOUT_KEY) || '{}');
  if (saved && typeof saved === 'object') hudLayout = saved;
} catch {}

function applyHudLayout() {
  Object.entries(hudCtrlMap).forEach(([k, info]) => {
    const cfg = hudLayout[k];
    if (!info.el) return;
    if (cfg && typeof cfg.left === 'number' && typeof cfg.top === 'number') {
      info.el.style.left = `${cfg.left}px`;
      info.el.style.top = `${cfg.top}px`;
      info.el.style.right = 'auto';
      info.el.style.bottom = 'auto';
    } else {
      info.el.style.left = ''; info.el.style.top = ''; info.el.style.right = ''; info.el.style.bottom = '';
    }
    const sc = (cfg && cfg.scale) ? cfg.scale : 1;
    info.el.style.transform = `scale(${sc})`;
  });
}
applyHudLayout();

const edBar = document.getElementById('hudEditorBar');
const edScale = document.getElementById('edScale');
const edScaleVal = document.getElementById('edScaleVal');
const edSelected = document.getElementById('edSelected');

function selectHudCtrl(key) {
  selectedCtrl = key;
  Object.entries(hudCtrlMap).forEach(([k, info]) => {
    if (info.el) info.el.classList.toggle('selected', k === key);
  });
  edSelected.textContent = hudCtrlMap[key].name;
  const sc = (hudLayout[key] && hudLayout[key].scale) ? hudLayout[key].scale : 1;
  edScale.value = sc;
  edScaleVal.textContent = `${Math.round(sc * 100)}%`;
}

function openHudEditor() {
  hudPrevMode = mode === 'playing' ? 'playing' : 'lobby';
  editingHud = true;
  firing = false;
  document.body.classList.add('editing-hud');
  document.getElementById('lobbyOverlay').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  document.getElementById('mobileUI').classList.remove('hidden');
  edBar.classList.remove('hidden');
  selectHudCtrl(selectedCtrl);
}

function closeHudEditor(save) {
  editingHud = false;
  document.body.classList.remove('editing-hud');
  edBar.classList.add('hidden');
  if (save) {
    try { localStorage.setItem(HUD_LAYOUT_KEY, JSON.stringify(hudLayout)); } catch {}
    showPop('✓ Posisi HUD tersimpan!', '#4ade80');
  }
  if (!isTouch) document.getElementById('mobileUI').classList.add('hidden');
  if (hudPrevMode === 'lobby') {
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('lobbyOverlay').classList.remove('hidden');
  }
}

document.getElementById('hudEditBtn').onclick = () => { initAudio(); openHudEditor(); };
document.getElementById('lobbyHudBtn').onclick = () => { initAudio(); openHudEditor(); };
document.getElementById('edSave').onclick = () => closeHudEditor(true);
document.getElementById('edReset').onclick = () => {
  hudLayout = {};
  try { localStorage.removeItem(HUD_LAYOUT_KEY); } catch {}
  applyHudLayout();
  selectHudCtrl(selectedCtrl);
};
edScale.oninput = () => {
  const sc = parseFloat(edScale.value) || 1;
  hudLayout[selectedCtrl] = { ...(hudLayout[selectedCtrl] || {}), scale: sc };
  edScaleVal.textContent = `${Math.round(sc * 100)}%`;
  applyHudLayout();
};

// Drag logic (works with BOTH touch & mouse!)
let dragKey = null, dragOffX = 0, dragOffY = 0;
function startDragCtrl(key, clientX, clientY) {
  if (!editingHud) return;
  selectHudCtrl(key);
  const el = hudCtrlMap[key].el;
  const r = el.getBoundingClientRect();
  dragKey = key;
  dragOffX = clientX - r.left;
  dragOffY = clientY - r.top;
}
function moveDragCtrl(clientX, clientY) {
  if (!editingHud || !dragKey) return;
  const left = Math.max(4, Math.min(window.innerWidth - 44, clientX - dragOffX));
  const top = Math.max(60, Math.min(window.innerHeight - 44, clientY - dragOffY));
  hudLayout[dragKey] = { ...(hudLayout[dragKey] || {}), left, top };
  applyHudLayout();
}
Object.entries(hudCtrlMap).forEach(([k, info]) => {
  info.el.addEventListener('pointerdown', (e) => {
    if (!editingHud) return;
    e.preventDefault(); e.stopPropagation();
    startDragCtrl(k, e.clientX, e.clientY);
  });
});
window.addEventListener('pointermove', (e) => {
  if (editingHud && dragKey) moveDragCtrl(e.clientX, e.clientY);
});
window.addEventListener('pointerup', () => { dragKey = null; });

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

  if (mode !== 'playing' || editingHud) {
    if (mode !== 'playing') {
      camera.position.set(Math.sin(t * 0.2) * 20, 9, Math.cos(t * 0.2) * 20);
      camera.lookAt(0, 2, 0);
    }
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
  rapidTimer = Math.max(0, rapidTimer - dt);
  shieldTimer = Math.max(0, shieldTimer - dt);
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
    if (wave % 3 === 0) {
      spawnZombie('boss');
      showPop(`⚠ BOSS WAVE ${wave}!`, '#f87171');
    } else {
      showPop(`WAVE ${wave}! +1 💣`, '#4ade80');
      sfx(440, 0.28, 'triangle', 0.09, 780);
    }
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
        if (shieldTimer <= 0) {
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
  }

  // Power-Ups pickup & animation
  for (let i = powerups.length - 1; i >= 0; i--) {
    const p = powerups[i];
    p.life -= dt;
    p.mesh.rotation.y += dt * 3;
    p.mesh.position.y = 1.2 + Math.sin(t * 4 + i) * 0.25;
    if (Math.hypot(p.mesh.position.x - px, p.mesh.position.z - pz) < 2.6) {
      if (p.kind === 'heal') hp = Math.min(maxHp, hp + 45);
      if (p.kind === 'rapid') rapidTimer = 7;
      if (p.kind === 'shield') shieldTimer = 6;
      if (p.kind === 'cash') cash += 150;
      showPop(p.label, '#4ade80');
      sfx(620, 0.18, 'triangle', 0.09, 1080);
      scene.remove(p.mesh); powerups.splice(i, 1); updateHUD(); continue;
    }
    if (p.life <= 0) { scene.remove(p.mesh); powerups.splice(i, 1); }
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

  // Falling 3D snow animation on Natal map
  if (snowPoints && snowPoints.visible) {
    const posArr = snowPoints.geometry.attributes.position.array;
    for (let i = 1; i < posArr.length; i += 3) {
      posArr[i] -= dt * 4.2;
      if (posArr[i] < 0) posArr[i] = 28;
    }
    snowPoints.geometry.attributes.position.needsUpdate = true;
    snowPoints.rotation.y += dt * 0.04;
  }

  if (fireflyPoints && fireflyPoints.visible) {
    fireflyPoints.rotation.y += dt * 0.08;
    fireflyPoints.position.y = Math.sin(t * 1.4) * 0.45;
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
