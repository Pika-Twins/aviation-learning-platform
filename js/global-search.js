import { loadQuestionContent, getContentSource } from './content-loader.js';
import { loadTerminologyData } from './terminology-loader.js';
import { buildSearchIndex, createSearchFingerprint, readSearchIndexCache, searchIndex, writeSearchIndexCache } from './search-engine.js';

const escapeHtml = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
const typeLabels = { question: '문제', term: '용어', concept: '개념', media: 'Figure' };
let index = [];
let activeIndex = 0;
let renderFrame = 0;

function createPalette() {
  if (document.getElementById('globalSearchDialog')) return;
  const dialog = document.createElement('dialog');
  dialog.id = 'globalSearchDialog';
  dialog.className = 'global-search-dialog';
  dialog.innerHTML = `<section class="global-search-panel"><header><input id="globalSearchInput" type="search" autocomplete="off" placeholder="문제, 용어, 개념, Figure 검색" aria-label="전체 검색"><kbd>ESC</kbd></header><div id="globalSearchResults" class="global-search-results"></div><footer><span>↑↓ 이동</span><span>Enter 열기</span><span>⌘K / Ctrl+K</span></footer></section>`;
  document.body.append(dialog);
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.id = 'globalSearchTrigger';
  trigger.className = 'btn btn-secondary global-search-trigger';
  trigger.textContent = '검색 ⌘K';
  trigger.addEventListener('click', openPalette);
  document.querySelector('.header-actions')?.prepend(trigger);
  bindPalette(dialog);
}

function bindPalette(dialog) {
  const input = dialog.querySelector('#globalSearchInput');
  const results = dialog.querySelector('#globalSearchResults');
  input.addEventListener('input', () => {
    activeIndex = 0;
    cancelAnimationFrame(renderFrame);
    renderFrame = requestAnimationFrame(() => renderResults(input.value));
  });
  results.addEventListener('mousemove', event => {
    const item = event.target.closest('[data-result-index]');
    if (!item) return;
    activeIndex = Number(item.dataset.resultIndex);
    updateActiveResult();
  });
  results.addEventListener('click', event => {
    const item = event.target.closest('[data-result-index]');
    if (item) location.href = item.dataset.href;
  });
  dialog.addEventListener('keydown', event => {
    const items = [...results.querySelectorAll('[data-result-index]')];
    if (event.key === 'ArrowDown') { event.preventDefault(); activeIndex = Math.min(items.length - 1, activeIndex + 1); updateActiveResult(); }
    if (event.key === 'ArrowUp') { event.preventDefault(); activeIndex = Math.max(0, activeIndex - 1); updateActiveResult(); }
    if (event.key === 'Enter' && items[activeIndex]) { event.preventDefault(); location.href = items[activeIndex].dataset.href; }
  });
}

function openPalette() {
  const dialog = document.getElementById('globalSearchDialog');
  if (!dialog?.open) dialog.showModal();
  const input = document.getElementById('globalSearchInput');
  input.value = '';
  activeIndex = 0;
  renderResults('');
  requestAnimationFrame(() => input.focus());
}

function renderResults(query) {
  const results = query.trim() ? searchIndex(index, query, { limit: 24 }) : navigationItems();
  const node = document.getElementById('globalSearchResults');
  node.innerHTML = results.map((item, idx) => `<button type="button" class="global-search-result ${idx === activeIndex ? 'active' : ''}" data-result-index="${idx}" data-href="${escapeHtml(item.href)}"><span class="global-search-type">${escapeHtml(typeLabels[item.type] || item.type)}</span><span class="global-search-copy"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.subtitle || '')}</small></span></button>`).join('') || '<p class="global-search-empty">검색 결과가 없습니다.</p>';
}

function updateActiveResult() {
  document.querySelectorAll('[data-result-index]').forEach((item, indexValue) => item.classList.toggle('active', indexValue === activeIndex));
  document.querySelector(`[data-result-index="${activeIndex}"]`)?.scrollIntoView({ block: 'nearest' });
}

function navigationItems() {
  return [
    ['question','일반 학습','문제 풀이 화면','index.html'], ['question','모의시험','시간 제한 시험','exam.html'],
    ['question','맞춤 학습','취약 문제 중심','adaptive.html'], ['term','항공 용어 사전','약어·영문·한국어 검색','glossary.html'],
    ['concept','대시보드','학습 현황과 숙련도','dashboard.html'], ['media','Golden Airspace','Figure 포함 검수 학습','airspace-preview.html'],
    ['concept','Content Studio','문제은행 편집','admin.html'], ['concept','Import Preview','가져오기 검수','import.html']
  ].map(([type,title,subtitle,href], indexValue) => ({ type, id: `nav-${indexValue}`, title, subtitle, href }));
}

async function loadConcepts() {
  const response = await fetch('data/concepts/faa-airspace.json');
  if (!response.ok) return [];
  const data = await response.json();
  return Array.isArray(data.concepts) ? data.concepts : data.id ? [data] : [];
}

async function init() {
  createPalette();
  const [bank, terminology, concepts, media] = await Promise.all([
    loadQuestionContent({ source: getContentSource() }),
    loadTerminologyData(),
    loadConcepts(),
    fetch('data/media-assets.json').then(response => response.ok ? response.json() : { assets: [] })
  ]);
  const payload = { bank, terminology: terminology.terms || [], concepts, media: media.assets || [] };
  const fingerprint = createSearchFingerprint(payload);
  index = readSearchIndexCache(sessionStorage, fingerprint) || writeSearchIndexCache(sessionStorage, fingerprint, buildSearchIndex(payload));
  document.addEventListener('keydown', event => {
    const shortcut = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
    const slash = event.key === '/' && !event.metaKey && !event.ctrlKey && !['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName);
    if (shortcut || slash) { event.preventDefault(); openPalette(); }
  });
}

init().catch(error => console.warn('Global search unavailable:', error));
