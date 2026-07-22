const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])'
].join(',');

export function getFocusableElements(root = document) {
  return [...root.querySelectorAll(FOCUSABLE_SELECTOR)].filter(element => {
    const style = globalThis.getComputedStyle?.(element);
    return !element.hidden && style?.display !== 'none' && style?.visibility !== 'hidden';
  });
}

export function normalizeError(value) {
  if (value instanceof Error) return { message: value.message || 'Unknown error', stack: value.stack || '' };
  if (typeof value === 'string') return { message: value, stack: '' };
  try { return { message: JSON.stringify(value), stack: '' }; }
  catch { return { message: 'Unknown error', stack: '' }; }
}

function ensureStyles() {
  if (document.querySelector('link[href="css/accessibility.css"]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'css/accessibility.css';
  document.head.append(link);
}

function ensureMainTarget() {
  const main = document.querySelector('main');
  if (!main) return null;
  if (!main.id) main.id = 'main-content';
  main.setAttribute('tabindex', '-1');
  return main;
}

function ensureSkipLink() {
  if (document.querySelector('.skip-link')) return;
  const main = ensureMainTarget();
  if (!main) return;
  const link = document.createElement('a');
  link.className = 'skip-link';
  link.href = `#${main.id}`;
  link.textContent = '본문으로 바로가기';
  document.body.prepend(link);
}

function ensureLiveRegion() {
  let region = document.getElementById('alpLiveRegion');
  if (region) return region;
  region = document.createElement('div');
  region.id = 'alpLiveRegion';
  region.className = 'visually-hidden';
  region.setAttribute('aria-live', 'polite');
  region.setAttribute('aria-atomic', 'true');
  document.body.append(region);
  return region;
}

export function announce(message) {
  const region = ensureLiveRegion();
  region.textContent = '';
  requestAnimationFrame(() => { region.textContent = String(message || ''); });
}

function ensureLoadingLayer() {
  let layer = document.getElementById('alpLoadingLayer');
  if (layer) return layer;
  layer = document.createElement('div');
  layer.id = 'alpLoadingLayer';
  layer.className = 'alp-loading-layer';
  layer.setAttribute('role', 'status');
  layer.setAttribute('aria-live', 'polite');
  layer.innerHTML = '<div class="alp-loading-card"><span class="alp-spinner" aria-hidden="true"></span><strong>ALP를 준비하고 있습니다</strong><span>학습 데이터를 불러오는 중입니다.</span></div>';
  document.body.append(layer);
  return layer;
}

export function setPageLoading(loading, message = '') {
  const layer = ensureLoadingLayer();
  document.documentElement.classList.toggle('alp-is-loading', Boolean(loading));
  layer.hidden = !loading;
  if (message) layer.querySelector('span:last-child').textContent = message;
  if (!loading) announce('페이지 준비가 완료되었습니다.');
}

let lastFocused = null;
function observeDialogs() {
  const observer = new MutationObserver(mutations => {
    mutations.forEach(mutation => {
      if (mutation.type !== 'attributes' || mutation.attributeName !== 'open') return;
      const dialog = mutation.target;
      if (!(dialog instanceof HTMLDialogElement)) return;
      if (dialog.open) {
        lastFocused = document.activeElement;
        const target = getFocusableElements(dialog)[0] || dialog;
        requestAnimationFrame(() => target.focus());
      } else if (lastFocused?.isConnected) {
        requestAnimationFrame(() => lastFocused.focus());
      }
    });
  });
  document.querySelectorAll('dialog').forEach(dialog => observer.observe(dialog, { attributes: true }));
  new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(node => {
    if (node instanceof HTMLDialogElement) observer.observe(node, { attributes: true });
    node.querySelectorAll?.('dialog').forEach(dialog => observer.observe(dialog, { attributes: true }));
  }))).observe(document.body, { childList: true, subtree: true });
}

function showErrorBoundary(errorLike) {
  const error = normalizeError(errorLike);
  let dialog = document.getElementById('alpErrorDialog');
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'alpErrorDialog';
    dialog.className = 'alp-error-dialog';
    dialog.innerHTML = '<div class="alp-error-content"><p class="eyebrow dark">RECOVERY</p><h2>문제가 발생했습니다</h2><p id="alpErrorMessage"></p><details><summary>기술 정보</summary><pre id="alpErrorDetails"></pre></details><div class="alp-error-actions"><button class="btn btn-primary" data-reload type="button">새로고침</button><button class="btn btn-secondary" data-close type="button">닫기</button></div></div>';
    document.body.append(dialog);
    dialog.querySelector('[data-reload]').addEventListener('click', () => location.reload());
    dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  }
  dialog.querySelector('#alpErrorMessage').textContent = error.message;
  dialog.querySelector('#alpErrorDetails').textContent = error.stack || error.message;
  if (!dialog.open) dialog.showModal();
  announce(`오류가 발생했습니다. ${error.message}`);
}

function bindKeyboardShortcuts() {
  document.addEventListener('keydown', event => {
    if (event.altKey && event.key === '1') {
      event.preventDefault();
      ensureMainTarget()?.focus();
    }
    if (event.key === 'Escape') {
      const dialog = [...document.querySelectorAll('dialog[open]')].at(-1);
      if (dialog && !dialog.hasAttribute('data-static')) dialog.close();
    }
  });
}

function initialize() {
  ensureStyles();
  ensureSkipLink();
  ensureLiveRegion();
  ensureLoadingLayer();
  observeDialogs();
  bindKeyboardShortcuts();
  setPageLoading(false);
  window.addEventListener('error', event => showErrorBoundary(event.error || event.message));
  window.addEventListener('unhandledrejection', event => showErrorBoundary(event.reason));
  window.addEventListener('alp:announce', event => announce(event.detail?.message || event.detail || ''));
  window.addEventListener('alp:loading', event => setPageLoading(Boolean(event.detail?.loading), event.detail?.message));
}

if (typeof document !== 'undefined') {
  ensureStyles();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize, { once: true });
  } else {
    initialize();
  }
}
