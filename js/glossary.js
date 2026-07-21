import { TerminologyEngine } from './terminology-engine.js';

const escapeHtml = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
const el = id => document.getElementById(id);
let engine;
let terms = [];

async function init(){
  const response = await fetch('data/terminology.json');
  if(!response.ok) throw new Error('Terminology data unavailable');
  const data = await response.json();
  engine = new TerminologyEngine(data);
  terms = data.terms || [];
  populateCategories();
  bindEvents();
  const requested = new URLSearchParams(location.search).get('term');
  render();
  if(requested) openTerm(requested);
}

function populateCategories(){
  const categories = [...new Set(terms.map(term => term.category).filter(Boolean))].sort();
  el('categoryFilter').innerHTML = '<option value="all">전체 카테고리</option>' + categories.map(category => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`).join('');
}

function bindEvents(){
  ['termSearch','categoryFilter','reviewFilter'].forEach(id => el(id).addEventListener(id === 'termSearch' ? 'input' : 'change', render));
  el('termGrid').addEventListener('click', event => {
    const card = event.target.closest('[data-term-id]');
    if(card) openTerm(card.dataset.termId);
  });
}

function filteredTerms(){
  const query = el('termSearch').value.trim().toLowerCase();
  const category = el('categoryFilter').value;
  const review = el('reviewFilter').value;
  return terms.filter(term => {
    if(category !== 'all' && term.category !== category) return false;
    if(review !== 'all' && term.review?.status !== review) return false;
    if(!query) return true;
    const haystack = [term.id,term.abbreviation,term.english,term.korean?.recommended,term.korean?.sourceTranslation,...(term.korean?.alternatives||[]),...(term.aliases||[]),...(term.tags||[])].filter(Boolean).join(' ').toLowerCase();
    return haystack.includes(query);
  }).sort((a,b) => (a.abbreviation || a.english).localeCompare(b.abbreviation || b.english));
}

function render(){
  const visible = filteredTerms();
  el('termCount').textContent = `${visible.length}개 용어`;
  el('termGrid').innerHTML = visible.map(term => `<button class="term-card" type="button" data-term-id="${escapeHtml(term.id)}"><div class="meta"><span class="term-chip">${escapeHtml(term.category)}</span><span class="term-chip">${term.review?.status === 'reviewed' ? '검수 완료' : '검수 중'}</span></div><h3>${escapeHtml(term.abbreviation || term.id)}</h3><div class="english">${escapeHtml(term.english)}</div><div class="korean">${escapeHtml(term.korean?.recommended || '')}</div></button>`).join('') || '<p>검색 조건에 맞는 용어가 없습니다.</p>';
}

function openTerm(id){
  const term = terms.find(item => item.id.toLowerCase() === String(id).toLowerCase());
  if(!term) return;
  const related = (term.related || []).map(item => `<a href="glossary.html?term=${encodeURIComponent(item)}">${escapeHtml(item)}</a>`).join('');
  el('termDialogBody').innerHTML = `<h2>${escapeHtml(term.abbreviation || term.id)} — ${escapeHtml(term.english)}</h2><div class="term-detail-grid"><div class="term-detail-block"><strong>ALP 권장 한국어</strong>${escapeHtml(term.korean?.recommended || '')}</div>${term.korean?.sourceTranslation ? `<div class="term-detail-block"><strong>자료 원문 번역</strong>${escapeHtml(term.korean.sourceTranslation)}</div>` : ''}<div class="term-detail-block"><strong>English definition</strong>${escapeHtml(term.definition?.en || '')}</div><div class="term-detail-block"><strong>쉬운 한국어 설명</strong>${escapeHtml(term.definition?.ko || '')}</div>${term.example?.en ? `<div class="term-detail-block"><strong>Example</strong>${escapeHtml(term.example.en)}<br>${escapeHtml(term.example.ko || '')}</div>` : ''}${related ? `<div class="term-detail-block"><strong>관련 용어</strong><div class="related-links">${related}</div></div>` : ''}</div>`;
  el('termDialog').showModal();
}

init().catch(error => { el('termGrid').innerHTML = `<p>${escapeHtml(error.message)}</p>`; });
