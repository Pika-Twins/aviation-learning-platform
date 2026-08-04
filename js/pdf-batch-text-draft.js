import {applyFigureTextDraft,assessFigureTextDraft,buildFigureTextDraft} from './figure-text-draft-engine.js';

const SESSION_PREFIX='alp-pdf-batch-extract-v1:';
const $=selector=>document.querySelector(selector);
const clean=value=>String(value??'').replace(/\s+/g,' ').trim();
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));

function latestSession(){
  const sessions=[];
  for(let index=0;index<localStorage.length;index+=1){
    const key=localStorage.key(index);if(!key?.startsWith(SESSION_PREFIX))continue;
    try{const value=JSON.parse(localStorage.getItem(key)||'null');if(value?.items)sessions.push(value);}catch{}
  }
  return sessions.sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')))[0]||null;
}
function itemFor(queueId=''){return latestSession()?.items?.find(item=>item.queueId===queueId)||null;}
function draftInput(item={}){
  const source=item.sourceCandidate||{};
  return {type:item.kind,kind:item.kind,sourcePage:item.pageNumber,figureNumber:item.figureNumber,caption:source.caption||null,structure:['table','panel-group','panel'].includes(item.kind)?source:null,chart:item.kind==='chart'?source:null,panelLabel:source.panelLabel,rows:source.rows,columns:source.columns,panelCount:source.panelCount,units:source.units};
}
function cardValues(card){return Object.fromEntries(['titleEn','titleKo','altEn','altKo'].map(field=>[field,card.querySelector(`[data-field="${field}"]`)?.value||'']));}
function genericValue(field,value=''){
  const text=clean(value);
  if(!text)return true;
  if(field==='titleEn')return /from PDF page \d+$/i.test(text)||/^Figure from PDF page \d+$/i.test(text);
  if(field==='titleKo')return /^PDF \d+페이지/.test(text);
  return false;
}
function setCardField(card,field,value){const control=card.querySelector(`[data-field="${field}"]`);if(!control)return;control.value=value;control.dispatchEvent(new Event('input',{bubbles:true}));}
function renderState(card,item){
  const draft=buildFigureTextDraft(draftInput(item)),assessment=assessFigureTextDraft(draft,cardValues(card)),state=card.querySelector('[data-text-draft-state]');
  if(!state)return;
  const label={incomplete:'미완성',suggested:'초안',edited:'수정됨',reviewed:'검수 완료'}[assessment.status]||assessment.status;
  state.textContent=`${label} · 근거 ${assessment.confidence}%`;
  state.dataset.status=assessment.status;
  card.dataset.textDraftStatus=assessment.status;
}
function applyToCard(card,item,mode='replace'){
  const draft=buildFigureTextDraft(draftInput(item)),current=cardValues(card),next=applyFigureTextDraft(current,draft,{mode:'replace'});
  for(const field of Object.keys(next)){
    if(mode==='safe'&&!genericValue(field,current[field]))continue;
    setCardField(card,field,next[field]);
  }
  renderState(card,item);
}
function enhanceCard(card){
  if(card.dataset.textDraftEnhanced==='true')return;
  const queueId=card.dataset.queueId,item=itemFor(queueId);if(!item)return;
  card.dataset.textDraftEnhanced='true';
  const toolbar=document.createElement('div');toolbar.className='batch-text-draft-toolbar';toolbar.innerHTML=`<button type="button" class="btn btn-secondary" data-text-draft-action="generate">제목·대체텍스트 초안 적용</button><span class="batch-text-draft-state" data-text-draft-state></span>`;
  const form=card.querySelector('.batch-form-grid');card.insertBefore(toolbar,form||null);
  toolbar.querySelector('[data-text-draft-action="generate"]').addEventListener('click',()=>{const currentItem=itemFor(queueId)||item;applyToCard(card,currentItem,'replace');dispatchEvent(new CustomEvent('alp:toast',{detail:{message:`${currentItem.assetId||'항목'} 텍스트 초안을 적용했습니다.`,tone:'success'}}));});
  card.querySelectorAll('[data-field="titleEn"],[data-field="titleKo"],[data-field="altEn"],[data-field="altKo"]').forEach(control=>control.addEventListener('input',()=>renderState(card,itemFor(queueId)||item)));
  renderState(card,item);
}
function enhanceAll(){document.querySelectorAll('.batch-edit-card').forEach(enhanceCard);}
function applyAllSafe(){
  document.querySelectorAll('.batch-edit-card').forEach(card=>{const item=itemFor(card.dataset.queueId);if(item)applyToCard(card,item,'safe');});
  dispatchEvent(new CustomEvent('alp:toast',{detail:{message:'비어 있거나 기존 자동 문구인 항목에 텍스트 초안을 적용했습니다.',tone:'success'}}));
}
function init(){
  const list=$('#batchItemList');if(!list)return;
  const bulk=$('#generateAllTextDrafts');bulk?.addEventListener('click',applyAllSafe);
  const observer=new MutationObserver(enhanceAll);observer.observe(list,{childList:true,subtree:true});enhanceAll();
}

document.addEventListener('DOMContentLoaded',init);
