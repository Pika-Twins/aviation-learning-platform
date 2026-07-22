import { renderMediaAsset } from './media-viewer.js';
import { filterMediaAssets, mediaStatusLabel } from './media-library-engine.js';

const $ = id => document.getElementById(id);
const escapeHtml = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
let assets = [];
let selectedId = null;

function currentLanguage(){ return document.documentElement.lang === 'en' ? 'en' : 'ko'; }

async function init(){
  const response = await fetch('data/media-assets.json');
  if(!response.ok) throw new Error('미디어 자산을 불러올 수 없습니다.');
  const data = await response.json();
  assets = data.assets || [];
  populateTypes();
  bindEvents();
  const requested = new URLSearchParams(location.search).get('asset');
  selectedId = assets.some(asset => asset.id === requested) ? requested : assets[0]?.id || null;
  render();
}

function populateTypes(){
  const types = [...new Set(assets.map(asset => asset.type).filter(Boolean))].sort();
  $('mediaType').innerHTML = '<option value="all">전체 유형</option>' + types.map(type => `<option value="${escapeHtml(type)}">${escapeHtml(type)}</option>`).join('');
}

function bindEvents(){
  ['mediaSearch','mediaType','mediaStatus'].forEach(id => $(id).addEventListener(id === 'mediaSearch' ? 'input' : 'change', render));
}

function filtered(){
  return filterMediaAssets(assets, { query: $('mediaSearch').value, type: $('mediaType').value, status: $('mediaStatus').value });
}

function render(){
  const rows = filtered();
  $('mediaCount').textContent = `${rows.length}개 자산`;
  if(rows.length && !rows.some(asset => asset.id === selectedId)) selectedId = rows[0].id;
  $('mediaGrid').innerHTML = rows.map(asset => {
    const title = asset.title?.[currentLanguage()] || asset.title?.en || asset.id;
    return `<button class="media-list-card ${asset.id === selectedId ? 'active' : ''}" type="button" data-asset="${escapeHtml(asset.id)}"><span class="media-list-type">${escapeHtml(asset.type || 'media')}</span><strong>${escapeHtml(title)}</strong><small>${escapeHtml(asset.source?.figure ? `Figure ${asset.source.figure}` : asset.id)}</small><span class="media-status ${escapeHtml(asset.status || 'draft')}">${escapeHtml(mediaStatusLabel(asset.status, currentLanguage()))}</span></button>`;
  }).join('') || '<p class="muted">조건에 맞는 미디어가 없습니다.</p>';
  document.querySelectorAll('[data-asset]').forEach(button => button.addEventListener('click', () => { selectedId = button.dataset.asset; render(); }));
  renderDetail(assets.find(asset => asset.id === selectedId));
}

function renderDetail(asset){
  const region = $('mediaDetail');
  if(!asset){ region.innerHTML = '<p class="muted">선택된 미디어가 없습니다.</p>'; return; }
  const language = currentLanguage();
  const title = asset.title?.[language] || asset.title?.en || asset.id;
  region.innerHTML = `<div class="media-detail-head"><div><p class="eyebrow dark">${escapeHtml(asset.type || 'MEDIA')}</p><h2>${escapeHtml(title)}</h2></div><span class="media-status ${escapeHtml(asset.status || 'draft')}">${escapeHtml(mediaStatusLabel(asset.status, language))}</span></div><div id="mediaViewerHost"></div><dl class="media-meta"><div><dt>ID</dt><dd>${escapeHtml(asset.id)}</dd></div><div><dt>출처</dt><dd>${escapeHtml([asset.source?.publisher, asset.source?.edition, asset.source?.figure ? `Figure ${asset.source.figure}` : ''].filter(Boolean).join(' · '))}</dd></div></dl><section><h3>관련 문제</h3><div class="media-link-list">${(asset.usage?.questionIds || []).map(id => `<a href="airspace-preview.html?question=${encodeURIComponent(id)}">${escapeHtml(id)}</a>`).join('') || '<span class="muted">없음</span>'}</div></section><section><h3>관련 개념</h3><div class="media-link-list">${(asset.usage?.conceptIds || []).map(id => `<a href="media.html?concept=${encodeURIComponent(id)}">${escapeHtml(id)}</a>`).join('') || '<span class="muted">없음</span>'}</div></section>`;
  renderMediaAsset($('mediaViewerHost'), asset, { language });
}

document.addEventListener('DOMContentLoaded', () => init().catch(error => { $('mediaDetail').textContent = error.message; }));
