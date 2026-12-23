/* 送你一束花：挑花 → 包裝 → 寫卡片。畫面全部畫在同一張 1080×1440 的 canvas，存出來的圖就是看到的樣子。 */
(() => {
const $ = s => document.querySelector(s), F = window.FLOWERS, P = window.PHOTOS;
const W = 1080, H = 1440, BX = 540, BY = 985, MAX = 20, BIG = 1.13, TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const rnd = (i, k) => { const x = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const PAPERS = { cream: ['米白', '#efe8da'], mint: ['霧綠', '#b7cbc2'], blush: ['粉', '#e3bdb6'], lilac: ['淡紫', '#c9c1da'], kraft: ['牛皮', '#c6a27a'], ink: ['墨黑', '#383733'] };
const RIBBONS = { ivory: ['象牙白', '#f0e9db'], teal: ['灰綠', '#6f9a92'], navy: ['藍', '#2f5193'], wine: ['酒紅', '#8f1f36'], lilac: ['紫', '#a08cc2'], brown: ['咖啡', '#6b4a35'] };
const IDEAS = ['新的一年，也請多多指教。', '生日快樂，願你被溫柔對待。', '謝謝你一直都在。', '最近好嗎？想你了。', '辛苦了，今天早點休息。', '聖誕快樂，記得吃飽穿暖。'];
const SLOTS = [[540, 470], [415, 545], [665, 545], [540, 655], [470, 355], [620, 350], [312, 450], [768, 450], [405, 700], [675, 700], [545, 235], [345, 310], [735, 310], [262, 600], [818, 600], [540, 790], [440, 240], [640, 230], [330, 760], [750, 760]];
const GSLOTS = [[300, 300], [780, 290], [215, 470], [865, 470], [540, 170], [250, 640], [830, 640]];

const S = { step: 0, items: [], paper: 'cream', ribbon: 'teal', to: '', msg: '', from: '', sel: -1, wrap: 0, card: 0, gift: false, seq: 0 };
const cv = $('#cv'), g = cv.getContext('2d');

/* ── 圖片 ── */
const cache = {};
const sprite = id => cache[id] || (cache[id] = new Promise((ok, no) => {
  const im = new Image(); im.onload = () => {
    const f = F[id], k = f.s / Math.max(f.w, f.h) * 1.5 * BIG, w = f.w * k, h = f.h * k, pad = 40, c = document.createElement('canvas');
    c.width = w + pad * 2; c.height = h + pad * 2; const x = c.getContext('2d');
    x.shadowColor = 'rgba(38,30,24,.42)'; x.shadowBlur = 20; x.shadowOffsetY = 10; x.drawImage(im, pad, pad, w, h);
    cache[id].img = c; ok(c);
  }; im.onerror = () => { delete cache[id]; no(new Error('image')); }; im.src = `img/f_${id}.webp`;
}));
const logo = new Image(); logo.onload = () => draw(); logo.src = '../img/logo_mark.png';

/* ── 畫圖工具 ── */
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const shade = (h, k) => { const c = hex(h).map(v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)); return `rgb(${c})`; };
const path = (c, d) => { const p = new Path2D(d); return p; };
let noise;
const grain = () => {
  if (noise) return noise; const c = document.createElement('canvas'); c.width = c.height = 180; const x = c.getContext('2d'), d = x.createImageData(180, 180);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 13; }
  x.putImageData(d, 0, 0); return noise = c;
};
function backdrop(c) {
  const a = c.createLinearGradient(0, 0, W, H); a.addColorStop(0, '#f1eee7'); a.addColorStop(.55, '#e9e5dc'); a.addColorStop(1, '#dcd6ca'); c.fillStyle = a; c.fillRect(0, 0, W, H);
  const r = c.createRadialGradient(400, 430, 60, 480, 560, 820); r.addColorStop(0, 'rgba(255,253,247,.75)'); r.addColorStop(1, 'rgba(255,253,247,0)'); c.fillStyle = r; c.fillRect(0, 0, W, H);
}
const angleOf = it => Math.atan2(it.x - BX, BY - it.y);
const stemPt = (it, t) => { const cx = BX + (it.x - BX) * .3, cy = it.y + (BY - it.y) * .5, u = 1 - t; return [u * u * BX + 2 * u * t * cx + t * t * it.x, u * u * BY + 2 * u * t * cy + t * t * it.y]; };
const GREENS = [['#41603a', '#7f9f63'], ['#4b6b45', '#8fac72'], ['#3f5f49', '#7c9c7c'], ['#56713f', '#9ab274']];
function leaf(c, x, y, a, len, wd, col) {
  c.save(); c.translate(x, y); c.rotate(a);
  const gr = c.createLinearGradient(-wd, 0, wd, 0); gr.addColorStop(0, col[0]); gr.addColorStop(.49, col[1]); gr.addColorStop(.51, shade2(col[1])); gr.addColorStop(1, col[0]);
  c.fillStyle = gr; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-wd * 1.25, -len * .3, -wd * .8, -len * .78, 0, -len); c.bezierCurveTo(wd * .8, -len * .78, wd * 1.25, -len * .3, 0, 0); c.fill();
  c.strokeStyle = 'rgba(232,240,212,.35)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, -4); c.lineTo(0, -len * .9); c.stroke(); c.restore();
}
const shade2 = h => shade(h, -.12);
function euca(c, x, y, a, k, i) {   // 尤加利小枝，填補花與花之間
  c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); c.strokeStyle = '#6f7a5c'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 60); c.quadraticCurveTo(10, -80, -4, -210); c.stroke();
  for (let n = 0; n < 6; n++) for (const s of [-1, 1]) {
    const yy = 10 - n * 40, r = 33 - n * 3.3, col = ['#8fa593', '#7f9886', '#9db09c'][(n + i + (s > 0)) % 3];
    c.save(); c.translate(s * 3, yy); c.rotate(s * (1.05 - n * .08 + rnd(i, n) * .25)); const gr = c.createRadialGradient(-6, -r - 6, 2, 0, -r, r * 1.25); gr.addColorStop(0, shade(col, .28)); gr.addColorStop(1, shade(col, -.22)); c.fillStyle = gr;
    c.beginPath(); c.ellipse(0, -r, r * .84, r, 0, 0, TAU); c.fill(); c.strokeStyle = 'rgba(240,245,232,.3)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -r * 1.7); c.stroke(); c.restore();
  } c.restore();
}
function stem(c, it, i, a) {
  const col = GREENS[it.n % 4], e = stemPt(it, a), h = stemPt(it, a / 2), below = 205 + rnd(it.n, 3) * 60, fx = BX - (it.x - BX) * .3 + (rnd(it.n, 4) - .5) * 26;
  const ctl = [2 * h[0] - (BX + e[0]) / 2, 2 * h[1] - (BY + e[1]) / 2];
  for (const [w, s, o] of [[11, col[0], 0], [4, col[1], -2]]) { c.strokeStyle = s; c.lineWidth = w; c.lineCap = 'butt'; c.beginPath(); if (S.wrap < .98) { c.moveTo(fx + o, BY + below * a); c.lineTo(BX + o, BY); } else c.moveTo(BX + o, BY); c.quadraticCurveTo(ctl[0] + o, ctl[1], e[0] + o, e[1]); c.stroke(); }
}
function greenery(c, it, a) {
  if (a < .5 || F[it.id].green) return; const k = (a - .5) * 2, n = it.n, th = angleOf(it), col = GREENS[n % 4];
  if (n % 2 === 0) { const p = stemPt(it, .92), s = n % 4 ? 1 : -1; euca(c, p[0] + s * 46, p[1] - 6, th + s * .5, .74 * k, n); }
  for (let j = 0; j < 3; j++) { const s = (n + j) % 2 ? 1 : -1, p = stemPt(it, .5 + j * .2); leaf(c, p[0], p[1], th + s * (.75 + rnd(n, j) * .4), (120 + rnd(n, j + 5) * 40) * k, 24 + rnd(n, j + 9) * 9, col); }
}

/* ── 包裝紙：依花束大小伸縮，畫一次就快取 ── */
let wrapKey = '', wrapBack, wrapFront;
const layer = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
function sheet(c, d, col, [x0, y0, x1, y1], stops, sh = 1) {
  const p = path(c, d), gr = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([t, k]) => gr.addColorStop(t, shade(col, k)));
  c.save(); c.shadowColor = `rgba(40,32,24,${.26 * sh})`; c.shadowBlur = 26; c.shadowOffsetY = 9; c.fillStyle = gr; c.fill(p); c.restore();
  c.save(); c.clip(p); c.fillStyle = c.createPattern(grain(), 'repeat'); c.fillRect(0, 0, W, H); c.restore();
  c.strokeStyle = shade(col, col === PAPERS.ink[1] ? .16 : .5); c.lineWidth = 1.6; c.stroke(p); return p;
}
function fold(c, p, col, x0, y0, cx, cy, x1, y1, w = 34) {   // 摺痕：一側暗、一側亮
  c.save(); c.clip(p); c.lineCap = 'round'; c.filter = 'blur(7px)';
  for (const [o, k, al] of [[w * .32, -.45, .3], [-w * .32, .6, .4]]) { c.globalAlpha = al; c.strokeStyle = shade(col, k); c.lineWidth = w * .55; c.beginPath(); c.moveTo(x0 + o, y0); c.quadraticCurveTo(cx + o, cy, x1, y1); c.stroke(); } c.restore();
}
function buildWrap() {
  const xs = S.items.map(i => Math.abs(i.x - BX)), ys = S.items.map(i => i.y);
  const hw = clamp(Math.max(200, ...xs) + 150, 340, 480), top = clamp(Math.min(560, ...ys) - 130, 70, 380);
  const key = [hw | 0, top | 0, S.paper, S.ribbon].join(); if (key === wrapKey) return; wrapKey = key;
  const col = PAPERS[S.paper][1], rb = RIBBONS[S.ribbon][1], L = BX - hw, R = BX + hw, m = lerp(top, 760, .5);
  let c = (wrapBack = layer()).getContext('2d'), p;
  // 後片三張，角錯開
  p = sheet(c, `M${BX} ${BY} L${L + 10} ${m + 130} Q${L + 30} ${m - 80} ${L + hw * .3} ${top + 60} L${BX + 40} ${top + 95} L${BX + 60} ${BY}Z`, col, [L, 500, BX, 700], [[0, .1], [.5, -.05], [1, -.16]]);
  p = sheet(c, `M${BX} ${BY} L${BX - 60} ${top + 90} L${R - hw * .24} ${top + 46} Q${R - 20} ${m - 60} ${R - 4} ${m + 140}Z`, col, [BX, 600, R, 480], [[0, -.16], [.55, -.04], [1, .12]]);
  p = sheet(c, `M${BX} ${BY} L${BX - hw * .66} ${top + 170} Q${BX - hw * .3} ${top + 20} ${BX - 24} ${top} Q${BX + hw * .3} ${top + 50} ${BX + hw * .62} ${top + 190}Z`, col, [BX, top, BX, 900], [[0, .12], [.45, -.03], [1, -.3]]);
  fold(c, p, col, BX - 24, top, BX - 40, 500, BX, BY, 44);
  // 前片
  c = (wrapFront = layer()).getContext('2d');
  // 裙襬
  p = sheet(c, `M${BX - 46} ${BY - 14} C${BX - 60} ${BY + 60} ${BX - 130} ${BY + 160} ${BX - 176} ${BY + 238} L${BX - 92} ${BY + 262} L${BX - 40} ${BY + 240} L${BX + 28} ${BY + 274} L${BX + 96} ${BY + 244} L${BX + 172} ${BY + 252} C${BX + 124} ${BY + 160} ${BX + 58} ${BY + 60} ${BX + 46} ${BY - 14}Z`, col, [BX - 170, 0, BX + 170, 0], [[0, .02], [.3, .14], [.55, -.1], [.8, .1], [1, -.1]]);
  [[-120, -20], [-52, -8], [24, 4], [92, 14]].forEach(([a, b]) => fold(c, p, col, BX + a, BY + 270, BX + a * .4, BY + 110, BX + b, BY - 10, 32));
  // 左前片（內襯先畫，稍微高一點）
  const inner = S.paper === 'ink' ? '#6a675f' : shadeHex(col, .5);
  p = sheet(c, `M${L + 74} ${m + 222} Q${BX - hw * .5} 800 ${BX - 20} 838 Q${BX + hw * .5} 800 ${R - 78} ${m + 222} Q${BX + hw * .62} 930 ${BX + 30} ${BY + 4} L${BX - 30} ${BY + 4} Q${BX - hw * .62} 930 ${L + 74} ${m + 222}Z`, inner, [0, 740, 0, 980], [[0, .3], [1, -.12]], .8);
  p = sheet(c, `M${R - 4} ${m + 140} C${R - 70} ${m + 250} ${BX + hw * .42} 838 ${BX - 70} 896 Q${BX - 44} 950 ${BX - 34} ${BY + 8} L${BX + 40} ${BY + 8} C${BX + hw * .55} 950 ${R + 6} ${m + 330} ${R - 4} ${m + 140}Z`, col, [R, 700, BX - 60, 960], [[0, .16], [.45, 0], [1, -.18]]);
  fold(c, p, col, R - 60, m + 260, BX + hw * .4, 910, BX + 16, BY, 40);
  p = sheet(c, `M${L + 10} ${m + 130} C${L + 80} ${m + 250} ${BX - hw * .34} 850 ${BX + 104} 880 C${BX + 140} 890 ${BX + 128} 930 ${BX + 92} 938 Q${BX + 56} 956 ${BX + 40} ${BY + 8} L${BX - 42} ${BY + 8} C${BX - hw * .6} 950 ${L - 8} ${m + 330} ${L + 10} ${m + 130}Z`, col, [L, 680, BX + 110, 960], [[0, .2], [.4, .04], [.75, -.1], [1, .12]]);
  fold(c, p, col, L + 60, m + 250, BX - hw * .4, 915, BX - 20, BY, 44); fold(c, p, col, BX + 100, 890, BX + 40, 910, BX + 10, BY, 26);
  bow(c, rb);
}
const shadeHex = (h, k) => '#' + hex(h).map(v => Math.round(v + (255 - v) * k).toString(16).padStart(2, '0')).join('');
function bow(c, col) {
  const y = BY, sat = (x0, y0, x1, y1) => { const q = c.createLinearGradient(x0, y0, x1, y1);[[0, -.2], [.25, .22], [.5, -.04], [.75, .16], [1, -.28]].forEach(([t, k]) => q.addColorStop(t, shade(col, k))); return q; };
  const part = (d, f) => { const p = new Path2D(d); c.save(); c.shadowColor = 'rgba(30,24,18,.34)'; c.shadowBlur = 12; c.shadowOffsetY = 5; c.fillStyle = f; c.fill(p); c.restore(); c.strokeStyle = shade(col, -.3); c.globalAlpha = .35; c.lineWidth = 1; c.stroke(p); c.globalAlpha = 1; };
  part(`M${BX - 14} ${y} C${BX - 30} ${y + 90} ${BX - 100} ${y + 150} ${BX - 84} ${y + 292} L${BX - 62} ${y + 274} L${BX - 42} ${y + 300} C${BX - 58} ${y + 170} ${BX + 6} ${y + 100} ${BX + 12} ${y}Z`, sat(BX - 90, y, BX, y + 60));
  part(`M${BX - 8} ${y} C${BX + 10} ${y + 80} ${BX + 74} ${y + 130} ${BX + 66} ${y + 322} L${BX + 88} ${y + 300} L${BX + 110} ${y + 318} C${BX + 118} ${y + 140} ${BX + 40} ${y + 80} ${BX + 18} ${y}Z`, sat(BX, y + 20, BX + 110, y + 60));
  part(`M${BX - 50} ${y - 16} Q${BX} ${y - 4} ${BX + 50} ${y - 16} L${BX + 48} ${y + 16} Q${BX} ${y + 28} ${BX - 48} ${y + 16}Z`, sat(BX, y - 18, BX, y + 24));
  for (const s of [-1, 1]) {
    part(`M${BX} ${y} C${BX + s * 60} ${y - 78} ${BX + s * 168} ${y - 66} ${BX + s * 160} ${y - 6} C${BX + s * 154} ${y + 54} ${BX + s * 60} ${y + 46} ${BX} ${y + 6}Z`, sat(BX, y - 50, BX + s * 60, y + 50));
    c.save(); c.fillStyle = shade(col, -.42); c.globalAlpha = .75; c.beginPath(); c.moveTo(BX + s * 22, y - 2); c.bezierCurveTo(BX + s * 74, y - 40, BX + s * 134, y - 38, BX + s * 134, y - 8); c.bezierCurveTo(BX + s * 126, y + 18, BX + s * 66, y + 16, BX + s * 22, y + 2); c.fill(); c.restore();
  }
  part(`M${BX - 22} ${y - 22} Q${BX} ${y - 30} ${BX + 22} ${y - 22} Q${BX + 30} ${y} ${BX + 21} ${y + 24} Q${BX} ${y + 31} ${BX - 21} ${y + 24} Q${BX - 30} ${y} ${BX - 22} ${y - 22}Z`, sat(BX - 26, y, BX + 26, y + 6));
}

/* ── 主畫面 ── */
const ease = t => { const c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const order = () => S.items.slice().sort((a, b) => (F[a.id].green ? -2000 : 0) + a.y - (F[b.id].green ? -2000 : 0) - b.y);
function view() { const k = lerp(1, S.msg || S.to || S.from ? .8 : .92, S.card); return { k, x: W / 2 * (1 - k), y: 12 * S.card }; }
function draw(clean) {
  g.setTransform(1, 0, 0, 1, 0, 0); backdrop(g); const v = view(), w = S.wrap; g.save(); g.translate(v.x, v.y); g.scale(v.k, v.k);
  if (S.items.length) {
    const q = g.createRadialGradient(BX, 1270, 10, BX, 1270, 230); q.addColorStop(0, 'rgba(60,48,36,.2)'); q.addColorStop(1, 'rgba(60,48,36,0)'); g.save(); g.translate(0, 1000); g.scale(1, .2); g.fillStyle = q; g.fillRect(200, 900, 700, 700); g.restore();
    if (w > 0) { buildWrap(); g.save(); g.globalAlpha = clamp(w * 1.6, 0, 1); g.translate(0, (1 - w) * 70); g.drawImage(wrapBack, 0, 0); g.restore(); }
    const its = order(); its.forEach((it, i) => { if (it.a > 0) stem(g, it, i, clamp(it.a * 1.3, 0, 1)); });
    if (w < 1 && its.some(i => i.a > .15)) { g.save(); g.globalAlpha = 1 - w; g.lineCap = 'round'; for (let n = 0; n < 5; n++) { g.strokeStyle = n % 2 ? '#c9b48c' : '#b59c70'; g.lineWidth = 6; const hw = 15 + S.items.length * 1.6; g.beginPath(); g.moveTo(BX - hw, BY - 12 + n * 6); g.quadraticCurveTo(BX, BY - 6 + n * 6, BX + hw, BY - 12 + n * 6); g.stroke(); } g.restore(); }
    its.forEach(it => greenery(g, it, it.a));
    for (const it of its) {
      const im = cache[it.id] && cache[it.id].img; if (!im) continue; const f = F[it.id], t = clamp((it.a - .35) / .65, 0, 1); if (!t) continue;
      const k = Math.max(0, calm ? 1 : ease(t)) * it.k / 1.5; g.save(); g.translate(it.x, it.y); g.rotate(angleOf(it) * (f.green ? .95 : f.side ? .75 : .4) + it.r); g.scale(k, k); g.drawImage(im, -im.width / 2, -im.height / 2); g.restore();
    }
    if (w > 0) { g.save(); g.globalAlpha = clamp(w * 1.6, 0, 1); g.translate(0, (1 - w) * 110); g.drawImage(wrapFront, 0, 0); g.restore(); }
    const s = S.items[S.sel]; if (s && !clean) { g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(s.x, s.y, radius(s), 0, TAU); g.stroke(); g.strokeStyle = '#23231f'; g.lineWidth = 2; g.stroke(); }
  }
  g.restore(); if (S.card > 0) text(); place();
}
const KAI = '"LXGW WenKai TC","Noto Serif TC",serif';
function lines(t, max) {
  const out = []; for (const para of t.split('\n')) { let l = ''; for (const tk of para.match(/[\x21-\x7e]+|[^]/g) || ['']) { if (l && g.measureText(l + tk).width > max && !/^[，。、！？）」：；]/.test(tk)) { out.push(l); l = tk.trim(); } else l += tk; } out.push(l); } return out.slice(0, 4);
}
function text() {
  g.save(); g.globalAlpha = S.card; g.fillStyle = '#23231f'; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (S.msg || S.to || S.from) {
    let px = 40; g.font = `40px ${KAI}`; let ls = S.msg ? lines(S.msg, 780) : []; if (ls.length > 2) { px = 36; g.font = `36px ${KAI}`; ls = lines(S.msg, 800); }
    const n = ls.length + (S.to ? 1 : 0) + (S.from ? 1 : 0), lh = n > 4 ? 46 : 54; let y = 1226 - (n - 1) * lh / 2;
    if (S.to) { g.font = `32px ${KAI}`; g.fillText('給 ' + S.to, W / 2, y); y += lh; }
    g.font = `${px}px ${KAI}`; ls.forEach(l => { g.fillText(l, W / 2, y, 860); y += lh; });
    if (S.from) { g.font = `32px ${KAI}`; g.fillText(S.from + ' 敬上', W / 2, y); }
  }
  if (logo.naturalWidth) { g.globalAlpha = S.card * .8; g.drawImage(logo, W / 2 - 66, 1378, 132, 44.4); }
  g.restore();
}
let raf = 0, last = 0;
function tick(t) {
  const dt = Math.min(120, t - (last || t)) / 1000; last = t; let busy = false;
  for (const it of S.items) { if (it.d > 0) { it.d -= dt; busy = true; } else if (it.a < 1) { it.a = Math.min(1, it.a + dt / .7); busy = true; } }
  for (const [k, to, d] of [['wrap', S.step > 0 ? 1 : 0, .6], ['card', S.step > 1 ? 1 : 0, .5]]) if (S[k] !== to && !(S.gift && S.items.some(i => i.a < 1))) { S[k] = to > S[k] ? Math.min(to, S[k] + dt / d) : Math.max(to, S[k] - dt / d); busy = true; } else if (S[k] !== to) busy = true;
  draw(); raf = busy ? requestAnimationFrame(tick) : 0; if (!raf) last = 0;
}
function go() { if (calm || document.hidden) { S.items.forEach(i => { i.a = 1; i.d = 0; }); S.wrap = S.step > 0 ? 1 : 0; S.card = S.step > 1 ? 1 : 0; draw(); return; } if (!raf) raf = requestAnimationFrame(tick); }

/* ── 花 ── */
const radius = it => F[it.id].s * it.k * .52 * BIG;
const bound = it => { it.x = clamp(it.x, 130, 950); it.y = clamp(it.y, 120, 850); const lim = 90 + (BY - it.y) * .95; it.x = clamp(it.x, BX - lim, BX + lim); };
function add(id, x, y) {
  if (S.items.length >= MAX) return toast(`一束最多 ${MAX} 朵，拿掉幾朵再加吧`);
  if (x == null) {
    const gr = F[id].green, list = gr ? GSLOTS : SLOTS, far = p => Math.min(999, ...S.items.filter(i => !!F[i.id].green === !!gr).map(i => Math.hypot(i.x - p[0], i.y - p[1])));
    const p = list.find(q => far(q) > 118) || list.reduce((a, b) => far(b) > far(a) ? b : a); x = p[0] + (Math.random() - .5) * 26; y = p[1] + (Math.random() - .5) * 26;
  }
  const it = { id, x, y, k: 1, r: (Math.random() - .5) * .3, a: 0, d: 0, n: S.seq++ }; bound(it); S.items.push(it); S.sel = -1;
  sprite(id).then(go, () => { S.items = S.items.filter(o => o !== it); sync(); go(); toast('這朵花沒有載入，再點一次試試'); }); sync();
}
function sync() {
  const n = S.items.length; document.body.classList.toggle('has', n > 0); $('#undo').disabled = $('#clear').disabled = $('#toWrap').disabled = !n; $('#count').textContent = n ? `${n} 朵` : '';
  cv.setAttribute('aria-label', n ? '花束：' + S.items.map(i => F[i.id].zh).join('、') : '花束畫面，還沒有花');
}
/* 花材照片 */
const strip = $('#strip');
P.forEach((p, i) => {
  const d = document.createElement('div'); d.className = 'ph'; const im = document.createElement('img'); im.src = `img/p_${p.id}.webp`; im.alt = ''; im.draggable = false; if (i > 2) im.loading = 'lazy'; d.append(im);
  p.hot.forEach(([id, x, y, r]) => { const b = document.createElement('button'); b.className = 'hs'; b.style.cssText = `left:${x}%;top:${y}%;width:${r}%`; b.setAttribute('aria-label', '加入' + F[id].zh); b.dataset.id = id; d.append(b); }); strip.append(d);
});
const cap = id => { const f = F[id]; $('#cap').textContent = ''; const s = document.createElement('span'), e = document.createElement('i'); s.textContent = f.zh; e.textContent = f.en; $('#cap').append(s, e); };
let dr = null, skip = false;
strip.addEventListener('pointerover', e => { const b = e.target.closest('.hs'); if (b) { cap(b.dataset.id); sprite(b.dataset.id).catch(() => {}); } });
strip.addEventListener('focusin', e => { const b = e.target.closest('.hs'); if (b) cap(b.dataset.id); });
strip.addEventListener('pointerdown', e => { const b = e.target.closest('.hs'); skip = false; if (!b || e.button) return; dr = { id: b.dataset.id, x: e.clientX, y: e.clientY, p: e.pointerId, el: null, b }; });
strip.addEventListener('click', e => { const b = e.target.closest('.hs'); if (b && (!skip || !e.detail)) { cap(b.dataset.id); add(b.dataset.id); } });
strip.addEventListener('contextmenu', e => e.preventDefault());
strip.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { strip.scrollBy({ left: e.deltaY > 0 ? 260 : -260, behavior: 'smooth' }); e.preventDefault(); } }, { passive: false });
addEventListener('pointermove', e => {
  if (!dr || e.pointerId !== dr.p) return;
  if (!dr.el) { if (Math.hypot(e.clientX - dr.x, e.clientY - dr.y) < 7) return; const f = F[dr.id], k = BIG * f.s / Math.max(f.w, f.h) * cv.clientWidth / W; dr.el = document.createElement('div'); dr.el.id = 'ghost'; dr.el.innerHTML = `<img alt="" src="img/f_${dr.id}.webp" width="${f.w * k}" height="${f.h * k}">`; document.body.append(dr.el); skip = true; cap(dr.id); try { dr.b.setPointerCapture(e.pointerId); } catch {} }
  dr.el.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; $('#stage').classList.toggle('over', inStage(e));
});
const inStage = e => { const r = $('#stage').getBoundingClientRect(); return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom; };
const end = e => { if (!dr || e.pointerId !== dr.p) return; const d = dr; dr = null; $('#stage').classList.remove('over'); if (d.el) { d.el.remove(); if (e.type === 'pointerup' && inStage(e)) { const [x, y] = pos(e); add(d.id, x, y); } } };
addEventListener('pointerup', end); addEventListener('pointercancel', end);

/* 在花束上拖曳、點選 */
const pos = e => { const r = cv.getBoundingClientRect(), v = view(); return [((e.clientX - r.left) * W / r.width - v.x) / v.k, ((e.clientY - r.top) * H / r.height - v.y) / v.k]; };
const hit = (x, y) => { const o = order(); for (let i = o.length - 1; i >= 0; i--) if (Math.hypot(o[i].x - x, o[i].y - y) < radius(o[i]) * .92) return S.items.indexOf(o[i]); return -1; };
let mv = null;
cv.addEventListener('pointerdown', e => { if (S.gift || S.step > 1 || e.button) return; const [x, y] = pos(e), i = hit(x, y); if (i < 0) { S.sel = -1; return draw(); } mv = { it: S.items[i], dx: S.items[i].x - x, dy: S.items[i].y - y, sx: e.clientX, sy: e.clientY, was: S.sel === i, on: false }; S.sel = i; cv.setPointerCapture(e.pointerId); draw(); });
cv.addEventListener('pointermove', e => {
  if (!mv) { cv.style.cursor = !S.gift && S.step < 2 && hit(...pos(e)) >= 0 ? 'grab' : ''; return; }
  if (!mv.on && Math.hypot(e.clientX - mv.sx, e.clientY - mv.sy) < 5) return; mv.on = true; const [x, y] = pos(e); mv.it.x = x + mv.dx; mv.it.y = y + mv.dy; bound(mv.it); if (!raf) requestAnimationFrame(() => draw());
});
const drop = () => { if (mv && mv.was && !mv.on) S.sel = -1; mv = null; draw(); }; cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
function act(k) {
  const it = S.items[S.sel]; if (!it) return;
  if (k === 'del') { S.items.splice(S.sel, 1); S.sel = -1; sync(); if (!S.items.length) step(0); } else if (k === 'big') it.k = Math.min(1.5, it.k + .1); else if (k === 'small') it.k = Math.max(.6, it.k - .1); else it.r += k === 'cw' ? .2 : -.2; go(); draw();
}
$('#edit').addEventListener('click', e => { const b = e.target.closest('button'); if (b) act(b.dataset.e); });
cv.addEventListener('keydown', e => {
  if (S.gift || S.step > 1 || !S.items.length) return; const k = e.key, it = S.items[S.sel], m = { ArrowLeft: [-14, 0], ArrowRight: [14, 0], ArrowUp: [0, -14], ArrowDown: [0, 14] }[k];
  if (k === 'Enter' || k === ' ') S.sel = (S.sel + 1) % S.items.length; else if (it && m) { it.x += m[0]; it.y += m[1]; bound(it); } else if (it && (k === 'Delete' || k === 'Backspace')) act('del'); else if (k === 'Escape') S.sel = -1; else return; e.preventDefault(); draw();
});
function place() {
  const it = S.items[S.sel], el = $('#edit'); el.hidden = !it || S.step > 1 || !!(mv && mv.on); if (el.hidden) return;
  const a = cv.getBoundingClientRect(), b = $('#stage').getBoundingClientRect(), v = view(), q = a.width / W, y = a.top - b.top + ((it.y + radius(it)) * v.k + v.y) * q + 10, hw = el.offsetWidth / 2 + 6;
  el.style.left = clamp(a.left - b.left + (it.x * v.k + v.x) * q, hw, b.width - hw) + 'px'; el.style.top = clamp(y, 6, b.height - 50) + 'px';
}

/* ── 步驟 ── */
function step(n) {
  S.step = n; S.sel = -1;[0, 1, 2].forEach(i => $('#pane' + i).hidden = S.gift || i !== n); $('#paneG').hidden = !S.gift;
  [...$('#steps').children].forEach((l, i) => i === n ? l.setAttribute('aria-current', 'step') : l.removeAttribute('aria-current')); fit(); go();
}
const swatches = (el, set, key) => Object.entries(set).forEach(([id, [zh, c]]) => { const b = document.createElement('button'); b.textContent = zh; b.style.setProperty('--c', c); b.setAttribute('aria-pressed', S[key] === id); b.onclick = () => { S[key] = id;[...el.children].forEach(o => o.setAttribute('aria-pressed', o === b)); draw(); }; el.append(b); });
swatches($('#papers'), PAPERS, 'paper'); swatches($('#ribbons'), RIBBONS, 'ribbon');
$('#undo').onclick = () => { S.items.pop(); S.sel = -1; sync(); draw(); };
let kept = null; $('#clear').onclick = () => { kept = S.items; S.items = []; S.sel = -1; sync(); draw(); toast('已清空', '復原', () => { S.items = kept; sync(); draw(); }); };
$('#toWrap').onclick = () => step(1); $('#back0').onclick = () => step(0); $('#toCard').onclick = () => step(2); $('#back1').onclick = () => step(1);
const fonts = () => document.fonts.load(`40px "LXGW WenKai TC"`, S.to + S.msg + S.from + '給敬上').catch(() => {});
const typed = () => { S.to = $('#fTo').value.trim(); S.msg = $('#fMsg').value.trim(); S.from = $('#fFrom').value.trim(); draw(); fonts().then(() => draw()); };
['#fTo', '#fMsg', '#fFrom'].forEach(s => $(s).addEventListener('input', typed));
IDEAS.forEach(t => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { $('#fMsg').value = t; typed(); }; $('#ideas').append(b); });

/* ── 存圖、連結 ── */
let tt; function toast(t, lab, fn) { const el = $('#toast'); el.textContent = t; el.style.pointerEvents = lab ? 'auto' : ''; if (lab) { const b = document.createElement('button'); b.textContent = lab; b.style.cssText = 'margin-left:14px;background:none;border:0;color:#fff;font:inherit;text-decoration:underline;cursor:pointer;padding:6px'; b.onclick = () => { fn(); el.classList.remove('on'); el.style.pointerEvents = ''; }; el.append(b); } el.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => { el.classList.remove('on'); el.style.pointerEvents = ''; }, lab ? 5000 : 2600); }
let file, url; const touch = matchMedia('(pointer:coarse)').matches;
async function save() {
  await Promise.all([fonts(), ...S.items.map(i => sprite(i.id).catch(() => {}))]); S.items.forEach(i => { i.a = 1; i.d = 0; }); S.wrap = S.card = 1; draw(true);
  const blob = await new Promise(r => cv.toBlob(r, 'image/png')); if (!blob) return toast('圖片沒有存成功，再試一次');
  if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(blob); file = new File([blob], 'bouquet.png', { type: 'image/png' });
  $('#outImg').src = touch ? cv.toDataURL('image/png') : url; $('#dl').href = url; $('#dl').hidden = touch; let ok = false; try { ok = !!navigator.canShare && navigator.canShare({ files: [file] }); } catch {} $('#share').hidden = !ok;
  $('#outTip').textContent = touch ? '長按圖片就能存到相簿' : '花束做好了'; $('#out').showModal();
}
$('#save').onclick = $('#gSave').onclick = save; $('#outX').onclick = () => $('#out').close(); $('#out').addEventListener('click', e => { if (e.target === $('#out')) $('#out').close(); });
$('#share').onclick = () => navigator.share({ files: [file] }).catch(e => { if (e.name !== 'AbortError') toast('這個瀏覽器不能直接分享，請先存圖片'); });
const enc = o => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const dec = s => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
$('#link').onclick = async () => {
  const u = location.origin + location.pathname + '#b=' + enc({ f: S.items.map(i => [i.id, Math.round(i.x), Math.round(i.y), Math.round(i.k * 100), Math.round(i.r * 100)]), p: S.paper, r: S.ribbon, t: S.to, m: S.msg, n: S.from });
  try { await navigator.clipboard.writeText(u); toast('連結已複製，貼給對方就能收到花'); } catch { prompt('複製這個連結傳給對方', u); }
};
function open() {   // 收到連結：內容只當文字畫在 canvas 上，數值都檢查過
  const m = location.hash.match(/^#b=([\w-]+)$/); if (!m) return false;
  try {
    const o = dec(m[1]), s = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', num = v => Number.isFinite(+v) ? +v : 0; const its = (Array.isArray(o.f) ? o.f : []).slice(0, MAX).filter(a => Array.isArray(a) && Object.hasOwn(F, a[0])); if (!its.length) return false;
    S.gift = true; S.items = its.map((a, n) => { const it = { id: a[0], x: num(a[1]), y: num(a[2]), k: clamp(num(a[3]) / 100, .6, 1.5), r: num(a[4]) / 100, a: 0, d: .3 + n * .16, n }; bound(it); return it; });
    S.seq = its.length; if (Object.hasOwn(PAPERS, o.p)) S.paper = o.p; if (Object.hasOwn(RIBBONS, o.r)) S.ribbon = o.r; S.to = s(o.t, 14); S.msg = s(o.m, 60); S.from = s(o.n, 14);
    if (S.from) $('#gT').textContent = `${S.from} 送你一束花`; document.body.classList.add('received'); Promise.all([fonts(), ...S.items.map(i => sprite(i.id).catch(() => {}))]).then(() => step(2)); return true;
  } catch { return false; }
}
$('#mine').onclick = () => { history.replaceState(null, '', location.pathname); location.reload(); }; addEventListener('hashchange', () => location.reload());

function fit() { const r = $('#stage').getBoundingClientRect(), pad = r.width > 600 ? 56 : 0, w = Math.min(r.width - pad, (r.height - pad) * W / H); cv.style.width = w + 'px'; cv.style.height = w * H / W + 'px'; place(); }
new ResizeObserver(fit).observe($('#stage')); const got = open(); sync(); if (!got) step(0);
})();
