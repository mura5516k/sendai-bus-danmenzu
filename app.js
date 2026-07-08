/* 仙台断面図 — 旭ケ丘駅起点 仙台市営バス 3D可視化 */
'use strict';

const ASAHIGAOKA = [140.8840, 38.2957];
const state = {
  visible: new Set(ROUTES.map(r => r.ref)),
  selected: null,       // 断面図に表示中の系統
  running: false,       // 走行モード
  labels: true,
  is3d: true,
};

const map = new maplibregl.Map({
  container: 'map',
  style: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
  center: ASAHIGAOKA,
  zoom: 12.4,
  pitch: 52,
  bearing: -12,
  maxPitch: 72,
  attributionControl: { compact: true },
});

map.on('load', () => {
  // ---- terrain ----
  map.addSource('terrain', {
    type: 'raster-dem',
    tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
    encoding: 'terrarium',
    tileSize: 256,
    maxzoom: 14,
    attribution: 'Terrain: AWS Terrain Tiles / 国土地理院',
  });
  map.setTerrain({ source: 'terrain', exaggeration: 1.9 });

  map.addSource('hillshade', {
    type: 'raster-dem',
    tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
    encoding: 'terrarium',
    tileSize: 256,
    maxzoom: 14,
  });
  map.addLayer({
    id: 'hillshade',
    type: 'hillshade',
    source: 'hillshade',
    paint: {
      'hillshade-shadow-color': '#000000',
      'hillshade-highlight-color': '#3a4258',
      'hillshade-exaggeration': 0.45,
    },
  });

  // ---- routes ----
  for (const r of ROUTES) {
    map.addSource('rt-' + r.ref, {
      type: 'geojson',
      data: { type: 'Feature', properties: { ref: r.ref }, geometry: { type: 'LineString', coordinates: r.path } },
    });
    map.addLayer({
      id: 'glow-' + r.ref, type: 'line', source: 'rt-' + r.ref,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': r.color, 'line-width': 9, 'line-opacity': 0.22, 'line-blur': 4 },
    });
    map.addLayer({
      id: 'line-' + r.ref, type: 'line', source: 'rt-' + r.ref,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': r.color, 'line-width': 2.6, 'line-opacity': 0.95 },
    });
    map.on('click', 'line-' + r.ref, () => selectRoute(r.ref, true));
    map.on('mouseenter', 'line-' + r.ref, () => (map.getCanvas().style.cursor = 'pointer'));
    map.on('mouseleave', 'line-' + r.ref, () => (map.getCanvas().style.cursor = ''));
  }

  // ---- stops (dots + labels) ----
  const seen = new Set();
  const stopFeatures = [];
  for (const r of ROUTES) {
    for (const s of r.stops) {
      const key = s.name + '@' + s.lon.toFixed(4) + ',' + s.lat.toFixed(4);
      if (seen.has(key)) continue;
      seen.add(key);
      stopFeatures.push({
        type: 'Feature',
        properties: { name: s.name, refs: r.ref },
        geometry: { type: 'Point', coordinates: [s.lon, s.lat] },
      });
    }
  }
  map.addSource('stops', { type: 'geojson', data: { type: 'FeatureCollection', features: stopFeatures } });
  map.addLayer({
    id: 'stop-dots', type: 'circle', source: 'stops',
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 1.6, 14, 3.4],
      'circle-color': '#ffffff',
      'circle-stroke-color': '#10131b',
      'circle-stroke-width': 1,
    },
  });
  map.addLayer({
    id: 'stop-labels', type: 'symbol', source: 'stops',
    layout: {
      'text-field': ['get', 'name'],
      'text-font': ['Noto Sans Regular'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 11, 9, 14, 12],
      'text-offset': [0, 1.1],
      'text-anchor': 'top',
      'text-allow-overlap': false,
    },
    paint: {
      'text-color': '#dbe0ec',
      'text-halo-color': '#0b0e13',
      'text-halo-width': 1.4,
    },
  });

  // ---- 旭ケ丘駅 marker ----
  map.addSource('origin', {
    type: 'geojson',
    data: { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: ASAHIGAOKA } },
  });
  map.addLayer({
    id: 'origin-dot', type: 'circle', source: 'origin',
    paint: { 'circle-radius': 7, 'circle-color': '#ffffff', 'circle-stroke-color': '#c62828', 'circle-stroke-width': 3.5 },
  });
  map.addLayer({
    id: 'origin-label', type: 'symbol', source: 'origin',
    layout: {
      'text-field': '旭ケ丘駅',
      'text-font': ['Noto Sans Regular'],
      'text-size': 15,
      'text-offset': [0, -1.4],
      'text-anchor': 'bottom',
      'text-allow-overlap': true,
    },
    paint: { 'text-color': '#ffffff', 'text-halo-color': '#c62828', 'text-halo-width': 1.6 },
  });

  // ---- 走行モード用バス点 / 断面図カーソル ----
  map.addSource('buses', { type: 'geojson', data: emptyFC() });
  map.addLayer({
    id: 'buses', type: 'circle', source: 'buses',
    paint: {
      'circle-radius': 5.5,
      'circle-color': ['get', 'color'],
      'circle-stroke-color': '#ffffff',
      'circle-stroke-width': 2,
    },
  });
  map.addSource('cursor', { type: 'geojson', data: emptyFC() });
  map.addLayer({
    id: 'cursor', type: 'circle', source: 'cursor',
    paint: {
      'circle-radius': 8,
      'circle-color': '#ffffff',
      'circle-opacity': 0.9,
      'circle-stroke-color': '#c62828',
      'circle-stroke-width': 3,
    },
  });

  buildBadges();
});

function emptyFC() { return { type: 'FeatureCollection', features: [] }; }
function getRoute(ref) { return ROUTES.find(r => r.ref === ref); }

/* ================= badges ================= */
function buildBadges() {
  const wrap = document.getElementById('badges');
  for (const r of ROUTES) {
    const b = document.createElement('button');
    b.className = 'badge on';
    b.style.setProperty('--c', r.color);
    b.textContent = r.ref;
    b.title = r.ref + ' ' + r.label + '(' + r.stops.length + '停留所・' + (r.dist / 1000).toFixed(1) + 'km)';
    b.dataset.ref = r.ref;
    b.addEventListener('click', () => onBadgeClick(r.ref));
    wrap.appendChild(b);
  }
}

function onBadgeClick(ref) {
  const profileOpen = !document.getElementById('profile-panel').classList.contains('hidden');
  if (profileOpen) { selectRoute(ref, false); return; }
  // 表示/非表示トグル
  if (state.visible.has(ref)) state.visible.delete(ref); else state.visible.add(ref);
  applyVisibility();
}

function applyVisibility() {
  for (const r of ROUTES) {
    const on = state.visible.has(r.ref);
    const v = on ? 'visible' : 'none';
    map.setLayoutProperty('glow-' + r.ref, 'visibility', v);
    map.setLayoutProperty('line-' + r.ref, 'visibility', v);
    const el = document.querySelector('.badge[data-ref="' + r.ref + '"]');
    el.classList.toggle('on', on);
    el.classList.toggle('off', !on);
  }
}

/* ================= 断面図 ================= */
const panel = document.getElementById('profile-panel');

function selectRoute(ref, openPanel) {
  state.selected = ref;
  if (openPanel) {
    panel.classList.remove('hidden');
    document.getElementById('btn-profile').classList.add('active');
  }
  document.querySelectorAll('.badge').forEach(el =>
    el.classList.toggle('selected', el.dataset.ref === ref));
  drawProfile(getRoute(ref));
  // 強調表示
  for (const r of ROUTES) {
    map.setPaintProperty('line-' + r.ref, 'line-opacity', r.ref === ref ? 1 : 0.25);
    map.setPaintProperty('glow-' + r.ref, 'line-opacity', r.ref === ref ? 0.35 : 0.06);
    map.setPaintProperty('line-' + r.ref, 'line-width', r.ref === ref ? 4 : 2.2);
  }
}

function clearSelection() {
  state.selected = null;
  document.querySelectorAll('.badge').forEach(el => el.classList.remove('selected'));
  for (const r of ROUTES) {
    map.setPaintProperty('line-' + r.ref, 'line-opacity', 0.95);
    map.setPaintProperty('glow-' + r.ref, 'line-opacity', 0.22);
    map.setPaintProperty('line-' + r.ref, 'line-width', 2.6);
  }
  map.getSource('cursor').setData(emptyFC());
}

function drawProfile(r) {
  document.getElementById('profile-title').textContent =
    '断面図: ' + r.ref + ' ' + r.label + ' (' + (r.dist / 1000).toFixed(1) + 'km)';

  const W = 820, H = 190, ML = 44, MR = 14, MT = 12, MB = 34;
  const iw = W - ML - MR, ih = H - MT - MB;
  const total = r.cum[r.cum.length - 1];
  const elevs = r.elev.map(e => e == null ? 0 : e);
  const emin = Math.floor(Math.min(...elevs) / 10) * 10;
  const emax = Math.ceil((Math.max(...elevs) + 5) / 10) * 10;
  const x = d => ML + d / total * iw;
  const y = e => MT + (1 - (e - emin) / (emax - emin)) * ih;

  let grid = '';
  for (let e = emin; e <= emax; e += 10) {
    grid += `<line x1="${ML}" y1="${y(e)}" x2="${W - MR}" y2="${y(e)}" stroke="#262b3a" stroke-width="1"/>`;
    grid += `<text x="${ML - 6}" y="${y(e) + 3.5}" fill="#7d8598" font-size="9" text-anchor="end">${e}m</text>`;
  }
  for (let d = 0; d <= total; d += 1000) {
    grid += `<line x1="${x(d)}" y1="${MT}" x2="${x(d)}" y2="${MT + ih}" stroke="#1c212e" stroke-width="1"/>`;
    grid += `<text x="${x(d)}" y="${H - MB + 12}" fill="#7d8598" font-size="9" text-anchor="middle">${d / 1000}km</text>`;
  }

  let line = '', area = `M ${x(0)} ${y(elevs[0])}`;
  for (let i = 0; i < r.cum.length; i++) {
    const px = x(r.cum[i]), py = y(elevs[i]);
    line += (i ? ' L ' : 'M ') + px.toFixed(1) + ' ' + py.toFixed(1);
    if (i) area += ` L ${px.toFixed(1)} ${py.toFixed(1)}`;
  }
  area += ` L ${x(total)} ${MT + ih} L ${x(0)} ${MT + ih} Z`;

  let stops = '';
  r.stopIdx.forEach((idx, i) => {
    const s = r.stops[i];
    const px = x(r.cum[idx]), py = y(elevs[idx]);
    stops += `<circle cx="${px}" cy="${py}" r="3" fill="#fff" stroke="${r.color}" stroke-width="2"/>`;
    const showName = r.stops.length <= 20 || i % 2 === 0 || i === r.stops.length - 1;
    if (showName) {
      stops += `<text x="${px}" y="${py - 7}" fill="#c3c9d6" font-size="8.5" text-anchor="start" transform="rotate(-42 ${px} ${py - 7})">${escapeXml(s.name)}</text>`;
    }
  });

  const svg = `
  <svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" id="profile-svg">
    <defs>
      <linearGradient id="pg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${r.color}" stop-opacity="0.45"/>
        <stop offset="1" stop-color="${r.color}" stop-opacity="0.03"/>
      </linearGradient>
    </defs>
    ${grid}
    <path d="${area}" fill="url(#pg)"/>
    <path d="${line}" fill="none" stroke="${r.color}" stroke-width="2.2" stroke-linejoin="round"/>
    ${stops}
    <line id="pf-cursor" x1="-10" y1="${MT}" x2="-10" y2="${MT + ih}" stroke="#ffffff" stroke-width="1" stroke-dasharray="3 3"/>
    <text id="pf-readout" x="${W - MR}" y="${MT + 12}" fill="#e8eaf0" font-size="11" text-anchor="end"></text>
  </svg>`;
  const wrap = document.getElementById('profile-svg-wrap');
  wrap.innerHTML = svg;

  // ホバーで地図上に位置表示
  const svgEl = document.getElementById('profile-svg');
  svgEl.addEventListener('mousemove', ev => {
    const rect = svgEl.getBoundingClientRect();
    const relX = (ev.clientX - rect.left) / rect.width * W;
    const d = Math.min(Math.max((relX - ML) / iw, 0), 1) * total;
    let lo = 0, hi = r.cum.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; (r.cum[m] < d) ? lo = m + 1 : hi = m; }
    const i = lo;
    document.getElementById('pf-cursor').setAttribute('x1', x(r.cum[i]));
    document.getElementById('pf-cursor').setAttribute('x2', x(r.cum[i]));
    document.getElementById('pf-readout').textContent =
      (r.cum[i] / 1000).toFixed(1) + 'km / 標高' + (r.elev[i] == null ? '–' : r.elev[i].toFixed(0)) + 'm';
    map.getSource('cursor').setData({
      type: 'Feature', properties: {},
      geometry: { type: 'Point', coordinates: r.path[i] },
    });
  });
  svgEl.addEventListener('mouseleave', () => {
    map.getSource('cursor').setData(emptyFC());
  });
}

function escapeXml(s) {
  return s.replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));
}

/* ================= 走行モード ================= */
let animId = null;
const SPEED = 160; // m/frame相当(見栄え優先の高速再生)

function toggleRun() {
  state.running = !state.running;
  document.getElementById('btn-run').classList.toggle('active', state.running);
  if (state.running) {
    const pos = {};
    for (const r of ROUTES) pos[r.ref] = Math.random() * r.cum[r.cum.length - 1];
    let last = performance.now();
    const step = now => {
      const dt = Math.min((now - last) / 1000, 0.1); last = now;
      const feats = [];
      for (const r of ROUTES) {
        if (!state.visible.has(r.ref)) continue;
        const total = r.cum[r.cum.length - 1];
        pos[r.ref] = (pos[r.ref] + SPEED * dt * 60) % total;
        const d = pos[r.ref];
        let lo = 0, hi = r.cum.length - 1;
        while (lo < hi) { const m = (lo + hi) >> 1; (r.cum[m] < d) ? lo = m + 1 : hi = m; }
        const i = Math.max(1, lo);
        const t = (d - r.cum[i - 1]) / Math.max(r.cum[i] - r.cum[i - 1], 1);
        const p = [
          r.path[i - 1][0] + (r.path[i][0] - r.path[i - 1][0]) * t,
          r.path[i - 1][1] + (r.path[i][1] - r.path[i - 1][1]) * t,
        ];
        feats.push({ type: 'Feature', properties: { color: r.color }, geometry: { type: 'Point', coordinates: p } });
      }
      map.getSource('buses').setData({ type: 'FeatureCollection', features: feats });
      if (state.running) animId = requestAnimationFrame(step);
    };
    animId = requestAnimationFrame(step);
  } else {
    if (animId) cancelAnimationFrame(animId);
    map.getSource('buses').setData(emptyFC());
  }
}

/* ================= UI wiring ================= */
document.getElementById('btn-run').addEventListener('click', toggleRun);

document.getElementById('btn-profile').addEventListener('click', () => {
  const open = panel.classList.contains('hidden');
  if (open) {
    panel.classList.remove('hidden');
    document.getElementById('btn-profile').classList.add('active');
    selectRoute(state.selected || 'S120', false);
  } else {
    closeProfile();
  }
});
document.getElementById('profile-close').addEventListener('click', closeProfile);
function closeProfile() {
  panel.classList.add('hidden');
  document.getElementById('btn-profile').classList.remove('active');
  clearSelection();
}

document.getElementById('btn-labels').addEventListener('click', () => {
  state.labels = !state.labels;
  document.getElementById('btn-labels').classList.toggle('active', state.labels);
  map.setLayoutProperty('stop-labels', 'visibility', state.labels ? 'visible' : 'none');
});

document.getElementById('btn-info').addEventListener('click', () =>
  document.getElementById('info-modal').classList.remove('hidden'));
document.getElementById('info-close').addEventListener('click', () =>
  document.getElementById('info-modal').classList.add('hidden'));
document.getElementById('info-modal').addEventListener('click', ev => {
  if (ev.target.id === 'info-modal') ev.target.classList.add('hidden');
});

document.getElementById('btn-3d').addEventListener('click', () => {
  state.is3d = !state.is3d;
  document.getElementById('btn-3d').classList.toggle('active', state.is3d);
  if (state.is3d) {
    map.setTerrain({ source: 'terrain', exaggeration: 1.9 });
    map.easeTo({ pitch: 52, duration: 700 });
  } else {
    map.setTerrain(null);
    map.easeTo({ pitch: 0, duration: 700 });
  }
});

document.getElementById('btn-north').addEventListener('click', () =>
  map.easeTo({ bearing: 0, duration: 600 }));

document.getElementById('btn-home').addEventListener('click', () =>
  map.easeTo({ center: ASAHIGAOKA, zoom: 12.4, pitch: state.is3d ? 52 : 0, bearing: -12, duration: 900 }));
