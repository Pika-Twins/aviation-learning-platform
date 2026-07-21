import { TerminologyEngine } from './terminology-engine.js';

const escapeHtml = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
let engine;
let terms = [];
let annotating = false;

async function init(){
  const response = await fetch('data/terminology.json');
  if(!response.ok) return;
  const data = await response.json();
  engine = new TerminologyEngine(data);
  terms = data.terms || [];
  createDialog();
  bindEvents();
  observeStudyContent();
  annotateVisibleContent();
}

function createDialog(){
  if(document.getElementById('studyTermDialog')) return;
  const dialog = document.createElement('dialog');
  dialog.id = 'studyTermDialog';
  dialog.className = 'study-term-dialog';
  dialog.innerHTML = '<article id="studyTermBody"></article><form method="dialog"><a id="studyTermMore" class="btn btn-secondary" href="glossary.html">사전에서 보기</a><button class="btn btn-primary">닫기</button></form>';
  document.body.append(dialog);
}

function bindEvents(){
  document.addEventListener('click', event => {
    const trigger = event.target.closest('.term-trigger');
    if(!trigger) return;
    event.preventDefault();
    openTerm(trigger.dataset.termId);
  });
}

function observeStudyContent(){
  const targets = ['questionText','explanationBox'].map(id => document.getElementById(id)).filter(Boolean);
  const observer = new MutationObserver(() => {
    if(annotating) return;
    queueMicrotask(annotateVisibleContent);
  });
  targets.forEach(target => observer.observe(target,{childList:true,subtree:true,characterData:true}));
}

function annotateVisibleContent(){
  if(!engine || annotating) return;
  annotating = true;
  try{
    ['questionText','explanationBox'].forEach(id => {
      const root = document.getElementById(id);
      if(root) annotateElement(root);
    });
  } finally { annotating = false; }
}

function annotateElement(root){
  const text = root.textContent || '';
  const detected = engine.detectTerms(text).filter(term => term.abbreviation);
  if(!detected.length) return;
  const map = new Map(detected.map(term => [term.abbreviation.toUpperCase(),term]));
  const pattern = new RegExp(`\\b(${[...map.keys()].sort((a,b)=>b.length-a.length).map(escapeRegExp).join('|')})\\b`,'gi');
  const walker = document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode(node){return node.parentElement?.closest('.term-trigger') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;}});
  const nodes=[]; while(walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(node => {
    if(!pattern.test(node.nodeValue)) { pattern.lastIndex=0; return; }
    pattern.lastIndex=0;
    const fragment=document.createDocumentFragment();
    let last=0;
    node.nodeValue.replace(pattern,(match,_group,offset)=>{
      fragment.append(node.nodeValue.slice(last,offset));
      const term=map.get(match.toUpperCase());
      const button=document.createElement('button');
      button.type='button'; button.className='term-trigger'; button.dataset.termId=term.id; button.textContent=match; button.title=`${term.english} — ${term.korean?.recommended || ''}`;
      fragment.append(button); last=offset+match.length; return match;
    });
    fragment.append(node.nodeValue.slice(last));
    node.replaceWith(fragment);
  });
}

function openTerm(id){
  const term=terms.find(item=>item.id===id); if(!term) return;
  document.getElementById('studyTermBody').innerHTML=`<p class="eyebrow">AVIATION TERM</p><h2>${escapeHtml(term.abbreviation || term.id)} — ${escapeHtml(term.english)}</h2><p class="term-korean-title">${escapeHtml(term.korean?.recommended || '')}</p><p>${escapeHtml(term.definition?.ko || '')}</p>${term.definition?.en ? `<p class="term-english-definition">${escapeHtml(term.definition.en)}</p>` : ''}${term.korean?.sourceTranslation ? `<p class="term-source-translation">자료 번역: ${escapeHtml(term.korean.sourceTranslation)}</p>` : ''}`;
  document.getElementById('studyTermMore').href=`glossary.html?term=${encodeURIComponent(term.id)}`;
  document.getElementById('studyTermDialog').showModal();
}

function escapeRegExp(value){return value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}

init().catch(error=>console.warn('Terminology integration unavailable:',error));
