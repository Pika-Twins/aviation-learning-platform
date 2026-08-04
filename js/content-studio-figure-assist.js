import {buildFigureLinkState,figureCropUrl,pdfPageRenderUrl} from './figure-reference-engine.js';
import {MEDIA_EDITOR_STORAGE_KEY} from './content-studio-media-registry.js';

const $=selector=>document.querySelector(selector);
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
let registry={assets:[]};
let currentState=null;
let renderQueued=false;

function field(path){return document.querySelector(`[data-path="${path}"]`)?.value??'';}
function selectedMedia(){return [...document.querySelectorAll('#selectedMedia [data-toggle-media]')].map(node=>node.dataset.toggleMedia).filter(Boolean);}
function activeQuestion(){return {id:$('#questionId')?.value||'',source:{pdfPage:Number(field('source.pdfPage'))||null},content:{en:{question:field('content.en.question'),explanation:field('content.en.explanation')},ko:{question:field('content.ko.question'),explanation:field('content.ko.explanation')}},media:selectedMedia()};}
function calculate(){return buildFigureLinkState({question:activeQuestion(),assets:registry.assets||[],selectedMedia:selectedMedia()});}
function assetLabel(asset){return `${asset.title?.ko||asset.title?.en||asset.id} · ${asset.status||asset.type||'draft'}`;}

function renderRow(row,question){
  if(row.status==='missing')return `<article class="figure-assist-row" data-state="missing"><div><strong>${escapeHtml(row.reference.label)}</strong><span>일치하는 Figure 자산이 없습니다.</span></div><div class="figure-assist-actions"><a class="figure-assist-action" href="${escapeHtml(pdfPageRenderUrl(row.reference,question.id,question.source?.pdfPage))}">PDF 페이지 렌더링</a><a href="${escapeHtml(figureCropUrl(row.reference,question.id))}">이미지 직접 선택</a></div></article>`;
  if(row.status==='linked'){
    const asset=row.linked[0];
    return `<article class="figure-assist-row" data-state="linked"><div><strong>${escapeHtml(row.reference.label)}</strong><span>${escapeHtml(assetLabel(asset))}</span></div><div class="figure-assist-actions"><a href="figure-editor.html?asset=${encodeURIComponent(asset.id)}">자산 검수</a><button type="button" data-unlink-asset="${escapeHtml(asset.id)}">연결 해제</button></div></article>`;
  }
  const candidates=row.candidates.slice(0,3).map((asset,index)=>`<button type="button" class="figure-candidate" data-connect-asset="${escapeHtml(asset.id)}" data-primary="${index===0}"><strong>${escapeHtml(asset.id)}</strong><span>${escapeHtml(assetLabel(asset))}</span>${index===0?'<em>추천</em>':''}</button>`).join('');
  return `<article class="figure-assist-row" data-state="unlinked"><div><strong>${escapeHtml(row.reference.label)}</strong><span>자산을 선택해 문제와 연결하세요.</span></div><div class="figure-candidates">${candidates}</div></article>`;
}

function applyGate(state){
  const button=$('#requestReview');
  if(!button)return;
  button.dataset.figureReady=String(state.ready);
  if(state.required&&!state.ready){button.disabled=true;button.dataset.figureBlocked='true';button.title=`Figure 연결 미완료: ${state.blockers.join(', ')}`;}
  else if(button.dataset.figureBlocked==='true'){delete button.dataset.figureBlocked;if(button.title.startsWith('Figure 연결 미완료:'))button.removeAttribute('title');}
}

function render(){
  renderQueued=false;
  const root=$('#figureAssist');if(!root)return;
  const question=activeQuestion();
  currentState=calculate();
  root.dataset.ready=String(currentState.ready);
  $('#figureAssistState').textContent=!currentState.required?'참조 없음':currentState.ready?'Figure 연결 완료':'Figure 연결 필요';
  $('#figureReferenceBadges').innerHTML=currentState.references.map(reference=>`<span>${escapeHtml(reference.label)}</span>`).join('')||'<span>질문과 해설에서 Figure 번호가 발견되지 않았습니다.</span>';
  $('#figureAssistRows').innerHTML=currentState.rows.map(row=>renderRow(row,question)).join('')||'<p class="figure-assist-empty">Figure 참조가 있는 문항에서 자동 추천이 표시됩니다.</p>';
  const bulk=$('#connectRecommendedFigures');
  bulk.classList.toggle('hidden',!currentState.recommendedAssetIds.length);
  bulk.disabled=!currentState.recommendedAssetIds.length;
  $('#figureAssistMessage').textContent=currentState.ready?(currentState.required?'참조된 Figure가 모두 연결되었습니다.':'이 문항에는 Figure 연결이 필요하지 않습니다.'):currentState.blockers.join(' · ');
  applyGate(currentState);
}

function scheduleRender(){if(renderQueued)return;renderQueued=true;queueMicrotask(render);}
function clickExistingMediaButton(assetId){
  const search=$('#mediaSearch');
  if(search){search.value=assetId;search.dispatchEvent(new Event('input',{bubbles:true}));}
  requestAnimationFrame(()=>{
    const button=[...document.querySelectorAll('#mediaOptions [data-toggle-media],#selectedMedia [data-toggle-media]')].find(node=>node.dataset.toggleMedia===assetId);
    if(button&&!button.disabled)button.click();
    if(search){search.value='';search.dispatchEvent(new Event('input',{bubbles:true}));}
    scheduleRender();
  });
}
function connectRecommended(){
  const ids=[...(currentState?.recommendedAssetIds||[])];
  ids.forEach((id,index)=>setTimeout(()=>clickExistingMediaButton(id),index*80));
}
async function reloadRegistry(){
  try{registry=await fetch('data/media-assets.json',{cache:'no-store'}).then(response=>response.json());}catch{registry={assets:[]};}
  render();
}
function bind(){
  document.addEventListener('input',event=>{if(event.target.matches('[data-path^="content."],[data-path="source.pdfPage"]'))scheduleRender();});
  document.addEventListener('change',event=>{if(event.target.matches('#questionSelect'))setTimeout(render,0);});
  document.addEventListener('click',event=>{
    const connect=event.target.closest('[data-connect-asset]')?.dataset.connectAsset;
    const unlink=event.target.closest('[data-unlink-asset]')?.dataset.unlinkAsset;
    if(connect)clickExistingMediaButton(connect);
    if(unlink)clickExistingMediaButton(unlink);
    if(event.target.closest('#connectRecommendedFigures'))connectRecommended();
    if(event.target.closest('#selectedMedia,[data-toggle-media]'))setTimeout(render,0);
  },true);
  $('#requestReview')?.addEventListener('click',event=>{const state=calculate();if(state.required&&!state.ready){event.preventDefault();event.stopImmediatePropagation();$('#studioStatus').textContent=`검수 요청 차단: ${state.blockers.join(', ')}`;render();}},true);
  window.addEventListener('storage',event=>{if(event.key===MEDIA_EDITOR_STORAGE_KEY)reloadRegistry();});
  new MutationObserver(scheduleRender).observe($('#selectedMedia'),{childList:true,subtree:true});
  setInterval(render,1500);
}

if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',async()=>{await reloadRegistry();bind();});
