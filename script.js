/* ===================== LIVE OCEAN BACKGROUND (canvas 2D, capped fps, cheap) ===================== */
/*
 * Deliberately simple: no blur filters, no WebGL, no per-pixel shaders —
 * just a few layered sine-wave paths redrawn at a capped ~24fps, paused
 * entirely when the tab is hidden. This is what makes it "live and moving"
 * without the cost that caused lag before.
 */
function initOceanBackground() {
  const canvas = document.getElementById('ocean-bg');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let w, h, dpr;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  const layers = [
    { color: 'rgba(174,227,245,0.35)', amp: 26, freq: 0.006, speed: 0.35, yBase: 0.62 },
    { color: 'rgba(168,230,207,0.35)', amp: 34, freq: 0.008, speed: 0.5,  yBase: 0.74 },
    { color: 'rgba(201,182,245,0.3)',  amp: 20, freq: 0.005, speed: 0.25, yBase: 0.86 },
  ];

  function drawWave(layer, t) {
    ctx.beginPath();
    ctx.moveTo(0, h);
    const step = 12;
    for (let x = 0; x <= w + step; x += step) {
      const y = h * layer.yBase + Math.sin(x * layer.freq + t * layer.speed) * layer.amp;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = layer.color;
    ctx.fill();
  }

  let rafId = null;
  let visible = true;
  const FRAME_INTERVAL = 1000 / 24; // capped ~24fps — plenty smooth, far cheaper than 60fps
  let lastFrame = 0;

  function frame(now) {
    rafId = requestAnimationFrame(frame);
    if (!visible || now - lastFrame < FRAME_INTERVAL) return;
    lastFrame = now;
    ctx.clearRect(0, 0, w, h);
    const t = now / 1000;
    layers.forEach((layer) => drawWave(layer, t));
  }
  rafId = requestAnimationFrame(frame);

  document.addEventListener('visibilitychange', () => { visible = !document.hidden; });

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) {
    cancelAnimationFrame(rafId);
    layers.forEach((layer) => drawWave(layer, 0)); // one static frame
  }
}
initOceanBackground();

/* ===================== SCROLL REVEAL ===================== */
function initScrollReveal() {
  const els = document.querySelectorAll('.reveal');
  if (!els.length) return;
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add('in-view'); observer.unobserve(entry.target); }
    });
  }, { threshold: 0.12 });
  els.forEach((el) => observer.observe(el));
}
initScrollReveal();

/* ===================== COUNT-UP STATS ===================== */
function initCountUp() {
  const els = document.querySelectorAll('.count-up');
  if (!els.length) return;
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      observer.unobserve(el);
      const target = parseInt(el.dataset.count, 10) || 0;
      const pad = parseInt(el.dataset.pad, 10) || 0;
      const duration = 1200;
      const start = performance.now();
      function tick(now) {
        const progress = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        const value = Math.round(target * eased);
        el.textContent = pad ? String(value).padStart(pad, '0') : String(value);
        if (progress < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }, { threshold: 0.4 });
  els.forEach((el) => observer.observe(el));
}
initCountUp();

/* ===================== DATA: HOTSPOTS, SEVERITY ===================== */

const HOTSPOTS = [
  { name: 'Mumbai',        lat: 19.076,  lon: 72.8777,  keywords: ['mumbai', 'maharashtra'] },
  { name: 'Porbandar',     lat: 21.6417, lon: 69.6293,  keywords: ['porbandar', 'gujarat'] },
  { name: 'Panaji',        lat: 15.4909, lon: 73.8278,  keywords: ['panaji', 'goa'] },
  { name: 'Kochi',         lat: 9.9312,  lon: 76.2673,  keywords: ['kochi', 'kerala', 'keralam'] },
  { name: 'Chennai',       lat: 13.0827, lon: 80.2707,  keywords: ['chennai', 'tamil nadu'] },
  { name: 'Visakhapatnam', lat: 17.6868, lon: 83.2185,  keywords: ['visakhapatnam', 'vizag', 'andhra pradesh'] },
  { name: 'Puri',          lat: 19.8135, lon: 85.8312,  keywords: ['puri', 'odisha'] },
  { name: 'Port Blair',    lat: 11.6234, lon: 92.7265,  keywords: ['port blair', 'andaman'] },
];

const MAJOR_TERMS = ['tsunami', 'cyclone', 'severe cyclonic storm'];
const MINOR_TERMS = ['high wave', 'high waves', 'storm surge', 'coastal flooding', 'swell surge', 'rip current'];

function severityForText(text) {
  const lower = (text || '').toLowerCase();
  if (MAJOR_TERMS.some((t) => lower.includes(t))) return 'major';
  if (MINOR_TERMS.some((t) => lower.includes(t))) return 'minor';
  return 'minor';
}

function fmtCoords(lat, lon) {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}°${latDir}, ${Math.abs(lon).toFixed(2)}°${lonDir}`;
}

let latestNewsItems = [];

function matchesForSpot(spot) {
  const lower = (s) => (s || '').toLowerCase();
  return latestNewsItems.filter((item) => spot.keywords.some((k) => lower(item.title).includes(k)));
}
function severityForSpot(spot) {
  const matches = matchesForSpot(spot);
  if (matches.length === 0) return 'quiet';
  if (matches.some((m) => severityForText(m.title) === 'major')) return 'major';
  return 'minor';
}
function findRelevantHeadline(spot) {
  const matches = matchesForSpot(spot);
  return matches.length > 0 ? matches[0] : null;
}

const SEVERITY_LABEL = { major: 'MAJOR', minor: 'WARNING', quiet: 'MONITORING' };

function renderTooltip(spot) {
  const tooltip = document.getElementById('globe-tooltip');
  if (!tooltip) return;
  const match = findRelevantHeadline(spot);
  const severity = severityForSpot(spot);
  const coords = fmtCoords(spot.lat, spot.lon);
  tooltip.innerHTML = `
    <span class="tooltip-city">${spot.name}</span>
    <span class="tooltip-coords">${coords}</span>
    <span class="tooltip-severity ${severity}">${SEVERITY_LABEL[severity]}</span>
    ${match
      ? `<span class="tooltip-headline">${match.title}</span><span class="tooltip-meta">${match.source || ''}</span>`
      : `<span class="tooltip-headline tooltip-quiet">No active hazard chatter right now — monitoring.</span>`}`;
}

/* ===================== LIVE SATELLITE MAP (Leaflet) ===================== */

let markerRefs = [];

function iconForSeverity(severity) {
  return window.L.divIcon({ className: '', html: `<span class="hazard-marker ${severity}"></span>`, iconSize: [16, 16], iconAnchor: [8, 8] });
}
function updateMarkerSeverityColors() {
  markerRefs.forEach(({ leafletMarker, spot }) => leafletMarker.setIcon(iconForSeverity(severityForSpot(spot))));
}

function initMap() {
  const container = document.getElementById('hazard-map');
  if (!container || !window.L) return;
  const L = window.L;
  const INDIA_BOUNDS = L.latLngBounds([6, 66], [24, 95]);

  const map = L.map(container, {
    center: [15, 80], zoom: 5, minZoom: 4, maxZoom: 9,
    maxBounds: INDIA_BOUNDS.pad(0.3), maxBoundsViscosity: 1.0,
    zoomControl: true, attributionControl: true, scrollWheelZoom: true,
  });

  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 9, attribution: 'Imagery © Esri, Maxar, Earthstar Geographics',
  }).addTo(map);
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 9, opacity: 0.9,
  }).addTo(map);

  map.fitBounds(INDIA_BOUNDS);
  const tooltip = document.getElementById('globe-tooltip');

  markerRefs = HOTSPOTS.map((spot) => {
    const marker = L.marker([spot.lat, spot.lon], { icon: iconForSeverity('quiet') }).addTo(map);
    marker.on('mouseover', () => { if (tooltip) { tooltip.hidden = false; renderTooltip(spot); } });
    marker.on('mousemove', (e) => {
      if (tooltip && e.originalEvent) {
        tooltip.style.left = `${e.originalEvent.clientX + 16}px`;
        tooltip.style.top = `${e.originalEvent.clientY + 16}px`;
      }
    });
    marker.on('mouseout', () => { if (tooltip) tooltip.hidden = true; });
    marker.on('click', (e) => {
      if (!tooltip) return;
      renderTooltip(spot);
      const point = map.latLngToContainerPoint(e.latlng);
      const rect = container.getBoundingClientRect();
      tooltip.style.left = `${rect.left + point.x + 16}px`;
      tooltip.style.top = `${rect.top + point.y + 16}px`;
      tooltip.hidden = false;
    });
    return { leafletMarker: marker, spot };
  });

  setTimeout(() => map.invalidateSize(), 250);
  window.addEventListener('resize', () => map.invalidateSize());
}
initMap();

/* ===================== LIVE CLOCK ===================== */
function tickClock() {
  const el = document.getElementById('signal-clock');
  if (!el) return;
  const ist = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  el.textContent = `${String(ist.getHours()).padStart(2,'0')}:${String(ist.getMinutes()).padStart(2,'0')}:${String(ist.getSeconds()).padStart(2,'0')} IST`;
}
setInterval(tickClock, 1000);
tickClock();

/* ===================== LIVE SIGNAL FEED + TICKER (Google News + Reddit) ===================== */

const REFRESH_MS = 5 * 60 * 1000;
let isSearchMode = false;

function timeAgo(dateStr) {
  const then = new Date(dateStr).getTime();
  if (Number.isNaN(then)) return '';
  const diffMin = Math.max(1, Math.round((Date.now() - then) / 60000));
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.round(diffHr / 24)}d ago`;
}

async function fetchJson(url) {
  try { const res = await fetch(url); return res.ok ? await res.json() : { items: [] }; }
  catch (_) { return { items: [] }; }
}
async function fetchCombined(region) {
  const qs = region ? `?region=${encodeURIComponent(region)}` : '';
  const [newsRes, redditRes] = await Promise.all([fetchJson(`/api/news${qs}`), fetchJson(`/api/reddit${qs}`)]);
  return [...(newsRes.items || []), ...(redditRes.items || [])].sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));
}

function renderFeedItems(items) {
  const feedEl = document.getElementById('signal-feed');
  if (!feedEl) return;
  if (items.length === 0) { feedEl.innerHTML = `<div class="signal-empty">No coastal hazard chatter found. All quiet.</div>`; return; }
  feedEl.innerHTML = items.slice(0, 30).map((item) => {
    const spot = HOTSPOTS.find((h) => h.keywords.some((k) => item.title.toLowerCase().includes(k)));
    const severity = severityForText(item.title);
    const coordsLine = spot ? `${spot.name} · ${fmtCoords(spot.lat, spot.lon)}` : 'Region not matched';
    const dotColor = spot ? severity : 'quiet';
    return `
      <a class="signal-item" href="${item.link}" target="_blank" rel="noopener noreferrer">
        <span class="signal-time">${timeAgo(item.pubDate)}</span>
        <span class="signal-body">
          <span class="signal-headline"><span class="dot legend-dot ${dotColor}" style="margin-right:6px;"></span>${item.title}</span>
          <span class="signal-coords">${coordsLine}</span>
        </span>
        <span class="signal-source">${item.source || ''}</span>
      </a>`;
  }).join('');
}

function renderTicker(items) {
  const track = document.getElementById('ticker-track');
  if (!track) return;
  const top = items.slice(0, 10);
  if (top.length === 0) { track.innerHTML = `<span class="ticker-item">📡 All quiet on the coast right now.</span>`; return; }
  const emojiFor = (title) => (severityForText(title) === 'major' ? '🔴' : '🟠');
  const html = top.map((item) => `<span class="ticker-item">${emojiFor(item.title)} ${item.title}</span>`).join('');
  track.innerHTML = html + html; // duplicate for seamless loop
}

function updateAlertBanner() {
  const banner = document.getElementById('alert-banner');
  const msg = document.getElementById('alert-banner-message');
  if (!banner || !msg) return;
  const majorSpot = HOTSPOTS.find((spot) => severityForSpot(spot) === 'major');
  if (majorSpot && !banner.dataset.dismissed) {
    const headline = findRelevantHeadline(majorSpot);
    msg.textContent = `${majorSpot.name} (${fmtCoords(majorSpot.lat, majorSpot.lon)}) — ${headline ? headline.title : 'active major hazard signal'}`;
    banner.hidden = false;
  } else if (!majorSpot) {
    banner.hidden = true;
    banner.dataset.dismissed = '';
  }
}

async function loadSignalFeed() {
  const feedEl = document.getElementById('signal-feed');
  if (!feedEl || isSearchMode) return;
  try {
    const items = await fetchCombined(null);
    latestNewsItems = items;
    renderFeedItems(items);
    renderTicker(items);
    updateMarkerSeverityColors();
    updateAlertBanner();
  } catch (err) {
    feedEl.innerHTML = `<div class="signal-empty">Live feed unavailable right now. This panel reads from /api/news + /api/reddit once deployed.</div>`;
  }
}

async function performSearch(region) {
  const feedEl = document.getElementById('signal-feed');
  const statusEl = document.getElementById('signal-status');
  const clearBtn = document.getElementById('signal-clear');
  if (!feedEl) return;
  isSearchMode = true;
  feedEl.innerHTML = `<div class="signal-loading">Searching "${region}"…</div>`;
  if (statusEl) { statusEl.classList.add('is-search'); statusEl.innerHTML = `<span class="dot dot-live"></span> "${region}"`; }
  if (clearBtn) clearBtn.hidden = false;
  renderFeedItems(await fetchCombined(region));
}
function exitSearchMode() {
  const statusEl = document.getElementById('signal-status');
  const clearBtn = document.getElementById('signal-clear');
  isSearchMode = false;
  if (statusEl) { statusEl.classList.remove('is-search'); statusEl.innerHTML = `<span class="dot dot-live"></span> LIVE`; }
  if (clearBtn) clearBtn.hidden = true;
  loadSignalFeed();
}
loadSignalFeed();
setInterval(loadSignalFeed, REFRESH_MS);

/* ===================== LIVE SEISMIC FEED (USGS, real, no key, CORS-enabled) ===================== */

const USGS_URL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson';

function tickQuakeClock() {
  const el = document.getElementById('quake-clock');
  if (!el) return;
  const ist = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  el.textContent = `${String(ist.getHours()).padStart(2,'0')}:${String(ist.getMinutes()).padStart(2,'0')}:${String(ist.getSeconds()).padStart(2,'0')} IST`;
}
setInterval(tickQuakeClock, 1000);
tickQuakeClock();

function quakeTimeAgo(ms) {
  const diffMin = Math.max(1, Math.round((Date.now() - ms) / 60000));
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.round(diffHr / 24)}d ago`;
}

async function loadQuakeFeed() {
  const feedEl = document.getElementById('quake-feed');
  if (!feedEl) return;
  try {
    const res = await fetch(USGS_URL);
    if (!res.ok) throw new Error(`USGS responded ${res.status}`);
    const data = await res.json();
    const quakes = (data.features || [])
      .sort((a, b) => b.properties.mag - a.properties.mag)
      .slice(0, 20);

    if (quakes.length === 0) {
      feedEl.innerHTML = `<div class="signal-empty">No magnitude 4.5+ quakes in the last 24 hours.</div>`;
      return;
    }

    feedEl.innerHTML = quakes.map((q) => {
      const mag = q.properties.mag;
      const severity = mag >= 6.5 ? 'major' : mag >= 5.5 ? 'minor' : 'quiet';
      return `
        <a class="signal-item" href="${q.properties.url}" target="_blank" rel="noopener noreferrer">
          <span class="signal-time">${quakeTimeAgo(q.properties.time)}</span>
          <span class="signal-body">
            <span class="signal-headline"><span class="dot legend-dot ${severity}" style="margin-right:6px;"></span>M${mag.toFixed(1)} — ${q.properties.place}</span>
            <span class="signal-coords">Depth ${q.geometry.coordinates[2]?.toFixed(0) ?? '—'} km</span>
          </span>
          <span class="signal-source">USGS</span>
        </a>`;
    }).join('');
  } catch (err) {
    feedEl.innerHTML = `<div class="signal-empty">Live seismic feed unavailable right now.</div>`;
  }
}
loadQuakeFeed();
setInterval(loadQuakeFeed, REFRESH_MS);
const searchToggle = document.getElementById('search-toggle');
const searchBar = document.getElementById('search-bar');
const searchInput = document.getElementById('search-input');
const searchSubmit = document.getElementById('search-submit');
const searchClose = document.getElementById('search-close');
const signalClear = document.getElementById('signal-clear');

function openSearchBar() { searchBar.classList.add('open'); setTimeout(() => searchInput.focus(), 200); }
function closeSearchBar() { searchBar.classList.remove('open'); }
if (searchToggle) searchToggle.addEventListener('click', () => searchBar.classList.contains('open') ? closeSearchBar() : openSearchBar());
if (searchClose) searchClose.addEventListener('click', closeSearchBar);
if (searchSubmit) searchSubmit.addEventListener('click', () => {
  const term = (searchInput.value || '').trim();
  if (!term) return;
  performSearch(term); closeSearchBar();
  document.getElementById('tea').scrollIntoView({ behavior: 'smooth' });
});
if (searchInput) searchInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') searchSubmit.click(); if (e.key === 'Escape') closeSearchBar(); });
if (signalClear) signalClear.addEventListener('click', exitSearchMode);

/* ===================== ALERT BANNER DISMISS ===================== */
const alertBannerClose = document.getElementById('alert-banner-close');
if (alertBannerClose) alertBannerClose.addEventListener('click', () => {
  const banner = document.getElementById('alert-banner');
  banner.hidden = true; banner.dataset.dismissed = 'true';
});

/* ===================== ALERT SIGNUP FORM ===================== */
const alertForm = document.getElementById('alert-form');
if (alertForm) alertForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const contact = document.getElementById('alert-contact').value.trim();
  const region = document.getElementById('alert-region').value.trim();
  const statusEl = document.getElementById('alert-form-status');
  statusEl.textContent = 'Sending…';
  try {
    const res = await fetch('/api/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contact, region }) });
    const data = await res.json();
    statusEl.textContent = data.ok ? `✓ Signed up${region ? ` for ${region}` : ''}.` : `✗ ${data.error || 'Something went wrong'}`;
    if (data.ok) alertForm.reset();
  } catch (_) { statusEl.textContent = '✗ Could not reach the signup endpoint.'; }
});
