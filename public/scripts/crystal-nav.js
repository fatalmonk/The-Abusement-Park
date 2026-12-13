const year = document.getElementById('footer-year');
if (year) year.textContent = String(new Date().getFullYear());

const activeLinks = [...document.querySelectorAll('.crystal-desktop-nav [href^="#"]')];
const refreshLinks = () => {
  const url = new URL(window.location.href);
  const hash = url.hash;
  for (const link of activeLinks) {
    const intendedHash = new URL(link.href).hash;
    if (hash === intendedHash) link.setAttribute('aria-current', hash ? 'location' : 'page');
    else link.removeAttribute('aria-current');
  }
};

// Live FPL sections are populated asynchronously. A normal fragment-navigation
// attempt can happen while #live-compare is hidden, leaving the user at the
// top of the page. Reveal once the data source exposes the destination.
let pendingDestination;
function revealHashDestination() {
  pendingDestination?.disconnect();
  pendingDestination = null;
  const id = window.location.hash.slice(1);
  if (!['live-widget-section', 'live-ownership', 'live-compare'].includes(id)) return;
  const target = document.getElementById(id);
  const container = document.getElementById('matchday-view');
  if (!target || !container) return;
  const originalHash = window.location.hash;
  const attempt = () => {
    if (window.location.hash !== originalHash) {
      pendingDestination?.disconnect();
      return;
    }
    if (target.hidden || target.closest('[hidden]') || !target.getClientRects().length) return;
    // Respect the page's smooth-scroll and reduced-motion styles.
    requestAnimationFrame(() => {
      if (window.location.hash === originalHash) target.scrollIntoView({ block: 'start' });
    });
    pendingDestination?.disconnect();
    pendingDestination = null;
  };
  pendingDestination = new MutationObserver(attempt);
  pendingDestination.observe(container, {
    subtree: true, childList: true, attributes: true, attributeFilter: ['hidden']
  });
  // A router may expose the view in the same task as the fragment change.
  requestAnimationFrame(attempt);
}
const normalizeLegacyArchive = () => {
  const url = new URL(window.location.href);
  if (url.searchParams.get('view') !== 'archive') return;
  if (['#live-widget-section', '#live-ownership', '#live-compare', '#motion-rivalry', '#motion-insights', '#motion-players', '#motion-home'].includes(url.hash)) {
    url.searchParams.set('view', 'matchday');
    window.history.replaceState(window.history.state, '', url);
    return;
  }
  if (url.hash === '#cabinet-title') url.hash = '#chronicle';
  url.pathname = '/archive/';
  url.searchParams.delete('view');
  window.location.replace(url);
};
function refreshNavigation() {
  normalizeLegacyArchive();
  refreshLinks();
  revealHashDestination();
}
window.addEventListener('popstate', refreshNavigation);
window.addEventListener('hashchange', refreshNavigation);
window.addEventListener('load', refreshNavigation);
refreshNavigation();
