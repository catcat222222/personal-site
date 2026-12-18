import * as THREE from 'three';

/* =========================================================
   Thomas 的房間
   內容全部在「個人網頁內容.md」，這支檔只管房間、模型和操作。
   ========================================================= */

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (s) => esc(s)
  .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
  .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');

/* ---------------- 語言 ---------------- */
// 網址帶 ?lang=en／?lang=zh，或右上角切換過（記在瀏覽器），否則看瀏覽器語言：中文瀏覽器看中文，其他看英文。
// 英文版讀「個人網頁內容-英文.md」；介面上的字照下面 EN 表換，表裡沒有的就照原本中文顯示。
const LANG = (() => {
  const q = new URLSearchParams(location.search).get('lang');
  if (q === 'en' || q === 'zh') return q;
  try { const s = localStorage.getItem('lang'); if (s === 'en' || s === 'zh') return s; } catch (e) {}
  return /^zh/i.test(navigator.language || '') ? 'zh' : 'en';
})();
const EN = {
  研究: 'Research', 作品: 'Works', 存檔: 'Log', 收藏: 'Collection', 設定: 'Settings',
  傳奇: 'Legendary', 史詩: 'Epic', 稀有: 'Rare', 角色: 'Character', 書架: 'Bookshelf',
  書桌電腦: 'Desk computer', 紙堆: 'Paper stack', 交易螢幕: 'Trading screens', 世界地圖: 'World map',
  獎盃: 'Trophy', 貓咪公仔: 'Cat figure', 地球儀: 'Globe', 唱盤: 'Turntable', 聖騎士之劍: "Paladin's sword",
  疾風劍: 'Windblade', 手套: 'Gloves', 玩水: 'Sea window', 賓士貓: 'Tuxedo cat', 樂高盒: 'LEGO box',
  遊戲卡匣: 'Game cartridge', 麥克風: 'Microphone',
  遊戲卡帶: 'Game cartridge', 腦腦研究報告: 'Research report',
  關閉: 'Close', 收起: 'Hide', 上一則: 'Prev', 下一則: 'Next', 音效: 'Sound', 音樂: 'Music',
  背景音樂音量: 'Music volume', 關: 'off', 格: 'bars', 選單: 'Menu', 成就解鎖: 'ACHIEVEMENT UNLOCKED',
  按任意鍵開始: 'Press any key to start', 'Thomas 的房間': "Thomas's room",
  研究地圖: 'Research map', '紅色是進行中，藍色是做完了。點標記打開。': 'Red is in progress, blue is done. Click a marker to open.',
  書架上的舊地圖: 'Old map on the bookshelf', '書裡走過的地方。點標記打開。': 'Places these reads went. Click a marker to open.',
  '沒標地點：': 'No location: ', '點一下打開地圖': 'Click to open the map', '再點一下打開地圖': 'Tap again to open the map',
  '點一下打開': 'Click to open', '再點一下打開': 'Tap again to open',
  '點物品看說明，再點一下打開': 'Tap an item to see what it is, tap again to open',
  語言: 'Language',
};
const T = (s) => (LANG === 'en' && EN[s] != null ? EN[s] : s);
const CONTENT_FILE = LANG === 'en' ? '個人網頁內容-英文.md' : '個人網頁內容.md';
function setLang(l) {
  try { localStorage.setItem('lang', l); } catch (e) {}
  const u = new URL(location.href);
  u.searchParams.set('lang', l);
  location.href = u.toString();
}

/* ---------------- 內容 ---------------- */

const CATS = {
  研究: { color: 'var(--research)', hex: '#3f8fe0', key: '1' },
  作品: { color: 'var(--works)', hex: '#f08a2e', key: '2' },
  存檔: { color: 'var(--save)', hex: '#3fae6a', key: '3' },
  收藏: { color: 'var(--collect)', hex: '#9a6ae0', key: '4' },
  設定: { color: 'var(--setting)', hex: '#7d8597', key: '5' },
};
const RAR = { 傳奇: 'var(--legend)', 史詩: 'var(--epic)', 稀有: 'var(--rare)' };
const ENTRY_FIELD = /^(模型|道具|懸浮|日期|稀有度|圖|連結|點開|座標)\s*[：:]\s*(.*)$/;
const PROF_FIELD = /^(名字|等級|職業|地點|簡介|數值|Email|GitHub|進站成就)\s*[：:]\s*(.*)$/;

function parseMD(src) {
  src = src.replace(/\r/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/^---\n[\s\S]*?\n---\n/, '');
  const out = { profile: { stats: [] }, entries: [], plaques: [], achievements: [], carts: [], reports: [] };
  const parts = src.split(/^# +(.+)$/m);
  for (let i = 1; i < parts.length; i += 2) {
    const h = parts[i].trim(), body = parts[i + 1] || '';
    if (h === '角色') parseProfile(body, out.profile);
    else if (h === '牆上的牌子') out.plaques = parsePlaques(body);
    else if (h === '地上的卡帶') out.carts = parseFloorList(body, 24);
    else if (h === '地上的報告') out.reports = parseFloorList(body, 16);
    else if (h === '進站成就') out.achievements = body.split('\n').filter((l) => /^- /.test(l)).map((l) => l.slice(2).trim()).filter(Boolean);
    else if (CATS[h] && h !== '設定') out.entries.push(...parseEntries(body, h));
  }
  return out;
}
// 進站成就：從 # 進站成就 的清單隨機挑一句，盡量不跟上次一樣
function pickAchievement(p) {
  const list = DATA.achievements && DATA.achievements.length ? DATA.achievements : (p.進站成就 ? [p.進站成就] : []);
  if (!list.length) return '';
  let last = null;
  try { last = localStorage.getItem('ach'); } catch (e) {}
  const pool = list.length > 1 ? list.filter((x) => x !== last) : list;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  try { localStorage.setItem('ach', pick); } catch (e) {}
  return pick;
}
function parseProfile(body, p) {
  for (const raw of body.split('\n')) {
    const m = raw.replace(/^- /, '').trim().match(PROF_FIELD);
    if (!m) continue;
    if (m[1] === '數值') { const [v, label] = m[2].split(/[｜|]/); p.stats.push({ v: v.trim(), label: (label || '').trim() }); }
    else p[m[1]] = m[2].trim();
  }
}
// 一行一塊：- 名字｜年份｜圖案｜點了打開哪一則
function parsePlaques(body) {
  const list = [];
  for (const raw of body.split('\n')) {
    const l = raw.trim();
    if (!l.startsWith('- ')) continue;
    const [name, years, icon, link] = l.slice(2).split(/[｜|]/).map((x) => (x || '').trim());
    if (name) list.push({ name, years, icon, link });
  }
  return list.slice(0, 9);
}
// 地上的卡帶／報告：一行一個，- 名字｜滑鼠移上去多顯示的一句話（可省略）
function parseFloorList(body, max) {
  const list = [], seen = new Set();
  for (const raw of body.split('\n')) {
    const l = raw.trim();
    if (!l.startsWith('- ')) continue;
    const [name, say] = l.slice(2).split(/[｜|]/).map((x) => (x || '').trim());
    if (name && !seen.has(name)) { seen.add(name); list.push({ name, say }); }
  }
  return list.slice(0, max);
}
function parseEntries(body, cat) {
  const parts = body.split(/^## +(.+)$/m), list = [];
  for (let i = 1; i < parts.length; i += 2) {
    const e = { title: parts[i].trim(), cat, imgs: [], links: [], blocks: [], coords: [] };
    let para = [];
    const flush = () => { if (para.length) { e.blocks.push({ t: 'p', s: para.join('') }); para = []; } };
    for (const raw of (parts[i + 1] || '').split('\n')) {
      const l = raw.trim(), m = l.match(ENTRY_FIELD);
      if (m) {
        flush();
        const [, k, v] = m;
        if (k === '圖') e.imgs.push(v.trim());
        else if (k === '連結') { const [a, b] = v.split(/[｜|]/); e.links.push({ label: a.trim(), href: (b || a).trim() }); }
        else if (k === '座標') {
          const [ll, label, side] = v.split(/[｜|]/), [lat, lon] = ll.split(/[,，]/).map(Number);
          if (isFinite(lat) && isFinite(lon)) e.coords.push({ lat, lon, label: (label || e.title).trim(), side: (side || '右').trim() });
        }
        else e[k] = v.trim();
        continue;
      }
      if (!l) { flush(); continue; }
      const cb = l.match(/^- \[( |x|X)\] (.*)$/);
      if (cb) { flush(); e.blocks.push({ t: 'ck', done: cb[1] !== ' ', s: cb[2] }); continue; }
      if (l.startsWith('- ')) { flush(); e.blocks.push({ t: 'li', s: l.slice(2) }); continue; }
      if (l.startsWith('### ')) { flush(); e.blocks.push({ t: 'h', s: l.slice(4).trim() }); continue; }
      if (l.startsWith('> ')) { flush(); e.blocks.push({ t: 'q', s: l.slice(2).trim() }); continue; }
      const ol = l.match(/^(\d+)\. (.*)$/);
      if (ol) { flush(); e.blocks.push({ t: 'li', s: ol[2], n: +ol[1] }); continue; }
      para.push(l);
    }
    flush();
    list.push(e);
  }
  return list;
}

/* ---------------- 像素圖示 ---------------- */

function pixSVG(rows, pal, size) {
  const w = rows[0].length, h = rows.length;
  let r = '';
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (pal[ch]) r += `<rect x="${x}" y="${y}" width="1" height="1" fill="${pal[ch]}"/>`; }));
  return `<svg class="px" viewBox="0 0 ${w} ${h}" width="${size || w * 3}" height="${(size || w * 3) * h / w}">${r}</svg>`;
}
const ICONS = {
  研究: ['..XXXX....', '.X....X...', 'X..WW..X..', 'X.W....X..', 'X......X..', 'X......X..', '.X....XX..', '..XXXX.XX.', '.......XXX', '........XX'],
  作品: ['..........', '.XXXXXXXX.', 'XWWWWWWWWX', 'XXXXXXXXXX', 'X...XX...X', 'X...XX...X', 'X........X', 'X........X', 'XXXXXXXXXX', '..........'],
  存檔: ['XXXXXXXXX.', 'X.XWWWX.XX', 'X.XWWWX..X', 'X.XXXXX..X', 'X........X', 'X.XXXXXX.X', 'X.XWWWWX.X', 'X.XWWWWX.X', 'XXXXXXXXXX', '..........'],
  收藏: ['..........', '.XX...XX..', 'XWWX.XXXX.', 'XWXXXXXXX.', 'XXXXXXXXX.', '.XXXXXXX..', '..XXXXX...', '...XXX....', '....X.....', '..........'],
  設定: ['....XX....', '.X.XXXX.X.', '..XXXXXX..', '.XXX..XXX.', 'XXX....XXX', 'XXX....XXX', '.XXX..XXX.', '..XXXXXX..', '.X.XXXX.X.', '....XX....'],
  盃: ['XXXXXXXXXX', 'XWYYYYYYWX', '.XYYYYYYX.', '.XYYYYYYX.', '..XYYYYX..', '...XYYX...', '....XX....', '....XX....', '..XXXXXX..', '.XXXXXXXX.'],
};
const FACE = [
  '..HHHHHHHH..', '.HHHHHHHHHH.', 'HHHHHHHHHHHH', 'HHSSSSSSSHHH', 'HSSSSSSSSSHH', 'SSEESSSEESSS',
  '.SSSSSSSSSS.', '.SSSSSSSSSS.', '..SSMMMMSS..', '...SSSSSS...', '.NWNWNSNWNW.', 'NWNWNWNWNWNW',
];

/* ---------------- Three.js 基本 ---------------- */

const canvas = $('#c'), stage = $('#stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.setClearColor(0x1c1a2b);

const scene = new THREE.Scene();
const TARGET = new THREE.Vector3(6, 1.6, 6);
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 300);
cam.position.copy(TARGET).add(new THREE.Vector3(1, 0.8165, 1).multiplyScalar(60));
cam.lookAt(TARGET);
cam.updateMatrixWorld();

scene.add(new THREE.HemisphereLight(0xfff1dc, 0x4a3f63, 1.55));
const sun = new THREE.DirectionalLight(0xfff0d8, 1.9);
sun.position.set(16, 20, 13);
sun.target.position.set(6, 0, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 70 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);

const GEO = new THREE.BoxGeometry(1, 1, 1);
const MATS = new Map(), HMATS = new Map(), BMATS = new Map();
const mat = (c) => MATS.get(c) || MATS.set(c, new THREE.MeshLambertMaterial({ color: c })).get(c);
const hmat = (c) => HMATS.get(c) || HMATS.set(c, new THREE.MeshLambertMaterial({ color: c, emissive: 0x4a3a1c })).get(c);
const bmat = (c) => BMATS.get(c) || BMATS.set(c, new THREE.MeshBasicMaterial({ color: c })).get(c);

function box(g, x, y, z, w, h, d, c, o = {}) {
  const glow = typeof c === 'object';
  const col = glow ? c.g : c;
  const m = new THREE.Mesh(GEO, glow ? bmat(col) : mat(col));
  m.scale.set(w, h, d);
  m.position.set(x + w / 2, y + h / 2, z + d / 2);
  m.castShadow = !o.noShadow && !glow;
  m.receiveShadow = true;
  m.userData.c = col;
  m.userData.glow = glow;
  g.add(m);
  return m;
}
function cyl(g, x, y, z, r, h, c, seg = 14) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat(c));
  m.position.set(x, y + h / 2, z);
  m.castShadow = m.receiveShadow = true;
  m.userData.c = c;
  g.add(m);
  return m;
}
// 用字元畫平面像素圖。axis：'z' 面向 +z（掛後牆）、'x' 面向 +x（掛左牆）、'y' 朝上
function sprite(g, rows, pal, ox, oy, oz, s, d, axis) {
  rows.forEach((row, r) => {
    let c = 0;
    while (c < row.length) {
      const ch = row[c];
      if (!(ch in pal)) { c++; continue; }
      let e = c;
      while (e < row.length && row[e] === ch) e++;
      const n = e - c, col = pal[ch];
      if (axis === 'z') box(g, ox + c * s, oy - (r + 1) * s, oz, n * s, s, d, col);
      else if (axis === 'x') box(g, ox, oy - (r + 1) * s, oz + c * s, d, s, n * s, col);
      else box(g, ox + c * s, oy, oz + r * s, n * s, d, s, col);
      c = e;
    }
  });
}
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const OBJ = {};
function obj(key, x = 0, y = 0, z = 0, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  g.userData.key = key;
  g.userData.baseY = y;
  scene.add(g);
  OBJ[key] = g;
  return g;
}

/* ---------------- 房間 ---------------- */

function buildRoom() {
  const g = new THREE.Group();
  scene.add(g);
  box(g, -0.4, -0.7, -0.4, 12.4, 0.68, 12.4, 0x5b3a22);
  for (let i = 0; i < 12; i++) box(g, i, -0.02, 0, 1, 0.02, 12, i % 2 ? 0xc18b57 : 0xb07c4a, { noShadow: true });
  for (let i = 1; i < 12; i += 3) box(g, 0, -0.019, i * 1.0 + (i % 2) * 0.5, 12, 0.02, 0.03, 0x9a6a3d, { noShadow: true });
  // 牆
  box(g, -0.4, 0, -0.4, 0.4, 1.7, 12.4, 0x24384a);
  box(g, -0.4, 1.7, -0.4, 0.4, 4.5, 12.4, 0x2f4a5f);
  box(g, 0, 0, -0.4, 12, 1.7, 0.4, 0x284057);
  box(g, 0, 1.7, -0.4, 12, 4.5, 0.4, 0x35546b);
  box(g, -0.45, 6.2, -0.45, 0.5, 0.18, 12.45, 0x5f8299);
  box(g, 0, 6.2, -0.45, 12, 0.18, 0.5, 0x5f8299);
  box(g, 0, 1.68, 0, 0.06, 0.1, 12, 0x1d2d3b);
  box(g, 0, 1.68, 0, 12, 0.1, 0.06, 0x1d2d3b);
  box(g, 0, 0, 0, 0.07, 0.28, 12, 0x1a2633);
  box(g, 0, 0, 0, 12, 0.28, 0.07, 0x1a2633);
  // 地毯
  box(g, 4, 0, 5, 5.6, 0.04, 5.4, 0x4d3577, { noShadow: true });
  box(g, 4.25, 0.04, 5.25, 5.1, 0.02, 4.9, 0x6e4f9e, { noShadow: true });
  for (let i = 0; i < 4; i++) box(g, 4.25, 0.045, 6.0 + i * 1.1, 5.1, 0.02, 0.12, 0x8566b8, { noShadow: true });
}

/* ---------------- 模型 ---------------- */

const C = { wood: 0x8a5a36, woodD: 0x5e3b22, dark: 0x22252e, metal: 0xa9b1bb, gold: 0xf2c14e, white: 0xf3f1ea };
const ANIM = {};

function buildDesk() {
  const d = obj('書桌電腦');
  // 桌面往左延伸，多出來的地方放紙堆和貓
  box(d, 0.05, 1.5, 1.8, 1.85, 0.18, 5.95, C.wood);
  for (const [x, z] of [[0.15, 1.95], [1.6, 1.95], [0.15, 7.45], [1.6, 7.45]]) box(d, x, 0, z, 0.15, 1.5, 0.15, C.woodD);
  // 主機
  box(d, 0.25, 0, 4.5, 1.0, 1.25, 0.6, 0x23262f);
  box(d, 1.25, 0.1, 4.62, 0.02, 1.0, 0.07, { g: 0x5ad1ff });
  box(d, 1.25, 0.1, 4.95, 0.02, 1.0, 0.07, { g: 0xb48cff });
  // 螢幕：B Brain 的筆記關係圖
  box(d, 0.3, 1.68, 3.55, 0.4, 0.06, 0.7, C.dark);
  box(d, 0.42, 1.74, 3.8, 0.1, 0.32, 0.2, C.dark);
  box(d, 0.4, 2.0, 2.55, 0.12, 1.2, 2.7, 0x1a1c22);
  sprite(d, [
    'kkkkkkkkkkkkkkkkkkkkkkkkk',
    'kkpkkkkkkkktkkkkkkkkpkkkk',
    'kkkwkkkkkkwkkkkkkkkwkkkkk',
    'kkkkwkkkkwkkkkpkkkwkkkkkk',
    'kkkkktwwwpwwwwkkkkpkkktkk',
    'kkkkkwkkkwkkkkwkkwkkkwkkk',
    'kkkkwkkkkwkkkkkpwkkkwkkkk',
    'kktkkkkkkpkkkkkkwwwpkkkkk',
    'kkkkkkkkkkkkkkkkkkkkkktkk',
    'kkkkkkkkkkkkkkkkkkkkkkkkk',
  ], { k: { g: 0x111827 }, p: { g: 0xb48cff }, t: { g: 0x4fd1c5 }, w: { g: 0x3b4a6b } }, 0.52, 3.1, 2.65, 0.1, 0.01, 'x');
  // 鍵盤、滑鼠、杯子
  box(d, 1.12, 1.68, 3.2, 0.45, 0.06, 1.4, 0xd9dde3);
  for (let i = 0; i < 3; i++) box(d, 1.17 + i * 0.13, 1.74, 3.28, 0.08, 0.015, 1.24, 0xa8afb9, { noShadow: true });
  box(d, 1.3, 1.68, 4.85, 0.25, 0.07, 0.18, 0xd9dde3);
  box(d, 1.15, 1.68, 2.1, 0.26, 0.32, 0.26, 0xe8e2d0);
  box(d, 1.2, 1.96, 2.15, 0.16, 0.02, 0.16, 0x5a3520, { noShadow: true });
}

function buildPapers() {
  const p = obj('紙堆');
  for (let i = 0; i < 6; i++) box(p, 0.45 + i * 0.02, 1.68 + i * 0.03, 6.85 + (i % 2) * 0.04, 0.8, 0.03, 0.6, i % 2 ? 0xf4f1ea : 0xe6e0d2);
  box(p, 0.57, 1.86, 6.93, 0.62, 0.006, 0.14, 0x1f5fad, { noShadow: true });
  for (let i = 0; i < 4; i++) box(p, 0.57, 1.86, 7.13 + i * 0.07, 0.5 - (i % 2) * 0.15, 0.006, 0.025, 0x8b8f99, { noShadow: true });
}

function buildThomas() {
  const t = obj('Thomas', 2.75, 0, 4.0);
  const sw = new THREE.Group();
  t.add(sw);
  ANIM.thomas = sw;
  // 椅子
  box(sw, -0.5, 0, -0.08, 1.0, 0.12, 0.16, C.dark);
  box(sw, -0.08, 0, -0.5, 0.16, 0.12, 1.0, C.dark);
  box(sw, -0.06, 0.12, -0.06, 0.12, 0.7, 0.12, 0x555a66);
  box(sw, -0.55, 0.82, -0.55, 1.1, 0.2, 1.1, 0xc0392b);
  box(sw, 0.45, 1.02, -0.5, 0.2, 1.6, 1.0, 0xc0392b);
  box(sw, 0.44, 1.5, -0.2, 0.22, 0.9, 0.4, 0x1d1d22);
  const body = new THREE.Group();
  sw.add(body);
  ANIM.body = body;
  const pants = 0x2b3040, skin = 0xd8a07a, hair = 0x15110f;
  for (const z of [-0.38, 0.04]) {
    box(body, -0.75, 1.02, z, 0.95, 0.3, 0.34, pants);
    box(body, -0.82, 0.16, z, 0.3, 0.86, 0.34, pants);
    box(body, -0.98, 0, z, 0.48, 0.17, 0.34, 0x1a1a1f);
  }
  // 直條紋襯衫
  for (let i = 0; i < 8; i++) box(body, -0.06, 1.32, -0.42 + i * 0.105, 0.42, 1.0, 0.105, i % 2 ? 0xeef0f4 : 0x1f2b4a);
  box(body, -0.1, 2.28, -0.24, 0.42, 0.1, 0.48, 0xeef0f4);
  for (const z of [-0.56, 0.42]) {
    for (let i = 0; i < 2; i++) box(body, -0.06, 1.62, z + i * 0.07, 0.36, 0.7, 0.07, i ? 0xeef0f4 : 0x1f2b4a);
    for (let i = 0; i < 2; i++) box(body, -1.2, 1.66 + i * 0.07, z, 1.16, 0.07, 0.14, i ? 0xeef0f4 : 0x1f2b4a);
    box(body, -1.38, 1.73, z + 0.01, 0.2, 0.1, 0.12, skin);
  }
  // 頭
  box(body, 0.04, 2.32, -0.12, 0.2, 0.18, 0.24, skin);
  box(body, -0.2, 2.48, -0.3, 0.58, 0.66, 0.6, skin);
  box(body, -0.215, 2.82, -0.2, 0.02, 0.08, 0.1, 0x231a16, { noShadow: true });
  box(body, -0.215, 2.82, 0.1, 0.02, 0.08, 0.1, 0x231a16, { noShadow: true });
  box(body, -0.215, 2.95, -0.22, 0.02, 0.03, 0.14, hair, { noShadow: true });
  box(body, -0.215, 2.95, 0.08, 0.02, 0.03, 0.14, hair, { noShadow: true });
  box(body, -0.215, 2.6, -0.11, 0.02, 0.035, 0.22, 0x6b4a36, { noShadow: true });
  box(body, -0.215, 2.53, -0.08, 0.02, 0.03, 0.16, 0xb5655a, { noShadow: true });
  for (const z of [-0.34, 0.3]) box(body, 0.0, 2.7, z, 0.16, 0.2, 0.04, 0xcf9470);
  box(body, 0.03, 2.66, 0.34, 0.07, 0.13, 0.04, 0xffffff);
  // 頭髮：油頭往上梳
  box(body, -0.25, 3.08, -0.33, 0.68, 0.26, 0.66, hair);
  box(body, -0.3, 3.24, -0.26, 0.42, 0.2, 0.6, hair);
  box(body, -0.28, 3.34, -0.1, 0.3, 0.1, 0.42, hair);
  box(body, 0.32, 2.6, -0.32, 0.12, 0.6, 0.64, hair);
  for (const z of [-0.34, 0.3]) box(body, 0.06, 2.88, z, 0.34, 0.28, 0.04, hair);
}

function buildTrading() {
  const t = obj('交易螢幕');
  box(t, 4.3, 1.5, 0.1, 4.0, 0.18, 1.6, C.wood);
  for (const [x, z] of [[4.4, 0.2], [8.05, 0.2], [4.4, 1.45], [8.05, 1.45]]) box(t, x, 0, z, 0.15, 1.5, 0.15, C.woodD);
  const scr = { k: { g: 0x10141a } };
  box(t, 4.55, 1.95, 0.3, 1.8, 1.1, 0.12, 0x1a1c22);
  box(t, 5.35, 1.68, 0.32, 0.2, 0.3, 0.1, C.dark);
  sprite(t, [
    'kkkkkkkkkkkkkkkk', 'kggggkaaakggggkk', 'kkkkkkkkkkkkkkkk', 'kgggkaakgggkaakk', 'kgggkaakgggkaakk',
    'kkkkkkkkkkkkkkkk', 'kbkkkkkkkkkkbkkk', 'kkbbkkkkkkbbkkkk', 'kkkkbbbbbbkkkkkk',
  ], { ...scr, g: { g: 0x4b5563 }, a: { g: 0xe8a33a }, b: { g: 0x5aa9e6 } }, 4.65, 2.97, 0.42, 0.1, 0.01, 'z');
  box(t, 6.45, 1.95, 0.3, 1.8, 1.1, 0.12, 0x1a1c22);
  box(t, 7.25, 1.68, 0.32, 0.2, 0.3, 0.1, C.dark);
  sprite(t, [
    'kkkkkkkkkkkkkGkk', 'kkkkkkkkkkkGkGkk', 'kkkkkkkkRkkGkGkk', 'kkkkkGkkRkGGkkkk', 'kkGkkGkRRkGkkkkk',
    'kkGkRGkRkkkkkkkk', 'kRGkRkkkkkkkkkkk', 'kRkkkkkkkkkkkkkk', 'kkkkkkkkkkkkkkkk',
  ], { ...scr, G: { g: 0x3ccf6e }, R: { g: 0xef4f4f } }, 6.55, 2.97, 0.42, 0.1, 0.01, 'z');
  box(t, 5.4, 1.68, 0.95, 1.6, 0.06, 0.4, 0x2b2f3a);
}

function buildMap() {
  const m = obj('世界地圖');
  box(m, 4.2, 3.12, 0, 4.2, 2.06, 0.08, 0x5a3c22);
  const rows = [
    '........................................', '....gggggg.........ggg..gggggggggggg....', '..gggggggggg......gggggggggggggggggggg..',
    '...ggggggggg.....gggggggggggggggggggg...', '....gggggggg......ggggggggggggggggggg...', '.....gggggg......gggg.gggggggggggggg....',
    '......gggg.......ggg..ggggggggggggg.....', '.......ggg.......ggggg..ggggggggg.g.....', '........gg......gggggggg...ggggg..gg....',
    '.........g.g....gggggggg....ggg....g....', '..........ggg....gggggg......g..........', '..........gggg...ggggg.........gg.......',
    '..........ggggg...gggg........gggg......', '...........ggg....ggg........ggggg......', '...........gg.....gg..........ggg.......',
    '...........g...................g........', '............g...........................', '........................................',
  ];
  sprite(m, rows.map((r) => r.replace(/\./g, 'o')), { o: 0x3f7fb8, g: 0x8fbf6a }, 4.3, 5.08, 0.08, 0.1, 0.02, 'z');
  // 圖釘：紅＝進行中、藍＝做完
  for (const [c, r, col] of [[7, 4, 0xe74c3c], [21, 3, 0xe74c3c], [25, 7, 0xe74c3c], [22, 7, 0x3f8fe0], [32, 8, 0x3f8fe0]]) {
    const x = 4.3 + c * 0.1 + 0.035, y = 5.08 - r * 0.1 - 0.065;
    box(m, x, y, 0.1, 0.03, 0.03, 0.18, C.metal);
    box(m, x - 0.035, y - 0.035, 0.26, 0.1, 0.1, 0.1, col);
  }
}

function buildShelf() {
  const b = obj('書架');
  const R = rng(7);
  box(b, 8.8, 0, 0.05, 0.12, 4.0, 1.1, C.woodD);
  box(b, 11.08, 0, 0.05, 0.12, 4.0, 1.1, C.woodD);
  box(b, 8.92, 0, 0.05, 2.16, 4.0, 0.08, 0x4a2f1c);
  const books = [0x8e3b46, 0x2f5d8a, 0xd9a441, 0x3d7a55, 0x6c4f9e, 0xc7643a, 0xe8e2d0, 0x30343f];
  for (const y of [0, 1.3, 2.6, 3.9]) {
    box(b, 8.92, y, 0.05, 2.16, 0.1, 1.1, C.wood);
    if (y > 3) continue;
    let x = 8.96;
    while (x < 10.9) {
      const w = 0.12 + R() * 0.1, h = 0.75 + R() * 0.38;
      if (R() < 0.12) { x += 0.18; continue; }
      box(b, x, y + 0.1, 0.22, w, h, 0.8, books[Math.floor(R() * books.length)]);
      x += w + 0.012;
    }
  }
}

function buildTrophy() {
  const t = obj('獎盃', 9.35, 4.0, 0.6);
  box(t, -0.28, 0, -0.22, 0.56, 0.16, 0.44, 0x3a2a1e);
  box(t, -0.07, 0.16, -0.07, 0.14, 0.24, 0.14, C.gold);
  box(t, -0.24, 0.4, -0.2, 0.48, 0.12, 0.4, C.gold);
  box(t, -0.3, 0.52, -0.24, 0.6, 0.36, 0.48, C.gold);
  box(t, -0.42, 0.6, -0.05, 0.12, 0.22, 0.1, C.gold);
  box(t, 0.3, 0.6, -0.05, 0.12, 0.22, 0.1, C.gold);
  box(t, -0.22, 0.6, 0.24, 0.12, 0.2, 0.01, 0xfff4c2, { noShadow: true });
}

function buildCatFigure() {
  const f = obj('貓咪公仔', 10.45, 4.0, 0.62);
  const W = 0xfbfbf8, K = 0x1b1b1f;
  box(f, -0.3, 0, -0.22, 0.6, 0.55, 0.44, W);
  box(f, -0.28, 0.55, -0.12, 0.13, 0.15, 0.22, W);
  box(f, 0.15, 0.55, -0.12, 0.13, 0.15, 0.22, W);
  box(f, -0.15, 0.3, 0.22, 0.06, 0.09, 0.01, K, { noShadow: true });
  box(f, 0.09, 0.3, 0.22, 0.06, 0.09, 0.01, K, { noShadow: true });
  box(f, -0.08, 0.18, 0.22, 0.16, 0.04, 0.01, K, { noShadow: true });
  box(f, -0.04, 0.12, 0.22, 0.08, 0.06, 0.01, 0xe86a7a, { noShadow: true });
}

function buildGlobe() {
  const g = obj('地球儀', 3.05, 0, 0.95);
  box(g, -0.35, 0, -0.35, 0.7, 0.1, 0.7, C.wood);
  box(g, -0.05, 0.1, -0.05, 0.1, 0.95, 0.1, C.woodD);
  box(g, -0.68, 1.5, -0.04, 0.06, 0.12, 0.08, C.gold);
  box(g, 0.62, 1.5, -0.04, 0.06, 0.12, 0.08, C.gold);
  const s = new THREE.Group();
  s.position.y = 1.56;
  g.add(s);
  ANIM.globe = s;
  const r = 4.3, v = 0.13;
  for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) for (let k = -5; k <= 5; k++) {
    const d = Math.sqrt(i * i + j * j + k * k);
    if (d > r || d < r - 1.3) continue;
    const land = Math.sin(i * 1.3 + k * 0.7) + Math.cos(j * 1.1 - i * 0.5) > 0.55;
    box(s, i * v - v / 2, j * v - v / 2, k * v - v / 2, v, v, v, land ? 0x8fbf6a : 0x3f7fb8);
  }
}

function buildRecord() {
  const r = obj('唱盤');
  box(r, 0.1, 0, 0.15, 1.5, 0.08, 1.3, C.woodD);
  box(r, 0.1, 0.95, 0.15, 1.5, 0.1, 1.3, C.wood);
  box(r, 0.1, 0.08, 0.15, 1.5, 0.87, 0.08, C.woodD);
  box(r, 0.1, 0.08, 1.37, 1.5, 0.87, 0.08, C.woodD);
  const cols = [0xc0392b, 0x2c3e50, 0xf1c40f, 0x16a085, 0x8e44ad, 0xd35400, 0x34495e, 0xecf0f1, 0x27ae60, 0xe74c3c, 0x2980b9, 0x1b1b1f];
  cols.forEach((c, i) => box(r, 0.25, 0.08, 0.25 + i * 0.092, 1.2, 0.82 - (i % 3) * 0.04, 0.07, c));
  box(r, 0.2, 1.05, 0.25, 1.3, 0.12, 1.1, 0x3a3a40);
  const disc = new THREE.Group();
  disc.position.set(0.78, 1.17, 0.78);
  r.add(disc);
  cyl(disc, 0, 0, 0, 0.45, 0.04, 0x111114, 16);
  cyl(disc, 0, 0.04, 0, 0.13, 0.01, 0xd63c3c, 12);
  box(disc, 0.12, 0.045, -0.02, 0.2, 0.012, 0.04, 0xffffff, { noShadow: true });
  ANIM.disc = disc;
  box(r, 1.28, 1.17, 0.35, 0.08, 0.12, 0.08, C.metal);
  box(r, 1.3, 1.26, 0.38, 0.04, 0.04, 0.55, C.metal);
}

function buildSwords() {
  const p = obj('聖騎士之劍', 0.02, 4.6, 3.2);
  p.rotation.x = 0.55;
  sprite(p, [
    '....Y....', '...YBY...', '....B....', '....B....', '....B....', '...BBB...', '.YYYYYYY.', 'YY.YRY.YY',
    ...Array(14).fill('...SLS...'), '....S....',
  ], { Y: C.gold, B: 0x2d4ea8, R: { g: 0xff4d4d }, S: 0xdfe6ee, L: { g: 0xfff2b3 } }, 0, 1.15, -0.45, 0.1, 0.07, 'x');
  const y = obj('疾風劍', 0.02, 4.6, 4.75);
  y.rotation.x = -0.55;
  sprite(y, [
    '...K...', '...H...', '...T...', '...H...', '...T...', '...H...', '...T...', '..KKK..', '.KKKKK.',
    '...SE..', '...SE..', '...SE..', '...SE..', '...SE..', '...SE..', '....SE.', '....SE.', '....SE.',
    '....SE.', '....SE.', '....SE.', '.....SE', '.....SE', '.....SE', '.....S.', '......S',
  ], { K: 0x2a2a2a, H: 0x7a1f2b, T: 0xd8b98a, S: 0xcfd8e3, E: 0xffffff }, 0, 1.3, -0.35, 0.1, 0.06, 'x');
}

function buildGlove() {
  const g = obj('手套', 1.0, 0, 8.4);
  box(g, -0.45, 0, -0.45, 0.9, 1.1, 0.9, 0x5d6470);
  box(g, -0.5, 1.1, -0.5, 1.0, 0.1, 1.0, 0x80889a);
  box(g, -0.36, 1.2, -0.36, 0.72, 0.02, 0.72, { g: 0xe8933a });
  const gi = new THREE.Group();
  gi.position.y = 1.4;
  gi.scale.setScalar(1.7);
  g.add(gi);
  ANIM.glove = gi;
  const L = 0x2c1f3d;
  box(gi, -0.2, 0, -0.17, 0.4, 0.22, 0.34, 0x3b2a4f);
  box(gi, -0.21, 0.16, -0.18, 0.42, 0.05, 0.36, 0xc9a24a);
  box(gi, -0.17, 0.22, -0.14, 0.34, 0.36, 0.28, L);
  for (let k = 0; k < 4; k++) box(gi, -0.17 + k * 0.088, 0.58, -0.1, 0.07, k === 0 || k === 3 ? 0.22 : 0.28, 0.2, L);
  box(gi, 0.17, 0.3, -0.08, 0.1, 0.22, 0.16, L);
  box(gi, -0.07, 0.32, 0.14, 0.14, 0.14, 0.04, { g: 0xbff3ff });
  box(gi, -0.15, 0.5, 0.14, 0.06, 0.06, 0.03, { g: 0x9ee7ff });
  box(gi, 0.09, 0.5, 0.14, 0.06, 0.06, 0.03, { g: 0x9ee7ff });
}

function buildWater() {
  const w = obj('玩水');
  // 窗外的海
  box(w, 0, 2.0, 7.0, 0.1, 2.6, 3.2, 0xeeeeee);
  const rows = [];
  for (let r = 0; r < 24; r++) {
    let row = '';
    for (let c = 0; c < 30; c++) {
      let ch = 'b';
      if (r < 12) {
        if ((r === 3 || r === 4) && c >= 4 && c <= 10 - (r === 3 ? 2 : 0)) ch = 'w';
        if ((r === 6) && c >= 15 && c <= 20) ch = 'w';
        if (r >= 2 && r <= 4 && c >= 23 && c <= 25) ch = 'Y';
      } else if (r < 20) ch = (r + c) % 9 === 0 || (r === 12) ? 'c' : 'B';
      else ch = 'y';
      row += ch;
    }
    rows.push(row);
  }
  sprite(w, rows, { b: { g: 0x8fd3ff }, w: { g: 0xffffff }, Y: { g: 0xffe27a }, B: { g: 0x2f8fd8 }, c: { g: 0x7cc6f2 }, y: { g: 0xf0d79a } }, 0.1, 4.5, 7.1, 0.1, 0.01, 'x');
  box(w, 0.1, 2.0, 7.0, 0.07, 2.6, 0.1, 0xffffff);
  box(w, 0.1, 2.0, 10.1, 0.07, 2.6, 0.1, 0xffffff);
  box(w, 0.1, 4.5, 7.0, 0.07, 0.1, 3.2, 0xffffff);
  box(w, 0.1, 2.0, 7.0, 0.07, 0.1, 3.2, 0xffffff);
  box(w, 0.1, 2.0, 8.55, 0.07, 2.6, 0.08, 0xffffff);
  box(w, 0.05, 1.92, 6.9, 0.35, 0.08, 3.4, 0xe6e6e6);
  // 衝浪板
  const s = new THREE.Group();
  s.position.set(0.35, 0, 10.95);
  s.rotation.z = 0.12;
  w.add(s);
  const board = [];
  for (let r = 0; r < 32; r++) {
    const half = r < 3 ? [1, 2, 3][r] : r > 28 ? [3, 2, 1][r - 29] : 3;
    let row = '';
    for (let c = 0; c < 7; c++) row += Math.abs(c - 3) > half ? '.' : (r >= 13 && r <= 15 ? 'r' : c === 3 ? 'o' : 'w');
    board.push(row);
  }
  sprite(s, board, { w: 0xf7f3e8, o: 0xf08a2e, r: 0x2f8fd8 }, -0.06, 3.25, -0.35, 0.1, 0.12, 'x');
}

function buildCat() {
  // 賓士貓：趴著時是一條吐司，站起來會長出四條腿。誰跟著滑鼠走見下面「貓咪跟著走」
  const c = obj('賓士貓', 6.6, 0.06, 6.7, -Math.PI / 4);
  const K = 0x1b1b1f, W = 0xf5f5f2;
  const lift = new THREE.Group();
  c.add(lift);
  const body = new THREE.Group();
  lift.add(body);
  box(body, -0.6, 0, -0.3, 1.1, 0.45, 0.6, K);
  box(body, 0.36, 0.04, -0.2, 0.16, 0.32, 0.4, W);
  box(body, 0.4, 0.24, -0.26, 0.46, 0.46, 0.52, K);
  box(body, 0.85, 0.27, -0.13, 0.04, 0.2, 0.26, W);
  box(body, 0.87, 0.42, -0.04, 0.03, 0.05, 0.08, 0xe58b9a, { noShadow: true });
  box(body, 0.86, 0.52, -0.19, 0.02, 0.07, 0.08, { g: 0xb8e04a });
  box(body, 0.86, 0.52, 0.11, 0.02, 0.07, 0.08, { g: 0xb8e04a });
  box(body, 0.5, 0.7, -0.24, 0.16, 0.16, 0.14, K);
  box(body, 0.5, 0.7, 0.1, 0.16, 0.16, 0.14, K);
  // 趴著時往前伸的白手手
  const paws = new THREE.Group();
  lift.add(paws);
  box(paws, 0.45, 0, -0.26, 0.32, 0.1, 0.16, W);
  box(paws, 0.45, 0, 0.1, 0.32, 0.1, 0.16, W);
  // 四條腿，從肚子往下長，腳掌白色
  const legs = [];
  for (const [x, z] of [[0.3, -0.25], [0.3, 0.11], [-0.5, -0.25], [-0.5, 0.11]]) {
    const leg = new THREE.Group();
    leg.position.set(x + 0.07, 0.02, z + 0.07);
    lift.add(leg);
    box(leg, -0.07, -0.26, -0.07, 0.14, 0.28, 0.14, K);
    box(leg, -0.07, -0.26, -0.07, 0.15, 0.07, 0.15, W);
    legs.push(leg);
  }
  const tail = new THREE.Group();
  tail.position.set(-0.6, 0.12, 0);
  lift.add(tail);
  box(tail, -0.5, 0, -0.07, 0.5, 0.13, 0.14, K);
  box(tail, -0.62, 0.04, 0.0, 0.16, 0.13, 0.32, K);
  box(tail, -0.62, 0.04, 0.28, 0.16, 0.13, 0.12, W);
  ANIM.cat = { g: c, lift, body, paws, legs, tail };
}

function buildLego() {
  const l = obj('樂高盒', 9.7, 0, 5.4);
  const cb = 0xc99a5c;
  box(l, 0, 0, 0, 1.1, 0.06, 0.8, cb);
  box(l, 0, 0, 0, 1.1, 0.55, 0.06, cb);
  box(l, 0, 0, 0.74, 1.1, 0.55, 0.06, cb);
  box(l, 0, 0, 0, 0.06, 0.55, 0.8, cb);
  box(l, 1.04, 0, 0, 0.06, 0.55, 0.8, cb);
  box(l, 0.2, 0.33, 0.74, 0.7, 0.16, 0.07, 0xd63c3c);
  const brick = (x, y, z, col, rot) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rot;
    l.add(g);
    box(g, -0.2, 0, -0.1, 0.4, 0.14, 0.2, col);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) box(g, -0.17 + i * 0.1, 0.14, -0.07 + j * 0.1, 0.05, 0.04, 0.05, col);
  };
  brick(0.3, 0.06, 0.25, 0xf2c230, 0.2);
  brick(0.7, 0.2, 0.45, 0x2f6fd6, -0.4);
  brick(-0.45, 0, 0.3, 0xd63c3c, 0.6);
  brick(1.45, 0, 0.2, 0x3aa655, -0.2);
  brick(1.3, 0, 1.15, 0xf2c230, 1.1);
  brick(-0.2, 0, 1.25, 0x2f6fd6, 0.1);
  brick(-0.2, 0.14, 1.25, 0xd63c3c, 0.1);
  brick(-0.2, 0.28, 1.25, 0x3aa655, 0.1);
}

function buildCartridge() {
  const c = obj('遊戲卡匣', 7.6, 0.06, 8.7, 0.35);
  box(c, -0.35, 0, -0.45, 0.7, 0.12, 0.9, 0x8d929c);
  box(c, -0.27, 0.12, -0.3, 0.54, 0.012, 0.52, 0x4e7bd6, { noShadow: true });
  box(c, -0.18, 0.132, -0.18, 0.16, 0.01, 0.16, 0x7ed957, { noShadow: true });
  box(c, 0.02, 0.132, -0.1, 0.12, 0.01, 0.24, 0xf2c230, { noShadow: true });
  for (let i = 0; i < 4; i++) box(c, -0.28 + i * 0.16, 0.12, 0.3, 0.1, 0.03, 0.1, 0x6f747e);
}

function buildMic() {
  const m = obj('麥克風', 11.0, 0, 2.7);
  box(m, -0.3, 0, -0.3, 0.6, 0.06, 0.6, C.dark);
  box(m, -0.03, 0.06, -0.03, 0.06, 2.25, 0.06, C.metal);
  box(m, -0.1, 2.3, -0.1, 0.2, 0.32, 0.2, 0x3a3d45);
  box(m, -0.11, 2.58, -0.11, 0.22, 0.22, 0.22, 0xb8bec8);
  box(m, 0.25, 0, 0.3, 0.55, 0.04, 0.7, 0xf3ecd6);
  for (let i = 0; i < 5; i++) box(m, 0.3, 0.04, 0.38 + i * 0.11, 0.42, 0.005, 0.02, 0x8b8f99, { noShadow: true });
}

/* ---------------- 地上散著的遊戲卡帶和腦腦研究報告 ---------------- */
// 只有滑鼠移上去顯示名字，點了不會打開。內容檔 # 地上的卡帶、# 地上的報告 決定有哪些。
const FLOOR_ITEM = {};
const CART_LABEL = [0xd63c3c, 0x2f6fd6, 0xf2c230, 0x3aa655, 0x9b59d0, 0xe67e22, 0x1abc9c, 0xe84393];
const CART_SHELL = [0x8d929c, 0x2b2d34, 0x5b5f6b, 0x6b5aa8, 0xb8bcc4];
const REPORT_BAR = [0x8b3a3a, 0x2f5d8a, 0x3f7a4a, 0x7a5a2f, 0x5a3f7a];
function hashStr(s) { let h = 7; for (const ch of s) h = (Math.imul(h, 31) + ch.codePointAt(0)) | 0; return h >>> 0; }
function buildCart(g, name) {
  const h = hashStr(name), lab = CART_LABEL[h % CART_LABEL.length];
  const sh = CART_SHELL[(h >>> 4) % CART_SHELL.length];
  let art = CART_LABEL[(h >>> 9) % CART_LABEL.length];
  if (art === lab) art = CART_LABEL[(CART_LABEL.indexOf(lab) + 3) % CART_LABEL.length];
  box(g, -0.21, 0, -0.26, 0.42, 0.06, 0.52, sh);
  box(g, -0.16, 0.06, -0.21, 0.32, 0.01, 0.31, lab, { noShadow: true });
  box(g, -0.16, 0.07, -0.21, 0.32, 0.006, 0.06, 0xf3f1ea, { noShadow: true });
  const ax = -0.1 + ((h >>> 13) % 3) * 0.05, az = -0.1 + ((h >>> 15) % 2) * 0.04;
  box(g, ax, 0.07, az, 0.1, 0.008, 0.1, art, { noShadow: true });
  box(g, ax + 0.1, 0.07, az + 0.05, 0.06, 0.008, 0.06, 0xf3f1ea, { noShadow: true });
  for (let i = 0; i < 4; i++) box(g, -0.15 + i * 0.08, 0.06, 0.14, 0.05, 0.012, 0.08, sh === 0x2b2d34 ? 0x45484f : 0x6f747e, { noShadow: true });
}
function buildReport(g, name, i) {
  const h = hashStr(name), bar = REPORT_BAR[h % REPORT_BAR.length];
  if (i % 3 === 2) {
    // 裝在牛皮紙夾裡，露出一角
    box(g, -0.28, 0, -0.36, 0.56, 0.02, 0.72, 0xc89b52);
    box(g, -0.24, 0.02, -0.4, 0.48, 0.012, 0.6, 0xf3ecd6, { noShadow: true });
    box(g, -0.24, 0.032, -0.4, 0.48, 0.004, 0.07, bar, { noShadow: true });
    box(g, -0.28, 0.02, -0.08, 0.56, 0.014, 0.44, 0xd9b26a);
    box(g, -0.16, 0.034, 0.02, 0.24, 0.004, 0.08, 0xf3ecd6, { noShadow: true });
    return;
  }
  // 兩三頁疊著、歪一點，第一頁有色條、標題和內文
  box(g, -0.24, 0, -0.31, 0.48, 0.012, 0.64, 0xe4dcc6);
  const top = new THREE.Group();
  top.rotation.y = ((h >>> 5) % 2 ? 1 : -1) * 0.12;
  top.position.y = 0.012;
  g.add(top);
  box(top, -0.24, 0, -0.32, 0.48, 0.012, 0.64, 0xf6f1e4);
  box(top, -0.24, 0.012, -0.32, 0.48, 0.004, 0.08, bar, { noShadow: true });
  box(top, -0.18, 0.012, -0.19, 0.3, 0.004, 0.04, 0x3a3d45, { noShadow: true });
  for (let k = 0; k < 6; k++) box(top, -0.18, 0.012, -0.1 + k * 0.065, k === 5 ? 0.2 : 0.36, 0.003, 0.02, 0x9a9da6, { noShadow: true });
  box(top, 0.14, 0.016, -0.34, 0.03, 0.01, 0.08, C.metal, { noShadow: true });
}
// 堆成一座小山：最外圈貼地，往上一圈比一圈小，最上面放一個。卡帶和報告混著堆。
const HEAP = { x: 5.45, z: 9.0, s: 1.25 };
function heapSpots(n) {
  // 由內往外：最上面一個、再一圈一圈往下；最外圈放剩下的
  const rings = [[0, 1], [0.2, 3], [0.4, 6], [0.62, 8], [0.84, 11]];
  for (let extra = 0; rings.reduce((a, r) => a + r[1], 0) < n; extra++) rings.push([1.05 + extra * 0.21, 13 + extra * 2]);
  const counts = [];
  let left = n;
  for (const [, cap] of rings) { const k = Math.min(cap, left); counts.push(k); left -= k; }
  const used = counts.filter((k) => k > 0).length;
  const spots = [], R = rng(1217);
  // 外圈先放（墊在底下），越裡面越高
  for (let ri = used - 1; ri >= 0; ri--) {
    const [r] = rings[ri], k = counts[ri], L = used - 1 - ri;
    for (let i = 0; i < k; i++) {
      const ang = (i / k) * Math.PI * 2 + ri * 0.55 + (R() - 0.5) * 0.3;
      const d = r * HEAP.s * (0.88 + R() * 0.12);
      // 山頂往鏡頭那邊偏，後面那面坡比較緩，才看得到後面那幾個
      const lean = L * 0.14 * HEAP.s;
      spots.push({ x: HEAP.x + lean + Math.cos(ang) * d, z: HEAP.z + lean + Math.sin(ang) * d, y: (L * 0.14 + i * 0.004) * HEAP.s, ang, d, L, ry: R() * Math.PI * 2 });
    }
  }
  return spots;
}
const _ax = new THREE.Vector3(), _q = new THREE.Quaternion();
function buildFloorItems(carts, reports) {
  const keys = [], items = [];
  carts.forEach((it) => items.push({ it, kind: 'cart' }));
  reports.forEach((it) => items.push({ it, kind: 'report' }));
  if (!items.length) return keys;
  // 固定的打亂：同一份清單每次堆出來都一樣
  const R = rng(42);
  for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; }
  const spots = heapSpots(items.length);
  const onRug = (x, z) => (x > 4 && x < 9.6 && z > 5 && z < 10.4 ? 0.065 : 0.005);
  items.forEach(({ it, kind }, i) => {
    const sp = spots[i], key = (kind === 'cart' ? '卡帶·' : '報告·') + it.name;
    if (!sp || OBJ[key]) return;
    const g = obj(key, sp.x, onRug(HEAP.x, HEAP.z) + sp.y, sp.z, sp.ry);
    g.scale.setScalar(HEAP.s);
    if (kind === 'cart') buildCart(g, it.name); else buildReport(g, it.name, i);
    // 往外斜一點，像從山上滑下來
    if (sp.d > 0) {
      _ax.set(-Math.sin(sp.ang), 0, Math.cos(sp.ang));
      g.quaternion.copy(_q.setFromAxisAngle(_ax, -(sp.L ? 0.42 : 0.1))).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), sp.ry));
    }
    g.userData.noLift = true;
    FLOOR_ITEM[key] = { name: it.name, say: it.say || T(kind === 'cart' ? '遊戲卡帶' : '腦腦研究報告') };
    keys.push(key);
  });
  // 貓繞過這座山走
  if (keys.length && typeof BLOCK !== 'undefined') {
    const r = Math.max(...spots.map((p) => p.d)) + 0.3;
    BLOCK.push([HEAP.x - r, HEAP.z - r, HEAP.x + r, HEAP.z + r]);
    for (let i = 0; i < GN; i++) for (let j = 0; j < GN; j++) FREE[i * GN + j] = blocked((i + 0.5) * GS, (j + 0.5) * GS) ? 0 : 1;
  }
  return keys;
}

/* ---------------- 選單用的道具模型（不放進房間） ---------------- */

// 作品卡片上畫的小模型。內容檔「道具：」填這裡的名字，或房間裡任何一個東西
const ITEMS = {
  筆記螢幕() {
    const g = new THREE.Group();
    box(g, -0.35, 0, -0.3, 0.7, 0.06, 0.5, C.dark);
    box(g, -0.06, 0.06, -0.12, 0.12, 0.32, 0.1, C.dark);
    box(g, -0.88, 0.35, -0.1, 1.76, 0.86, 0.12, 0x1a1c22);
    sprite(g, [
      'kkkkkkkkkkkkkkkkkkkkkkkkk',
      'kkpkkkkkkkktkkkkkkkkpkkkk',
      'kkkwkkkkkkwkkkkkkkkwkkkkk',
      'kkkkwkkkkwkkkkpkkkwkkkkkk',
      'kkkkktwwwpwwwwkkkkpkkktkk',
      'kkkkkwkkkwkkkkwkkwkkkwkkk',
      'kkkkwkkkkwkkkkkpwkkkwkkkk',
      'kktkkkkkkpkkkkkkwwwpkkkkk',
      'kkkkkkkkkkkkkkkkkkkkkktkk',
      'kkkkkkkkkkkkkkkkkkkkkkkkk',
    ], { k: { g: 0x111827 }, p: { g: 0xb48cff }, t: { g: 0x4fd1c5 }, w: { g: 0x3b4a6b } }, -0.8, 1.12, 0.02, 0.064, 0.01, 'z');
    return g;
  },
  報紙() {
    const g = new THREE.Group();
    box(g, -0.62, 0, -0.5, 1.36, 0.03, 1.04, 0xd9d2c0);
    box(g, -0.68, 0.03, -0.48, 1.36, 0.03, 1.04, 0xf1ece0);
    sprite(g, [
      '.................',
      '.HHHHHHHHHHHHHHH.',
      '.................',
      '.ttttt..KKKKKKKK.',
      '........K......K.',
      '.ttttt..K.....gK.',
      '........K..g.g.K.',
      '.ttttt..K.g.g..K.',
      '........KgrrrrrK.',
      '.ttttt..KKKKKKKK.',
      '.................',
      '.ttttt..tttttttt.',
      '.................',
    ], { H: 0x1b1830, t: 0x8b8f99, K: 0x30343f, g: 0x3ccf6e, r: 0xef4f4f }, -0.68, 0.06, -0.48, 0.08, 0.008, 'y');
    return g;
  },
  財報夾() {
    const g = new THREE.Group(), t = new THREE.Group();
    t.rotation.x = -0.25;
    g.add(t);
    box(t, -0.5, 0, -0.05, 1.0, 1.36, 0.06, C.wood);
    box(t, -0.42, 0.06, 0.01, 0.84, 1.14, 0.02, 0xf4f1ea);
    box(t, -0.2, 1.2, -0.01, 0.4, 0.18, 0.1, C.metal);
    box(t, -0.32, 1.0, 0.03, 0.46, 0.05, 0.01, 0x1b1830, { noShadow: true });
    box(t, -0.32, 0.9, 0.03, 0.3, 0.03, 0.01, 0x8b8f99, { noShadow: true });
    [0.22, 0.34, 0.28, 0.46, 0.58].forEach((h, i) => box(t, -0.32 + i * 0.13, 0.2, 0.03, 0.1, h, 0.012, i === 4 ? 0x3ccf6e : 0x3f8fe0, { noShadow: true }));
    box(t, -0.34, 0.17, 0.03, 0.68, 0.025, 0.012, 0x30343f, { noShadow: true });
    return g;
  },
  搖桿() {
    const g = new THREE.Group();
    box(g, -0.55, 0, -0.42, 1.1, 0.3, 0.84, 0x2b2f3a);
    box(g, -0.5, 0.3, -0.37, 1.0, 0.03, 0.74, 0xc0392b);
    cyl(g, -0.18, 0.33, 0, 0.04, 0.42, C.metal, 8);
    box(g, -0.31, 0.7, -0.13, 0.26, 0.26, 0.26, 0xef4f4f);
    cyl(g, 0.22, 0.33, -0.14, 0.09, 0.06, 0xf2c230, 10);
    cyl(g, 0.22, 0.33, 0.14, 0.09, 0.06, 0x3f8fe0, 10);
    return g;
  },
  計算機() {
    const g = new THREE.Group();
    box(g, -0.45, 0, -0.62, 0.9, 0.16, 1.24, 0x2b2f3a);
    box(g, -0.37, 0.16, -0.54, 0.74, 0.02, 0.28, { g: 0x9fd8a8 });
    box(g, -0.3, 0.18, -0.46, 0.44, 0.01, 0.06, { g: 0x2f5a3a });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) {
      const amber = i === 3 || (j === 4 && i > 1);
      box(g, -0.37 + i * 0.19, 0.16, -0.18 + j * 0.155, 0.15, 0.05, 0.12, amber ? 0xe8a33a : 0xd9dde3);
    }
    return g;
  },
};

/* ---------------- 選單卡片上的小模型截圖 ---------------- */

const THUMB = 44;
let thumbR = null, thumbScene = null;
const thumbCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 300), THUMBS = {};
function thumb(key) {
  if (key in THUMBS) return THUMBS[key];
  THUMBS[key] = '';
  try {
    let g = null;
    if (ITEMS[key]) g = ITEMS[key]();
    else if (OBJ[key]) {
      g = OBJ[key].clone();
      g.position.y = OBJ[key].userData.baseY;
      g.traverse((m) => { if (m.isMesh && !m.userData.glow) m.material = mat(m.userData.c); });
    }
    if (!g) return '';
    if (!thumbR) {
      thumbR = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
      thumbR.setPixelRatio(1);
      thumbR.setSize(THUMB, THUMB, false);
      thumbR.setClearColor(0x000000, 0);
      thumbScene = new THREE.Scene();
      const sun2 = new THREE.DirectionalLight(0xfff0d8, 1.9);
      sun2.position.set(10, 20, 7);
      thumbScene.add(new THREE.HemisphereLight(0xfff1dc, 0x4a3f63, 1.7), sun2);
    }
    thumbScene.add(g);
    g.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(g), c = bb.getCenter(new THREE.Vector3());
    thumbCam.position.copy(c).add(new THREE.Vector3(1, 0.8165, 1).multiplyScalar(50));
    thumbCam.lookAt(c);
    thumbCam.updateMatrixWorld();
    let r = 0;
    for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) {
      const p = new THREE.Vector3(x, y, z).applyMatrix4(thumbCam.matrixWorldInverse);
      r = Math.max(r, Math.abs(p.x), Math.abs(p.y));
    }
    r *= 1.08;
    Object.assign(thumbCam, { left: -r, right: r, top: r, bottom: -r });
    thumbCam.updateProjectionMatrix();
    thumbR.render(thumbScene, thumbCam);
    THUMBS[key] = thumbR.domElement.toDataURL();
    thumbScene.remove(g);
  } catch (e) { THUMBS[key] = ''; }
  return THUMBS[key];
}

/* ---------------- 地圖左邊牆上的機構牌子（內容在 md 的「# 牆上的牌子」） ---------------- */

// 牌子上的圖案，都是自己畫的像素圖，不是各機構的標誌
const EMBLEM = {
  營火: { plate: 0x2f5d4a, pal: { f: 0xe8552d, y: 0xffc64a, w: 0xfff4c2, L: 0x8a5530, l: 0x5a3418 }, rows: [
    '....f.....', '...ff..f..', '...fyf.ff.', '..fyyff.f.', '..fyyyf...', '.ffyyyyff.', '.fyywwyyf.', '..ffyyff..', '.LLlLLlLL.', 'LLl....lLL'] },
  學士帽: { plate: 0x6a8fc4, pal: { k: 0x1d1d27, h: 0x46465a, g: 0xf2c14e }, rows: [
    '....kk....', '..kkhhkk..', 'kkhhhhhhkk', '..kkkkkk.g', '...kkkk..g', '...kkkk..g', '...kkkk.gg', '....kk..gg'] },
  金幣: { plate: 0x6e2c36, pal: { d: 0xa8741a, y: 0xf2c14e, w: 0xfff4c2 }, rows: [
    '...dddd...', '..dyyyyd..', '.dyywyyyd.', '.dyyddyyd.', '.dyyddyyd.', '.dyyyyyyd.', '..dyyyyd..', '...dddd...'] },
  積木: { plate: 0x30405e, pal: { t: 0xf07a5e, r: 0xd8402e, d: 0x8a2218 }, rows: [
    '.tt...tt..', '.rr...rr..', 'tttttttttt', 'rrrrrrrrrr', 'rrrrrrrrrr', 'rrrrrrrrrr', 'dddddddddd'] },
  書本: { plate: 0x4a3566, pal: { c: 0x3f8fe0, p: 0xf4f1ea, d: 0x1f4f8a }, rows: [
    'cccc..cccc', 'cpppccpppc', 'cpppccpppc', 'cpppccpppc', 'cpppccpppc', 'cccccccccc', 'dddd..dddd'] },
  星星: { plate: 0x30405e, pal: { y: 0xffd84a, w: 0xfff4c2 }, rows: [
    '....y.....', '....y.....', '...yyy....', 'yyyywyyyy.', '.yyyyyyy..', '..yyyyy...', '..yy.yy...', '.yy...yy..'] },
  圖表: { plate: 0x1f3a3a, pal: { a: 0x8b8f99, g: 0x3ccf6e, r: 0xef4f4f }, rows: [
    'a.......g.', 'a......gg.', 'a..r..g...', 'a.rr.gg...', 'a.rgg.....', 'arg.......', 'aaaaaaaaaa'] },
  螢幕: { plate: 0x7d8aa8, pal: { k: 0x1a1c22, s: 0x10141a, g: 0x3ccf6e, b: 0x5ad1ff, m: 0x8b8f99 }, rows: [
    'kkkkkkkkkk', 'ksssssssk.', 'ksgsssssk.', 'kssgsbbsk.', 'ksgsssssk.', 'ksssssssk.', 'kkkkkkkkk.', '...mmm....', '.mmmmmmm..'] },
  盾牌: { plate: 0x1f3a5a, pal: { y: 0xf2c14e, d: 0xa8741a, w: 0xfff4c2 }, rows: [
    'yyyyyyyyy.', 'ydddddddy.', 'yddwdddddy', 'yddwwddddy', '.yddddddy.', '.yddddddy.', '..yddddy..', '...yddy...', '....yy....'] },
};
const PLAQ_W = 1.65, PLAQ_H = 1.55;
function buildPlaque(key, p, x, y, k) {
  const g = obj(key, x, y, 0);
  g.scale.setScalar(k);
  const em = EMBLEM[p.icon] || EMBLEM.星星, W = PLAQ_W, H = PLAQ_H, f = 0.09;
  box(g, 0, 0, 0, W, H, 0.05, 0x3a2414);
  box(g, 0, 0, 0.05, W, f, 0.06, C.wood);
  box(g, 0, H - f, 0.05, W, f, 0.06, C.wood);
  box(g, 0, f, 0.05, f, H - 2 * f, 0.06, C.wood);
  box(g, W - f, f, 0.05, f, H - 2 * f, 0.06, C.wood);
  box(g, f, f, 0.05, W - 2 * f, H - 2 * f, 0.03, em.plate);
  for (const [sx, sy] of [[0.16, H - 0.22], [W - 0.22, H - 0.22]]) box(g, sx, sy, 0.08, 0.06, 0.06, 0.03, C.gold, { noShadow: true });
  // 牌子上不寫字，只放一個大圖案；名字和年份在滑鼠移上去時顯示
  const es = 0.11, ew = em.rows[0].length * es, eh = em.rows.length * es;
  sprite(g, em.rows, em.pal, (W - ew) / 2, (H + eh) / 2, 0.08, es, 0.04, 'z');
  return g;
}
// 牌子排在地圖左邊那片牆：x 0.15–4.1、y 2.1–5.98，最多 9 塊
function buildPlaques(list) {
  const n = list.length;
  if (!n) return [];
  const cols = n <= 2 ? n : n <= 4 ? 2 : 3, rows = Math.ceil(n / cols);
  const AW = 3.95, AH = 3.88, cw = AW / cols, ch = AH / rows;
  const k = Math.min(1, (cw - 0.12) / PLAQ_W, (ch - 0.12) / PLAQ_H);
  return list.map((p, i) => {
    const c = i % cols, r = Math.floor(i / cols);
    const key = '牌·' + p.name;
    // 最後一排不滿的話置中
    const inRow = Math.min(cols, n - r * cols), shift = (cols - inRow) * cw / 2;
    buildPlaque(key, p, 0.15 + shift + c * cw + (cw - PLAQ_W * k) / 2, 5.98 - (r + 1) * ch + (ch - PLAQ_H * k) / 2, k);
    PLAQ[key] = p;
    return key;
  });
}
const PLAQ = {};
// 哪一則掛在哪塊牌子上（牌子點了打開那則；選單裡那則也會跟牌子一起亮）
const PLAQ_OF = new Map();
// 一則在房間裡對應的東西：先看牆上牌子，再看「模型」
function roomKey(e) {
  if (e === 'profile') return 'Thomas';
  if (!e) return null;
  return PLAQ_OF.get(e) || (e.模型 && OBJ[e.模型] ? e.模型 : null);
}

function buildArrow() {
  const a = new THREE.Group();
  const s = 0.08;
  sprite(a, ['.kkkkk.', '.kyyyk.', 'kkyyykk', 'kyyyyyk', '.kyyyk.', '..kyk..', '...k...'],
    { k: { g: 0x1b1830 }, y: { g: 0xffd84a } }, -3.5 * s, 7 * s, 0, s, 0.06, 'z');
  a.rotation.y = Math.PI / 4;
  a.visible = false;
  scene.add(a);
  return a;
}

buildRoom();
[buildDesk, buildPapers, buildThomas, buildTrading, buildMap, buildShelf, buildTrophy, buildCatFigure, buildGlobe,
  buildRecord, buildSwords, buildGlove, buildWater, buildCat, buildLego, buildCartridge, buildMic].forEach((f) => f());
const arrow = buildArrow();

// 每個物品的頂端位置（放選取箭頭）
const pickables = [];
function regObj(key) {
  const g = OBJ[key];
  g.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(g);
  g.userData.top = new THREE.Vector3((bb.min.x + bb.max.x) / 2, bb.max.y, (bb.min.z + bb.max.z) / 2);
  g.traverse((m) => { if (m.isMesh) { m.userData.owner = key; pickables.push(m); } });
}
Object.keys(OBJ).forEach(regObj);

/* ---------------- 鏡頭與畫面大小 ---------------- */

const ROOM = (() => {
  const pts = [];
  for (const x of [-0.4, 12]) for (const y of [-0.7, 6.4]) for (const z of [-0.4, 12]) pts.push(new THREE.Vector3(x, y, z).applyMatrix4(cam.matrixWorldInverse));
  return { minX: Math.min(...pts.map((p) => p.x)), maxX: Math.max(...pts.map((p) => p.x)), minY: Math.min(...pts.map((p) => p.y)), maxY: Math.max(...pts.map((p) => p.y)) };
})();

// 右邊資訊欄打開時，房間往左讓位，不被擋住
const camGoal = {};
function fit(snap) {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  const px = Math.max(2, Math.min(4, Math.round(Math.min(w, h * 1.5) / 300)));
  renderer.setSize(Math.max(1, Math.round(w / px)), Math.max(1, Math.round(h / px)), false);
  const wide = innerWidth > 720, cls = document.body.classList;
  const sideR = cls.contains('dlg') && wide ? document.getElementById('dlg').offsetWidth + 20 : 0;
  const sideL = cls.contains('open') && wide ? document.getElementById('panel').offsetWidth + 20 : 0;
  let side = sideL + sideR, we = w - side;
  if (we < w * 0.4) { we = w * 0.4; side = w - we; }
  const aspect = we / h, pad = aspect < 0.8 ? 0.9 : 0.98;
  let bw = (ROOM.maxX - ROOM.minX) * pad, bh = (ROOM.maxY - ROOM.minY) * pad;
  if (bw / bh > aspect) bh = bw / aspect; else bw = bh * aspect;
  const cx = (ROOM.minX + ROOM.maxX) / 2, cy = (ROOM.minY + ROOM.maxY) / 2, wpp = bh / h;
  const offL = sideR + sideL ? Math.min(sideL, side) : 0;
  Object.assign(camGoal, { left: cx - bw / 2 - offL * wpp, right: cx - bw / 2 - offL * wpp + w * wpp, top: cy + bh / 2, bottom: cy - bh / 2 });
  if (snap !== false) { Object.assign(cam, camGoal); cam.updateProjectionMatrix(); }
}
new ResizeObserver(() => fit()).observe(stage);
fit();

/* ---------------- 音效（預設開）和背景音樂音量（0 到 5 格） ---------------- */

let AC = null, soundOn = true, musicLvl = 4;
const MUSIC_MAX = 5, MUSIC_GAIN = [0, 0.2, 0.4, 0.65, 1, 1.4];
try {
  soundOn = localStorage.getItem('sound') !== 'off';
  const m = localStorage.getItem('music');
  if (m !== null && /^[0-5]$/.test(m)) musicLvl = +m;
} catch (e) {}
function beep(f, d = 0.05, v = 0.035, delay = 0, type = 'square') {
  if (!soundOn) return;
  AC = AC || new AudioContext();
  const t0 = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  o.connect(g).connect(AC.destination); o.start(t0); o.stop(t0 + d + 0.02);
}
const SFX = {
  hover: () => beep(880, 0.035, 0.02),
  open: () => { beep(523, 0.06); beep(784, 0.09, 0.035, 0.06); },
  close: () => beep(392, 0.07),
  tab: () => beep(660, 0.05, 0.03),
  hop: () => { beep(330, 0.04, 0.015, 0, 'triangle'); beep(495, 0.05, 0.015, 0.04, 'triangle'); },
  start: () => { beep(523, 0.08); beep(659, 0.08, 0.035, 0.08); beep(784, 0.14, 0.035, 0.16); },
};

/* ---------------- 背景音樂：用程式即時合成的 8-bit 小曲，沒有音檔 ---------------- */
// 跟音效同一個開關。瀏覽器規定要先點一下或按一個鍵才能出聲，所以進場那一下才開始放。
const BGM = (() => {
  const BPM = 88, STEP = 60 / BPM / 4;
  const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
  // 和弦：C → Am → F → G，每個一小節
  const CH = [[48, 52, 55, 59], [45, 48, 52, 55], [41, 45, 48, 52], [43, 47, 50, 53]];
  // 旋律：[第幾格, 音, 長度]，一小節 16 格，8 小節一輪；單數輪才有旋律，雙數輪只有伴奏
  const MEL = [
    [[0, 76, 3], [3, 79, 3], [6, 81, 2], [8, 79, 2], [10, 76, 2], [12, 74, 4]],
    [[0, 72, 3], [3, 76, 3], [6, 74, 6], [12, 72, 4]],
    [[0, 72, 2], [2, 74, 2], [4, 76, 4], [8, 77, 2], [10, 76, 2], [12, 74, 4]],
    [[0, 74, 3], [3, 71, 3], [6, 67, 6]],
    [[0, 76, 3], [3, 79, 3], [6, 84, 2], [8, 83, 2], [10, 81, 2], [12, 79, 4]],
    [[0, 81, 3], [3, 79, 3], [6, 76, 6], [12, 72, 4]],
    [[0, 77, 2], [2, 76, 2], [4, 74, 2], [6, 72, 2], [8, 74, 4], [12, 76, 4]],
    [[0, 74, 4], [4, 71, 4], [8, 72, 8]],
  ];
  let bus = null, pulse = null, noise = null, timer = null, step = 0, next = 0;
  function setup() {
    bus = AC.createGain();
    bus.gain.value = 0;
    bus.connect(AC.destination);
    // 25% 方波，紅白機那種比較薄的聲音
    const N = 32, re = new Float32Array(N), im = new Float32Array(N);
    for (let n = 1; n < N; n++) { re[n] = Math.sin(2 * Math.PI * n * 0.25) / (n * Math.PI); im[n] = (1 - Math.cos(2 * Math.PI * n * 0.25)) / (n * Math.PI); }
    pulse = AC.createPeriodicWave(re, im);
    noise = AC.createBuffer(1, Math.floor(AC.sampleRate * 0.05), AC.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function note(f, t, d, v, type) {
    const o = AC.createOscillator(), g = AC.createGain();
    if (type === 'pulse') o.setPeriodicWave(pulse); else o.type = type;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.012);
    g.gain.setValueAtTime(v, t + d * 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(bus);
    o.start(t); o.stop(t + d + 0.03);
  }
  function hat(t, v) {
    const src = AC.createBufferSource(), hp = AC.createBiquadFilter(), g = AC.createGain();
    src.buffer = noise; hp.type = 'highpass'; hp.frequency.value = 7000;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    src.connect(hp).connect(g).connect(bus);
    src.start(t); src.stop(t + 0.05);
  }
  function play(i, t) {
    const bar = Math.floor(i / 16) % 8, s = i % 16, ch = CH[bar % 4], round = Math.floor(i / 128);
    if (s === 0 || s === 6 || s === 8 || s === 14) note(mtof(ch[0] + (s === 14 ? 12 : 0)), t, STEP * 2, 0.07, 'triangle');
    if (s % 2 === 0) note(mtof(ch[(s / 2) % 4] + 12), t, STEP * 1.6, 0.016, 'pulse');
    if (s % 4 === 2) hat(t, 0.01);
    if (round % 2 === 1) for (const [at, m, len] of MEL[bar]) if (at === s) note(mtof(m), t, STEP * len * 0.92, 0.014, 'square');
  }
  function tick() {
    while (next < AC.currentTime + 0.3) { play(step, next); step++; next += STEP; }
  }
  return {
    get on() { return !!timer; },
    start() {
      if (timer || !musicLvl) return;
      try {
        AC = AC || new AudioContext();
        if (AC.state === 'suspended') AC.resume();
        if (!bus) setup();
        const t = AC.currentTime;
        bus.gain.cancelScheduledValues(t);
        bus.gain.setValueAtTime(bus.gain.value, t);
        bus.gain.linearRampToValueAtTime(MUSIC_GAIN[musicLvl], t + 2);
        next = Math.max(next, t + 0.1);
        tick();
        timer = setInterval(tick, 80);
      } catch (e) { timer = null; }
    },
    stop() {
      if (!timer) return;
      clearInterval(timer);
      timer = null;
      const t = AC.currentTime;
      bus.gain.cancelScheduledValues(t);
      bus.gain.setValueAtTime(bus.gain.value, t);
      bus.gain.linearRampToValueAtTime(0, t + 0.35);
    },
    // 播放中調音量：很快滑到新的大小，不會喀一聲
    vol(v) {
      if (!timer || !bus) return;
      const t = AC.currentTime;
      bus.gain.cancelScheduledValues(t);
      bus.gain.setValueAtTime(bus.gain.value, t);
      bus.gain.linearRampToValueAtTime(v, t + 0.15);
    },
  };
})();
// 第一次點或按鍵之後，瀏覽器才准出聲
let heard = false;
function unlockAudio() {
  if (heard) return;
  heard = true;
  if (AC && AC.state === 'suspended') AC.resume();
  if (musicLvl) BGM.start();
}
addEventListener('pointerdown', unlockAudio, { once: true });
addEventListener('keydown', unlockAudio, { once: true });
// 切到別的分頁就停，回來再接著放
document.addEventListener('visibilitychange', () => {
  if (document.hidden) BGM.stop();
  else if (heard && musicLvl) BGM.start();
});

// 音效開關：只管點東西時的小音效
function setSound(on, save = true) {
  soundOn = on;
  if (save) try { localStorage.setItem('sound', on ? 'on' : 'off'); } catch (e) {}
  $('#sound').setAttribute('aria-checked', on ? 'true' : 'false');
  document.querySelectorAll('[data-snd]').forEach((b) => b.setAttribute('aria-checked', on ? 'true' : 'false'));
  if (on && save) SFX.tab();
}
$('#sound').addEventListener('click', () => setSound(!soundOn));

// 音樂音量：一格一格變高的長條，綠色是有開的格子，灰色是沒開的
const VOL_HTML = (big) => `<span class="vol${big ? ' big' : ''}" role="slider" tabindex="0" aria-label="${T('背景音樂音量')}" aria-valuemin="0" aria-valuemax="${MUSIC_MAX}">${
  Array.from({ length: MUSIC_MAX }, (_, i) => `<i style="height:${big ? 8 + i * 6 : 5 + i * 4}px"></i>`).join('')}</span>`;
let lastMusic = musicLvl || 4;
function setMusic(v, save = true) {
  v = Math.max(0, Math.min(MUSIC_MAX, v));
  const changed = v !== musicLvl;
  musicLvl = v;
  if (v) lastMusic = v;
  if (save) try { localStorage.setItem('music', String(v)); } catch (e) {}
  document.querySelectorAll('.vol').forEach((m) => {
    m.setAttribute('aria-valuenow', String(v));
    m.setAttribute('aria-valuetext', v ? `${v} ${T('格')}` : T('關'));
    m.querySelectorAll('i').forEach((b, i) => b.classList.toggle('on', i < v));
  });
  document.querySelectorAll('[data-mute]').forEach((b) => {
    b.setAttribute('aria-pressed', v ? 'true' : 'false');
  });
  if (!save) return;
  if (changed && soundOn) beep(330 + v * 110, 0.05, 0.03);
  if (!v) BGM.stop();
  else if (BGM.on) BGM.vol(MUSIC_GAIN[v]);
  else if (heard && !document.hidden) BGM.start();
}
// 在長條上按住左右拖、或點某一格；最左邊格子再往左一點就是關
function volAt(m, x) {
  let n = 0;
  m.querySelectorAll('i').forEach((b) => { if (x >= b.getBoundingClientRect().left) n++; });
  return n;
}
document.addEventListener('pointerdown', (e) => {
  const m = e.target.closest('.vol');
  if (!m) return;
  e.preventDefault();
  m.focus();
  setMusic(volAt(m, e.clientX));
  const move = (ev) => setMusic(volAt(m, ev.clientX));
  const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
});
document.addEventListener('keydown', (e) => {
  const m = e.target.closest && e.target.closest('.vol');
  if (!m) return;
  const k = e.key, d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[k];
  if (d) setMusic(musicLvl + d);
  else if (k === 'Home') setMusic(0);
  else if (k === 'End') setMusic(MUSIC_MAX);
  else return;
  e.preventDefault();
  e.stopPropagation();
}, true);
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-mute]')) setMusic(musicLvl ? 0 : lastMusic);
});
$('#music').innerHTML = `<button type="button" class="mute" data-mute aria-pressed="true">${T('音樂')}</button>${VOL_HTML(false)}`;
setMusic(musicLvl, false);
// 音效開關：一條音源線插在插孔上，點一下拔出來就是關（只管音效）
const SND_SVG = `<svg viewBox="0 0 116 40" shape-rendering="crispEdges" aria-hidden="true">
  <g class="plug">
    <rect x="-40" y="31" width="50" height="5" fill="#141222"/><rect x="-40" y="31" width="50" height="1" fill="#6f6a94"/>
    <rect x="10" y="25" width="5" height="11" fill="#141222"/><rect x="10" y="25" width="1" height="11" fill="#6f6a94"/>
    <rect x="10" y="22" width="30" height="5" fill="#141222"/><rect x="10" y="22" width="30" height="1" fill="#6f6a94"/>
    <rect x="40" y="18" width="6" height="9" fill="#141222"/>
    <rect x="46" y="13" width="28" height="14" fill="#8a86a8"/><rect x="46" y="13" width="28" height="3" fill="#b9b5d2"/><rect x="46" y="24" width="28" height="3" fill="#5f5a7e"/>
    <rect x="52" y="13" width="2" height="14" fill="#5f5a7e"/><rect x="58" y="13" width="2" height="14" fill="#5f5a7e"/>
    <rect x="74" y="15" width="4" height="10" fill="#3a3558"/>
    <rect x="78" y="17" width="20" height="6" fill="#d9d8e6"/><rect x="78" y="17" width="20" height="2" fill="#ffffff"/>
    <rect x="83" y="17" width="1" height="6" fill="#3a3558"/><rect x="88" y="17" width="1" height="6" fill="#3a3558"/>
  </g>
  <rect x="85" y="13" width="5" height="14" fill="#6a6488"/><rect x="85" y="13" width="5" height="2" fill="#9893b8"/>
  <rect x="85" y="17" width="5" height="6" fill="#0e0c1a"/>
  <rect x="90" y="6" width="26" height="28" fill="#2a2440"/><rect x="90" y="6" width="26" height="2" fill="#4a4370"/>
  <rect x="90" y="6" width="2" height="28" fill="#0e0c1a"/>
  <rect x="104" y="11" width="6" height="5" class="led"/>
</svg>`;
// 不另外放 ON/OFF：點音源線就切換，插著＝開、拔出來＝關
const SW_INNER = SND_SVG;
// 右上角也用同一個音源線開關，縮小一點
$('#sound').innerHTML = SW_INNER;
setSound(soundOn, false);

// 右上角的語言切換：按鈕寫的是「另一種語言」，點了就換過去（設定面板裡也有一組）
$('#audio').insertAdjacentHTML('afterbegin', `<span class="grp"><button type="button" id="langbtn" class="mute" data-lang="${LANG === 'en' ? 'zh' : 'en'}" aria-label="${LANG === 'en' ? '切換成中文' : 'Switch to English'}">${LANG === 'en' ? '中文' : 'EN'}</button></span>`);
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-lang]');
  if (!b) return;
  e.stopPropagation();
  if (b.dataset.lang !== LANG) setLang(b.dataset.lang);
}, true);
// index.html 裡寫死的中文字，英文版時換掉
if (LANG === 'en') {
  document.documentElement.lang = 'en';
  document.title = T('Thomas 的房間');
  const md = document.querySelector('meta[name="description"]');
  if (md) md.content = "Thomas's room: research, projects, the road so far, and things I like.";
  canvas.setAttribute('aria-label', T('Thomas 的房間'));
  const sl = $('#audio .grp [aria-hidden="true"]');
  if (sl) sl.textContent = T('音效');
  $('#sound').setAttribute('aria-label', T('音效'));
  $('#p-close').innerHTML = `${T('收起')} <kbd>Esc</kbd>`;
  $('#bar').setAttribute('aria-label', T('選單'));
  document.querySelector('[data-mclose]').innerHTML = `${T('關閉')} <kbd>Esc</kbd>`;
  $('#toast small').textContent = T('成就解鎖');
  if ($('#go') && $('#go').classList.contains('go')) $('#go').textContent = T('按任意鍵開始');
}

/* ---------------- 載入內容、介面 ---------------- */

let DATA = { profile: { stats: [] }, entries: [] };
const byModel = {};
const touch = matchMedia('(hover: none)').matches;

async function load() {
  try {
    const res = await fetch(CONTENT_FILE, { cache: 'no-store' });
    if (!res.ok) throw new Error(res.status);
    DATA = parseMD(await res.text());
  } catch (e) {
    $('#go').textContent = (LANG === 'en' ? 'Could not load the content file: ' : '內容檔讀不到：') + CONTENT_FILE;
  }
  for (const e of DATA.entries) if (e.模型) (byModel[e.模型] = byModel[e.模型] || []).push(e);
  // 牌子點了打開它連到的那一則
  for (const key of buildPlaques(DATA.plaques || [])) {
    const want = PLAQ[key].link, e = want && DATA.entries.find((x) => x.title === want);
    if (e) { byModel[key] = [e]; PLAQ_OF.set(e, key); }
    regObj(key);
  }
  for (const key of buildFloorItems(DATA.carts || [], DATA.reports || [])) regObj(key);
  const p = DATA.profile;
  $('#h-name').textContent = p.名字 || 'Thomas';
  $('#h-lv').textContent = 'Lv.' + (p.等級 || '');
  $('#h-cls').textContent = [p.職業, p.地點].filter(Boolean).join('　');
  $('#face').innerHTML = pixSVG(FACE, { H: '#15110f', S: '#d8a07a', E: '#231a16', M: '#a8735a', N: '#1f2b4a', W: '#eef0f4' }, 48);
  $('#face').firstChild.style.width = $('#face').firstChild.style.height = '100%';
  $('#stats').innerHTML = p.stats.slice(0, 3).map((s) => `<div class="chip dark"><b>${esc(s.v)}</b><span>${esc(s.label)}</span></div>`).join('');
  $('#toast-ico').innerHTML = pixSVG(ICONS.盃, { X: '#1b1830', W: '#fff4c2', Y: '#f2c14e' }, 30);
  $('#toast-t').textContent = pickAchievement(p);
  $('#hint').innerHTML = touch ? T('點物品看說明，再點一下打開') : LANG === 'en'
    ? 'Hover over an item to see what it is, click to open　<kbd>1</kbd>–<kbd>5</kbd> menus　<kbd>Esc</kbd> back'
    : '滑鼠移到物品上看說明，點一下打開　<kbd>1</kbd>到<kbd>5</kbd> 開選單　<kbd>Esc</kbd> 返回';
  $('#bar').innerHTML = Object.entries(CATS).map(([k, c]) =>
    `<button type="button" class="bevel" data-cat="${k}" aria-pressed="false" style="background:${c.color}">${pixSVG(ICONS[k], { X: '#fff', W: 'rgba(255,255,255,.55)' }, 28)}<span>${T(k)}</span>${touch ? '' : `<i>${c.key}</i>`}</button>`).join('');
  setSound(soundOn, false);
}

/* ---------------- 懸浮與點擊 ---------------- */

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let hoverKey = null, armed = null, focusKey = null, lastHit = null;
const tip = $('#tip');

function pick(cx, cy) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, cam);
  const hit = ray.intersectObjects(pickables, false)[0];
  lastHit = hit || null;
  return hit ? hit.object.userData.owner : null;
}
// 這個物品點了會不會打開：地圖、本人、或至少一則沒寫「點開：否」
const openable = (e) => e.點開 !== '否';
function canOpen(key) {
  return key === 'Thomas' || !!MAPS[key] || (byModel[key] || []).some(openable);
}
function hoverText(key) {
  if (key === 'Thomas') return { obj: DATA.profile.名字 || 'Thomas', say: DATA.profile.簡介 || '', n: 1 };
  if (PLAQ[key]) return { obj: PLAQ[key].name, say: PLAQ[key].years || '', n: 1 };
  if (FLOOR_ITEM[key]) return { obj: FLOOR_ITEM[key].name, say: FLOOR_ITEM[key].say, n: 1 };
  const list = byModel[key] || [];
  const withTip = list.find((e) => e.懸浮);
  return { obj: T(key), say: withTip ? withTip.懸浮 : (list[0] ? list[0].title : T(key)), n: list.length };
}
function setHover(key) {
  if (key === hoverKey) return;
  hoverKey = key;
  canvas.classList.toggle('pointer', !!key && canOpen(key));
  if (!key) { tip.hidden = true; return; }
  const h = hoverText(key);
  tip.querySelector('.obj').textContent = h.obj;
  tip.querySelector('.say').textContent = h.say;
  const n = (byModel[key] || []).filter(openable).length;
  tip.querySelector('.how').textContent = !canOpen(key) ? ''
    : MAPS[key] ? T(touch ? '再點一下打開地圖' : '點一下打開地圖')
    : T(touch ? '再點一下打開' : '點一下打開') + (n > 1 ? (LANG === 'en' ? ` · ${n} entries` : `・共 ${n} 則`) : '');
  tip.hidden = false;
  SFX.hover();
}
// 滑鼠指著的、和正在看的那則掛的東西，都亮起來
let litKeys = new Set();
function syncLit() {
  const want = new Set([hoverKey, focusKey].filter((k) => k && OBJ[k]));
  for (const k of litKeys) if (!want.has(k)) OBJ[k].traverse((m) => { if (m.isMesh && !m.userData.glow) m.material = mat(m.userData.c); });
  for (const k of want) if (!litKeys.has(k)) OBJ[k].traverse((m) => { if (m.isMesh && !m.userData.glow) m.material = hmat(m.userData.c); });
  litKeys = want;
  // 選單裡對應同一個東西的那張卡也一起亮（滑鼠指著卡、或指著房間裡的東西都算）
  const sig = [...want].join('|');
  if (sig !== litSig) {
    litSig = sig;
    document.querySelectorAll('#list [data-m]').forEach((b) => b.classList.toggle('hl', want.has(b.dataset.m)));
  }
}
let litSig = '';
function placeTip(x, y) {
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let lx = x + 18, ly = y + 18;
  if (lx + w > innerWidth - 8) lx = x - w - 14;
  if (ly + h > innerHeight - 8) ly = y - h - 14;
  tip.style.left = Math.max(8, lx) + 'px';
  tip.style.top = Math.max(8, ly) + 'px';
}
function placeTipAt(key) {
  const v = OBJ[key].userData.top.clone().project(cam), r = canvas.getBoundingClientRect();
  placeTip(r.left + (v.x + 1) / 2 * r.width - 40, r.top + (1 - v.y) / 2 * r.height - 10);
}

/* ---------------- 貓咪跟著走 ---------------- */
// 滑鼠移到地板上，Oreo 走過去；停在書桌、交易桌、書架、樂高盒上，先走到旁邊再跳上去趴好。
// 手機沒有滑鼠，點哪裡就跑去哪裡。

const LEG = 0.26;
// 跳上去的點：pos 是趴的位置，face 是頭朝哪（弧度），base 是起跳的地板點，via 是要先跳到哪一個
const PERCH = {
  書桌: { pos: [1.15, 1.68, 5.85], face: -Math.PI / 4, base: [2.5, 6.1] },
  交易桌: { pos: [7.75, 1.68, 1.0], face: -Math.PI / 2, base: [7.75, 2.45] },
  書架: { pos: [10.0, 4.0, 1.05], face: 0, via: '交易桌' },
  紙箱: { pos: [10.25, 0.32, 5.95], face: -Math.PI / 2, base: [10.3, 7.35] },
};
const PERCH_OF = { 書桌電腦: '書桌', 紙堆: '書桌', 交易螢幕: '交易桌', 世界地圖: '交易桌', 書架: '書架', 獎盃: '書架', 貓咪公仔: '書架', 樂高盒: '紙箱' };
// 地上擋路的家具（x1, z1, x2, z2）
const BLOCK = [
  [0, 1.75, 1.95, 7.8], [0.1, 0.15, 1.6, 1.45], [2.7, 0.6, 3.4, 1.3], [1.7, 3.3, 3.45, 4.7],
  [4.3, 0.1, 8.3, 1.7], [8.8, 0, 11.2, 1.15], [10.7, 2.4, 11.3, 3.0], [9.2, 5.4, 11.3, 6.8], [0.55, 7.95, 1.45, 8.85],
];
const CAT_R = 0.42, FLOOR = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), tmpV = new THREE.Vector3();
const floorY = (x, z) => (x > 4 && x < 9.6 && z > 5 && z < 10.4 ? 0.06 : 0);
const blocked = (x, z) => x < 0.45 || z < 0.45 || x > 11.6 || z > 11.6
  || BLOCK.some(([a, b, c, d]) => x > a - CAT_R && x < c + CAT_R && z > b - CAT_R && z < d + CAT_R);
// 地板切成 0.25 的格子，找路用
const GS = 0.25, GN = 48, FREE = new Uint8Array(GN * GN);
for (let i = 0; i < GN; i++) for (let j = 0; j < GN; j++) FREE[i * GN + j] = blocked((i + 0.5) * GS, (j + 0.5) * GS) ? 0 : 1;
const cellOf = (x, z) => [Math.min(GN - 1, Math.max(0, Math.floor(x / GS))), Math.min(GN - 1, Math.max(0, Math.floor(z / GS)))];
// 目標點在家具裡，就換成最近的空地
function freeSpot(x, z) {
  if (!blocked(x, z)) return [x, z];
  let best = null, bd = Infinity;
  for (let i = 0; i < GN; i++) for (let j = 0; j < GN; j++) {
    if (!FREE[i * GN + j]) continue;
    const cx = (i + 0.5) * GS, cz = (j + 0.5) * GS, dd = (cx - x) ** 2 + (cz - z) ** 2;
    if (dd < bd) { bd = dd; best = [cx, cz]; }
  }
  return best || [x, z];
}
function clearLine(x1, z1, x2, z2) {
  const n = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 0.1);
  for (let k = 1; k <= n; k++) if (blocked(x1 + (x2 - x1) * k / n, z1 + (z2 - z1) * k / n)) return false;
  return true;
}
// 繞過家具的路線（A*，再把能直走的點拉直）
function findPath(x1, z1, x2, z2) {
  if (clearLine(x1, z1, x2, z2)) return [[x2, z2]];
  const [si, sj] = cellOf(...freeSpot(x1, z1)), [ti, tj] = cellOf(x2, z2);
  const S = si * GN + sj, T = ti * GN + tj, g = new Float32Array(GN * GN).fill(Infinity), from = new Int32Array(GN * GN).fill(-1);
  const open = [S], done = new Uint8Array(GN * GN);
  g[S] = 0;
  const h = (c) => Math.hypot(Math.floor(c / GN) - ti, (c % GN) - tj);
  while (open.length) {
    let bi = 0;
    for (let k = 1; k < open.length; k++) if (g[open[k]] + h(open[k]) < g[open[bi]] + h(open[bi])) bi = k;
    const cur = open.splice(bi, 1)[0];
    if (cur === T) break;
    if (done[cur]) continue;
    done[cur] = 1;
    const ci = Math.floor(cur / GN), cj = cur % GN;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const ni = ci + di, nj = cj + dj;
      if ((!di && !dj) || ni < 0 || nj < 0 || ni >= GN || nj >= GN) continue;
      const n = ni * GN + nj;
      if (!FREE[n] || done[n] || (di && dj && (!FREE[ci * GN + nj] || !FREE[ni * GN + cj]))) continue;
      const ng = g[cur] + (di && dj ? 1.414 : 1);
      if (ng < g[n]) { g[n] = ng; from[n] = cur; open.push(n); }
    }
  }
  if (from[T] < 0 && T !== S) return [];
  const pts = [[x2, z2]];
  for (let c = from[T]; c >= 0 && c !== S; c = from[c]) pts.unshift([(Math.floor(c / GN) + 0.5) * GS, (c % GN + 0.5) * GS]);
  // 拉直：能直接走到的就跳過中間點
  const out = [];
  let px = x1, pz = z1, k = 0;
  while (k < pts.length) {
    let far = k;
    for (let m = pts.length - 1; m > k; m--) if (clearLine(px, pz, pts[m][0], pts[m][1])) { far = m; break; }
    out.push(pts[far]);
    [px, pz] = pts[far];
    k = far + 1;
  }
  return out;
}
// 從地板到某個跳點要經過的跳點，由下往上
function chainOf(name) { const out = []; for (let n = name; n; n = PERCH[n].via) out.unshift(n); return out; }

const CAT = { at: null, goal: null, hops: [], jump: null, rest: 0, phase: 0, face: -Math.PI / 4, lift: 0 };
{ const g = ANIM.cat.g; CAT.x = g.position.x; CAT.z = g.position.z; CAT.y = g.position.y; }

// 滑鼠／手指指著的地方 → 貓的目的地
function catAim() {
  const key = lastHit && lastHit.object.userData.owner;
  if (key === '賓士貓') return; // 指著牠本人就讓牠待著
  const perch = key && PERCH_OF[key];
  if (perch) { setCatGoal({ perch }); return; }
  if (!ray.ray.intersectPlane(FLOOR, tmpV)) return;
  const [x, z] = freeSpot(tmpV.x, tmpV.z);
  setCatGoal({ x, z });
}
function setCatGoal(goal) {
  const same = CAT.goal && (goal.perch ? CAT.goal.perch === goal.perch : !CAT.goal.perch && Math.hypot(CAT.goal.x - goal.x, CAT.goal.z - goal.z) < 0.05);
  if (same) return;
  CAT.goal = goal;
  planCat();
}
// 排出要做的事：先跳下來，再走過去，再一路跳上去
function planCat() {
  if (CAT.jump) return; // 跳到一半，落地再重排
  const want = CAT.goal.perch ? chainOf(CAT.goal.perch) : [];
  const have = CAT.at ? chainOf(CAT.at) : [];
  let k = 0;
  while (k < want.length && k < have.length && want[k] === have[k]) k++;
  const hops = [];
  for (let i = have.length - 1; i >= k; i--) hops.push({ down: have[i], to: i > 0 ? have[i - 1] : null });
  if (k === 0 && want.length) {
    const b = PERCH[want[0]].base;
    hops.push({ walk: [b[0], b[1]] });
  } else if (!want.length) hops.push({ walk: [CAT.goal.x, CAT.goal.z] });
  for (let i = Math.max(k, 0); i < want.length; i++) hops.push({ up: want[i] });
  CAT.hops = hops;
}
function startJump(to, y, face) {
  CAT.jump = { from: [CAT.x, CAT.y, CAT.z], to, y, t: 0, dur: 0.38 + Math.min(0.35, Math.hypot(to[0] - CAT.x, y - CAT.y, to[1] - CAT.z) * 0.09), face };
  SFX.hop();
}
function catStep(dt, t) {
  const A = ANIM.cat, g = A.g;
  let walking = false, speed = 0;
  if (CAT.jump) {
    const j = CAT.jump;
    j.t += dt / j.dur;
    const u = Math.min(1, j.t), e = u * u * (3 - 2 * u);
    CAT.x = j.from[0] + (j.to[0] - j.from[0]) * e;
    CAT.z = j.from[2] + (j.to[1] - j.from[2]) * e;
    CAT.y = j.from[1] + (j.y - j.from[1]) * e + Math.sin(Math.PI * u) * (0.6 + Math.abs(j.y - j.from[1]) * 0.25);
    if (j.face !== undefined && u > 0.5) CAT.face = turnTo(CAT.face, j.face, dt * 8);
    if (u >= 1) { CAT.jump = null; CAT.rest = 0; if (CAT.goal) planCat(); }
  } else if (CAT.hops.length) {
    const h = CAT.hops[0];
    if (h.walk) {
      if (!h.path) h.path = findPath(CAT.x, CAT.z, h.walk[0], h.walk[1]);
      const wp = h.path[0];
      if (!wp) CAT.hops.shift();
      else {
        const dx = wp[0] - CAT.x, dz = wp[1] - CAT.z, d = Math.hypot(dx, dz);
        if (d < 0.06) h.path.shift();
        else {
          const left = h.path.reduce((acc, p, i) => acc + (i ? Math.hypot(p[0] - h.path[i - 1][0], p[1] - h.path[i - 1][1]) : d), 0);
          speed = left > 2.5 ? 3.6 : 2.2;
          const step = Math.min(d, speed * dt);
          CAT.x += dx / d * step;
          CAT.z += dz / d * step;
          CAT.y += (floorY(CAT.x, CAT.z) - CAT.y) * Math.min(1, dt * 12);
          CAT.face = turnTo(CAT.face, Math.atan2(-dz, dx), dt * 10);
          walking = true;
        }
      }
    } else if (h.down) {
      CAT.hops.shift();
      CAT.at = h.to;
      if (h.to) { const p = PERCH[h.to]; startJump([p.pos[0], p.pos[2]], p.pos[1]); }
      else { const b = PERCH[h.down].base; startJump(b, floorY(b[0], b[1])); }
    } else if (h.up) {
      CAT.hops.shift();
      const p = PERCH[h.up];
      CAT.at = h.up;
      startJump([p.pos[0], p.pos[2]], p.pos[1], p.face);
    }
  } else {
    CAT.rest += dt;
    if (CAT.at) CAT.face = turnTo(CAT.face, PERCH[CAT.at].face, dt * 6);
  }
  // 站起來／趴下
  const stand = walking || CAT.jump || CAT.hops.length > 0 || CAT.rest < 0.9;
  CAT.lift += ((stand ? LEG : 0) - CAT.lift) * Math.min(1, dt * 9);
  const s = CAT.lift / LEG;
  A.lift.position.y = CAT.lift;
  A.paws.visible = s < 0.35;
  CAT.phase += dt * (walking ? speed * 4.2 : 0);
  A.legs.forEach((leg, i) => {
    leg.visible = s > 0.08;
    leg.scale.y = Math.max(0.01, s);
    const swing = walking ? Math.sin(CAT.phase + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.6 : CAT.jump ? (i < 2 ? 0.7 : -0.7) : 0;
    leg.rotation.z += (swing - leg.rotation.z) * Math.min(1, dt * 14);
  });
  A.body.scale.y = 1 + (walking ? Math.abs(Math.sin(CAT.phase)) * 0.03 : Math.sin(t * 1.6) * 0.025);
  A.tail.rotation.y = walking ? Math.sin(CAT.phase * 0.5) * 0.25 : Math.sin(t * 2.2) * 0.45;
  A.tail.rotation.z += ((s > 0.5 ? -0.75 : 0) - A.tail.rotation.z) * Math.min(1, dt * 6);
  g.position.set(CAT.x, CAT.y, CAT.z);
  g.rotation.y = CAT.face;
  g.userData.top.set(CAT.x, CAT.y + CAT.lift + 0.95, CAT.z);
}
function turnTo(a, b, k) {
  let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return a + d * Math.min(1, k);
}

canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || !started) return;
  setHover(pick(e.clientX, e.clientY));
  if (hoverKey) placeTip(e.clientX, e.clientY);
  catAim();
});
canvas.addEventListener('pointerleave', () => { if (!touch) setHover(null); });
canvas.addEventListener('click', (e) => {
  if (!started) return;
  const key = pick(e.clientX, e.clientY);
  if (touch || e.pointerType === 'touch') {
    catAim();
    if (key && armed === key) { armed = null; openObject(key); return; }
    armed = key;
    setHover(key);
    if (key) placeTipAt(key);
    return;
  }
  if (key) openObject(key);
});

/* ---------------- 對話框 ---------------- */

const dlg = $('#dlg'), dbox = dlg.querySelector('.box');
let dlgList = [], dlgIdx = 0;

function entryHTML(e) {
  const cat = CATS[e.cat];
  let h = `<div class="dh"><span class="tag" style="background:${cat.color}">${T(e.cat)}</span>`;
  if (e.稀有度 && RAR[e.稀有度]) h += `<span class="tag" style="background:${RAR[e.稀有度]}">${esc(T(e.稀有度))}</span>`;
  if (e.日期) h += `<time>${esc(e.日期)}</time>`;
  if (LANG === 'en') {
    const words = e.blocks.reduce((n, b) => n + b.s.split(/\s+/).filter(Boolean).length, 0);
    if (words > 250) h += `<span class="rt">${Math.max(1, Math.round(words / 220))} min read</span>`;
  } else {
    const words = e.blocks.reduce((n, b) => n + b.s.length, 0);
    if (words > 400) h += `<span class="rt">約 ${Math.max(1, Math.round(words / 400))} 分鐘</span>`;
  }
  h += `<button class="x" type="button" data-close>${T('關閉')} <kbd>Esc</kbd></button></div><h2>${esc(e.title)}</h2><div class="db">`;
  let list = null;
  const close = () => { if (list) { h += `</${list}>`; list = null; } };
  for (const b of e.blocks) {
    if (b.t === 'p') { close(); h += `<p>${fmt(b.s)}</p>`; }
    else if (b.t === 'h') { close(); h += `<h3>${fmt(b.s)}</h3>`; }
    else if (b.t === 'q') { close(); h += `<blockquote>${fmt(b.s)}</blockquote>`; }
    else {
      const kind = b.n ? 'ol' : 'ul';
      if (list !== kind) { close(); h += `<${kind}>`; list = kind; }
      h += `<li class="${b.t === 'ck' ? 'ck' + (b.done ? ' done' : '') : ''}"${b.n ? ` data-n="${b.n}"` : ''}>${fmt(b.s)}</li>`;
    }
  }
  close();
  for (const src of e.imgs) {
    const im = `<img src="${esc(src)}" alt="" loading="lazy"${/level|badge/.test(src) ? ' class="small"' : ''}>`;
    h += e.links[0] ? `<a href="${esc(e.links[0].href)}" target="_blank" rel="noopener">${im}</a>` : im;
  }
  if (e.links.length) h += '<div class="acts">' + e.links.map((l) => `<a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join('') + '</div>';
  return h + '</div>';
}
function profileHTML() {
  const p = DATA.profile;
  let h = `<div class="dh"><span class="tag" style="background:var(--ink)">${T('角色')}</span><button class="x" type="button" data-close>${T('關閉')} <kbd>Esc</kbd></button></div>`;
  h += `<h2>${esc(p.名字 || 'Thomas')}　<small style="font-size:14px;opacity:.6">Lv.${esc(p.等級 || '')}</small></h2><div class="db">`;
  if (p.簡介) h += `<p>${fmt(p.簡介)}</p>`;
  h += '<div class="prof">' + p.stats.map((s) => `<div><b>${esc(s.v)}</b><span>${esc(s.label)}</span></div>`).join('') + '</div>';
  const links = [];
  if (p.Email) links.push(`<a href="mailto:${esc(p.Email)}">Email</a>`);
  if (p.GitHub) links.push(`<a href="${esc(p.GitHub)}" target="_blank" rel="noopener">GitHub</a>`);
  return h + `<div class="acts">${links.join('')}</div></div>`;
}
function renderDlg() {
  const e = dlgList[dlgIdx];
  let h = e === 'profile' ? profileHTML() : entryHTML(e);
  if (dlgList.length > 1) {
    const nm = (x) => (x ? (x === 'profile' ? T('角色') : x.title) : '');
    const pv = dlgList[dlgIdx - 1], nx = dlgList[dlgIdx + 1];
    h += `<div class="df"><button type="button" data-prev ${pv ? `title="${esc(nm(pv))}"` : 'disabled'}><kbd>Q</kbd> ${T('上一則')}</button>`
      + `<span class="n">${dlgIdx + 1} / ${dlgList.length}</span>`
      + `<button type="button" data-next ${nx ? `title="${esc(nm(nx))}"` : 'disabled'}>${T('下一則')} <kbd>E</kbd></button></div>`;
    // 左右三分之一的翻頁區：滑鼠移過去才淡淡出現箭頭和那一則的標題
    if (pv) h += `<div class="zone l" aria-hidden="true"><i>‹</i><span>${esc(nm(pv))}</span></div>`;
    if (nx) h += `<div class="zone r" aria-hidden="true"><i>›</i><span>${esc(nm(nx))}</span></div>`;
  }
  dbox.innerHTML = h;
  dbox.dataset.zone = '';
  dbox.querySelector('.db').scrollTop = 0;
  markSel(e);
  focusKey = dlgOwner || roomKey(e);
}
let dlgOwner = null;
function openList(list, i, owner = null) {
  if (!list.length) return;
  dlgList = list; dlgIdx = i; dlgOwner = owner;
  renderDlg();
  const was = dlg.hidden;
  dlg.hidden = false;
  document.body.classList.add('dlg');
  if (was) fit(false);
  tip.hidden = true;
  SFX.open();
  // 第一次打開有好幾則的資訊欄時，左右兩邊的翻頁區閃一下，讓人知道可以點
  if (list.length > 1 && !zoneHinted) {
    zoneHinted = true;
    dbox.classList.add('hint');
    setTimeout(() => dbox.classList.remove('hint'), 1600);
  }
}
let zoneHinted = false;
function openObject(key) {
  if (key === 'Thomas') return openList(['profile'], 0);
  if (MAPS[key]) return openMap(key);
  openList((byModel[key] || []).filter(openable), 0, PLAQ[key] ? key : null);
}
// 正在看的那則：地圖上的標記和下方選單的卡片都亮起來
function markSel(e) {
  document.querySelectorAll('#m-pins [data-i], #m-rest [data-i]').forEach((b) => b.classList.toggle('sel', !!e && mapList[+b.dataset.i] === e));
  document.querySelectorAll('#list [data-i], #list [data-f]').forEach((b) => b.classList.toggle('sel', !!e && panelList[+(b.dataset.i || b.dataset.f)] === e));
}
function closeDlg() {
  if (dlg.hidden) return false;
  markSel(null);
  dlg.hidden = true;
  document.body.classList.remove('dlg');
  fit(false);
  dlgOwner = null;
  focusKey = mapKey;
  SFX.close();
  return true;
}
function flip(d) {
  const n = dlgIdx + d;
  if (n < 0 || n >= dlgList.length) return;
  dlgIdx = n; renderDlg(); SFX.tab();
}
dlg.addEventListener('click', (e) => {
  if (e.target.closest('[data-close]')) closeDlg();
  else if (e.target.closest('[data-prev]')) flip(-1);
  else if (e.target.closest('[data-next]')) flip(1);
  else {
    const z = zoneAt(e);
    if (z) flip(z);
  }
});
// 資訊欄的左邊三分之一是上一則、右邊三分之一是下一則。
// 點在連結、按鈕、捲軸上，或剛拖曳選了字，就不翻頁。
function zoneAt(e) {
  if (dlgList.length < 2 || e.target.closest('a, button, input, .dh, .df')) return 0;
  const sel = getSelection && getSelection();
  if (sel && !sel.isCollapsed && dbox.contains(sel.anchorNode)) return 0;
  const db = dbox.querySelector('.db');
  if (db && e.target === db && e.clientX > db.getBoundingClientRect().left + db.clientWidth) return 0;
  const r = dbox.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
  const d = x < 1 / 3 ? -1 : x > 2 / 3 ? 1 : 0;
  const n = dlgIdx + d;
  return d && n >= 0 && n < dlgList.length ? d : 0;
}
dbox.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  const z = zoneAt(e), v = z < 0 ? 'l' : z > 0 ? 'r' : '';
  if (dbox.dataset.zone !== v) dbox.dataset.zone = v;
});
dbox.addEventListener('pointerleave', () => { dbox.dataset.zone = ''; });
// 手機：在資訊欄上左右滑也能翻頁（往左滑是下一則）
let swipe = null;
dbox.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') swipe = { x: e.clientX, y: e.clientY, t: performance.now() }; });
dbox.addEventListener('pointercancel', () => { swipe = null; });
dbox.addEventListener('pointerup', (e) => {
  if (!swipe) return;
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y, fast = performance.now() - swipe.t < 600;
  swipe = null;
  if (fast && Math.abs(dx) > 60 && Math.abs(dy) < Math.abs(dx) * 0.6) { suppressTap = true; flip(dx < 0 ? 1 : -1); setTimeout(() => { suppressTap = false; }, 350); }
});
let suppressTap = false;
dlg.addEventListener('click', (e) => { if (suppressTap) { e.stopImmediatePropagation(); suppressTap = false; } }, true);

/* ---------------- 下方選單（佔畫面 0.382） ---------------- */

let curCat = null, panelList = [];
function openPanel(cat) {
  if (curCat === cat) return closePanel();
  curCat = cat;
  const wasOpen = document.body.classList.contains('open');
  document.body.classList.add('open');
  if (!wasOpen) fit(false);
  $('#panel').setAttribute('aria-hidden', 'false');
  document.querySelectorAll('#bar button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.cat === cat ? 'true' : 'false'));
  $('#p-title').textContent = T(cat);
  const list = DATA.entries.filter((e) => e.cat === cat);
  const L = $('#list');
  if (cat === '設定') {
    $('#p-sub').textContent = '';
    const p = DATA.profile;
    const langSec = `<section class="dark"><h4>${LANG === 'en' ? 'Language' : '語言'}</h4><p class="langrow"><button type="button" class="mute" data-lang="zh" aria-pressed="${LANG === 'zh'}">中文</button><button type="button" class="mute" data-lang="en" aria-pressed="${LANG === 'en'}">English</button></p></section>`;
    L.innerHTML = LANG === 'en' ? `<div class="set">
      ${langSec}
      <section class="dark"><h4>Sound</h4><p>Small sounds when you click things and open or close windows.</p><p><button type="button" class="sw" data-snd role="switch" aria-checked="true" aria-label="Sound">${SW_INNER}</button></p></section>
      <section class="dark"><h4>Music</h4><p>Click a bar or drag left and right to set the volume; all the way left turns it off.</p><p class="volrow"><button type="button" class="mute" data-mute aria-pressed="true">Music</button>${VOL_HTML(true)}</p></section>
      <section class="dark"><h4>Controls</h4><p>Hover over an item to see one line about it, click to open.</p><p>Phone: tap to see, tap again to open.</p><p>In the info box, click the left third for the previous entry and the right third for the next; on a phone you can also swipe.</p><p>Keyboard: 1 to 5 open the menus, Q, E or the arrow keys turn pages, Esc goes back.</p></section>
      <section class="dark"><h4>Contact</h4>${p.Email ? `<a href="mailto:${esc(p.Email)}">${esc(p.Email)}</a>` : ''}${p.GitHub ? `<a href="${esc(p.GitHub)}" target="_blank" rel="noopener">${esc(p.GitHub.replace(/^https?:\/\//, ''))}</a>` : ''}</section>
    </div>` : `<div class="set">
      ${langSec}
      <section class="dark"><h4>音效</h4><p>點東西、開關視窗時的小聲音。</p><p><button type="button" class="sw" data-snd role="switch" aria-checked="true" aria-label="音效">${SW_INNER}</button></p></section>
      <section class="dark"><h4>背景音樂</h4><p>點格子或左右拖調大小，拉到最左邊就關掉。</p><p class="volrow"><button type="button" class="mute" data-mute aria-pressed="true">音樂</button>${VOL_HTML(true)}</p></section>
      <section class="dark"><h4>操作</h4><p>滑鼠移到物品上看一句話，點一下打開。</p><p>手機：點一下看，再點一下打開。</p><p>資訊欄點左邊三分之一看上一則、右邊三分之一看下一則；手機也可以左右滑。</p><p>鍵盤：1 到 5 開選單，Q、E 或左右鍵翻頁，Esc 返回。</p></section>
      <section class="dark"><h4>聯絡</h4>${p.Email ? `<a href="mailto:${esc(p.Email)}">${esc(p.Email)}</a>` : ''}${p.GitHub ? `<a href="${esc(p.GitHub)}" target="_blank" rel="noopener">${esc(p.GitHub.replace(/^https?:\/\//, ''))}</a>` : ''}</section>
    </div>`;
    setSound(soundOn, false);
    setMusic(musicLvl, false);
  } else {
    $('#p-sub').textContent = LANG === 'en' ? `${list.length} ${list.length === 1 ? 'entry' : 'entries'}` : `${list.length} 則`;
    const open = list.filter(openable);
    L.innerHTML = list.map((e, i) => cardHTML(e, i, cat)).join('');
    litSig = null;
    panelList = list;
    if (!dlg.hidden) markSel(dlgList[dlgIdx]);
    L.onclick = (ev) => { const b = ev.target.closest('[data-i]'); if (b) openList(open, open.indexOf(list[+b.dataset.i])); };
    L.onmouseover = (ev) => { const b = ev.target.closest('[data-i],[data-f]'); const e = b && list[+(b.dataset.i || b.dataset.f)]; focusKey = roomKey(e); };
    L.onmouseleave = () => {
      const e = !dlg.hidden && dlgList[dlgIdx];
      focusKey = roomKey(e) || mapKey;
    };
  }
  L.scrollTop = 0;
  SFX.tab();
}
// 作品、收藏畫成遊戲道具；研究、存檔畫成文件
function cardHTML(e, i, cat) {
  const c = e.稀有度 && RAR[e.稀有度] ? RAR[e.稀有度] : CATS[cat].color;
  const can = openable(e), tagName = can ? 'button' : 'div';
  const rk = roomKey(e);
  const attr = (can ? `type="button" data-i="${i}"` : `data-f="${i}"`) + (rk ? ` data-m="${esc(rk)}"` : '');
  const where = rk ? (LANG === 'en' ? (PLAQ[rk] ? `On the wall: ${PLAQ[rk].name}` : `In the room: ${T(rk)}`) : (PLAQ[rk] ? `牆上牌子：${PLAQ[rk].name}` : `在房間裡：${rk}`)) : '';
  if (cat === '作品' || cat === '收藏') {
    const src = thumb(e.道具 || e.模型 || '');
    const art = src ? `<img src="${src}" alt="">` : pixSVG(ICONS[cat], { X: '#f4eedc', W: 'rgba(255,255,255,.5)' }, 40);
    const line = cat === '收藏' ? (e.懸浮 || '') : [e.日期, where].filter(Boolean).join('　');
    return `<${tagName} ${attr} class="card item${can ? '' : ' still'}" style="--c:${c}"><span class="slot">${art}</span>`
      + `<span class="txt">${e.稀有度 ? `<em>${esc(T(e.稀有度))}</em>` : ''}<b>${esc(e.title)}</b>${line ? `<small>${esc(line)}</small>` : ''}</span></${tagName}>`;
  }
  const cks = e.blocks.filter((b) => b.t === 'ck'), done = cks.filter((b) => b.done).length;
  const line = [cks.length ? `${LANG === 'en' ? 'Progress' : '進度'} ${done}/${cks.length}` : '', where].filter(Boolean).join('　');
  return `<${tagName} ${attr} class="card doc ${cat === '存檔' ? 'log' : 'note'}${can ? '' : ' still'}" style="--c:${c}">`
    + `${e.日期 ? `<span class="stamp">${esc(e.日期)}</span>` : ''}<b>${esc(e.title)}</b>${line ? `<small>${esc(line)}</small>` : ''}</${tagName}>`;
}
function closePanel() {
  if (!curCat) return false;
  curCat = null;
  document.body.classList.remove('open');
  fit(false);
  $('#panel').setAttribute('aria-hidden', 'true');
  document.querySelectorAll('#bar button').forEach((b) => b.setAttribute('aria-pressed', 'false'));
  SFX.close();
  return true;
}
$('#bar').addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (b && started) openPanel(b.dataset.cat); });
$('#p-close').addEventListener('click', closePanel);
$('#list').addEventListener('click', (e) => { if (e.target.closest('[data-snd]')) setSound(!soundOn); });

/* ---------------- 點開的地圖：世界地圖是像素風、書架是羊皮紙 ---------------- */

// lon、lat 是地圖框住的經緯度範圍；標記來自內容檔每則的「座標：」
const MAPS = {
  世界地圖: { style: 'pixel', tag: '研究', name: '研究地圖', note: '紅色是進行中，藍色是做完了。點標記打開。', lon: [-25, 155], lat: [-40, 72] },
  書架: { style: 'parchment', tag: '書架', name: '書架上的舊地圖', note: '書裡走過的地方。點標記打開。', lon: [-100, 140], lat: [2, 68] },
};
let mapKey = null, mapList = [], lastPin = null;

// 陸地遮罩：每 0.5 度一格，720 × 360，每列是「海、陸、海……」交替的格數（36 進位）
let LANDGRID = null;
function landGrid() {
  if (LANDGRID) return LANDGRID;
  LANDGRID = new Uint8Array(720 * 360);
  LAND_RLE.split(',').forEach((row, y) => {
    let x = 0, v = 0;
    for (const r of row.split('.')) { const n = parseInt(r, 36); if (v) LANDGRID.fill(1, y * 720 + x, y * 720 + x + n); x += n; v ^= 1; }
  });
  return LANDGRID;
}
function isLand(lat, lon) {
  const y = Math.floor((90 - lat) * 2), x = Math.floor((lon + 180) * 2);
  return y >= 0 && y < 360 && x >= 0 && x < 720 && landGrid()[y * 720 + x] === 1;
}

// 沙漠：中心緯度、經度，半徑（緯度、經度）
const DESERTS = [[22, 12, 9, 28], [23, 47, 7, 11], [42, 100, 5, 17], [-25, 131, 6, 12], [28, 69, 4, 5]];
function drawPixel(cv, M) {
  const W = M.lon[1] - M.lon[0], H = M.lat[1] - M.lat[0];
  cv.width = W; cv.height = H;
  const A = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const la = M.lat[1] - y, lo = M.lon[0] + x;
    A[y * W + x] = (isLand(la - 0.25, lo + 0.25) + isLand(la - 0.25, lo + 0.75) + isLand(la - 0.75, lo + 0.25) + isLand(la - 0.75, lo + 0.75)) >= 2 ? 1 : 0;
  }
  const at = (x, y) => x >= 0 && y >= 0 && x < W && y < H && A[y * W + x] === 1;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(W, H), d = img.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const la = M.lat[1] - y - 0.5, lo = M.lon[0] + x + 0.5, h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0;
    let c;
    if (at(x, y)) {
      const coast = !at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1);
      const jit = (h % 100) / 100 - 0.5;
      const desert = DESERTS.some(([cy, cx, ry, rx]) => ((la - cy) / ry) ** 2 + ((lo - cx) / rx) ** 2 < 1 + jit * 0.5);
      if (la > 67 + jit * 3 || la < -52) c = coast ? [168, 190, 200] : [228, 238, 240];
      else if (coast) c = [70, 126, 56];
      else if (desert) c = h % 9 === 0 ? [196, 160, 86] : [218, 186, 108];
      else c = h % 7 === 0 ? [96, 152, 68] : [128, 180, 90];
    } else {
      let near = false;
      for (let j = -1; j <= 1 && !near; j++) for (let i = -1; i <= 1; i++) if (at(x + i, y + j)) { near = true; break; }
      const grid = ((Math.round(lo - 0.5) % 30 === 0) || (Math.round(la - 0.5) % 30 === 0)) && (x + y) % 2 === 0;
      if (near) c = [78, 156, 214];
      else if (grid) c = [40, 96, 156];
      else if (y % 4 === 2 && (x + (y >> 2) * 3) % 9 < 2) c = [98, 160, 216];
      else c = [48, 112, 178];
    }
    const k = (y * W + x) * 4;
    d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

function drawParchment(cv, M) {
  const S = 4, W = (M.lon[1] - M.lon[0]) * S, H = (M.lat[1] - M.lat[0]) * S;
  cv.width = W; cv.height = H;
  // 先用半度格畫一張小遮罩，放大糊開再切一刀，海岸線就不會是方塊
  const sw = (M.lon[1] - M.lon[0]) * 2, sh = (M.lat[1] - M.lat[0]) * 2;
  const sm = document.createElement('canvas');
  sm.width = sw; sm.height = sh;
  const sx = sm.getContext('2d'), si = sx.createImageData(sw, sh);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    const v = isLand(M.lat[1] - (y + 0.5) / 2, M.lon[0] + (x + 0.5) / 2) ? 255 : 0, k = (y * sw + x) * 4;
    si.data[k] = si.data[k + 1] = si.data[k + 2] = v; si.data[k + 3] = 255;
  }
  sx.putImageData(si, 0, 0);
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.filter = 'blur(2px)';
  ctx.drawImage(sm, 0, 0, W, H);
  ctx.filter = 'none';
  const src = ctx.getImageData(0, 0, W, H).data, L = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) L[i] = src[i * 4] > 127 ? 1 : 0;
  // 每個海上的點離岸多遠（畫海岸外的波紋線）
  const dist = new Uint8Array(W * H).fill(255), q = new Int32Array(W * H);
  let qh = 0, qt = 0;
  for (let i = 0; i < W * H; i++) if (L[i]) { dist[i] = 0; q[qt++] = i; }
  while (qh < qt) {
    const i = q[qh++], dd = dist[i] + 1;
    if (dd > 14) continue;
    const x = i % W;
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < W * H && dist[j] > dd) { dist[j] = dd; q[qt++] = j; }
  }
  const R = rng(11), img = ctx.createImageData(W, H), d = img.data, ink = [70, 44, 24];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, lo = M.lon[0] + x / S, la = M.lat[1] - y / S;
    const blot = Math.sin(x * 0.011 + Math.sin(y * 0.019) * 2.2) * Math.cos(y * 0.013 + x * 0.004) * 12;
    const n = (R() - 0.5) * 12 + blot;
    let c = [236 + n, 218 + n, 172 + n * 0.8];
    if (L[i]) {
      c = [218 + n, 192 + n, 138 + n * 0.8];
      if (dist[i - 1] > 0 || dist[i + 1] > 0 || dist[i - W] > 0 || dist[i + W] > 0) c = ink;
      else if ((x + y) % 7 === 0 && R() < 0.5) c = mix(c, ink, 0.18);
    } else {
      if (dist[i] <= 1) c = ink;
      else if (dist[i] === 5 || dist[i] === 10) c = mix(c, ink, dist[i] === 5 ? 0.4 : 0.22);
      else if ((Math.abs(lo - Math.round(lo / 15) * 15) * S < 0.5 || Math.abs(la - Math.round(la / 15) * 15) * S < 0.5) && (x + y) % 6 < 3) c = mix(c, ink, 0.2);
    }
    // 燒焦的邊
    const e = Math.min(x, y, W - 1 - x, H - 1 - y) + Math.sin(x * 0.07) * 3 + Math.cos(y * 0.09) * 3 + R() * 2;
    if (e < 14) c = mix(c, [96, 56, 24], Math.min(1, (14 - e) / 14) ** 1.6);
    d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  // 水漬
  const R2 = rng(5);
  for (let k = 0; k < 7; k++) {
    const x = R2() * W, y = R2() * H, r = 30 + R2() * 90, g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
    g.addColorStop(0, 'rgba(120,80,30,0)'); g.addColorStop(0.85, 'rgba(120,80,30,.10)'); g.addColorStop(1, 'rgba(120,80,30,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.62);
  vg.addColorStop(0, 'rgba(90,50,15,0)'); vg.addColorStop(1, 'rgba(90,50,15,.35)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  // 羅盤：放在大西洋
  const cx = (-42 - M.lon[0]) * S, cy = (M.lat[1] - 24) * S, r = 30;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = ctx.fillStyle = 'rgb(70,44,24)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.7, 0, Math.PI * 2); ctx.stroke();
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4, len = k % 2 ? r * 0.6 : r, w = k % 2 ? 4 : 6;
    ctx.save(); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(0, -len); ctx.lineTo(w, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -len); ctx.lineTo(-w, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.stroke();
    ctx.restore();
  }
  ctx.font = 'italic 700 13px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -r - 5);
  ctx.restore();
}

function openMap(key) {
  const M = MAPS[key], list = (byModel[key] || []).filter(openable);
  const W = M.lon[1] - M.lon[0], H = M.lat[1] - M.lat[0], cv = $('#m-c');
  if (cv.dataset.k !== key) { (M.style === 'pixel' ? drawPixel : drawParchment)(cv, M); cv.dataset.k = key; }
  $('#mapv').className = M.style;
  $('#m-tag').textContent = T(M.tag);
  $('#m-title').textContent = T(M.name);
  $('#m-note').textContent = T(M.note);
  $('#m-wrap').style.setProperty('--ar', W / H);
  let h = '';
  list.forEach((e, i) => e.coords.forEach((c) => {
    if (c.lon < M.lon[0] || c.lon > M.lon[1] || c.lat < M.lat[0] || c.lat > M.lat[1]) return;
    const side = { 左: 'l', 右: 'r', 上: 'u', 下: 'd' }[c.side] || 'r';
    const todo = e.blocks.some((b) => b.t === 'ck' && !b.done);
    h += `<button type="button" class="pin ${side}${todo ? ' todo' : ''}" data-i="${i}" style="left:${(c.lon - M.lon[0]) / W * 100}%;top:${(M.lat[1] - c.lat) / H * 100}%" title="${esc(e.title)}"><i></i><span>${esc(c.label)}</span></button>`;
  }));
  $('#m-pins').innerHTML = h;
  const rest = list.map((e, i) => [e, i]).filter(([e]) => !e.coords.length);
  $('#m-rest').innerHTML = rest.length ? T('沒標地點：') + rest.map(([e, i]) => `<button type="button" data-i="${i}">${esc(e.title)}</button>`).join('') : '';
  mapKey = key; mapList = list; focusKey = key;
  if (!dlg.hidden) markSel(dlgList[dlgIdx]);
  $('#mapv').hidden = false;
  tip.hidden = true;
  SFX.open();
}
function closeMap() {
  if (!mapKey) return false;
  $('#mapv').hidden = true;
  mapKey = null; focusKey = null;
  SFX.close();
  return true;
}
$('#mapv').addEventListener('click', (e) => {
  const b = e.target.closest('[data-i]');
  if (b) return openList(mapList, +b.dataset.i);
  if (e.target.id === 'mapv' || e.target.closest('[data-mclose]')) closeMap();
});
$('#mapv').addEventListener('pointerover', (e) => {
  const p = e.target.closest('.pin');
  if (p && p !== lastPin) SFX.hover();
  lastPin = p;
});

// Natural Earth 1:110m 陸地（公有領域）
const LAND_RLE = 'k0,k0,k0,k0,k0,k0,k0,k0,k0,k0,k0,k0,k0,7t.t.be,5f.14.x.1e.b6,55.1e.m.5.4.10.bm,4x.1e.8.29.8.9.ar,50.1b.7.28.1.k.ap,4p.9.4.15.5.2t.3g.4.1.4.2b.b.4k,4n.i.9.q.5.2q.20.i.14.5.2e.e.4i,4o.i.1.t.d.2m.1n.5.3.6.4.d.3p.e.4g,45.2.m.f.2.i.i.2o.1o.i.44.c.3.3.4a,3s.3.c.8.4.4.5.c.2.m.b.2u.1q.h.4h.9.46,4b.5.3.6.8.3.6.m.6.2z.1s.d.4.4.4a.8.48,3p.7.r.5.c.3.2.f.d.2w.1w.7.6.6.8o,3c.7.1l.h.k.2t.1u.7.4p.7.45,39.a.e.1.o.b.4.n.f.2r.4u.5.1t.c.42,37.7.6.5.7.4.b.a.8.5.k.2.m.2p.4j.e.1o.u.3q,3i.b.4.7.7.a.9.7.c.3.19.28.4c.c.1k.17.1b.d.20,3h.n.a.6.3.5.3.p.17.26.48.a.1i.1e.1b.g.2.6.1q,3p.6.t.4.5.n.19.23.48.8.1h.1e.1i.3.h.3.1o,32.a.3i.20.48.7.1k.1a.3x,34.g.v.1.9.a.8.1.b.1.1c.1z.44.8.1c.1r.1k.3.23,33.g.2.1.h.4.6.8.3.9.5.5.3.7.2.7.17.1s.4a.7.1b.25.8.a.r.4.21,32.d.2.6.1.4.3.2.3.5.6.3.1.7.2.6.6.8.1.a.1f.1t.46.7.q.7.4.2.a.2p.m.4.24,31.c.2.k.1.6.7.a.2.3.8.j.2.8.15.1p.4a.6.r.8.4.1.4.5.2.2o.l.j.1q,31.a.3.l.1.6.a.7.2.3.8.w.11.1u.44.8.p.8.4.3.1.2y.6.1.e.l.1o,0.5.15.2.1t.4.a.o.g.7.6.11.11.1j.1.6.46.7.l.a.3.5.1.2y.4.14.1j.2,15.a.1.4.1w.t.e.9.5.13.v.3.2.1i.2.4.2k.c.1c.7.i.c.3.4q.16,10.s.14.2.r.n.b.a.9.12.r.1k.2r.f.21.c.2.4s.14,y.17.j.b.3.1.3.3.9.w.4.4.3.6.e.4.4.1.7.k.q.6.1.1j.2d.o.1.2.1k.2.b.b.2.4s.l.d.7,x.1e.5.y.6.1.1.p.6.7.3.8.a.8.a.j.w.1g.2e.x.1g.9.6.9.3.59.4.h.2,0.1.q.2v.3.8.6.1.n.8.1.3.6.9.a.f.y.1d.2g.15.w.2.8.1.4.b.5.8.4.59.1.k,0.5.m.2w.c.7.d.5.3.d.4.8.g.e.s.1b.2i.1b.a.5.9.5.3.q.1.a.2.5v,0.7.o.2t.4.5.3.c.3.p.3.a.9.4.4.h.m.15.2n.1g.7.6.4.1c.4.5u,0.a.m.4l.9.3.6.h.k.15.2n.1i.6.3.5.1d.3.5w,0.a.1.6.i.4g.i.n.h.13.2n.1j.7.3.2.1e.4.5w,0.j.9.5.3.48.o.c.3.9.h.10.o.3.a.5.1j.16.6.6.3.4.1.1k.1.5z,2.h.5.4j.p.c.5.5.k.u.s.j.1h.l.4.l.b.7r,0.1.7.7.b.4g.2.4.c.l.6.2.m.p.10.g.1f.k.8.j.a.7s,a.5.c.a.1.43.3.7.8.p.s.n.y.i.1f.l.6.l.3.4.4.7q.1,12.42.3.a.7.1.8.h.q.n.11.d.1f.m.5.o.3.7u.4,12.3x.7.6.3.5.g.e.r.l.14.7.1h.m.5.8o.3,j.4.c.40.a.1.q.8.2.5.r.j.2r.m.5.8r.2,u.42.h.3.n.7.3.1.t.g.2q.n.6.8t.1,t.41.i.2.6.1.3.5.2.2.a.4.x.f.2o.o.8.7v.3.o.7,s.41.r.1.3.c.19.e.2n.p.8.7n.1.6.3.l.b,t.3z.w.d.19.c.2o.o.9.7i.6.5.3.j.e,t.r.1.7.3.2w.x.h.1b.6.2o.p.8.7g.9.1.5.h.h,q.3.2.o.2.7.6.2t.y.g.1d.3.2p.r.8.6.6.71.d.d.3.2.j,10.i.2.5.h.2l.y.g.8.3.3v.q.k.6z.e.5.2.1.u,10.g.5.1.n.2i.x.h.7.5.3u.9.1.f.b.6q.5.4.5.7.a.6.y,10.2.3.4.1.7.u.2j.t.k.5.6.3t.7.4.c.d.6k.10.6.z,19.7.y.2g.v.u.36.4.k.3.7.a.g.6h.z.7.10,19.4.3.3.11.2b.v.u.34.4.v.a.g.6f.y.b.z,17.4.4.3.13.2a.3.1.s.u.33.8.n.2.3.9.a.3.2.6e.z.d.y,15.4.1d.2g.p.u.33.7.l.5.4.8.9.6j.z.e.y,13.4.1h.2h.l.v.34.5.m.6.3.7.a.6h.10.f.y,10.6.1i.2k.i.x.32.7.k.4.2.3.1.3.d.6g.11.d.10,y.3.1o.2o.b.11.31.7.k.3.3.2.i.6d.13.c.11,v.3.1t.2o.6.18.2r.4.3.7.j.3.e.2.4.6e.15.d.10,2r.2o.6.19.2o.6.6.5.i.5.2.2.5.6r.11.a.13,2m.2.5.2m.7.18.2n.7.6.6.h.7c.4.1.q.8.14,2m.2.6.2m.6.1a.2l.7.3.9.a.7k.1.3.q.8.14,2n.1.6.2m.7.1a.2k.6.4.c.6.7q.p.5.17,2w.2l.5.1b.2k.5.5.c.5.7q.r.4.17,2w.2m.4.19.2m.2.7.c.6.7m.1.3.r.3.18,2x.3v.2.3.2v.b.3.7n.3.3.q.1.1a,2y.3r.4.3.2u.8.5.7q.3.3.21,2w.3g.5.7.5.2.2u.2.1.1.a.7q.3.4.20,2y.4.1.37.5.3.a.5.33.7t.3.4.20,30.3.2.33.a.2.7.a.2v.7x.3.2.1.2.1z,31.4.2.2z.3.7.a.b.2r.3.2.7v.4.2.22,33.1.3.2y.2.7.c.c.2p.81.4.1.23,33.3.1.2x.1.9.b.d.2r.7y.5.1.23,34.2z.1.a.j.1.2.2.2t.7v.6.2.22,34.3c.k.2.2u.26.2.p.5.4r.7.3.21,34.3b.2.3.2.1.3a.1s.4.5.6.m.8.4q.8.1.23,34.3k.3a.1q.7.3.5.m.9.4p.2d,34.38.3.7.3b.s.2.w.6.u.8.4r.a.1.23,34.36.3.5.3f.s.5.s.9.3.5.j.9.4q.a.3.22,34.33.5.3.3i.k.1.7.5.r.k.h.7.4r.b.4.3.1.1x,34.30.8.2.3j.j.5.5.5.q.m.g.7.4p.c.8.1x,33.30.3f.q.3.2.8.6.7.m.o.f.8.4h.1.4.c.a.1x,33.2z.3g.o.c.1.2.7.8.k.r.c.a.4e.h.8.20,33.2z.3g.o.b.2.4.6.9.i.r.d.9.4d.i.3.2.2.21,34.30.3e.o.b.2.5.8.7.h.9.7.b.e.8.1.2.48.k.2.26,34.2v.3j.m.m.7.6.j.5.b.8.g.b.46.m.2.25,33.2v.3k.j.f.3.9.7.4.9.4.3.3.15.7.1.1.3q.2.f.l.3.25,33.2t.3m.i.h.3.a.3.3.1.2.6.1.3.5.1b.5.3q.4.d.n.4.24,34.2s.3m.i.h.2.c.2.7.6.7.1a.8.3o.4.4.2.6.p.4.24,34.2p.1.1.3m.j.h.2.d.2.7.6.6.1a.7.3o.5.2.6.4.p.4.24,35.2p.3n.j.w.1.8.5.7.19.a.3j.f.6.n.4.25,36.2l.1.2.3o.h.w.2.9.6.5.19.a.3k.e.7.m.3.26,37.2k.1.1.3p.h.q.6.c.3.1.1.6.18.a.3m.3.1.a.6.j.5.26,37.2k.3r.f.l.2.7.4.c.3.9.1a.7.3n.1.5.8.6.e.1.2.6.26,38.2k.3v.9.a.4.1.b.m.2.9.e.1.y.1.3u.9.7.e.9.26,38.2k.3w.2.b.k.12.2.4.3.4.4q.b.6.d.9.27,39.2j.3w.2.8.o.1e.4o.d.6.d.9.27,3a.2i.3w.6.2.q.p.6.d.2.4.4n.e.5.7.g.27,3b.2g.3w.y.18.2.5.4n.e.3.8.e.2a,3d.2c.3x.y.1f.4q.l.4.2.1.1.4.2e,3f.28.3y.11.1d.4q.k.1.3.4.2.1.2g,3h.25.3x.13.1c.4r.i.5.1.2.2l,3i.22.3y.19.f.2.q.4s.h.5.2o,3i.21.3y.1e.9.6.o.4t.i.2.2p,3i.4.1.1v.3z.1e.9.a.j.4v.h.2.2p,3j.3.3.1s.3z.1h.7.f.5.4.5.4v.h.1.2q,3k.3.3.1r.40.1j.4.5n.39,3k.3.3.1b.7.9.40.7a.39,3l.2.4.12.1.7.8.1.3.5.3z.37.5.3z.38,3m.2.3.z.8.2.e.4.3y.2h.1.q.5.3z.38,3n.2.3.x.p.5.3v.2f.1.3.1.r.5.3y.38,3o.2.3.u.s.4.3u.2h.1.u.6.3w.39,3m.5.4.r.s.5.3r.2l.4.r.6.3u.3a,3n.4.4.q.u.5.3p.2m.4.s.7.3r.3b,3p.4.3.p.u.5.2.2.3l.2n.4.s.7.4.3.3i.3c,3r.2.4.o.v.4.5.1.3h.2p.5.r.c.1.1.3i.3c,3s.1.4.p.v.3.3n.2q.4.r.2.1.9.1.2.3g.3d,3s.2.5.m.x.1.3n.2r.5.r.1.1.7.3.8.8.4.2x.3e,3s.3.5.l.12.2.3h.2s.4.t.6.4.l.2w.4.2.38,3t.3.5.k.13.1.3g.2u.4.t.4.6.l.2t.5.2.39,3v.2.5.j.13.1.3f.2v.6.13.k.2r.5.3.39,3w.1.6.h.4k.2v.6.15.k.2n.7.3.39,44.g.s.9.3i.2x.6.15.k.16.2.1c.a.1.3a,45.f.r.2.3.8.3f.2y.5.16.j.16.3.17.e.1.3a,45.g.z.5.3d.30.4.15.k.13.6.15.3r,45.g.g.5.h.4.3b.30.4.14.m.y.a.v.5.1.3v,1b.1.2t.h.d.7.i.5.39.30.5.12.t.s.b.t.5.2.3v,45.h.d.6.k.7.37.2z.6.10.u.r.c.s.43,1c.2.2r.i.c.6.s.3.1.2.30.2z.7.y.v.p.g.p.6.4.3u,1c.2.2s.i.a.7.t.8.2x.30.7.y.u.o.h.o.6.4.3v,48.h.7.9.u.8.2x.2z.7.w.w.n.j.o.5.4.3v,49.i.1.c.j.4.4.7.1.1.2.1.3.3.2r.30.7.u.x.m.l.n.t.4.37,4c.s.l.1.3e.31.7.r.z.l.m.o.s.3.38,4e.p.40.33.7.q.10.i.o.p.r.4.37,4g.n.40.33.7.m.14.h.p.5.1.k.q.4.37,4j.k.40.33.8.j.16.g.p.4.3.l.p.3.38,4m.2.5.a.1.8.3r.34.6.j.17.e.t.1.4.m.n.3.39,4u.j.3p.36.6.h.19.c.z.n.m.3.39,4v.i.3o.39.4.d.1e.b.10.m.n.2.39,4w.i.3o.39.3.c.1f.b.10.m.n.3.1.1.36,50.d.3p.3a.3.8.1i.b.10.n.n.6.34,52.2.1.8.3p.3b.1.5.1n.b.10.3.2.h.m.2.3.2.34,55.8.3p.3c.1.3.1o.a.11.3.2.h.n.1.4.1.34,56.7.n.1.32.3c.1r.a.11.3.5.d.o.1.6.2.31,57.6.m.2.2.2.2y.3a.g.1.1d.9.11.3.6.c.w.1.31,58.4.k.4.3.4.2y.3a.9.6.1e.8.11.2.7.b.r.2.3.2.31,59.4.g.f.d.1.2k.3a.4.a.1e.8.11.2.8.9.m.1.5.1.1.2.34,58.5.g.7.1.c.2.4.1.2.2l.3n.1e.7.12.2.a.5.o.1.7.2.34,59.1.1.4.e.7.2.j.2n.3l.1g.5.13.1.c.3.o.1.7.2.35,5c.4.4.4.4.8.2.k.2n.3k.1g.5.2.2.z.1.c.2.o.1.e.1.30,5d.8.2.2.2.w.2n.3j.1g.3.4.2.y.4.a.1.12.4.2z,5f.4.5.11.2l.3i.1j.1.3.4.x.5.19.7.2z,5h.3.3.13.2k.3i.1o.3.z.3.17.9.2z,5i.1.5.13.2k.3g.1p.3.10.2.17.1.3.5.2z,5p.13.2l.3e.1p.3.11.3.u.2.d.3.1.1.2z,5p.14.2l.r.4.2h.1q.3.11.4.t.2.d.3.31,5p.1b.2g.l.9.2g.2v.4.r.5.d.1.31,5p.1e.2e.i.b.2f.2m.4.5.6.o.8.3e,5p.1f.2e.5.o.2d.2n.5.5.6.m.8.3f,5p.1g.3d.26.2o.5.4.6.l.8.3g,5q.1g.3d.24.2q.5.4.5.k.8.3h,5p.1h.3d.23.2s.5.4.4.j.9.3h,5o.1i.3d.22.2u.5.3.4.g.c.3h,5n.1k.3c.21.2w.5.3.4.f.d.3g,5n.1l.3b.1z.2z.7.2.2.b.1.2.e.j.1.2w,5m.1m.3b.1y.31.7.2.1.a.j.c.1.5.2.2v,5k.1o.3b.1w.33.8.c.i.4.9.6.2.2v,5k.1n.3c.1v.34.9.b.h.5.1.e.1.2w,5j.1s.37.1v.36.8.b.h.4.1.f.1.2w,5j.1s.1.2.34.1u.38.7.c.g.4.2.4.2.9.1.6.5.2k,5i.1z.31.1u.39.8.a.f.5.6.h.6.2k,5i.21.2z.1t.3a.8.b.d.6.5.k.4.7.2.2b,5i.21.30.1r.3c.8.a.d.5.6.n.2.4.6.29,5k.24.2w.1o.3f.9.8.d.5.3.1.2.k.5.3.b.i.2.1l,5k.29.2s.1n.3g.8.c.2.1.6.5.3.1.3.7.2.2.5.4.k.i.1.1k,5j.2c.2r.1m.3h.7.h.3.7.2.1.3.8.1.7.1.4.1.1.k.20,5i.2e.2r.1k.3i.7.r.2.2.3.o.k.d.3.1i,5h.2g.2q.1j.3l.5.r.2.2.1.1.1.r.i.c.2.1j,5i.2j.2n.1i.3m.4.r.2.4.1.t.h.a.2.1k,5i.2k.2m.1i.3n.3.1s.h.4.6.6.1.1e,5i.2k.2m.1i.3q.4.1g.1.8.i.4.2.9.1.1d,5j.2j.2n.1i.3o.6.4.3.18.1.8.h.h.1.1.1.1a,5l.2h.2o.1h.3q.d.1f.h.k.1.19,5l.2h.2o.1g.3u.1.2.a.1b.d.1.5.m.1.16,5m.2g.2o.1g.41.8.e.1.t.3.2.7.5.4.n.1.14,5m.2g.2o.1h.4b.4.2.4.6.4.r.6.6.4.o.1.12,5n.2e.2p.1h.4p.3.y.1.8.5.n.1.11,5n.2e.2p.1i.4f.2.6.3.19.5.k.2.12,5o.2c.2r.1h.4n.1.1d.4.1n,5o.2a.2t.1i.6q.2.z,5p.29.2t.1i.53.1.j.2.22,5p.28.2u.1i.54.2.h.2.22,5q.26.2v.1i.h.1.4j.1.1.a.a.2.22,5q.26.2u.1j.h.1.4i.d.a.3.21,5r.24.2u.1k.g.3.4h.c.a.4.21,5r.23.2v.1k.g.3.4g.c.b.4.21,5s.22.2u.1l.f.4.47.5.3.d.b.5.20,5s.22.2u.1m.d.5.46.6.3.c.c.7.17.1.q,5t.21.2u.1l.d.7.44.n.b.8.16.1.q,5v.1z.2u.1l.c.6.1.1.44.p.9.8.1x,5x.1x.2t.1l.9.b.43.1.1.q.8.8.17.1.o.1,5z.1v.2t.1k.a.b.41.1.1.t.6.9.1u.2.1,61.1t.2t.1h.c.b.42.x.4.a.1w,61.1t.2u.1e.e.b.42.1b.1r.2.3,63.1q.2v.1d.f.b.41.1c.1w,63.1q.2w.1b.g.a.41.1e.1v,64.1p.2w.1a.i.9.41.1f.1u,64.1o.2y.18.j.9.3z.1j.1s,64.1n.2z.17.k.8.3x.1n.v.1.v,64.1n.30.17.i.9.3s.1t.v.2.t,64.1m.31.17.h.a.3q.1w.v.2.s,64.1m.32.17.g.9.3q.1x.w.2.r,64.1l.34.16.g.9.3p.1y.y.1.q,63.1l.35.16.g.9.3o.22.1m,63.1h.39.16.g.8.3p.22.1m,63.1e.3c.16.g.8.3o.23.1m,63.1c.3e.16.g.8.3o.25.1k,63.1a.3g.14.j.6.3p.26.1j,63.19.3h.12.m.3.3s.26.1i,63.18.3j.z.4j.26.1i,62.19.3j.10.4h.27.1i,62.19.3j.10.4h.27.1i,62.19.3k.y.4j.26.1i,62.19.3k.y.4j.27.1h,62.19.3l.x.4k.26.1h,61.19.3n.v.4l.26.1h,61.18.3o.u.4n.25.1h,61.17.3q.s.4o.25.1h,61.17.3r.q.4p.24.1i,61.16.3s.q.4p.24.1i,61.15.3u.o.4r.23.1i,61.14.3v.n.4s.r.6.16.1i,61.12.3x.m.4u.k.1.1.d.12.1j,61.12.3x.k.4v.j.i.10.1k,61.11.3y.j.4w.h.l.6.1.r.1l,60.11.3z.g.4y.i.m.4.2.r.1l,60.r.1.9.40.6.57.9.v.3.2.r.1m,60.s.3.4.44.1.5c.5.y.1.3.1.1.p.18.1.d,5z.u.aw.o.19.3.b,5z.u.ax.n.1a.2.b,5y.w.ax.l.1c.1.b,5y.w.ay.k.1d.1.a,5x.x.ay.k.1d.3.8,5x.w.b0.i.1e.4.3.1.3,5x.v.b3.6.1.5.1i.8.3,5x.s.bf.1.1k.7.4,5y.m.d4.6.6,5x.n.d5.5.6,5x.m.d7.4.6,5w.n.bi.1.1j.1.4.3.7,5w.i.bo.7.1b.2.1.1.1.3.8,5w.i.bo.7.1a.5.c,5w.1.1.h.1.1.bm.5.1b.5.c,5w.1.1.i.bn.5.1a.5.d,5w.1.1.g.bq.3.19.6.e,5y.g.d1.7.e,5v.1.2.f.cz.7.h,5v.i.cy.7.i,5v.f.d0.8.i,5v.e.d0.8.j,5u.f.d1.6.k,5u.g.dq,5v.i.dn,5u.i.do,5t.j.do,5t.h.dq,5t.g.7k.4.63,5t.g.7k.2.65,5t.e.dt,5u.c.du,5u.c.k.1.d9,5u.c.g.6.d8,5u.d.f.1.dd,5w.7.1.3.dt,5w.1.1.4.1.5.ds,5x.2.1.2.1.5.ds,5z.b.dq,61.d.dm,64.6.dq,k0,k0,k0,k0,k0,k0,k0,k0,k0,k0,k0,k0,k0,k0,k0,k0,6p.4.d7,6l.3.1.1.da,6h.3.dg,6g.3.dh,6e.5.96.2.1r.2.2g,6c.7.6d.a.2h.7.d.6.14.3.2g,6a.6.6e.d.1o.2.o.b.8.e.a.d.1.f.2f,69.5.6b.k.1c.1.3.m.2.1a.1.1g.1w,69.4.67.u.5.5.u.3n.1v,69.4.63.1e.l.3t.1s,68.7.5g.3.d.1k.i.42.5.2.1e,61.4.2.b.5c.9.5.1n.h.4d.1b,61.4.2.c.57.f.1.1p.c.4o.15,61.5.1.c.3v.6.5.5.1.c.f.26.b.4v.12,60.7.1.c.3p.c.2.37.8.53.v,5w.b.2.c.30.4.6.4.3.3r.7.5f.l,4c.1.1h.d.3.b.2t.4e.7.5j.i,4c.b.18.3.2.5.5.c.2q.4j.1.5m.i,49.1.r.1.16.e.2n.a8.j,49.b.9.3.4.9.a.1.h.m.2i.ab.k,31.2.4.7.w.16.1.a.4.r.2h.aa.n,3e.c.o.27.2k.a5.q,2d.1j.j.22.2m.a4.t,23.2b.1.20.2l.a5.v,1v.4f.2l.a9.w,1w.48.2k.af.x,1s.3y.2o.ap.x,17.3.2.5.6.46.2i.at.w,18.4o.2a.ay.w,19.4h.1k.9.i.b6.t,x.7.8.4c.1k.d.f.ba.q,z.6.f.44.1j.e.f.az.11,1t.3y.v.1.i.g.s.al.12,1v.3y.s.4.b.j.w.ai.13,1t.49.c.a.d.b.w.ao.14,1c.a.2.4j.1q.b1.12,1f.53.q.7.8.bd.10,1i.55.e.c1.y,1i.58.5.cc.t,1h.hw.n,1i.hx.l,2.1.4.2.4.a.11.hy.4.3.7,0.u.18.hy,0.14.6.a.e.i2,0.k0,0.k0,0.k0,0.k0,0.k0,0.k0,0.k0,0.k0,0.k0';

/* ---------------- 標題畫面、鍵盤 ---------------- */

let started = false;
function start() {
  if (started || location.protocol === 'file:') return;
  started = true;
  $('#title').classList.add('gone');
  SFX.start();
  if ($('#toast-t').textContent) {
    setTimeout(() => $('#toast').classList.add('show'), 800);
    setTimeout(() => $('#toast').classList.remove('show'), 4600);
  }
}
$('#title').addEventListener('click', start);
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (!started) { start(); return; }
  const k = e.key.toLowerCase();
  if (k === 'escape') { if (!closeDlg() && !closeMap()) closePanel(); return; }
  if (!dlg.hidden) {
    if (k === 'q' || k === 'arrowleft') flip(-1);
    if (k === 'e' || k === 'arrowright') flip(1);
    return;
  }
  if (mapKey) return;
  const cat = Object.keys(CATS).find((c) => CATS[c].key === k);
  if (cat) openPanel(cat);
});

/* ---------------- 每一幀 ---------------- */

const clock = new THREE.Clock();
let lastT = 0;
function frame() {
  const t = clock.getElapsedTime(), dt = Math.min(0.05, t - lastT);
  lastT = t;
  catStep(dt, t);
  syncLit();
  ANIM.globe.rotation.y = t * 0.35;
  ANIM.disc.rotation.y = -t * 2.2;
  ANIM.glove.position.y = 1.4 + Math.sin(t * 2) * 0.06;
  ANIM.glove.rotation.y = t * 0.6;
  ANIM.body.position.y = Math.sin(t * 1.4) * 0.015;
  const turn = hoverKey === 'Thomas' || focusKey === 'Thomas' ? 2.36 : 0;
  ANIM.thomas.rotation.y += (turn - ANIM.thomas.rotation.y) * 0.12;
  const sel = hoverKey || focusKey;
  for (const [key, g] of Object.entries(OBJ)) {
    if (key === '賓士貓' || g.userData.noLift) continue;
    const ty = g.userData.baseY + (key === sel && key !== 'Thomas' ? 0.12 : 0);
    g.position.y += (ty - g.position.y) * 0.25;
  }
  arrow.visible = !!sel;
  if (sel) {
    const top = OBJ[sel].userData.top;
    arrow.position.set(top.x, top.y + 0.55 + Math.abs(Math.sin(t * 4)) * 0.18, top.z);
  }
  if (camGoal.left !== undefined && Math.abs(cam.left - camGoal.left) + Math.abs(cam.right - camGoal.right) > 1e-4) {
    for (const k of ['left', 'right', 'top', 'bottom']) cam[k] += (camGoal[k] - cam[k]) * 0.2;
    cam.updateProjectionMatrix();
  }
  renderer.render(scene, cam);
  requestAnimationFrame(frame);
}

load().then(() => requestAnimationFrame(frame));
