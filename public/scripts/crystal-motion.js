import { renderSquad } from './live.js';
import { observeMotionPlayerCards, renderMotionPlayerCard } from './motion-player-card.js';
const manager = document.getElementById('motion-manager');
const deck = document.getElementById('motion-deck');
const status = document.getElementById('motion-player-status');
const pitch = document.getElementById('motion-pitch');
const pitchToggle = document.getElementById('motion-pitch-toggle');
const prev = document.getElementById('motion-prev');
const next = document.getElementById('motion-next');
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
let rows = [];
let lastDetail = {};
let stopDeckMotion = () => {};
function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text != null) el.textContent = String(text);
  return el;
}
function controls() {
  prev.disabled = deck.scrollLeft <= 2 || !deck.children.length;
  next.disabled = deck.scrollLeft + deck.clientWidth >= deck.scrollWidth - 2 || !deck.children.length;
}
function draw() {
  const team = rows.find(row => String(row.entry) === manager.value);
  const squad = Array.isArray(team?.squad) ? team.squad : [];
  const oldScroll = deck.scrollLeft;
  stopDeckMotion();
  deck.innerHTML = squad.map(player => renderMotionPlayerCard(player, team)).join('');
  stopDeckMotion = observeMotionPlayerCards(deck);
  deck.scrollLeft = oldScroll;
  pitchToggle.disabled = !squad.length;
  pitch.innerHTML = squad.length ? renderSquad(team, 'motion-selected-squad') : '';
  if (!squad.length) {
    pitch.hidden = true;
    pitchToggle.setAttribute('aria-expanded', 'false');
    pitchToggle.textContent = 'Show tactical pitch';
  }
  const stale = lastDetail.stale || lastDetail.freshness === 'stale' || team?.managerFreshness === 'stale';
  const partial = lastDetail.degraded || lastDetail.freshness === 'degraded' || team?.managerFreshness === 'degraded';
  status.textContent = lastDetail.unavailable ? 'Standings unavailable.' : squad.length ? [squad.length + ' players', stale ? 'Last known data' : partial || squad.some(player => player.points == null) ? 'Partial data' : squad.some(player => player.projectedIn || player.projectedOut || player.captaincyProjected) ? 'Projected contributions' : 'Reported scores', 'Multipliers shown separately'].join(' · ') : 'Squad scores not yet available.';
  window.requestAnimationFrame(controls);
}
window.addEventListener('crystal:standings', event => {
  lastDetail = event.detail || {};
  rows = Array.isArray(lastDetail.rows) ? lastDetail.rows : [];
  const selected = manager.value;
  manager.replaceChildren(...rows.map(row => {
    const option = node('option', '', row.playerName || row.teamName || 'Manager');
    option.value = String(row.entry);
    return option;
  }));
  manager.disabled = !rows.length;
  if (rows.some(row => String(row.entry) === selected)) manager.value = selected;
  draw();
  for (const [panel, note] of [['live-compare','motion-compare-status'],['live-ownership','motion-insights-status']]) {
    const target = document.getElementById(panel);
    const message = document.getElementById(note);
    message.hidden = !target.hidden;
    message.textContent = lastDetail.unavailable ? 'League data unavailable.' : 'Waiting for league data.';
  }
});
manager.addEventListener('change', () => { deck.scrollLeft = 0; draw(); });
function slide(direction) {
  const cardWidth = deck.firstElementChild?.getBoundingClientRect().width || 0;
  deck.scrollBy({left:direction * (cardWidth + 12),behavior:reduce.matches ? 'auto' : 'smooth'});
}
prev.addEventListener('click', () => slide(-1));
next.addEventListener('click', () => slide(1));
deck.addEventListener('scroll', controls, {passive:true});
pitchToggle.addEventListener('click', () => {
  pitch.hidden = !pitch.hidden;
  pitchToggle.setAttribute('aria-expanded', String(!pitch.hidden));
  pitchToggle.textContent = pitch.hidden ? 'Show tactical pitch' : 'Hide tactical pitch';
});
const chapters = [...document.querySelectorAll('.motion-chapter')];
const links = [...document.querySelectorAll('.crystal-bottom-nav a, .crystal-desktop-nav a[href^="#"]')];
const progress = document.querySelector('.motion-progress');
let queued = false;
let maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

function setActiveChapter(id) {
  links.forEach(link => {
    if (link.hash === '#' + id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}

function updateScrollBounds() {
  maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
}

function updateProgress() {
  progress.style.transform = 'scaleX(' + (maxScroll > 0 ? Math.max(0, Math.min(1, window.scrollY / maxScroll)) : 0) + ')';
  queued = false;
}

function schedule() { if (!queued) { queued = true; window.requestAnimationFrame(updateProgress); } }
window.addEventListener('scroll', schedule, { passive: true });
window.addEventListener('resize', () => { updateScrollBounds(); schedule(); window.requestAnimationFrame(controls); });
window.addEventListener('hashchange', () => {
  const hash = window.location.hash.slice(1);
  if (chapters.some(chapter => chapter.id === hash)) setActiveChapter(hash);
  schedule();
});

if (typeof window.ResizeObserver === 'function') {
  new window.ResizeObserver(updateScrollBounds).observe(document.documentElement);
}

if ('IntersectionObserver' in window && chapters.length) {
  const visibility = new Map(chapters.map(chapter => [chapter.id, 0]));
  const chapterObserver = new IntersectionObserver(entries => {
    for (const entry of entries) visibility.set(entry.target.id, entry.intersectionRatio);
    let bestId = 'motion-home';
    let bestRatio = -1;
    for (const [id, ratio] of visibility) {
      if (ratio > bestRatio) { bestRatio = ratio; bestId = id; }
    }
    if (bestRatio > 0) setActiveChapter(bestId);
  }, { threshold: [0, 0.25, 0.5, 0.75, 1] });
  chapters.forEach(chapter => chapterObserver.observe(chapter));
} else {
  setActiveChapter('motion-home');
}

if ('IntersectionObserver' in window && !reduce.matches) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      entry.target.classList.add('motion-reveal');
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.1 });
  document.querySelectorAll('.motion-heading').forEach(heading => observer.observe(heading));
  reduce.addEventListener('change', () => {
    if (reduce.matches) {
      observer.disconnect();
      document.querySelectorAll('.motion-reveal').forEach(el => el.classList.remove('motion-reveal'));
    }
  });
}
setActiveChapter(window.location.hash.slice(1) || 'motion-home');
updateProgress();
