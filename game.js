import * as THREE from 'three';

// ================= AUTO UPDATE CHECKER (WEB & APK) =================
const GAME_VERSION = '2.5.0';
const SUPPORT_URL = 'https://trakteer.id/laufahrizan_elvaro';
const FOLLOW_URL = 'https://www.tiktok.com/@laufahrizanelvaro';
const IG_URL = 'https://www.instagram.com/laufah_elvaro/';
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
document.getElementById('updClose').onclick = () => document.getElementById('updateBanner').classList.add('hidden');
checkForUpdate();
setInterval(() => { if (mode !== 'playing') checkForUpdate(); }, 60000);

// ================= AUDIO SFX & BACKGROUND MUSIC =================
let audioCtx = null, musicMuted = false, musicTimer = null, musicStep = 0;
function initAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  startMusicLoop();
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
const BASS_LINE = [55, 55, 65.4, 55, 49, 49, 58.3, 49];
const ARP_LINE = [220, 261.6, 329.6, 261.6, 196, 246.9, 293.7, 246.9];
// Modern chill cyber-trap / synthwave lobby progression!
const LOBBY_BASS = [65.4, 65.4, 0, 58.3, 55, 55, 0, 49];
const LOBBY_CHORD = [
  [261.6, 329.6, 392.0],
  [246.9, 293.7, 392.0],
  [220.0, 261.6, 329.6],
  [196.0, 246.9, 293.7],
];
const LOBBY_PLUCK = [523.3, 0, 392.0, 440.0, 493.9, 0, 329.6, 392.0];

function playHat(t, vol = 0.025) {
  const buf = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.04, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = audioCtx.createBufferSource(); src.buffer = buf;
  const f = audioCtx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6500;
  const g = audioCtx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
  src.connect(f); f.connect(g); g.connect(audioCtx.destination); src.start(t);
}

function startMusicLoop() {
  if (musicTimer) return;
  musicTimer = setInterval(() => {
    if (!audioCtx || musicMuted || audioCtx.state !== 'running') return;
    const t = audioCtx.currentTime, idx = musicStep % 8;

    if (mode === 'playing') {
      // Intense zombie battle beat!
      if (idx % 2 === 0) {
        const ko = audioCtx.createOscillator(), kg = audioCtx.createGain();
        ko.type = 'sine'; ko.frequency.setValueAtTime(125, t); ko.frequency.exponentialRampToValueAtTime(38, t + 0.14);
        kg.gain.setValueAtTime(0.12, t); kg.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        ko.connect(kg); kg.connect(audioCtx.destination); ko.start(t); ko.stop(t + 0.19);
      }
      playHat(t, idx % 2 === 0 ? 0.022 : 0.032);
      const lo = audioCtx.createOscillator(), lg = audioCtx.createGain();
      lo.type = 'triangle'; lo.frequency.setValueAtTime(ARP_LINE[idx] * (wave >= 4 ? 1.5 : 1), t);
      lg.gain.setValueAtTime(0.028, t); lg.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      lo.connect(lg); lg.connect(audioCtx.destination); lo.start(t); lo.stop(t + 0.22);
      const bo = audioCtx.createOscillator(), bf = audioCtx.createBiquadFilter(), bg = audioCtx.createGain();
      bo.type = 'sawtooth'; bo.frequency.setValueAtTime(BASS_LINE[idx], t);
      bf.type = 'lowpass'; bf.frequency.setValueAtTime(460, t);
      bg.gain.setValueAtTime(0.052, t); bg.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      bo.connect(bf); bf.connect(bg); bg.connect(audioCtx.destination); bo.start(t); bo.stop(t + 0.24);
    } else {
      // Modern Lobby Cyber-Chill Synthwave groove!
      if (idx === 0 || idx === 5) {
        const ko = audioCtx.createOscillator(), kg = audioCtx.createGain();
        ko.type = 'sine'; ko.frequency.setValueAtTime(105, t); ko.frequency.exponentialRampToValueAtTime(34, t + 0.22);
        kg.gain.setValueAtTime(0.11, t); kg.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
        ko.connect(kg); kg.connect(audioCtx.destination); ko.start(t); ko.stop(t + 0.27);
      }
      playHat(t, idx % 2 === 1 ? 0.024 : 0.012);
      if (idx === 0) {
        const chord = LOBBY_CHORD[Math.floor(musicStep / 8) % LOBBY_CHORD.length];
        chord.forEach((freq) => {
          const co = audioCtx.createOscillator(), cf = audioCtx.createBiquadFilter(), cg = audioCtx.createGain();
          co.type = 'sawtooth'; co.frequency.setValueAtTime(freq, t);
          cf.type = 'lowpass'; cf.frequency.setValueAtTime(900, t);
          cg.gain.setValueAtTime(0.012, t); cg.gain.exponentialRampToValueAtTime(0.0008, t + 1.55);
          co.connect(cf); cf.connect(cg); cg.connect(audioCtx.destination); co.start(t); co.stop(t + 1.6);
        });
      }
      if (LOBBY_PLUCK[idx]) {
        const po = audioCtx.createOscillator(), pg = audioCtx.createGain();
        po.type = 'triangle'; po.frequency.setValueAtTime(LOBBY_PLUCK[idx], t);
        pg.gain.setValueAtTime(0.03, t); pg.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        po.connect(pg); pg.connect(audioCtx.destination); po.start(t); po.stop(t + 0.24);
      }
      if (LOBBY_BASS[idx]) {
        const bo = audioCtx.createOscillator(), bf = audioCtx.createBiquadFilter(), bg = audioCtx.createGain();
        bo.type = 'sawtooth'; bo.frequency.setValueAtTime(LOBBY_BASS[idx], t);
        bf.type = 'lowpass'; bf.frequency.setValueAtTime(320, t);
        bg.gain.setValueAtTime(0.048, t); bg.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
        bo.connect(bf); bf.connect(bg); bg.connect(audioCtx.destination); bo.start(t); bo.stop(t + 0.36);
      }
    }
    musicStep += 1;
  }, 240);
}

// ================= FIREBASE REALTIME DB & AUTH =================
const DB_URL = 'https://zombie-9ab42-default-rtdb.asia-southeast1.firebasedatabase.app';
const FIREBASE_API_KEY = 'AIzaSyCUJx8gu6gGk8xpL6xZKPCw_CX8plHDKLg';
const AUTH_BASE = 'https://identitytoolkit.googleapis.com/v1/accounts';
const MY_ID = localStorage.getItem('deadline_pid') || ('p_' + Math.random().toString(36).slice(2, 10));
localStorage.setItem('deadline_pid', MY_ID);

let authUid = localStorage.getItem('deadline_auth_uid') || '';
let authIdToken = localStorage.getItem('deadline_id_token') || '';
let authRefreshToken = localStorage.getItem('deadline_refresh_token') || '';
let authTokenExpiry = Number(localStorage.getItem('deadline_token_exp') || 0);

function saveAuthSession(uid, idToken, refreshToken, expiresInSec = 3600) {
  authUid = uid || '';
  authIdToken = idToken || '';
  authRefreshToken = refreshToken || '';
  authTokenExpiry = Date.now() + Math.max(60, Number(expiresInSec) - 120) * 1000;
  localStorage.setItem('deadline_auth_uid', authUid);
  localStorage.setItem('deadline_id_token', authIdToken);
  localStorage.setItem('deadline_refresh_token', authRefreshToken);
  localStorage.setItem('deadline_token_exp', String(authTokenExpiry));
}
function clearAuthSession() {
  authUid = ''; authIdToken = ''; authRefreshToken = ''; authTokenExpiry = 0;
  ['deadline_auth_uid', 'deadline_id_token', 'deadline_refresh_token', 'deadline_token_exp', 'deadline_account'].forEach((k) => localStorage.removeItem(k));
  adminUnlocked = false;
}
async function ensureFreshToken() {
  if (!authRefreshToken) return '';
  if (authIdToken && Date.now() < authTokenExpiry) return authIdToken;
  try {
    const r = await fetch(`https://securetoken.googleapis.com/v1/token?key=${FIREBASE_API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(authRefreshToken)}`,
    });
    const d = await r.json();
    if (d && d.id_token) {
      saveAuthSession(d.user_id || authUid, d.id_token, d.refresh_token || authRefreshToken, d.expires_in);
      return d.id_token;
    }
    clearAuthSession();
  } catch {}
  return '';
}
async function dbUrl(path, useAuth = true) {
  const tok = useAuth ? await ensureFreshToken() : '';
  return `${DB_URL}/${path}.json${tok ? `?auth=${encodeURIComponent(tok)}` : ''}`;
}
async function fbPut(path, data, useAuth = true) {
  try {
    const url = await dbUrl(path, useAuth);
    const r = await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    return r.ok;
  } catch { return false; }
}
async function fbGet(path, useAuth = true) {
  try {
    const url = await dbUrl(path, useAuth);
    const r = await fetch(url);
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}
async function fbDelete(path, useAuth = true) {
  try {
    const url = await dbUrl(path, useAuth);
    const r = await fetch(url, { method: 'DELETE' });
    return r.ok;
  } catch { return false; }
}
async function fbAuthCall(endpoint, email, password) {
  const r = await fetch(`${AUTH_BASE}:${endpoint}?key=${FIREBASE_API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  return await r.json();
}
function safeName(s) {
  return (s || 'Survivor').trim().replace(/[^a-zA-Z0-9_\- ]/g, '').slice(0, 16) || 'Survivor';
}
function acctKey(name) {
  return safeName(name).toLowerCase().replace(/\s+/g, '_');
}
function usernameToEmail(name) {
  return `${acctKey(name)}@deadlinefps.game`;
}

// ================= SAVE & PROFILE =================
const SAVE_KEY = 'deadline_fps_best_v2';
let best = { wave: 1, score: 0 };
let profile = {
  cash: 150,
  owned: { 0: true },
  armorLv: 0,     // 0..6 (+25 Max HP each)
  speedLv: 0,     // 0..4 (+12% speed each)
  startGren: 2,   // 2..6
  startMol: 1,    // 1..5
  startTurret: 0, // 0..3
  startWeap: 0,
  mapId: 'natal',
  usedCodes: {},
};
try {
  const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
  if (s) {
    best = s.best || best;
    profile = { ...profile, ...(s.profile || {}) };
    if (!profile.owned) profile.owned = { 0: true };
  }
} catch {}
function saveLocal() { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ best, profile })); } catch {} }
document.getElementById('startWave').textContent = best.wave;
document.getElementById('startScore').textContent = best.score;

let playerName = localStorage.getItem('deadline_nick') || 'Survivor';
let loggedInUser = localStorage.getItem('deadline_account') || '';
let roomCode = '';
// Admin is verified server-side via Firebase Auth UID in RTDB `adminCheck/<uid>: true`!
// NO admin username, email, password, or UID is stored in source code.
let adminUnlocked = false;
function isAdmin() { return adminUnlocked === true; }
async function checkAdminStatus() {
  if (!authUid) { adminUnlocked = false; updateAuthUI(); return false; }
  const flag = await fbGet(`adminCheck/${authUid}`, true);
  adminUnlocked = flag === true;
  updateAuthUI();
  return adminUnlocked;
}
// Secret trigger: Ctrl+Shift+A (PC) or tap LOBBY badge 5× (HP) to re-verify Owner access
let badgeTaps = 0, badgeTapTimer = null;
const lobbyBadgeEl = document.querySelector('#lobbyOverlay .badge');
if (lobbyBadgeEl) {
  lobbyBadgeEl.style.cursor = 'pointer';
  lobbyBadgeEl.addEventListener('click', () => {
    badgeTaps += 1;
    clearTimeout(badgeTapTimer);
    badgeTapTimer = setTimeout(() => { badgeTaps = 0; }, 1400);
    if (badgeTaps >= 5) { badgeTaps = 0; promptAdminUnlock(); }
  });
}
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.shiftKey && e.code === 'KeyA') { e.preventDefault(); promptAdminUnlock(); }
});
async function promptAdminUnlock() {
  if (adminUnlocked) { adminOverlay.classList.remove('hidden'); return; }
  const ok = await checkAdminStatus();
  if (ok) {
    showPop('👑 Owner Panel terbuka!', '#fde047');
    adminOverlay.classList.remove('hidden');
  } else {
    showPop('⛔ Login dulu dengan akun Owner!', '#fb7185');
  }
}

// ================= 14 BALANCED WEAPONS =================
const WEAPONS = [
  { id: 0,  name: 'PISTOL',        cost: 0,     dmg: 32,  rate: 0.24,  mag: 12,  reload: 1.0,  pellets: 1, spread: 0.012, color: 0x94a3b8 },
  { id: 1,  name: 'SMG',           cost: 450,   dmg: 22,  rate: 0.09,  mag: 30,  reload: 1.25, pellets: 1, spread: 0.032, color: 0xfacc15 },
  { id: 2,  name: 'SHOTGUN',       cost: 900,   dmg: 26,  rate: 0.62,  mag: 8,   reload: 1.5,  pellets: 6, spread: 0.085, color: 0xef4444 },
  { id: 3,  name: 'RIFLE',         cost: 1600,  dmg: 44,  rate: 0.13,  mag: 28,  reload: 1.3,  pellets: 1, spread: 0.016, color: 0x38bdf8 },
  { id: 4,  name: 'SNIPER',        cost: 2600,  dmg: 195, rate: 0.85,  mag: 5,   reload: 1.55, pellets: 1, spread: 0.002, color: 0xa855f7 },
  { id: 5,  name: 'MINIGUN',       cost: 4200,  dmg: 28,  rate: 0.055, mag: 80,  reload: 2.0,  pellets: 1, spread: 0.042, color: 0x22c55e },
  { id: 6,  name: 'DUAL PISTOL',   cost: 5500,  dmg: 48,  rate: 0.16,  mag: 24,  reload: 1.15, pellets: 2, spread: 0.028, color: 0xf97316 },
  { id: 7,  name: 'HEAVY LMG',     cost: 7800,  dmg: 62,  rate: 0.11,  mag: 100, reload: 2.2,  pellets: 1, spread: 0.03,  color: 0x64748b },
  { id: 8,  name: 'AUTO SHOTGUN',  cost: 11500, dmg: 38,  rate: 0.28,  mag: 16,  reload: 1.6,  pellets: 6, spread: 0.075, color: 0xdc2626 },
  { id: 9,  name: 'PLASMA RIFLE',  cost: 16500, dmg: 92,  rate: 0.11,  mag: 40,  reload: 1.25, pellets: 1, spread: 0.014, color: 0x06b6d4 },
  { id: 10, name: 'LASER BEAM',    cost: 24000, dmg: 76,  rate: 0.06,  mag: 90,  reload: 1.4,  pellets: 1, spread: 0.006, color: 0xf472b6 },
  { id: 11, name: 'RAILGUN',       cost: 34000, dmg: 460, rate: 0.72,  mag: 8,   reload: 1.5,  pellets: 1, spread: 0.001, color: 0x67e8f9 },
  { id: 12, name: 'ROCKET',        cost: 48000, dmg: 320, rate: 0.95,  mag: 4,   reload: 1.9,  pellets: 1, spread: 0.01,  color: 0xfb923c, splash: 11 },
  { id: 13, name: 'GOLDEN OMEGA',  cost: 75000, dmg: 165, rate: 0.055, mag: 120, reload: 1.1,  pellets: 2, spread: 0.016, color: 0xfde047 },
];

const REDEEM_CODES = {
  NATAL2026:   { label: '🎄 +$1200 & +1 Granat!', apply: () => { profile.cash += 1200; profile.startGren = Math.min(6, (profile.startGren || 2) + 1); } },
  UPDATE200:   { label: '🔥 +$2500 & +1 Molotov!', apply: () => { profile.cash += 2500; profile.startMol = Math.min(5, (profile.startMol || 1) + 1); } },
  DEADLINE130: { label: '+$500 & +2 Granat!', apply: () => { profile.cash += 500; profile.startGren = Math.min(6, (profile.startGren || 2) + 2); } },
  BOSSUPDATE:  { label: '+$750 & +1 Armor!', apply: () => { profile.cash += 750; profile.armorLv = Math.min(6, (profile.armorLv || 0) + 1); } },
  NUSANTARA:   { label: '+$1000 Cash!', apply: () => { profile.cash += 1000; } },
};

// ================= PROCEDURAL GROUND TEXTURES =================
function makeGroundTexture(baseHex, accentHex, speckleHex) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = i % 3 === 0 ? accentHex : speckleHex;
    ctx.globalAlpha = 0.14 + Math.random() * 0.2;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 8, 2 + Math.random() * 6);
  }
  ctx.globalAlpha = 0.18;
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  return tex;
}
const GROUND_TEX = {
  natal: makeGroundTexture('#dceeff', '#ffffff', '#b8d7f5'),
  kota:  makeGroundTexture('#26262d', '#3e3e49', '#19191f'),
  gurun: makeGroundTexture('#c99a5d', '#e4bc82', '#9c6e38'),
  hutan: makeGroundTexture('#1e4229', '#2f633d', '#132919'),
};
const MAPS = {
  natal: { name: 'Natal Salju',  bg: 0x0e223d, wall: 0x9fc2de, fog: 0.015 },
  kota:  { name: 'Kota Malam',   bg: 0x20151b, wall: 0x3b353c, fog: 0.020 },
  gurun: { name: 'Gurun Kering', bg: 0x6b4423, wall: 0x8d6338, fog: 0.016 },
  hutan: { name: 'Hutan Gelap',  bg: 0x0d2119, wall: 0x2d4a34, fog: 0.023 },
};

// ================= THREE.JS SCENE =================
const ARENA = 36;
const canvas = document.getElementById('gameCanvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0e223d);
scene.fog = new THREE.FogExp2(0x0e223d, 0.015);
const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 180);
scene.add(camera);

scene.add(new THREE.HemisphereLight(0xffeedd, 0x1b1926, 1.05));
const dirLight = new THREE.DirectionalLight(0xfff4dd, 1.25);
dirLight.position.set(24, 40, -24);
dirLight.castShadow = true;
scene.add(dirLight);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(ARENA * 2.2, ARENA * 2.2),
  new THREE.MeshStandardMaterial({ map: GROUND_TEX.natal, roughness: 0.9 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const wallMeshes = [];
for (let i = 0; i < 4; i++) {
  const w = new THREE.Mesh(
    new THREE.BoxGeometry(i < 2 ? ARENA * 2 : 2, 5.5, i < 2 ? 2 : ARENA * 2),
    new THREE.MeshStandardMaterial({ color: 0x9fc2de, roughness: 0.85 })
  );
  if (i === 0) w.position.set(0, 2.75, -ARENA);
  if (i === 1) w.position.set(0, 2.75, ARENA);
  if (i === 2) w.position.set(-ARENA, 2.75, 0);
  if (i === 3) w.position.set(ARENA, 2.75, 0);
  w.receiveShadow = true;
  wallMeshes.push(w); scene.add(w);
}

// Per-map 3D environments
const christmasDecor = new THREE.Group();
const kotaDecor = new THREE.Group();
const gurunDecor = new THREE.Group();
const hutanDecor = new THREE.Group();
let snowPoints = null, fireflyPoints = null;

// 1. NATAL
function buildXmasTree(x, z, sc = 1) {
  const tr = new THREE.Group();
  const tk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 2.2, 8), new THREE.MeshStandardMaterial({ color: 0x5c3a21 }));
  tk.position.y = 1.1; tr.add(tk);
  const pm = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.85, flatShading: true });
  [0, 1, 2, 3].forEach((i) => {
    const tier = new THREE.Mesh(new THREE.ConeGeometry(2.9 - i * 0.55, 2.6, 9), pm);
    tier.position.y = 2.8 + i * 1.65; tier.castShadow = true; tr.add(tier);
  });
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.65), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
  star.position.y = 9.3; tr.add(star);
  const oCols = [0xef4444, 0xfacc15, 0x38bdf8, 0xf472b6, 0x4ade80];
  for (let i = 0; i < 14; i++) {
    const ti = i % 3, a = (i / 14) * Math.PI * 5, r = 2.3 - ti * 0.52;
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), new THREE.MeshBasicMaterial({ color: oCols[i % oCols.length] }));
    orb.position.set(Math.cos(a) * r, 2.5 + ti * 1.65, Math.sin(a) * r); tr.add(orb);
  }
  tr.position.set(x, 0, z); tr.scale.setScalar(sc); christmasDecor.add(tr);
}
buildXmasTree(-18, -16, 1.35); buildXmasTree(18, -16, 1.35); buildXmasTree(0, -28, 1.8);
for (let i = -28; i <= 28; i += 7) {
  const c = [0xef4444, 0x4ade80, 0xfacc15, 0x38bdf8][Math.abs(i / 7) % 4];
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 6), new THREE.MeshBasicMaterial({ color: c }));
  b.position.set(i, 5.8, -ARENA + 1.2); christmasDecor.add(b);
  const b2 = b.clone(); b2.position.set(i, 5.8, ARENA - 1.2); christmasDecor.add(b2);
}
scene.add(christmasDecor);
{
  const cnt = 420, pos = new Float32Array(cnt * 3);
  for (let i = 0; i < cnt; i++) { pos[i * 3] = (Math.random() - 0.5) * ARENA * 2.2; pos[i * 3 + 1] = Math.random() * 28; pos[i * 3 + 2] = (Math.random() - 0.5) * ARENA * 2.2; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  snowPoints = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.28, transparent: true, opacity: 0.88 }));
  scene.add(snowPoints);
}

// 2. KOTA
for (let z = -26; z <= 26; z += 8) {
  const d = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 3.8), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.45 }));
  d.rotation.x = -Math.PI / 2; d.position.set(0, 0.03, z); kotaDecor.add(d);
}
for (let i = 0; i < 18; i++) {
  const a = (i / 18) * Math.PI * 2, h = 16 + Math.random() * 30;
  const b = new THREE.Mesh(new THREE.BoxGeometry(10 + Math.random() * 8, h, 10 + Math.random() * 8), new THREE.MeshStandardMaterial({ color: 0x18151d, roughness: 0.9 }));
  b.position.set(Math.cos(a) * 60, h / 2, Math.sin(a) * 60); kotaDecor.add(b);
}
[[-8, -22], [16, -4], [-16, 6]].forEach(([x, z]) => {
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.5, 10), new THREE.MeshStandardMaterial({ color: 0x991b1b, metalness: 0.6 }));
  drum.position.set(x, 0.75, z); kotaDecor.add(drum);
  const fire = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.2, 7), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
  fire.position.set(x, 1.9, z); kotaDecor.add(fire);
});
scene.add(kotaDecor);

// 3. GURUN
const cMat = new THREE.MeshStandardMaterial({ color: 0x2f855a, flatShading: true });
[[-15, -14], [15, -12], [-20, 8], [20, 12], [-8, -24], [12, 22], [24, -20]].forEach(([x, z]) => {
  const cg = new THREE.Group();
  const tk = new THREE.Mesh(new THREE.CapsuleGeometry(0.48, 3.6, 6, 8), cMat); tk.position.y = 2.2; cg.add(tk);
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.4, 5, 7), cMat); arm.position.set(0.75, 2.8, 0); arm.rotation.z = -0.6; cg.add(arm);
  cg.position.set(x, 0, z); gurunDecor.add(cg);
});
[[-50, -52, 24], [52, -46, 20], [0, -64, 28]].forEach(([x, z, sz]) => {
  const p = new THREE.Mesh(new THREE.ConeGeometry(sz, sz * 0.9, 4), new THREE.MeshStandardMaterial({ color: 0xc2955d, flatShading: true }));
  p.position.set(x, sz * 0.45, z); gurunDecor.add(p);
});
scene.add(gurunDecor);

// 4. HUTAN
const barkM = new THREE.MeshStandardMaterial({ color: 0x4a321f });
const pineM = new THREE.MeshStandardMaterial({ color: 0x14532d, flatShading: true });
for (let i = 0; i < 18; i++) {
  const a = (i / 18) * Math.PI * 2 + 0.15, rad = 18 + (i % 3) * 6;
  const tg = new THREE.Group();
  const tk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 4.5, 7), barkM); tk.position.y = 2.25; tg.add(tk);
  [0, 1, 2].forEach((k) => { const cn = new THREE.Mesh(new THREE.ConeGeometry(2.8 - k * 0.55, 3.2, 8), pineM); cn.position.y = 4.6 + k * 2; tg.add(cn); });
  tg.position.set(Math.cos(a) * rad, 0, Math.sin(a) * rad); hutanDecor.add(tg);
}
scene.add(hutanDecor);
{
  const fc = 120, fp = new Float32Array(fc * 3);
  for (let i = 0; i < fc; i++) { fp[i * 3] = (Math.random() - 0.5) * ARENA * 1.9; fp[i * 3 + 1] = 1 + Math.random() * 10; fp[i * 3 + 2] = (Math.random() - 0.5) * ARENA * 1.9; }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  fireflyPoints = new THREE.Points(fg, new THREE.PointsMaterial({ color: 0xbef264, size: 0.36, transparent: true, opacity: 0.85 }));
  scene.add(fireflyPoints);
}

function applyMap(mapId) {
  const m = MAPS[mapId] || MAPS.natal;
  profile.mapId = MAPS[mapId] ? mapId : 'natal';
  scene.background.setHex(m.bg);
  scene.fog.color.setHex(m.bg);
  scene.fog.density = m.fog;
  ground.material.map = GROUND_TEX[profile.mapId];
  ground.material.needsUpdate = true;
  wallMeshes.forEach((w) => w.material.color.setHex(m.wall));
  christmasDecor.visible = profile.mapId === 'natal';
  kotaDecor.visible = profile.mapId === 'kota';
  gurunDecor.visible = profile.mapId === 'gurun';
  hutanDecor.visible = profile.mapId === 'hutan';
  if (snowPoints) snowPoints.visible = profile.mapId === 'natal';
  if (fireflyPoints) fireflyPoints.visible = profile.mapId === 'hutan';
  document.querySelectorAll('.map-btn').forEach((b) => b.classList.toggle('active', b.dataset.map === profile.mapId));
}
applyMap(profile.mapId || 'natal');

// ================= 14 SCULPTED 3D WEAPON VIEWMODELS =================
const gunGroup = new THREE.Group();
const gunMeshHolder = new THREE.Group();
const muzzleFlash = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0 }));
gunGroup.add(gunMeshHolder, muzzleFlash);
gunGroup.position.set(0.32, -0.27, -0.56);
camera.add(gunGroup);

function buildWeaponModel(idx) {
  while (gunMeshHolder.children.length) gunMeshHolder.remove(gunMeshHolder.children[0]);
  const w = WEAPONS[idx] || WEAPONS[0];
  const dark = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.25 });
  const acc = new THREE.MeshStandardMaterial({ color: w.color, metalness: 0.65, roughness: 0.25, emissive: w.color, emissiveIntensity: idx >= 9 ? 0.35 : 0.14 });
  const glow = new THREE.MeshBasicMaterial({ color: w.color });

  const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.16, 6, 8), dark);
  grip.position.set(0, -0.15, 0.14); grip.rotation.x = 0.25; gunMeshHolder.add(grip);

  if (idx === 5 || idx === 13) {
    // Rotary multi-barrel Minigun / Golden Omega
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.48, 12), acc);
    core.rotation.x = Math.PI / 2; core.position.set(0, -0.02, -0.18); gunMeshHolder.add(core);
    for (let b = 0; b < 6; b++) {
      const a = (b / 6) * Math.PI * 2;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.82, 8), idx === 13 ? acc : dark);
      bar.rotation.x = Math.PI / 2; bar.position.set(Math.cos(a) * 0.085, -0.02 + Math.sin(a) * 0.085, -0.68); gunMeshHolder.add(bar);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 8, 16), glow);
    ring.position.set(0, -0.02, -0.82); gunMeshHolder.add(ring);
    muzzleFlash.position.set(0, -0.02, -1.14);
  } else if (idx === 6) {
    // Dual Pistols side-by-side!
    [-0.18, 0.18].forEach((ox) => {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.48, 8), acc);
      s.rotation.x = Math.PI / 2; s.position.set(ox, 0.03, -0.18); gunMeshHolder.add(s);
    });
    muzzleFlash.position.set(0, 0.03, -0.52);
  } else if (idx === 12) {
    // Rocket Launcher tube
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.15, 12), acc);
    tube.rotation.x = Math.PI / 2; tube.position.set(0, 0.04, -0.35); gunMeshHolder.add(tube);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 10), glow);
    tip.rotation.x = -Math.PI / 2; tip.position.set(0, 0.04, -0.95); gunMeshHolder.add(tip);
    muzzleFlash.position.set(0, 0.04, -1.12);
  } else {
    // Sleek sculpted tactical receiver + barrel + scope
    const recLen = idx === 4 || idx === 11 ? 0.72 : idx === 0 ? 0.46 : 0.62;
    const barLen = idx === 4 || idx === 11 ? 0.88 : idx === 0 ? 0.32 : 0.56;
    const rec = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.088, recLen, 10), acc);
    rec.rotation.x = Math.PI / 2; rec.position.set(0, 0.03, -0.16); gunMeshHolder.add(rec);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.035, barLen, 10), dark);
    bar.rotation.x = Math.PI / 2; bar.position.set(0, 0.04, -0.22 - barLen * 0.62); gunMeshHolder.add(bar);
    if (idx >= 3) {
      const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 10), dark);
      sc.rotation.x = Math.PI / 2; sc.position.set(0, 0.14, -0.14); gunMeshHolder.add(sc);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.036, 10), glow);
      lens.position.set(0, 0.14, 0.032); gunMeshHolder.add(lens);
    }
    if (idx === 9 || idx === 10 || idx === 11) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 8, 14), glow);
      coil.position.set(0, 0.04, -0.62); gunMeshHolder.add(coil);
    }
    muzzleFlash.position.set(0, 0.04, -0.28 - barLen * 1.15);
  }
}
buildWeaponModel(0);

// ================= SCULPTED 3D FACE HELPER (for Teammates & Zombies!) =================
function addHumanFace(headGroup, isZombie = false, eyeCol = 0xfde047) {
  [-0.14, 0.14].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(isZombie ? 0.078 : 0.062, 8, 8), new THREE.MeshBasicMaterial({ color: isZombie ? eyeCol : 0xffffff }));
    eye.position.set(ex, 0.05, 0.34); headGroup.add(eye);
    if (!isZombie) {
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), new THREE.MeshBasicMaterial({ color: 0x0f172a }));
      pupil.position.set(ex, 0.05, 0.39); headGroup.add(pupil);
    }
    // Eyebrow
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.04), new THREE.MeshBasicMaterial({ color: isZombie ? 0x1a2e05 : 0x27272a }));
    brow.position.set(ex, 0.14, 0.35); brow.rotation.z = isZombie ? (ex < 0 ? -0.32 : 0.32) : 0; headGroup.add(brow);
  });
  // Nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 6), new THREE.MeshStandardMaterial({ color: isZombie ? 0x4d7c0f : 0xf1c27d }));
  nose.rotation.x = Math.PI / 2; nose.position.set(0, -0.02, 0.40); headGroup.add(nose);
  // Mouth (+ teeth for zombie!)
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.24, isZombie ? 0.10 : 0.045, 0.05), new THREE.MeshBasicMaterial({ color: isZombie ? 0x450a0a : 0x7c2d12 }));
  mouth.position.set(0, -0.14, 0.34); headGroup.add(mouth);
  if (isZombie) {
    [-0.06, 0, 0.06].forEach((tx) => {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.04, 0.04), new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
      tooth.position.set(tx, -0.11, 0.365); headGroup.add(tooth);
    });
  }
}

// ================= GAME STATE =================
let mode = 'menu'; // menu | lobby | playing | paused | over
let yaw = 0, pitch = 0, px = 0, pz = 0, py = 0, vy = 0, grounded = true;
let maxHp = 100, hp = 100, cash = 150, score = 0, kills = 0, wave = 1;
let waveLeft = 6, spawnCd = 0.6;
let grenades = 2, molotovs = 1, turretStock = 0;
let owned = { 0: true };
let wIdx = 0, ammo = WEAPONS[0].mag, reloading = 0, fireCd = 0, recoil = 0, shake = 0;
let dashCd = 0, dashTime = 0, dashDir = new THREE.Vector3();
let autoAim = true, lockedZombie = null, activeBoss = null, rapidTimer = 0, shieldTimer = 0;
let editingHud = false, hudPrevMode = 'lobby';
let pendingGlobalBoss = false;

const zombies = [], fx = [], powerups = [], acidShots = [], firePools = [], turrets = [];
const remotePlayers = {};

// 3 Tactical Turret Pads in every map (walk onto one while holding a Turret to auto-deploy!)
const turretPads = [];
[[0, -10], [-14, 10], [14, 10]].forEach(([tx, tz]) => {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.3, 1.9, 20),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(tx, 0.08, tz);
  scene.add(ring);
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(1.25, 1.4, 0.16, 12),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0x0284c7, emissiveIntensity: 0.25 })
  );
  disc.position.set(tx, 0.08, tz);
  scene.add(disc);
  turretPads.push({ x: tx, z: tz, ring, disc, occupied: false });
});

// ================= 7 ZOMBIE VARIATIONS =================
const Z_TYPES = {
  walker:   { hp: 64,  spd: 4.2, dmg: 14, rwd: 28,  sc: 1.0,  skin: 0x65a30d, cloth: 0x374151, eye: 0xfde047 },
  runner:   { hp: 44,  spd: 8.2, dmg: 12, rwd: 38,  sc: 0.92, skin: 0x4d7c0f, cloth: 0x1e293b, eye: 0xef4444 },
  crawler:  { hp: 50,  spd: 6.8, dmg: 14, rwd: 42,  sc: 0.72, skin: 0x22c55e, cloth: 0x14532d, eye: 0xa3e635 },
  spitter:  { hp: 58,  spd: 3.9, dmg: 14, rwd: 55,  sc: 1.02, skin: 0x7e22ce, cloth: 0x3b0764, eye: 0xe879f9 },
  exploder: { hp: 42,  spd: 6.2, dmg: 34, rwd: 60,  sc: 1.05, skin: 0xea580c, cloth: 0x7c2d12, eye: 0xfde047 },
  brute:    { hp: 220, spd: 3.3, dmg: 24, rwd: 95,  sc: 1.55, skin: 0x365314, cloth: 0x450a0a, eye: 0xef4444 },
  boss:     { hp: 820, spd: 3.5, dmg: 32, rwd: 420, sc: 2.45, skin: 0x7f1d1d, cloth: 0x1c1917, eye: 0xfacc15 },
};

function spawnZombie(type = 'walker', forcedPos = null, forcedId = null) {
  const cfg = Z_TYPES[type] || Z_TYPES.walker;
  const isBoss = type === 'boss';
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: cfg.skin, roughness: 0.65, emissive: type === 'exploder' ? 0x9a3412 : (isBoss ? 0x450a0a : 0x000000) });
  const clothMat = new THREE.MeshStandardMaterial({ color: (profile.mapId === 'natal' && type === 'walker') ? 0x991b1b : cfg.cloth, roughness: 0.85 });

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.36, 1.25, 10), clothMat);
  torso.position.y = type === 'crawler' ? 1.0 : 1.68; torso.castShadow = true; g.add(torso);
  [-0.52, 0.52].forEach((sx) => {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 10), clothMat);
    sh.position.set(sx, type === 'crawler' ? 1.45 : 2.15, 0); g.add(sh);
  });

  const headPivot = new THREE.Group();
  headPivot.position.set(0, type === 'crawler' ? 1.82 : 2.68, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 12), skinMat);
  head.castShadow = true; head.userData.isHead = true; headPivot.add(head);
  addHumanFace(headPivot, true, cfg.eye);

  if (profile.mapId === 'natal' || isBoss) {
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.09, 8, 14), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
    brim.rotation.x = Math.PI / 2; brim.position.y = 0.3; headPivot.add(brim);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.78, 10), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
    hat.position.set(0, 0.68, -0.06); hat.rotation.x = -0.22; headPivot.add(hat);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    pom.position.set(0, 1.02, -0.22); headPivot.add(pom);
  }
  g.add(headPivot);

  if (isBoss) {
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    core.position.set(0, 1.82, 0.44); g.add(core);
    document.getElementById('bossBarWrap').classList.remove('hidden');
    document.getElementById('bossName').textContent = `⚠ MUTANT BOSS • WAVE ${wave}`;
    sfx(110, 0.55, 'sawtooth', 0.14, 58);
  }
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.72, 6, 8), skinMat);
  armL.position.set(-0.62, type === 'crawler' ? 1.25 : 1.88, 0.38); armL.rotation.x = -1.35;
  const armR = armL.clone(); armR.position.x = 0.62;
  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.68, 6, 8), clothMat);
  legL.position.set(-0.24, 0.52, 0);
  const legR = legL.clone(); legR.position.x = 0.24;
  g.add(armL, armR, legL, legR);

  const a = Math.random() * Math.PI * 2;
  g.scale.setScalar(cfg.sc);
  g.position.set(forcedPos ? forcedPos.x : Math.cos(a) * (ARENA - 3.5), 0, forcedPos ? forcedPos.z : Math.sin(a) * (ARENA - 3.5));
  scene.add(g);

  const zHp = cfg.hp * (1 + (wave - 1) * 0.2);
  const z = {
    id: forcedId || ('z_' + Math.random().toString(36).slice(2, 7)),
    mesh: g, head, armL, armR, legL, legR, type,
    hp: zHp, maxHp: zHp, speed: cfg.spd + Math.min(2.5, wave * 0.18),
    dmg: cfg.dmg, reward: cfg.rwd, atkCd: 0, shootCd: 2.2, phase: Math.random() * 10,
  };
  g.traverse((c) => { c.userData.zombie = z; });
  zombies.push(z);
  if (isBoss) activeBoss = z;
  return z;
}

function spawnSpark(pos, color, count = 8) {
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 5, 5), new THREE.MeshBasicMaterial({ color, transparent: true }));
    m.position.copy(pos);
    const vel = new THREE.Vector3((Math.random() - 0.5) * 10, Math.random() * 6 + 2, (Math.random() - 0.5) * 10);
    scene.add(m); fx.push({ mesh: m, vel, life: 0.4 });
  }
}

function spawnPowerup(pos, forcedKind = null) {
  const list = [
    { kind: 'heal',   color: 0x4ade80, label: '💚 +50 HP' },
    { kind: 'rapid',  color: 0xfacc15, label: '⚡ RAPID 7s' },
    { kind: 'shield', color: 0x67e8f9, label: '🛡 SHIELD 6s' },
    { kind: 'cash',   color: 0xfde047, label: '💰 +$200' },
  ];
  const pick = forcedKind ? list.find((p) => p.kind === forcedKind) : list[Math.floor(Math.random() * list.length)];
  const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.62), new THREE.MeshBasicMaterial({ color: pick.color }));
  m.position.set(pos.x, 1.2, pos.z); scene.add(m);
  powerups.push({ mesh: m, ...pick, life: 14 });
}

function showPop(txt, col = '#fde047') {
  const el = document.getElementById('popMsg');
  el.textContent = txt; el.style.color = col; el.classList.remove('hidden');
  clearTimeout(showPop._t);
  showPop._t = setTimeout(() => el.classList.add('hidden'), 750);
}

// ================= COMBAT & ITEMS =================
function updateHUD() {
  document.getElementById('waveText').textContent = wave;
  document.getElementById('leftText').textContent = zombies.length + waveLeft;
  document.getElementById('cashText').textContent = '$' + cash;
  document.getElementById('scoreText').textContent = score;
  document.getElementById('hpText').textContent = `${Math.max(0, Math.ceil(hp))}/${maxHp}`;
  document.getElementById('hpFill').style.width = `${Math.max(0, (hp / maxHp) * 100)}%`;
  document.getElementById('ammoText').textContent = reloading > 0 ? 'RELOAD...' : `${ammo} / ${WEAPONS[wIdx].mag}`;
  document.getElementById('grenCount').textContent = grenades;
  document.getElementById('molCount').textContent = molotovs;
  document.getElementById('turCount').textContent = turretStock;
  document.getElementById('curWeapLbl').textContent = WEAPONS[wIdx].name;
  if (activeBoss) document.getElementById('bossFill').style.width = `${Math.max(0, (activeBoss.hp / activeBoss.maxHp) * 100)}%`;
  const pb = document.getElementById('puBanner');
  if (shieldTimer > 0) { pb.textContent = `🛡 SHIELD ${shieldTimer.toFixed(1)}s`; pb.classList.remove('hidden'); }
  else if (rapidTimer > 0) { pb.textContent = `⚡ RAPID ${rapidTimer.toFixed(1)}s`; pb.classList.remove('hidden'); }
  else pb.classList.add('hidden');
}

function selectWeapon(idx) {
  if (!owned[idx]) return;
  wIdx = idx; ammo = WEAPONS[idx].mag; reloading = 0;
  buildWeaponModel(idx); updateHUD();
}
function cycleWeapon(dir) {
  const list = WEAPONS.filter((w) => owned[w.id]).map((w) => w.id);
  if (list.length <= 1) return;
  const pos = list.indexOf(wIdx);
  selectWeapon(list[(pos + dir + list.length) % list.length]);
}
function startReload() {
  if (reloading > 0 || ammo === WEAPONS[wIdx].mag) return;
  reloading = WEAPONS[wIdx].reload; sfx(220, 0.16, 'square', 0.06, 140); updateHUD();
}
function triggerDash() {
  if (mode !== 'playing' || dashCd > 0) return;
  dashCd = 2.0; dashTime = 0.22;
  const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const rgt = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const moveF = ((keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0)) - joyVec.z;
  const moveR = ((keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0)) + joyVec.x;
  const dir = new THREE.Vector3().addScaledVector(fwd, moveF).addScaledVector(rgt, moveR);
  if (dir.lengthSq() > 0.01) dir.normalize();
  else dir.copy(fwd);
  dashDir.copy(dir);
  sfx(340, 0.16, 'sawtooth', 0.09, 760);
  showPop('💨 DASH!', '#c4b5fd');
}
function triggerJump() {
  if (mode !== 'playing' || !grounded) return;
  vy = 11.2; grounded = false;
  sfx(260, 0.12, 'sine', 0.06, 480);
}
function throwGrenade() {
  if (grenades <= 0 || mode !== 'playing') return;
  grenades -= 1; sfx(140, 0.45, 'sawtooth', 0.12, 42); shake = 0.65;
  const bp = new THREE.Vector3(px, 1.0, pz).addScaledVector(new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), 9);
  spawnSpark(bp, 0xf97316, 26); showPop('BOOM!', '#fb923c');
  for (let i = zombies.length - 1; i >= 0; i--) {
    if (zombies[i].mesh.position.distanceTo(bp) < 12) damageZombie(zombies[i], i, 220, false);
  }
  updateHUD();
}
function throwMolotov() {
  if (molotovs <= 0 || mode !== 'playing') return;
  molotovs -= 1; sfx(210, 0.35, 'triangle', 0.1, 80);
  const fp = new THREE.Vector3(px, 0.12, pz).addScaledVector(new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), 8);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(6.2, 20), new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.72 }));
  pool.rotation.x = -Math.PI / 2; pool.position.copy(fp); scene.add(pool);
  firePools.push({ mesh: pool, pos: fp, life: 5.0, tick: 0 });
  showPop('🔥 MOLOTOV!', '#fb923c'); updateHUD();
}
function placeTurret(atPos = null, pad = null) {
  if (turretStock <= 0 || mode !== 'playing') return;
  turretStock -= 1;
  const tg = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 1.2, 8), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7 }));
  base.position.y = 0.6;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 10), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.4 }));
  head.position.y = 1.45;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.1, 8), new THREE.MeshStandardMaterial({ color: 0xfde047 }));
  bar.rotation.x = Math.PI / 2; bar.position.set(0, 1.45, -0.65);
  tg.add(base, head, bar);
  tg.position.set(atPos ? atPos.x : px - Math.sin(yaw) * 3, 0, atPos ? atPos.z : pz - Math.cos(yaw) * 3);
  scene.add(tg);
  if (pad) pad.occupied = true;
  turrets.push({ mesh: tg, life: 22, cd: 0.25, pad });
  showPop('🤖 TURRET AKTIF (22s)!', '#38bdf8'); updateHUD();
}

function damageZombie(z, idx, dmg, isHead) {
  z.hp -= dmg;
  const hm = document.getElementById('hitMark');
  hm.style.opacity = '1'; setTimeout(() => { hm.style.opacity = '0'; }, 75);
  if (isHead) { showPop('HEADSHOT! x2.5', '#fde047'); sfx(960, 0.06, 'triangle', 0.07, 1280); }
  if (z.hp <= 0) {
    spawnSpark(z.mesh.position.clone().setY(1.8), z.type === 'boss' ? 0xfacc15 : 0x84cc16, z.type === 'boss' ? 32 : 12);
    if (z.type === 'exploder') {
      spawnSpark(z.mesh.position, 0xf97316, 22);
      if (Math.hypot(z.mesh.position.x - px, z.mesh.position.z - pz) < 6 && shieldTimer <= 0 && dashTime <= 0) hp -= 18;
    }
    cash += z.reward * ((doubleCashEvent || currentHourly === 'cash2x') ? 2 : 1);
    score += Math.round(z.reward * (isHead ? 2 : 1) * (currentHourly === 'score15' ? 1.5 : 1));
    kills += 1;
    if (z.type === 'boss') {
      grenades += 2; spawnPowerup(z.mesh.position, 'heal');
      showPop('BOSS KALAH! +$420 +2💣', '#fde047');
      activeBoss = null;
      if (!zombies.some((o, oi) => oi !== idx && o.type === 'boss')) document.getElementById('bossBarWrap').classList.add('hidden');
    } else if (Math.random() < (currentHourly === 'lucky' ? 0.34 : 0.16)) spawnPowerup(z.mesh.position);
    scene.remove(z.mesh); zombies.splice(idx, 1);
  }
}

const raycaster = new THREE.Raycaster();
function fireWeapon() {
  if (mode !== 'playing' || reloading > 0 || fireCd > 0) return;
  if (ammo <= 0) { startReload(); return; }
  const w = WEAPONS[wIdx];
  ammo -= 1; fireCd = w.rate * (rapidTimer > 0 ? 0.5 : (currentHourly === 'rapid' ? 0.6 : 1));
  recoil = 0.13; shake = Math.max(shake, w.splash ? 0.25 : 0.06);
  muzzleFlash.material.opacity = 1;
  sfx(w.id >= 9 ? 420 : (w.id === 2 || w.id === 8 ? 150 : 280), 0.1, 'sawtooth', 0.08, 65);

  for (let p = 0; p < w.pellets; p++) {
    if (autoAim && lockedZombie && zombies.includes(lockedZombie) && document.pointerLockElement !== canvas) {
      // Balanced auto-aim: hits reliably with natural spread (no instant aimbot!)
      const aimY = lockedZombie.type === 'boss' ? 3.4 : lockedZombie.type === 'crawler' ? 1.15 : 1.85;
      const targetPos = new THREE.Vector3(lockedZombie.mesh.position.x, aimY, lockedZombie.mesh.position.z);
      const dir = targetPos.sub(camera.position).normalize();
      const sp = w.spread + 0.026;
      dir.x += (Math.random() - 0.5) * sp;
      dir.y += (Math.random() - 0.5) * sp;
      dir.z += (Math.random() - 0.5) * sp;
      dir.normalize();
      raycaster.set(camera.position, dir);
    } else {
      raycaster.setFromCamera(new THREE.Vector2((Math.random() - 0.5) * w.spread * 2, (Math.random() - 0.5) * w.spread * 2), camera);
    }
    const hits = raycaster.intersectObjects(zombies.map((z) => z.mesh), true);
    if (hits.length > 0) {
      const hit = hits[0], z = hit.object.userData.zombie;
      if (z) {
        if (w.splash) {
          spawnSpark(hit.point, 0xfb923c, 22);
          for (let k = zombies.length - 1; k >= 0; k--) {
            if (zombies[k].mesh.position.distanceTo(hit.point) < w.splash) damageZombie(zombies[k], k, w.dmg, false);
          }
        } else {
          const isHead = !!hit.object.userData.isHead;
          const idx = zombies.indexOf(z);
          if (idx >= 0) { spawnSpark(hit.point, isHead ? 0xfde047 : 0xef4444, 5); damageZombie(z, idx, w.dmg * (isHead ? 2.5 : 1), isHead); }
        }
      }
    }
  }
  if (ammo <= 0) startReload();
  updateHUD();
}

// ================= AUTH, CLOUD SAVE, MABAR WAVE SYNC & GLOBAL EVENTS =================
const nickInput = document.getElementById('nickInput');
const passInput = document.getElementById('passInput');
const authStatus = document.getElementById('authStatus');
const logoutBtn = document.getElementById('logoutBtn');
const loginBtn = document.getElementById('loginBtn');
const regBtn = document.getElementById('regBtn');
const roomInput = document.getElementById('roomInput');
const roomStatus = document.getElementById('roomStatus');
const teamHud = document.getElementById('teamHud');
nickInput.value = loggedInUser || playerName;

function updateAuthUI() {
  if (loggedInUser && authUid) {
    authStatus.textContent = isAdmin() ? `👑 OWNER aktif: ${playerName}` : `✓ Akun aktif: ${playerName} (Cloud Save ON)`;
    authStatus.style.color = isAdmin() ? '#fde047' : '#4ade80';
    nickInput.disabled = true; passInput.disabled = true;
    loginBtn.classList.add('hidden'); regBtn.classList.add('hidden'); logoutBtn.classList.remove('hidden');
  } else {
    authStatus.textContent = 'Guest Mode • Daftar/Masuk biar progres aman & masuk Leaderboard!';
    authStatus.style.color = '#93c5fd';
    nickInput.disabled = false; passInput.disabled = false;
    loginBtn.classList.remove('hidden'); regBtn.classList.remove('hidden'); logoutBtn.classList.add('hidden');
  }
  document.getElementById('lobbyAdminBtn').classList.toggle('hidden', !isAdmin());
  document.getElementById('hudAdminBtn').classList.toggle('hidden', !isAdmin());
}
updateAuthUI();
if (authRefreshToken) checkAdminStatus();

async function saveCloudProgress() {
  if (!authUid) return;
  const ex = await fbGet(`leaderboard/${authUid}`, true);
  await fbPut(`leaderboard/${authUid}`, { name: playerName, wave: Math.max(best.wave, ex?.wave || 1), score: Math.max(best.score, ex?.score || 0), updated: Date.now() }, true);
  if (loggedInUser) {
    const acc = (await fbGet(`accounts/${authUid}`, true)) || {};
    acc.name = playerName;
    acc.bestWave = Math.max(best.wave, acc.bestWave || 1);
    acc.bestScore = Math.max(best.score, acc.bestScore || 0);
    acc.profile = profile;
    await fbPut(`accounts/${authUid}`, acc, true);
  }
}

regBtn.onclick = async () => {
  initAudio();
  const u = safeName(nickInput.value), pw = passInput.value;
  if (u.length < 2 || pw.length < 6) { authStatus.textContent = 'Username min 2 & Sandi min 6 karakter!'; return; }
  authStatus.textContent = 'Mendaftarkan akun...';
  const res = await fbAuthCall('signUp', usernameToEmail(u), pw);
  if (res.error) {
    const msg = res.error.message || '';
    if (msg.includes('EMAIL_EXISTS')) authStatus.textContent = '⚠ Username sudah dipakai! Klik MASUK.';
    else if (msg.includes('WEAK_PASSWORD')) authStatus.textContent = '⚠ Sandi terlalu lemah (min 6 karakter)!';
    else authStatus.textContent = `⚠ Gagal daftar (${msg || 'cek koneksi'}).`;
    return;
  }
  saveAuthSession(res.localId, res.idToken, res.refreshToken, res.expiresIn);
  playerName = u; loggedInUser = u;
  localStorage.setItem('deadline_nick', u); localStorage.setItem('deadline_account', u);
  passInput.value = '';
  await fbPut(`accounts/${authUid}`, { name: u, bestWave: best.wave, bestScore: best.score, profile, created: Date.now() }, true);
  await saveCloudProgress();
  await checkAdminStatus();
};
loginBtn.onclick = async () => {
  initAudio();
  const raw = nickInput.value.trim(), pw = passInput.value;
  if (!raw || pw.length < 6) { authStatus.textContent = 'Isi Username/Email & Sandi min 6 karakter!'; return; }
  const email = raw.includes('@') ? raw : usernameToEmail(raw);
  authStatus.textContent = 'Masuk ke akun...';
  const res = await fbAuthCall('signInWithPassword', email, pw);
  if (res.error) {
    const msg = res.error.message || '';
    if (msg.includes('INVALID_LOGIN_CREDENTIALS') || msg.includes('EMAIL_NOT_FOUND') || msg.includes('INVALID_PASSWORD')) {
      authStatus.textContent = '⚠ Username atau sandi salah!';
    } else {
      authStatus.textContent = `⚠ Gagal masuk (${msg || 'cek koneksi'}).`;
    }
    return;
  }
  saveAuthSession(res.localId, res.idToken, res.refreshToken, res.expiresIn);
  const acc = await fbGet(`accounts/${authUid}`, true);
  playerName = acc?.name || (raw.includes('@') ? 'Owner' : safeName(raw));
  loggedInUser = playerName;
  if (acc) {
    best.wave = Math.max(best.wave, acc.bestWave || 1);
    best.score = Math.max(best.score, acc.bestScore || 0);
    if (acc.profile) profile = { ...profile, ...acc.profile };
    saveLocal();
  }
  localStorage.setItem('deadline_nick', playerName); localStorage.setItem('deadline_account', playerName);
  passInput.value = '';
  await checkAdminStatus();
};
logoutBtn.onclick = () => { loggedInUser = ''; clearAuthSession(); updateAuthUI(); };

// Teammate sculpted 3D mesh WITH FACE!
function makeRemoteMesh(colorHex = 0x38bdf8) {
  const g = new THREE.Group();
  const aMat = new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.2, roughness: 0.4, metalness: 0.4 });
  const dMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 1.15, 10), aMat); body.position.y = 1.65; g.add(body);
  [-0.48, 0.48].forEach((sx) => { const sh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), aMat); sh.position.set(sx, 2.08, 0); g.add(sh); });
  const pack = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.65, 8), dMat); pack.position.set(0, 1.72, -0.38); g.add(pack);
  const headPivot = new THREE.Group(); headPivot.position.set(0, 2.62, 0);
  headPivot.add(new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 12), new THREE.MeshStandardMaterial({ color: 0xf1c27d })));
  addHumanFace(headPivot, false);
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.41, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), dMat);
  helm.position.y = 0.04; headPivot.add(helm);
  g.add(headPivot);
  [-0.18, 0.18].forEach((lx) => { const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.65, 6, 8), dMat); leg.position.set(lx, 0.56, 0); g.add(leg); });
  const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.05, 8), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.65 }));
  gun.rotation.x = Math.PI / 2; gun.position.set(0.5, 1.75, 0.45); g.add(gun);
  scene.add(g); return g;
}

let lastSyncTime = 0, lastPollTime = 0, isRoomHost = true;
function syncRoomState() {
  if (!roomCode) return;
  fbPut(`rooms/${roomCode}/players/${MY_ID}`, { name: playerName, x: +px.toFixed(2), z: +pz.toFixed(2), yaw: +yaw.toFixed(2), hp: Math.max(0, Math.ceil(hp)), ts: Date.now() });
  if (isRoomHost && mode === 'playing') {
    fbPut(`rooms/${roomCode}/state`, {
      wave, waveLeft,
      zombies: zombies.slice(0, 24).map((z) => ({ id: z.id, t: z.type, x: +z.mesh.position.x.toFixed(1), z: +z.mesh.position.z.toFixed(1), hp: Math.round(z.hp) })),
      ts: Date.now(),
    });
  }
}
async function pollRoom() {
  if (!roomCode) return;
  const rData = await fbGet(`rooms/${roomCode}`);
  if (!rData) return;
  const now = Date.now(), activeIds = [], lines = [`<div class="mate-tag">📡 ${roomCode} ${isRoomHost ? '(HOST)' : '(SYNC)'}</div>`];
  const players = rData.players || {};
  Object.entries(players).forEach(([id, p]) => {
    if (!p || (now - (p.ts || 0)) > 12000) return;
    activeIds.push(id);
    if (id === MY_ID) return;
    lines.push(`<div class="mate-tag">👥 ${safeName(p.name)} • HP ${p.hp ?? 100}</div>`);
    if (!remotePlayers[id]) remotePlayers[id] = { mesh: makeRemoteMesh(0x38bdf8), targetPos: new THREE.Vector3(p.x || 0, 0, p.z || 0), targetYaw: p.yaw || 0 };
    remotePlayers[id].targetPos.set(p.x || 0, 0, p.z || 0);
    remotePlayers[id].targetYaw = p.yaw || 0;
  });
  activeIds.sort();
  isRoomHost = (activeIds.length === 0 || activeIds[0] === MY_ID);
  Object.keys(remotePlayers).forEach((id) => {
    if (!activeIds.includes(id)) { scene.remove(remotePlayers[id].mesh); delete remotePlayers[id]; }
  });
  teamHud.innerHTML = lines.join('');

  // Guest players follow the Host's wave & zombies! (Personal score stays independent!)
  if (!isRoomHost && mode === 'playing' && rData.state && (now - (rData.state.ts || 0)) < 10000) {
    wave = rData.state.wave || wave;
    waveLeft = rData.state.waveLeft ?? waveLeft;
    const remoteZ = rData.state.zombies || [];
    const seen = {};
    remoteZ.forEach((rz) => {
      seen[rz.id] = true;
      let ex = zombies.find((z) => z.id === rz.id);
      if (!ex) ex = spawnZombie(rz.t, { x: rz.x, z: rz.z }, rz.id);
      else { ex.mesh.position.x += (rz.x - ex.mesh.position.x) * 0.45; ex.mesh.position.z += (rz.z - ex.mesh.position.z) * 0.45; }
    });
    for (let i = zombies.length - 1; i >= 0; i--) {
      if (!seen[zombies[i].id]) { scene.remove(zombies[i].mesh); zombies.splice(i, 1); }
    }
    updateHUD();
  }
}

document.getElementById('createRoomBtn').onclick = () => {
  initAudio(); playerName = safeName(nickInput.value); localStorage.setItem('deadline_nick', playerName);
  roomCode = Math.random().toString(36).slice(2, 6).toUpperCase(); roomInput.value = roomCode;
  roomStatus.textContent = `✓ Room ${roomCode} dibuat! Wave & Zombie sync ON.`;
};
document.getElementById('joinRoomBtn').onclick = () => {
  initAudio(); playerName = safeName(nickInput.value); localStorage.setItem('deadline_nick', playerName);
  const c = roomInput.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!c) { roomStatus.textContent = 'Masukkan kode room!'; return; }
  roomCode = c; roomStatus.textContent = `✓ Gabung Room ${roomCode}! Klik MASUK LOBBY.`;
};
document.getElementById('lbBtn').onclick = async () => {
  initAudio(); document.getElementById('lbOverlay').classList.remove('hidden');
  const list = document.getElementById('lbList'); list.innerHTML = 'Memuat...';
  const data = await fbGet('leaderboard');
  if (!data) { list.innerHTML = '<div class="lb-row">Belum ada data.</div>'; return; }
  const rows = Object.values(data).sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 10);
  list.innerHTML = rows.map((r, i) => {
    const medal = i === 0 ? '👑 ' : i === 1 ? '🥈 ' : i === 2 ? '🥉 ' : `#${i + 1} `;
    return `<div class="lb-row"><span>${medal}${safeName(r.name)} (W${r.wave || 1})</span><strong>${r.score || 0}</strong></div>`;
  }).join('');
};
document.getElementById('lbClose').onclick = () => document.getElementById('lbOverlay').classList.add('hidden');

// ================= HOURLY ROTATING EVENTS (Automatic every hour!) =================
const HOURLY_EVENTS = [
  { id: 'cash2x',  name: '🔥 BLOOD MOON — 2x CASH!' },
  { id: 'rapid',   name: '⚡ HYPER FIRE — +40% Fire Rate!' },
  { id: 'lucky',   name: '🍀 LUCKY HOUR — 2x Power-Up Drop!' },
  { id: 'score15', name: '🏆 RUSH HOUR — 1.5x Score!' },
];
let currentHourly = null; // null when waiting for next hour
function tickHourlyEvent() {
  const now = new Date();
  const min = now.getMinutes();
  const sec = now.getSeconds();
  const isEventActive = min < 15; // First 15 minutes of EVERY hour!
  const hrIndex = Math.floor(Date.now() / 3600000) % HOURLY_EVENTS.length;
  const ev = HOURLY_EVENTS[hrIndex];
  const card = document.getElementById('hourlyCard');
  const lbl = document.getElementById('hcLabel');
  const title = document.getElementById('hcTitle');
  const timer = document.getElementById('hcTimer');
  if (isEventActive) {
    currentHourly = ev.id;
    const rem = (15 * 60) - (min * 60 + sec);
    const mm = String(Math.floor(rem / 60)).padStart(2, '0');
    const ss = String(rem % 60).padStart(2, '0');
    if (card) card.classList.add('active');
    if (lbl) lbl.textContent = '🎉 EVENT PER JAM SEDANG AKTIF!';
    if (title) title.textContent = ev.name;
    if (timer) timer.textContent = `${mm}:${ss}`;
  } else {
    currentHourly = null;
    const nextEv = HOURLY_EVENTS[(hrIndex + 1) % HOURLY_EVENTS.length];
    const rem = (60 * 60) - (min * 60 + sec);
    const mm = String(Math.floor(rem / 60)).padStart(2, '0');
    const ss = String(rem % 60).padStart(2, '0');
    if (card) card.classList.remove('active');
    if (lbl) lbl.textContent = '⏱ EVENT BERIKUTNYA';
    if (title) title.textContent = nextEv.name;
    if (timer) timer.textContent = `${mm}:${ss}`;
  }
}
tickHourlyEvent();
setInterval(tickHourlyEvent, 1000);

// Lobby Tabs
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.onclick = () => {
    initAudio();
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.tab-pane').forEach((p) => p.classList.toggle('hidden', p.id !== `tab-${btn.dataset.tab}`));
  };
});

// ================= LOBBY, SHOP & GACHA CRATES =================
function renderLobbyShop() {
  const weapGrid = document.getElementById('lobbyShopWeapons');
  const gearGrid = document.getElementById('lobbyShopGear');
  if (!weapGrid || !gearGrid) return;
  weapGrid.innerHTML = '';
  gearGrid.innerHTML = '';
  document.getElementById('lobbyCash').textContent = '$' + (profile.cash || 0);

  WEAPONS.forEach((w) => {
    const isO = !!profile.owned[w.id], isEq = profile.startWeap === w.id;
    const c = document.createElement('div'); c.className = 'shop-card' + (isO ? ' owned' : '');
    c.innerHTML = `<div><div class="shop-name">🔫 ${w.name}</div><div class="shop-desc">DMG ${w.dmg}${w.pellets > 1 ? '×' + w.pellets : ''}${w.splash ? ' AoE' : ''} • Mag ${w.mag}</div></div><button class="shop-btn ${isEq ? 'dis' : isO ? 'eq' : ''}">${isEq ? 'DIPAKAI' : isO ? 'PAKAI' : '$' + w.cost}</button>`;
    c.querySelector('.shop-btn').onclick = () => {
      initAudio(); if (isEq) return;
      if (isO) profile.startWeap = w.id;
      else {
        if (profile.cash < w.cost) { showPop('Cash kurang!', '#fb7185'); return; }
        profile.cash -= w.cost; profile.owned[w.id] = true; profile.startWeap = w.id; sfx(560, 0.2, 'triangle', 0.08, 920);
      }
      saveLocal(); saveCloudProgress(); renderLobbyShop();
    };
    weapGrid.appendChild(c);
  });

  const addUpCard = (title, desc, lv, maxLv, cost, onBuy) => {
    const max = lv >= maxLv, c = document.createElement('div');
    c.className = 'shop-card' + (max ? ' owned' : '');
    c.innerHTML = `<div><div class="shop-name">${title} (${lv}/${maxLv})</div><div class="shop-desc">${desc}</div></div><button class="shop-btn ${max ? 'dis' : ''}">${max ? 'MAX' : '$' + cost}</button>`;
    c.querySelector('.shop-btn').onclick = () => {
      initAudio(); if (max) return;
      if (profile.cash < cost) { showPop('Cash kurang!', '#fb7185'); return; }
      profile.cash -= cost; onBuy(); sfx(520, 0.18, 'triangle', 0.08, 860);
      saveLocal(); saveCloudProgress(); renderLobbyShop();
    };
    gearGrid.appendChild(c);
  };
  addUpCard('🛡 ARMOR VEST', `Max HP: ${100 + profile.armorLv * 25}`, profile.armorLv, 6, 350 + profile.armorLv * 450, () => { profile.armorLv += 1; });
  addUpCard('👟 SEPATU TURBO', `Speed +${profile.speedLv * 12}%`, profile.speedLv, 4, 400 + profile.speedLv * 550, () => { profile.speedLv += 1; });
  addUpCard('💣 GRANAT AWAL', 'Bawa lebih banyak granat', profile.startGren, 6, 280 + profile.startGren * 180, () => { profile.startGren += 1; });
  addUpCard('🔥 MOLOTOV AWAL', 'Bakar zombie area luas [M]', profile.startMol, 5, 380 + profile.startMol * 220, () => { profile.startMol += 1; });
  addUpCard('🤖 SENTRY TURRET', 'Turret otomatis [T]', profile.startTurret, 3, 950 + profile.startTurret * 800, () => { profile.startTurret += 1; });
}

function rollGacha(isElite) {
  const cost = isElite ? 6000 : 1500;
  const st = document.getElementById('gachaStatus');
  if (profile.cash < cost) { st.textContent = '⚠ Cash belum cukup!'; st.style.color = '#fb7185'; return; }
  profile.cash -= cost;
  const r = Math.random();
  let msg = '';
  if (isElite && r < 0.08) { profile.owned[13] = true; msg = '🌟 JACKPOT MYTHIC: GOLDEN OMEGA!'; }
  else if (isElite && r < 0.28) { profile.owned[11] = true; msg = '💎 DAPET RAILGUN!'; }
  else if (r < (isElite ? 0.50 : 0.22)) { profile.owned[9] = true; msg = '⚡ DAPET PLASMA RIFLE!'; }
  else if (r < 0.65) { const bonus = isElite ? 9500 : 2800; profile.cash += bonus; msg = `💰 JACKPOT CASH +$${bonus}!`; }
  else { profile.startGren = Math.min(6, profile.startGren + 1); profile.startMol = Math.min(5, profile.startMol + 1); msg = '🎁 DAPET +1 GRANAT & +1 MOLOTOV!'; }
  st.textContent = `✓ ${msg}`; st.style.color = '#4ade80';
  sfx(620, 0.26, 'triangle', 0.1, 1180);
  saveLocal(); saveCloudProgress(); renderLobbyShop();
}
document.getElementById('gachaNormal').onclick = () => { initAudio(); rollGacha(false); };
document.getElementById('gachaElite').onclick = () => { initAudio(); rollGacha(true); };

document.querySelectorAll('.map-btn').forEach((btn) => {
  btn.onclick = () => { initAudio(); applyMap(btn.dataset.map); saveLocal(); sfx(520, 0.08, 'sine', 0.06, 700); };
});
document.getElementById('redeemBtn').onclick = () => {
  initAudio();
  const code = document.getElementById('codeInput').value.trim().toUpperCase();
  const st = document.getElementById('codeStatus');
  if (!REDEEM_CODES[code]) { st.textContent = '⚠ Kode tidak valid!'; st.style.color = '#fb7185'; return; }
  profile.usedCodes = profile.usedCodes || {};
  if (profile.usedCodes[code]) { st.textContent = '⚠ Kode sudah diklaim!'; st.style.color = '#fbbf24'; return; }
  profile.usedCodes[code] = true; REDEEM_CODES[code].apply();
  saveLocal(); saveCloudProgress(); renderLobbyShop();
  st.textContent = `✓ ${REDEEM_CODES[code].label}`; st.style.color = '#4ade80';
  document.getElementById('codeInput').value = ''; sfx(560, 0.22, 'triangle', 0.09, 980);
};

function openLobby() {
  mode = 'lobby';
  if (document.pointerLockElement) document.exitPointerLock();
  ['startOverlay', 'overOverlay', 'hud', 'pauseOverlay'].forEach((id) => document.getElementById(id).classList.add('hidden'));
  document.getElementById('lobbyOverlay').classList.remove('hidden');
  document.getElementById('lobbyTitle').textContent = `SELAMAT DATANG, ${playerName.toUpperCase()}`;
  document.getElementById('lobbyRoom').textContent = roomCode ? `ROOM: ${roomCode}` : 'Solo Mode';
  renderLobbyShop();
  checkDailyReward();
}

// ================= DAILY LOGIN REWARD & VIRAL SHARE =================
const DAILY_REWARDS = [
  { cash: 300,  gren: 0, mol: 0, tur: 0, label: '+$300 Cash' },
  { cash: 500,  gren: 1, mol: 0, tur: 0, label: '+$500 Cash & +1 Granat!' },
  { cash: 800,  gren: 0, mol: 1, tur: 0, label: '+$800 Cash & +1 Molotov!' },
  { cash: 1200, gren: 1, mol: 1, tur: 0, label: '+$1,200 Cash & Paket Boom!' },
  { cash: 1800, gren: 0, mol: 0, tur: 1, label: '+$1,800 Cash & +1 Turret!' },
  { cash: 2500, gren: 2, mol: 1, tur: 0, label: '+$2,500 Cash & +2 Granat!' },
  { cash: 5000, gren: 2, mol: 2, tur: 1, label: '🎉 JACKPOT HARI 7: +$5,000 & Full Item!' },
];
let pendingDaily = null;

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}
function checkDailyReward() {
  const tKey = todayKey();
  if (localStorage.getItem('dl_daily_date') === tKey) return;
  const streak = ((Number(localStorage.getItem('dl_daily_streak') || 0)) % 7) + 1;
  pendingDaily = { streak, tKey, reward: DAILY_REWARDS[streak - 1] };
  document.getElementById('dailyTitle').textContent = `HARI KE-${streak} / 7!`;
  document.getElementById('dailyRewardText').textContent = pendingDaily.reward.label;
  document.getElementById('dailyOverlay').classList.remove('hidden');
}
document.getElementById('dailyClaimBtn').onclick = () => {
  if (!pendingDaily) return;
  initAudio();
  const r = pendingDaily.reward;
  profile.cash = (Number(profile.cash) || 0) + r.cash;
  profile.startGren = Math.min(6, (profile.startGren || 2) + r.gren);
  profile.startMol = Math.min(5, (profile.startMol || 1) + r.mol);
  profile.startTurret = Math.min(3, (profile.startTurret || 0) + r.tur);
  localStorage.setItem('dl_daily_date', pendingDaily.tKey);
  localStorage.setItem('dl_daily_streak', String(pendingDaily.streak));
  pendingDaily = null;
  document.getElementById('dailyOverlay').classList.add('hidden');
  sfx(620, 0.24, 'triangle', 0.1, 1120);
  saveLocal(); saveCloudProgress(); renderLobbyShop();
  showPop(`🎁 ${r.label}`, '#4ade80');
};

async function shareGame() {
  initAudio();
  const url = window.location.origin + window.location.pathname;
  const roomTxt = roomCode ? `\nMasuk Room Mabar: *${roomCode}*` : '';
  const text = `Gas mabar **Deadline FPS (3D Zombie Wave)**! 🔥\nRekor gw: Wave ${best.wave} (Score ${best.score})${roomTxt}\nMain gratis di HP/Laptop: ${url}`;
  if (navigator.share) {
    try { await navigator.share({ title: 'Deadline FPS', text, url }); return; } catch {}
  }
  try {
    await navigator.clipboard.writeText(text);
    showPop('✓ Link undangan di-copy! Paste ke WA!', '#4ade80');
  } catch {
    prompt('Copy link ini untuk undang teman:', text);
  }
}
document.getElementById('shareBtn').onclick = shareGame;
document.getElementById('overShareBtn').onclick = shareGame;

// ================= FEEDBACK / SARAN & SUPPORT MODAL =================
document.getElementById('trakteerLink').href = SUPPORT_URL;
document.getElementById('followLink').href = FOLLOW_URL;
document.getElementById('igLink').href = IG_URL;
document.getElementById('supportBtn').onclick = () => {
  initAudio();
  document.getElementById('supportOverlay').classList.remove('hidden');
};
document.getElementById('supCloseBtn').onclick = () => {
  document.getElementById('supportOverlay').classList.add('hidden');
};
document.getElementById('fbSendBtn').onclick = async () => {
  initAudio();
  const txt = document.getElementById('fbInput').value.trim();
  const st = document.getElementById('fbStatus');
  if (txt.length < 3) { st.textContent = '⚠ Tulis sarannya dulu ya!'; st.style.color = '#fb7185'; return; }
  const fid = 'fb_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5);
  await fbPut(`feedback/${fid}`, { from: playerName, text: txt, ts: Date.now() }, false);
  document.getElementById('fbInput').value = '';
  st.textContent = '✓ Makasih! Saran kamu sudah terkirim ke creator!';
  st.style.color = '#4ade80';
  sfx(620, 0.16, 'triangle', 0.08, 960);
};
document.getElementById('admViewFb').onclick = async () => {
  if (!isAdmin()) return;
  const box = document.getElementById('admFbBox');
  box.classList.toggle('hidden');
  if (box.classList.contains('hidden')) return;
  box.innerHTML = 'Memuat saran...';
  const data = await fbGet('feedback', true);
  if (!data) { box.innerHTML = '<div class="lb-row">Belum ada saran masuk.</div>'; return; }
  const list = Object.values(data).sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 15);
  box.innerHTML = list.map((f) => `<div class="lb-row" style="flex-direction:column;align-items:flex-start;gap:2px;"><strong>${safeName(f.from)}</strong><span>${String(f.text || '').replace(/[<>&]/g, '')}</span></div>`).join('');
};

function resetGame() {
  [zombies, fx, powerups, acidShots, firePools, turrets].forEach((arr) => { arr.forEach((o) => scene.remove(o.mesh)); arr.length = 0; });
  turretPads.forEach((p) => { p.occupied = false; });
  activeBoss = null; rapidTimer = 0; shieldTimer = 0;
  document.getElementById('bossBarWrap').classList.add('hidden');
  applyMap(profile.mapId || 'natal');
  // Reset camera completely so no leftover roll/tilt from Lobby lookAt remains!
  px = 0; pz = 0; py = 0; vy = 0; grounded = true; yaw = 0; pitch = 0;
  camera.rotation.order = 'YXZ';
  camera.rotation.set(0, 0, 0);
  camera.up.set(0, 1, 0);
  maxHp = 100 + (profile.armorLv || 0) * 25; hp = maxHp;
  cash = profile.cash || 0; score = 0; kills = 0; wave = 1; waveLeft = 6; spawnCd = 0.5;
  grenades = profile.startGren || 2; molotovs = profile.startMol || 1; turretStock = profile.startTurret || 0;
  owned = { ...profile.owned };
  selectWeapon(owned[profile.startWeap] ? profile.startWeap : 0);
  ['startOverlay', 'lobbyOverlay', 'overOverlay', 'pauseOverlay'].forEach((id) => document.getElementById(id).classList.add('hidden'));
  document.getElementById('hud').classList.remove('hidden');
  mode = 'playing';
  if (pendingGlobalBoss) { pendingGlobalBoss = false; spawnZombie('boss'); showPop('⚠ ADMIN SPAWN BOSS!', '#f87171'); }
  updateHUD();
}

function saveMatchProgress() {
  profile.cash = cash; profile.owned = { ...owned };
  if (wave > best.wave) best.wave = wave;
  if (score > best.score) best.score = score;
  saveLocal(); saveCloudProgress();
}

function die() {
  mode = 'over';
  if (document.pointerLockElement) document.exitPointerLock();
  saveMatchProgress();
  if (roomCode) fbDelete(`rooms/${roomCode}/players/${MY_ID}`);
  document.getElementById('endWave').textContent = wave;
  document.getElementById('endScore').textContent = score;
  document.getElementById('endKills').textContent = kills;
  document.getElementById('endBestWave').textContent = best.wave;
  document.getElementById('endBestScore').textContent = best.score;
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('overOverlay').classList.remove('hidden');
}

// Pause Menu controls
function togglePause() {
  if (mode === 'playing') {
    mode = 'paused'; if (document.pointerLockElement) document.exitPointerLock();
    document.getElementById('pauseOverlay').classList.remove('hidden');
  } else if (mode === 'paused') {
    mode = 'playing'; document.getElementById('pauseOverlay').classList.add('hidden');
  }
}
document.getElementById('pauseBtn').onclick = () => { initAudio(); togglePause(); };
document.getElementById('pResumeBtn').onclick = () => { initAudio(); togglePause(); };
document.getElementById('pRestartBtn').onclick = () => { initAudio(); saveMatchProgress(); resetGame(); };
document.getElementById('pHomeBtn').onclick = () => { initAudio(); saveMatchProgress(); openLobby(); };

document.getElementById('playBtn').onclick = () => { initAudio(); playerName = safeName(nickInput.value); localStorage.setItem('deadline_nick', playerName); openLobby(); };
document.getElementById('startMatchBtn').onclick = () => { initAudio(); resetGame(); };
document.getElementById('lobbyBackBtn').onclick = () => {
  mode = 'menu'; if (roomCode) fbDelete(`rooms/${roomCode}/players/${MY_ID}`);
  document.getElementById('lobbyOverlay').classList.add('hidden');
  document.getElementById('startOverlay').classList.remove('hidden');
};
document.getElementById('toLobbyBtn').onclick = () => { initAudio(); openLobby(); };
document.getElementById('retryBtn').onclick = () => { initAudio(); resetGame(); };
document.getElementById('prevWeap').onclick = () => cycleWeapon(-1);
document.getElementById('nextWeap').onclick = () => cycleWeapon(1);
document.getElementById('buyHeal').onclick = () => {
  initAudio(); if (cash < 250) { showPop('Cash kurang!', '#fb7185'); return; }
  cash -= 250; hp = Math.min(maxHp, hp + 55); grenades += 1;
  showPop('+55 HP & +1 💣', '#4ade80'); updateHUD();
};

// ================= ADMIN PANEL (PROTECTED BY SECRET PASSKEY) =================
let doubleCashEvent = false, doubleCashEndsAt = 0;
let lastAnnId = localStorage.getItem('dl_last_ann_id') || '';
let lastGiftId = localStorage.getItem('dl_last_gift_id') || '';
let lastBossId = localStorage.getItem('dl_last_boss_id') || '';
let globalInitDone = false;
const adminOverlay = document.getElementById('adminOverlay');

function updateEventBadge() {
  const b = document.getElementById('eventBadge'), tm = document.getElementById('eventTimer');
  const rem = Math.max(0, doubleCashEndsAt - Date.now());
  if (rem > 0) {
    doubleCashEvent = true;
    const s = Math.ceil(rem / 1000);
    tm.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    b.classList.remove('hidden');
  } else { doubleCashEvent = false; b.classList.add('hidden'); }
}
setInterval(updateEventBadge, 1000);

async function setDoubleCashDuration(min) {
  if (!isAdmin()) return;
  doubleCashEndsAt = min > 0 ? Date.now() + min * 60000 : 0;
  await fbPut('rooms/__global__/serverEvent', { doubleCash: min > 0, endsAt: doubleCashEndsAt, ts: Date.now() });
  updateEventBadge(); showPop(min > 0 ? `🔥 2X CASH (${min}m)!` : '2x Cash OFF', '#fde047');
}
async function adminSpawnBosses(count) {
  if (!isAdmin()) return;
  adminOverlay.classList.add('hidden');
  const id = 'b_' + Math.random().toString(36).slice(2, 8) + '_' + Date.now();
  lastBossId = id; try { localStorage.setItem('dl_last_boss_id', id); } catch {}
  await fbPut('rooms/__global__/globalBoss', { id, count, ts: Date.now() });
  if (mode !== 'playing') resetGame();
  for (let i = 0; i < count; i++) spawnZombie('boss');
  updateHUD(); showPop(`👑 SPAWN ${count} BOSS!`, '#f87171');
}

document.getElementById('lobbyAdminBtn').onclick = () => { if (isAdmin()) adminOverlay.classList.remove('hidden'); };
document.getElementById('hudAdminBtn').onclick = () => { if (isAdmin()) adminOverlay.classList.remove('hidden'); };
document.getElementById('admClose').onclick = () => adminOverlay.classList.add('hidden');
document.getElementById('admCash').onclick = () => {
  if (!isAdmin()) return;
  profile.cash += 25000; cash += 25000; saveLocal(); saveCloudProgress(); renderLobbyShop(); updateHUD();
  showPop(`👑 +$25,000! Total: $${profile.cash}`, '#fde047');
};
document.getElementById('admGiftAll').onclick = async () => {
  if (!isAdmin()) return;
  const id = 'g_' + Math.random().toString(36).slice(2, 8) + '_' + Date.now();
  lastGiftId = id; try { localStorage.setItem('dl_last_gift_id', id); } catch {}
  await fbPut('rooms/__global__/globalGift', { amount: 2000, id, ts: Date.now() });
  profile.cash += 2000; cash += 2000; saveLocal(); saveCloudProgress(); renderLobbyShop(); updateHUD();
  showPop('🎁 +$2,000 ke SEMUA pemain!', '#4ade80');
};
document.getElementById('admAll').onclick = () => {
  if (!isAdmin()) return;
  WEAPONS.forEach((w) => { profile.owned[w.id] = true; owned[w.id] = true; });
  profile.armorLv = 6; profile.speedLv = 4; profile.startGren = 6; profile.startMol = 5; profile.startTurret = 3;
  maxHp = 250; hp = maxHp; grenades = 6; molotovs = 5; turretStock = 3;
  saveLocal(); saveCloudProgress(); renderLobbyShop(); updateHUD();
  showPop('👑 14 Senjata + Max Gear!', '#4ade80');
};
document.getElementById('admBoss').onclick = () => adminSpawnBosses(1);
document.getElementById('admBoss5').onclick = () => adminSpawnBosses(5);
document.getElementById('admWave').onclick = () => { if (!isAdmin() || mode !== 'playing') return; wave += 1; waveLeft = 6 + wave * 3; updateHUD(); };
document.getElementById('admHeal').onclick = () => { if (!isAdmin()) return; hp = maxHp; updateHUD(); showPop('👑 HP FULL!', '#4ade80'); };
document.getElementById('admEvent').onclick = () => setDoubleCashDuration(5);
document.getElementById('admEv5').onclick = () => setDoubleCashDuration(5);
document.getElementById('admEv10').onclick = () => setDoubleCashDuration(10);
document.getElementById('admEv15').onclick = () => setDoubleCashDuration(15);
document.getElementById('admEvOff').onclick = () => setDoubleCashDuration(0);
document.getElementById('admSendMsg').onclick = async () => {
  if (!isAdmin()) return;
  const txt = document.getElementById('admMsgInput').value.trim(); if (!txt) return;
  const id = 'a_' + Math.random().toString(36).slice(2, 8) + '_' + Date.now();
  lastAnnId = id; try { localStorage.setItem('dl_last_ann_id', id); } catch {}
  await fbPut('rooms/__global__/announcement', { text: txt, id, ts: Date.now() });
  document.getElementById('admMsgInput').value = '';
  document.getElementById('announceText').textContent = txt;
  const ab = document.getElementById('announceBanner'); ab.classList.remove('hidden'); setTimeout(() => ab.classList.add('hidden'), 8000);
};

// ================= ADMIN AUTO-REEL VIDEO GENERATOR (Canvas + MediaRecorder!) =================
const REEL_TEMPLATES = {
  hook:   { text: 'BRO, PENASARAN GAME APA NIH?!', map: 'natal', bosses: 0, weap: 13, wave: 4 },
  boss:   { text: 'SPAWN 5 BOSS SEKALIGUS!!', map: 'kota', bosses: 5, weap: 5, wave: 9 },
  natal:  { text: 'SPESIAL NATAL • KODE: NATAL2026', map: 'natal', bosses: 1, weap: 11, wave: 6 },
  iklan5: { text: 'NGGAK BANYAK YG KUAT WAVE 10 💀', map: 'kota', bosses: 1, weap: 9, wave: 10, mixed: true },
};
let selectedTpl = 'iklan5';
let autoReelActive = false;
document.querySelectorAll('[data-tpl]').forEach((b) => {
  b.onclick = () => {
    selectedTpl = b.dataset.tpl;
    document.getElementById('admReelPrompt').value = REEL_TEMPLATES[selectedTpl].text;
    showPop(`Template: ${b.textContent}`, '#38bdf8');
  };
});
document.getElementById('admReelBtn').onclick = () => {
  if (!isAdmin()) return;
  if (!window.MediaRecorder || !canvas.captureStream) {
    showPop('⚠ Browser tidak support auto-record!', '#fb7185');
    return;
  }
  const tpl = REEL_TEMPLATES[selectedTpl] || REEL_TEMPLATES.hook;
  const hookText = (document.getElementById('admReelPrompt').value || tpl.text).trim();
  adminOverlay.classList.add('hidden');
  applyMap(tpl.map);
  resetGame();
  // Give awesome showcase weapon temporarily + wave setup
  wave = tpl.wave || 4;
  owned[tpl.weap] = true; selectWeapon(tpl.weap);
  shieldTimer = 12; // stay alive during automatic showcase!
  autoAim = true;
  autoReelActive = true;
  for (let i = 0; i < (tpl.bosses || 1); i++) spawnZombie('boss');
  if (tpl.mixed) {
    ['runner', 'exploder', 'spitter', 'crawler', 'brute', 'runner', 'exploder', 'spitter'].forEach((zt) => spawnZombie(zt));
  } else {
    for (let i = 0; i < 6; i++) spawnZombie(i % 2 === 0 ? 'runner' : 'walker');
  }

  const recOverlay = document.getElementById('reelOverlayText');
  recOverlay.style.cssText = 'position:fixed;top:16%;left:50%;transform:translateX(-50%);z-index:99;padding:8px 18px;border-radius:12px;background:rgba(0,0,0,0.65);border:2px solid #fde047;color:#fef08a;font-size:18px;font-weight:900;text-align:center;pointer-events:none;';
  recOverlay.textContent = hookText;
  recOverlay.classList.remove('hidden');

  const stream = canvas.captureStream(30);
  const chunks = [];
  const recorder = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm' });
  recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
  recorder.onstop = () => {
    autoReelActive = false;
    shieldTimer = 0;
    recOverlay.classList.add('hidden');
    const blob = new Blob(chunks, { type: 'video/webm' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `deadline-fps-${selectedTpl}.webm`;
    a.click();
    showPop('✓ Video tersimpan (.webm)! Tinggal isi voice!', '#4ade80');
  };
  recorder.start();
  showPop('🔴 Merekam 10 detik... Tunjukkan aksimu!', '#f87171');
  setTimeout(() => { if (recorder.state === 'recording') recorder.stop(); }, 10000);
};
document.getElementById('admResetLb').onclick = async () => {
  if (!isAdmin() || !confirm('Reset semua Leaderboard?')) return;
  await fbDelete('leaderboard'); showPop('✓ LB di-reset!', '#fca5a5');
};

async function pollGlobalEvents() {
  const gd = await fbGet('rooms/__global__'); if (!gd) return;
  if (gd.serverEvent) { doubleCashEndsAt = (gd.serverEvent.doubleCash && gd.serverEvent.endsAt) ? gd.serverEvent.endsAt : 0; updateEventBadge(); }
  const ann = gd.announcement, gift = gd.globalGift, bossEv = gd.globalBoss;
  if (!globalInitDone) {
    globalInitDone = true;
    if (ann?.id && !lastAnnId) lastAnnId = ann.id;
    if (gift?.id && !lastGiftId) lastGiftId = gift.id;
    if (bossEv?.id && !lastBossId) lastBossId = bossEv.id;
    return;
  }
  if (ann?.text && ann.id && ann.id !== lastAnnId) {
    lastAnnId = ann.id; try { localStorage.setItem('dl_last_ann_id', ann.id); } catch {}
    document.getElementById('announceText').textContent = ann.text;
    const ab = document.getElementById('announceBanner'); ab.classList.remove('hidden'); setTimeout(() => ab.classList.add('hidden'), 8000);
  }
  if (gift?.amount && gift.id && gift.id !== lastGiftId) {
    lastGiftId = gift.id; try { localStorage.setItem('dl_last_gift_id', gift.id); } catch {}
    profile.cash += gift.amount; cash += gift.amount; saveLocal(); saveCloudProgress(); renderLobbyShop(); updateHUD();
    showPop(`🎁 GIFT ADMIN: +$${gift.amount}!`, '#4ade80');
  }
  if (bossEv?.id && bossEv.id !== lastBossId) {
    lastBossId = bossEv.id; try { localStorage.setItem('dl_last_boss_id', bossEv.id); } catch {}
    const cnt = bossEv.count || 1;
    if (mode === 'playing') { for (let i = 0; i < cnt; i++) spawnZombie('boss'); updateHUD(); showPop(`⚠ ADMIN SPAWN ${cnt} BOSS!`, '#f87171'); }
    else { pendingGlobalBoss = true; }
  }
}
pollGlobalEvents(); setInterval(pollGlobalEvents, 3000);

// ================= INPUT & CUSTOM HUD EDITOR =================
const keys = {};
let firing = false, joyVec = { x: 0, z: 0 }, joyId = null, aimId = null, lastAim = { x: 0, y: 0 };
const isTouch = window.matchMedia('(hover: none) and (pointer: coarse)').matches || ('ontouchstart' in window);
if (isTouch) document.getElementById('mobileUI').classList.remove('hidden');

document.getElementById('autoBtn').onclick = () => {
  initAudio(); autoAim = !autoAim;
  document.getElementById('autoBtn').className = 'stat ' + (autoAim ? 'toggle-on' : 'toggle-off');
  const at = document.getElementById('autoText'); at.textContent = autoAim ? 'ON' : 'OFF'; at.className = 'v ' + (autoAim ? 'green' : 'pink');
};
document.getElementById('muteBtn').onclick = () => {
  initAudio(); musicMuted = !musicMuted;
  const mt = document.getElementById('muteText'); mt.textContent = musicMuted ? 'OFF' : 'ON'; mt.className = 'v ' + (musicMuted ? 'red' : 'green');
};

window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  if (e.code === 'KeyR') startReload();
  if (e.code === 'KeyG') throwGrenade();
  if (e.code === 'KeyM') throwMolotov();
  if (e.code === 'KeyT') placeTurret();
  if (e.code === 'Space') triggerJump();
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') triggerDash();
  if (e.code === 'KeyF') firing = true;
  if (e.code === 'KeyQ') cycleWeapon(-1);
  if (e.code === 'KeyE') cycleWeapon(1);
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; if (e.code === 'KeyF') firing = false; });
canvas.addEventListener('mousedown', () => { initAudio(); if (mode === 'playing') { firing = true; if (!isTouch && !autoAim && document.pointerLockElement !== canvas) canvas.requestPointerLock?.(); } });
window.addEventListener('mouseup', () => { firing = false; });
window.addEventListener('mousemove', (e) => {
  if (mode !== 'playing' || document.pointerLockElement !== canvas) return;
  yaw -= e.movementX * 0.0024; pitch = Math.max(-0.55, Math.min(0.55, pitch - e.movementY * 0.0024));
});

const joyBase = document.getElementById('joyBase'), joyKnob = document.getElementById('joyKnob');
function updJoy(t) {
  const r = joyBase.getBoundingClientRect(), maxR = r.width * 0.36;
  let dx = t.clientX - (r.left + r.width / 2), dy = t.clientY - (r.top + r.height / 2), l = Math.hypot(dx, dy);
  if (l > maxR) { dx = dx / l * maxR; dy = dy / l * maxR; }
  joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  joyVec.x = dx / maxR; joyVec.z = dy / maxR;
}
joyBase.addEventListener('touchstart', (e) => { if (editingHud) return; e.preventDefault(); initAudio(); if (joyId === null) { joyId = e.changedTouches[0].identifier; updJoy(e.changedTouches[0]); } }, { passive: false });
joyBase.addEventListener('touchmove', (e) => { if (editingHud) return; e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === joyId) updJoy(t); }, { passive: false });
const endJoy = (e) => { for (const t of e.changedTouches) if (t.identifier === joyId) { joyId = null; joyVec.x = 0; joyVec.z = 0; joyKnob.style.transform = 'translate(-50%,-50%)'; } };
joyBase.addEventListener('touchend', endJoy); joyBase.addEventListener('touchcancel', endJoy);
canvas.addEventListener('touchstart', (e) => { initAudio(); for (const t of e.changedTouches) if (aimId === null && t.clientX > window.innerWidth * 0.35) { aimId = t.identifier; lastAim = { x: t.clientX, y: t.clientY }; } }, { passive: true });
canvas.addEventListener('touchmove', (e) => { for (const t of e.changedTouches) if (t.identifier === aimId) { yaw -= (t.clientX - lastAim.x) * 0.0055; pitch = Math.max(-0.5, Math.min(0.5, pitch - (t.clientY - lastAim.y) * 0.004)); lastAim = { x: t.clientX, y: t.clientY }; } }, { passive: true });
canvas.addEventListener('touchend', (e) => { for (const t of e.changedTouches) if (t.identifier === aimId) aimId = null; });

const bindHold = (id, fnDown, fnUp) => {
  const el = document.getElementById(id);
  el.addEventListener('touchstart', (e) => { if (editingHud) return; e.preventDefault(); initAudio(); fnDown(); }, { passive: false });
  if (fnUp) el.addEventListener('touchend', fnUp);
};
bindHold('mFire', () => { firing = true; }, () => { firing = false; });
bindHold('mReload', startReload);
bindHold('mGren', throwGrenade);
bindHold('mMol', throwMolotov);
bindHold('mDash', triggerDash);
bindHold('mJump', triggerJump);

// Custom HUD Editor (All 7 touch controls draggable & resizable!)
const HUD_KEY = 'deadline_hud_layout_v4';
const hudCtrlMap = {
  joy:    { el: joyBase, name: 'Analog' },
  fire:   { el: document.getElementById('mFire'),   name: 'FIRE' },
  reload: { el: document.getElementById('mReload'), name: 'RELOAD' },
  gren:   { el: document.getElementById('mGren'),   name: 'GRANAT' },
  mol:    { el: document.getElementById('mMol'),    name: 'MOLOTOV' },
  dash:   { el: document.getElementById('mDash'),   name: 'DASH' },
  jump:   { el: document.getElementById('mJump'),   name: 'JUMP' },
};
let hudLayout = {}, selCtrl = 'joy', dragKey = null, dOffX = 0, dOffY = 0;
try { hudLayout = JSON.parse(localStorage.getItem(HUD_KEY) || '{}') || {}; } catch {}
function applyHudLayout() {
  Object.entries(hudCtrlMap).forEach(([k, info]) => {
    const c = hudLayout[k];
    if (c && typeof c.left === 'number') { info.el.style.left = `${c.left}px`; info.el.style.top = `${c.top}px`; info.el.style.right = 'auto'; info.el.style.bottom = 'auto'; }
    else { info.el.style.left = ''; info.el.style.top = ''; info.el.style.right = ''; info.el.style.bottom = ''; }
    info.el.style.transform = `scale(${c?.scale || 1})`;
  });
}
applyHudLayout();
const edScale = document.getElementById('edScale'), edScaleVal = document.getElementById('edScaleVal');
function selectCtrl(k) {
  selCtrl = k;
  Object.entries(hudCtrlMap).forEach(([id, inf]) => inf.el.classList.toggle('selected', id === k));
  document.getElementById('edSelected').textContent = hudCtrlMap[k].name;
  const sc = hudLayout[k]?.scale || 1; edScale.value = sc; edScaleVal.textContent = `${Math.round(sc * 100)}%`;
}
function openHudEd() {
  hudPrevMode = mode === 'playing' ? 'playing' : 'lobby';
  editingHud = true; firing = false; document.body.classList.add('editing-hud');
  document.getElementById('lobbyOverlay').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  document.getElementById('mobileUI').classList.remove('hidden');
  document.getElementById('hudEditorBar').classList.remove('hidden');
  selectCtrl(selCtrl);
}
function closeHudEd(save) {
  editingHud = false; document.body.classList.remove('editing-hud');
  document.getElementById('hudEditorBar').classList.add('hidden');
  if (save) { try { localStorage.setItem(HUD_KEY, JSON.stringify(hudLayout)); } catch {} showPop('✓ HUD tersimpan!', '#4ade80'); }
  if (!isTouch) document.getElementById('mobileUI').classList.add('hidden');
  if (hudPrevMode === 'lobby') { document.getElementById('hud').classList.add('hidden'); document.getElementById('lobbyOverlay').classList.remove('hidden'); }
}
document.getElementById('hudEditBtn').onclick = () => { initAudio(); openHudEd(); };
document.getElementById('lobbyHudBtn').onclick = () => { initAudio(); openHudEd(); };
document.getElementById('edSave').onclick = () => closeHudEd(true);
document.getElementById('edReset').onclick = () => { hudLayout = {}; localStorage.removeItem(HUD_KEY); applyHudLayout(); selectCtrl(selCtrl); };
edScale.oninput = () => { const sc = parseFloat(edScale.value) || 1; hudLayout[selCtrl] = { ...(hudLayout[selCtrl] || {}), scale: sc }; edScaleVal.textContent = `${Math.round(sc * 100)}%`; applyHudLayout(); };
Object.entries(hudCtrlMap).forEach(([k, inf]) => inf.el.addEventListener('pointerdown', (e) => { if (!editingHud) return; e.preventDefault(); e.stopPropagation(); selectCtrl(k); const r = inf.el.getBoundingClientRect(); dragKey = k; dOffX = e.clientX - r.left; dOffY = e.clientY - r.top; }));
window.addEventListener('pointermove', (e) => { if (!editingHud || !dragKey) return; hudLayout[dragKey] = { ...(hudLayout[dragKey] || {}), left: Math.max(4, Math.min(window.innerWidth - 40, e.clientX - dOffX)), top: Math.max(56, Math.min(window.innerHeight - 40, e.clientY - dOffY)) }; applyHudLayout(); });
window.addEventListener('pointerup', () => { dragKey = null; });

window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });

// ================= MAIN LOOP =================
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;

  if (snowPoints?.visible) {
    const a = snowPoints.geometry.attributes.position.array;
    for (let i = 1; i < a.length; i += 3) { a[i] -= dt * 4.2; if (a[i] < 0) a[i] = 28; }
    snowPoints.geometry.attributes.position.needsUpdate = true; snowPoints.rotation.y += dt * 0.04;
  }
  if (fireflyPoints?.visible) { fireflyPoints.rotation.y += dt * 0.08; fireflyPoints.position.y = Math.sin(t * 1.4) * 0.45; }

  if (mode !== 'playing' || editingHud) {
    if (mode === 'menu' || mode === 'lobby') { camera.position.set(Math.sin(t * 0.2) * 22, 9.5, Math.cos(t * 0.2) * 22); camera.lookAt(0, 2, 0); }
    renderer.render(scene, camera); return;
  }

  if (keys.ArrowLeft) yaw += dt * 2.2;
  if (keys.ArrowRight) yaw -= dt * 2.2;
  lockedZombie = null;
  if (autoAim && zombies.length > 0 && document.pointerLockElement !== canvas) {
    let nr = zombies[0], bd = Infinity;
    zombies.forEach((z) => { const d = Math.hypot(z.mesh.position.x - px, z.mesh.position.z - pz); if (d < bd) { bd = d; nr = z; } });
    lockedZombie = nr;
    const dx = nr.mesh.position.x - px, dz = nr.mesh.position.z - pz;
    const dist = Math.max(0.1, Math.hypot(dx, dz));
    const ty = Math.atan2(-dx, -dz);
    const aimY = nr.type === 'boss' ? 3.8 : nr.type === 'crawler' ? 1.25 : 2.15;
    const tp = Math.max(-0.5, Math.min(0.4, Math.atan2(aimY - (2.55 + py), dist)));
    let diff = ty - yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    yaw += diff * Math.min(1, dt * 4.2);
    while (yaw > Math.PI) yaw -= Math.PI * 2;
    while (yaw < -Math.PI) yaw += Math.PI * 2;
    pitch += (tp - pitch) * Math.min(1, dt * 4.5);
  }

  // Movement + Dash + Jump
  dashCd = Math.max(0, dashCd - dt);
  const spd = 11.5 * (1 + (profile.speedLv || 0) * 0.12);
  let moving = false;
  if (dashTime > 0) {
    dashTime -= dt; px = Math.max(-ARENA + 2, Math.min(ARENA - 2, px + dashDir.x * 38 * dt)); pz = Math.max(-ARENA + 2, Math.min(ARENA - 2, pz + dashDir.z * 38 * dt));
  } else {
    const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), rgt = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const mv = new THREE.Vector3().addScaledVector(fwd, ((keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0)) - joyVec.z).addScaledVector(rgt, ((keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0)) + joyVec.x);
    if (mv.lengthSq() > 0.01) { moving = true; if (mv.lengthSq() > 1) mv.normalize(); px = Math.max(-ARENA + 2, Math.min(ARENA - 2, px + mv.x * spd * dt)); pz = Math.max(-ARENA + 2, Math.min(ARENA - 2, pz + mv.z * spd * dt)); }
  }
  if (!grounded) { vy -= 28 * dt; py += vy * dt; if (py <= 0) { py = 0; vy = 0; grounded = true; } }

  // Auto-play movement during Admin Auto-Reel recording (hands-free video capture!)
  if (autoReelActive) {
    px = Math.sin(t * 0.9) * 10;
    pz = Math.cos(t * 0.65) * 10;
    moving = true;
    firing = true;
    if (Math.random() < dt * 0.4 && grounded) triggerJump();
  }

  // Update camera BEFORE firing so raycast always matches what's on screen!
  camera.position.set(px, 2.55 + py, pz);
  camera.rotation.order = 'YXZ';
  camera.rotation.set(pitch, yaw, 0);
  camera.updateMatrixWorld();

  fireCd = Math.max(0, fireCd - dt); rapidTimer = Math.max(0, rapidTimer - dt); shieldTimer = Math.max(0, shieldTimer - dt);
  recoil = Math.max(0, recoil - dt * 1.1); shake = Math.max(0, shake - dt * 1.6);
  muzzleFlash.material.opacity = Math.max(0, muzzleFlash.material.opacity - dt * 18);
  if (reloading > 0) { reloading -= dt; if (reloading <= 0) { reloading = 0; ammo = WEAPONS[wIdx].mag; updateHUD(); } }
  const autoDist = lockedZombie ? Math.hypot(lockedZombie.mesh.position.x - px, lockedZombie.mesh.position.z - pz) : 999;
  if (firing || (autoAim && lockedZombie && autoDist < 19)) fireWeapon();

  // Wave spawn (Host or Solo only!)
  if (isRoomHost || !roomCode) {
    spawnCd -= dt;
    if (waveLeft > 0 && spawnCd <= 0) {
      spawnCd = Math.max(0.4, 1.3 - wave * 0.08);
      const r = Math.random();
      if (r < 0.12 && wave >= 2) spawnZombie('brute');
      else if (r < 0.24 && wave >= 2) spawnZombie('spitter');
      else if (r < 0.36 && wave >= 2) spawnZombie('exploder');
      else if (r < 0.50 && wave >= 2) spawnZombie('crawler');
      else if (r < 0.66 && wave >= 2) spawnZombie('runner');
      else spawnZombie('walker');
      waveLeft -= 1; updateHUD();
    } else if (waveLeft <= 0 && zombies.length === 0) {
      wave += 1; waveLeft = 6 + wave * 3; grenades += 1;
      if (wave % 3 === 0) { spawnZombie('boss'); showPop(`⚠ BOSS WAVE ${wave}!`, '#f87171'); }
      else { showPop(`WAVE ${wave}! +1 💣`, '#4ade80'); sfx(440, 0.28, 'triangle', 0.09, 780); }
      updateHUD();
    }
  }

  // Rear warning (safe angle wrap so it never breaks after spinning!)
  let rear = false;
  for (const z of zombies) {
    const tx = z.mesh.position.x - px, tz = z.mesh.position.z - pz;
    if (Math.hypot(tx, tz) < 18) {
      let ang = Math.atan2(-tx, -tz) - yaw;
      while (ang > Math.PI) ang -= Math.PI * 2;
      while (ang < -Math.PI) ang += Math.PI * 2;
      if (Math.abs(ang) > 1.85) { rear = true; break; }
    }
  }
  document.getElementById('rearWarn').classList.toggle('hidden', !rear);

  // Zombies AI
  for (let i = zombies.length - 1; i >= 0; i--) {
    const z = zombies[i], dx = px - z.mesh.position.x, dz = pz - z.mesh.position.z, d = Math.hypot(dx, dz);
    if (d > (z.type === 'spitter' ? 12 : 1.8)) {
      z.mesh.position.x += (dx / d) * z.speed * dt; z.mesh.position.z += (dz / d) * z.speed * dt;
      z.mesh.rotation.y = Math.atan2(dx, dz);
      const sw = Math.sin(t * (z.type === 'runner' || z.type === 'crawler' ? 11 : 6) + z.phase);
      z.legL.rotation.x = sw * 0.55; z.legR.rotation.x = -sw * 0.55;
      z.armL.rotation.x = -1.35 + sw * 0.18; z.armR.rotation.x = -1.35 - sw * 0.18;
    } else if (z.type === 'spitter') {
      z.shootCd -= dt;
      if (z.shootCd <= 0) {
        z.shootCd = 2.4;
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), new THREE.MeshBasicMaterial({ color: 0xd946ef }));
        m.position.set(z.mesh.position.x, 1.8, z.mesh.position.z); scene.add(m);
        acidShots.push({ mesh: m, vx: (dx / d) * 16, vz: (dz / d) * 16, life: 2.5 });
      }
    } else {
      z.atkCd -= dt;
      if (z.atkCd <= 0) {
        z.atkCd = 0.85;
        if (shieldTimer <= 0 && dashTime <= 0 && py < 1.2) {
          hp -= z.dmg; shake = 0.32; sfx(110, 0.18, 'sawtooth', 0.1, 55);
          const df = document.getElementById('damageFlash'); df.style.opacity = '1'; setTimeout(() => { df.style.opacity = '0'; }, 140);
          updateHUD(); if (hp <= 0) { die(); return; }
        }
      }
    }
  }

  // Acid shots, Fire pools, Turrets, Power-ups & Particles
  for (let i = acidShots.length - 1; i >= 0; i--) {
    const s = acidShots[i]; s.life -= dt; s.mesh.position.x += s.vx * dt; s.mesh.position.z += s.vz * dt;
    if (Math.hypot(s.mesh.position.x - px, s.mesh.position.z - pz) < 1.3 && shieldTimer <= 0 && dashTime <= 0) {
      hp -= 14; updateHUD(); scene.remove(s.mesh); acidShots.splice(i, 1); if (hp <= 0) { die(); return; } continue;
    }
    if (s.life <= 0) { scene.remove(s.mesh); acidShots.splice(i, 1); }
  }
  for (let i = firePools.length - 1; i >= 0; i--) {
    const fp = firePools[i]; fp.life -= dt; fp.tick -= dt;
    if (fp.tick <= 0) {
      fp.tick = 0.35;
      for (let j = zombies.length - 1; j >= 0; j--) {
        if (Math.hypot(zombies[j].mesh.position.x - fp.pos.x, zombies[j].mesh.position.z - fp.pos.z) < 6.4) damageZombie(zombies[j], j, 28, false);
      }
    }
    if (fp.life <= 0) { scene.remove(fp.mesh); firePools.splice(i, 1); }
  }
  // Turret Pads: pulse cyan when player has turret stock & auto-deploy when stepped on!
  turretPads.forEach((pad) => {
    const canPlace = !pad.occupied && turretStock > 0;
    pad.ring.material.color.setHex(pad.occupied ? 0x4ade80 : (canPlace ? 0xfde047 : 0x38bdf8));
    pad.ring.material.opacity = canPlace ? (0.55 + Math.sin(t * 6) * 0.35) : 0.35;
    if (canPlace && Math.hypot(px - pad.x, pz - pad.z) < 2.8) {
      placeTurret({ x: pad.x, z: pad.z }, pad);
    }
  });

  for (let i = turrets.length - 1; i >= 0; i--) {
    const tr = turrets[i]; tr.life -= dt; tr.cd -= dt;
    if (tr.cd <= 0 && zombies.length > 0) {
      tr.cd = 0.25;
      let nr = zombies[0], bd = Infinity;
      zombies.forEach((z) => { const d = z.mesh.position.distanceTo(tr.mesh.position); if (d < bd) { bd = d; nr = z; } });
      if (bd < 26) { tr.mesh.lookAt(nr.mesh.position.x, 1.4, nr.mesh.position.z); spawnSpark(nr.mesh.position.clone().setY(1.8), 0x38bdf8, 3); damageZombie(nr, zombies.indexOf(nr), 26, false); }
    }
    if (tr.life <= 0) { if (tr.pad) tr.pad.occupied = false; scene.remove(tr.mesh); turrets.splice(i, 1); }
  }
  for (let i = powerups.length - 1; i >= 0; i--) {
    const p = powerups[i]; p.life -= dt; p.mesh.rotation.y += dt * 3;
    if (Math.hypot(p.mesh.position.x - px, p.mesh.position.z - pz) < 2.6) {
      if (p.kind === 'heal') hp = Math.min(maxHp, hp + 50);
      if (p.kind === 'rapid') rapidTimer = 7;
      if (p.kind === 'shield') shieldTimer = 6;
      if (p.kind === 'cash') cash += 200;
      showPop(p.label, '#4ade80'); scene.remove(p.mesh); powerups.splice(i, 1); updateHUD(); continue;
    }
    if (p.life <= 0) { scene.remove(p.mesh); powerups.splice(i, 1); }
  }
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i]; f.life -= dt; f.mesh.position.addScaledVector(f.vel, dt); f.vel.y -= 18 * dt;
    f.mesh.material.opacity = Math.max(0, f.life / 0.4); if (f.life <= 0) { scene.remove(f.mesh); fx.splice(i, 1); }
  }

  // Camera + gun viewmodel
  const bob = moving && grounded ? Math.sin(t * 10) * 0.08 : 0;
  camera.position.set(px + (Math.random() - 0.5) * shake, 2.55 + py + bob + (Math.random() - 0.5) * shake, pz);
  camera.rotation.order = 'YXZ';
  camera.rotation.set(pitch + recoil * 0.35, yaw, 0);
  gunGroup.position.set(0.32 + (moving ? Math.cos(t * 5) * 0.015 : 0), -0.27 + bob * 0.15 - (reloading > 0 ? 0.25 : 0), -0.56 + recoil * 0.4);
  gunGroup.rotation.x = recoil * 0.55 - (reloading > 0 ? 0.5 : 0);

  if (roomCode) {
    if (t - lastSyncTime > 0.28) { lastSyncTime = t; syncRoomState(); }
    if (t - lastPollTime > 0.38) { lastPollTime = t; pollRoom(); }
    Object.values(remotePlayers).forEach((rp) => { rp.mesh.position.lerp(rp.targetPos, Math.min(1, dt * 10)); rp.mesh.rotation.y = rp.targetYaw; });
  }
  renderer.render(scene, camera);
}
animate();
