// Default zones
const DEFAULT_ZONES = [
  { label: '🎉 Grand Prize',  color: '#ff66b8' },
  { label: '😢 Bankrupt',     color: '#1a1a2e' },
  { label: '⭐ 500 Points',   color: '#5ad0ff' },
  { label: '🔥 Double Up',    color: '#c56bff' },
  { label: '💎 1000 Points',  color: '#ff9cd8' },
  { label: '😂 Try Again',    color: '#2f8fff' },
  { label: '🌟 250 Points',   color: '#ff66b8' },
  { label: '💀 Lose It All',  color: '#0d0d1a' },
];

let zones = DEFAULT_ZONES.map(z => ({ ...z }));
let angle = 0;
let spinning = false;
let targetAngle = 0;
let rafId = null;
let soundOn = true;

const canvas      = document.getElementById('wheelCanvas');
const ctx         = canvas.getContext('2d');
const spinBtn     = document.getElementById('spinBtn');
const soundBtn    = document.getElementById('soundBtn');
const toggleBtn   = document.getElementById('togglePanelBtn');
const panel       = document.getElementById('panel');
const zonesUI     = document.getElementById('zonesUI');
const addZoneBtn  = document.getElementById('addZoneBtn');
const lastResult  = document.getElementById('lastResult');
const resultOverlay = document.getElementById('resultOverlay');
const resName     = document.getElementById('resName');

// Audio
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let actx = null;
function getACtx() { if (!actx) actx = new AudioCtx(); return actx; }

function playTick() {
  if (!soundOn) return;
  try {
    const a = getACtx();
    const o = a.createOscillator();
    const g = a.createGain();
    o.connect(g); g.connect(a.destination);
    o.frequency.value = 880 + Math.random() * 400;
    o.type = 'sine';
    g.gain.setValueAtTime(0.18, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.04);
    o.start(); o.stop(a.currentTime + 0.04);
  } catch(e){}
}

function playWin() {
  if (!soundOn) return;
  try {
    const a = getACtx();
    [0, 0.1, 0.2, 0.35].forEach((t, i) => {
      const o = a.createOscillator();
      const g = a.createGain();
      o.connect(g); g.connect(a.destination);
      const freqs = [523, 659, 784, 1047];
      o.frequency.value = freqs[i];
      o.type = 'sine';
      g.gain.setValueAtTime(0.22, a.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + t + 0.3);
      o.start(a.currentTime + t);
      o.stop(a.currentTime + t + 0.3);
    });
  } catch(e){}
}

const W = canvas.width;
const CX = W / 2, CY = W / 2, R = W / 2 - 12;

function drawWheel() {
  ctx.clearRect(0, 0, W, W);
  const n = zones.length;
  const slice = (2 * Math.PI) / n;

  // Outer glow ring
  const grd = ctx.createRadialGradient(CX, CY, R - 6, CX, CY, R + 2);
  grd.addColorStop(0, 'rgba(255,102,184,.6)');
  grd.addColorStop(1, 'rgba(90,208,255,0)');
  ctx.beginPath();
  ctx.arc(CX, CY, R + 4, 0, 2 * Math.PI);
  ctx.strokeStyle = grd;
  ctx.lineWidth = 8;
  ctx.stroke();

  zones.forEach((z, i) => {
    const start = angle + i * slice - Math.PI / 2;
    const end   = start + slice;

    ctx.beginPath();
    ctx.moveTo(CX, CY);
    ctx.arc(CX, CY, R, start, end);
    ctx.closePath();
    ctx.fillStyle = z.color;
    ctx.fill();

    // Depth gradient
    const mid = start + slice / 2;
    const gx = CX + (R * 0.55) * Math.cos(mid);
    const gy = CY + (R * 0.55) * Math.sin(mid);
    const lg = ctx.createRadialGradient(gx, gy, 0, gx, gy, R * 0.55);
    lg.addColorStop(0, 'rgba(255,255,255,.18)');
    lg.addColorStop(1, 'rgba(0,0,0,.12)');
    ctx.beginPath();
    ctx.moveTo(CX, CY);
    ctx.arc(CX, CY, R, start, end);
    ctx.closePath();
    ctx.fillStyle = lg;
    ctx.fill();

    // Slice border
    ctx.beginPath();
    ctx.moveTo(CX, CY);
    ctx.arc(CX, CY, R, start, end);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(0,0,0,.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Label
    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(mid);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const fontSize = Math.max(11, Math.min(16, (2 * Math.PI * R / n) * 0.28));
    ctx.font = `bold ${fontSize}px system-ui, sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,.8)';
    ctx.shadowBlur = 4;
    ctx.fillText(z.label, R - 14, 0, R * 0.72);
    ctx.restore();
  });

  // Center hub
  const hubGrad = ctx.createRadialGradient(CX - 6, CY - 6, 2, CX, CY, 28);
  hubGrad.addColorStop(0, '#ff9cd8');
  hubGrad.addColorStop(0.5, '#c56bff');
  hubGrad.addColorStop(1, '#5ad0ff');
  ctx.beginPath();
  ctx.arc(CX, CY, 24, 0, 2 * Math.PI);
  ctx.fillStyle = hubGrad;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(CX, CY, 24, 0, 2 * Math.PI);
  ctx.strokeStyle = 'rgba(255,255,255,.5)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CX, CY, 8, 0, 2 * Math.PI);
  ctx.fillStyle = '#fff';
  ctx.fill();
}

// Spin
let lastTickAngle = 0;

function spin() {
  if (spinning) return;
  spinning = true;
  spinBtn.disabled = true;
  resultOverlay.classList.add('hidden');

  const extraRotations = (5 + Math.random() * 5) * 2 * Math.PI;
  const extraAngle     = Math.random() * 2 * Math.PI;
  targetAngle = angle + extraRotations + extraAngle;
  lastTickAngle = angle;
  animate();
}

function animate() {
  const remaining = targetAngle - angle;

  if (remaining <= 0.001) {
    angle = targetAngle % (2 * Math.PI);
    spinning = false;
    spinBtn.disabled = false;
    drawWheel();
    showResult();
    return;
  }

  const speed = Math.max(0.004, remaining * 0.045);
  angle += speed;

  const tickSlice = (2 * Math.PI) / zones.length;
  if (Math.abs(angle - lastTickAngle) >= tickSlice) {
    playTick();
    lastTickAngle = angle;
  }

  drawWheel();
  rafId = requestAnimationFrame(animate);
}

function getWinningZone() {
  const n = zones.length;
  const slice = (2 * Math.PI) / n;
  const norm = ((angle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const pointerAngle = (2 * Math.PI - norm + 2 * Math.PI) % (2 * Math.PI);
  const idx = Math.floor(((pointerAngle + slice / 2) % (2 * Math.PI)) / slice) % n;
  return zones[idx];
}

function showResult() {
  const zone = getWinningZone();
  resName.textContent = zone.label;
  lastResult.textContent = zone.label;
  resultOverlay.classList.remove('hidden');
  playWin();
  setTimeout(() => resultOverlay.classList.add('hidden'), 3000);
}

// Panel UI
function renderZonesUI() {
  zonesUI.innerHTML = '';
  zones.forEach((z, i) => {
    const row = document.createElement('div');
    row.className = 'zone-row';

    const inp = document.createElement('input');
    inp.type = 'text';
    inp.value = z.label;
    inp.placeholder = 'Zone label';
    inp.addEventListener('input', () => { zones[i].label = inp.value; drawWheel(); });

    const col = document.createElement('input');
    col.type = 'color';
    col.value = z.color.startsWith('#') ? z.color : '#ff66b8';
    col.addEventListener('input', () => { zones[i].color = col.value; drawWheel(); });

    const del = document.createElement('button');
    del.className = 'btn remove-zone';
    del.textContent = '✕';
    del.addEventListener('click', () => {
      if (zones.length <= 2) return;
      zones.splice(i, 1);
      renderZonesUI();
      drawWheel();
    });

    row.appendChild(inp);
    row.appendChild(col);
    row.appendChild(del);
    zonesUI.appendChild(row);
  });
}

addZoneBtn.addEventListener('click', () => {
  zones.push({ label: 'New Zone', color: '#c56bff' });
  renderZonesUI();
  drawWheel();
  zonesUI.lastElementChild?.querySelector('input')?.focus();
});

spinBtn.addEventListener('click', spin);

toggleBtn.addEventListener('click', () => {
  const hidden = panel.classList.toggle('hidden');
  toggleBtn.textContent = hidden ? 'Show Customize' : 'Hide Customize';
});

soundBtn.addEventListener('click', () => {
  soundOn = !soundOn;
  soundBtn.textContent = 'Sound: ' + (soundOn ? 'On' : 'Off');
});

resultOverlay.addEventListener('click', () => resultOverlay.classList.add('hidden'));

renderZonesUI();
drawWheel();
