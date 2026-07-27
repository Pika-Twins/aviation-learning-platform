import {evaluateGoldenSourceEvidence} from './golden-source-evidence.js';

export const MEDIA_EDITOR_KEY='alp-media-assets-editor-v1';

const text=value=>String(value??'').trim();
const list=value=>Array.isArray(value)?value:[];

export function applyMediaRegistryStatus(question={},registry={}){
  const assets=new Map(list(registry.assets).map(asset=>[text(asset.id),asset]));
  return {
    ...question,
    media:list(question.media).map(item=>{
      const id=text(item.assetId||item.id);
      const asset=assets.get(id);
      return asset?{...item,status:asset.status||item.status}:item;
    })
  };
}

export function buildEvidenceGate(question={},registry={}){
  const evaluated=evaluateGoldenSourceEvidence(applyMediaRegistryStatus(question,registry));
  const blockers=[...evaluated.missing.map(item=>item.label),...evaluated.pendingMedia.map(id=>`Media 추출: ${id}`)];
  return {...evaluated,blockers,allowed:evaluated.ready};
}

export function figureEditorUrl(assetId,questionId){
  const params=new URLSearchParams({asset:text(assetId),question:text(questionId),return:`content-studio.html?question=${encodeURIComponent(text(questionId))}`});
  return `figure-editor.html?${params.toString()}`;
}

function readJson(key,fallback={}){try{return JSON.parse(localStorage.getItem(key)||'null')??fallback;}catch{return fallback;}}
function field(path){return document.querySelector(`[data-path="${path}"]`)?.value??'';}
function activeQuestion(){
  const id=document.querySelector('#questionId')?.value||new URLSearchParams(location.search).get('question')||'';
  const media=[...document.querySelectorAll('#selectedMedia [data-toggle-media]')].map(node=>({assetId:node.dataset.toggleMedia,status:'pending-extraction'}));
  return {id,source:{publisher:field('source.publisher'),edition:field('source.edition'),pdfPage:Number(field('source.pdfPage'))||null,printedPage:Number(field('source.printedPage'))||null,reference:field('source.reference'),originalNumber:document.querySelector('#sourceOriginalNumber')?.value||id.split('-').at(-1),translation:field('source.translation')},media};
}
function render(){
  const root=document.querySelector('#evidenceGate');if(!root)return null;
  const gate=buildEvidenceGate(activeQuestion(),readJson(MEDIA_EDITOR_KEY,{assets:[]}));
  root.dataset.ready=String(gate.ready);
  root.querySelector('strong').textContent=gate.ready?'Evidence Ready':'Evidence Blocked';
  root.querySelector('span').textContent=gate.ready?'출처 근거와 Media가 검수 준비를 마쳤습니다.':gate.blockers.join(' · ');
  const links=root.querySelector('.evidence-media-links');
  links.innerHTML=gate.pendingMedia.map(id=>`<a href="${figureEditorUrl(id,gate.questionId)}">${id} 추출</a>`).join('');
  const button=document.querySelector('#requestReview');
  if(button){button.dataset.evidenceReady=String(gate.ready);if(!gate.ready){button.disabled=true;button.title=`Evidence 미완료: ${gate.blockers.join(', ')}`;}}
  return gate;
}
function bind(){
  document.addEventListener('input',()=>queueMicrotask(render));
  document.addEventListener('click',event=>{if(event.target.closest('#selectedMedia,[data-toggle-media]'))queueMicrotask(render);},true);
  document.querySelector('#requestReview')?.addEventListener('click',event=>{const gate=render();if(gate&&!gate.allowed){event.preventDefault();event.stopImmediatePropagation();document.querySelector('#studioStatus').textContent=`검수 요청 차단: ${gate.blockers.join(', ')}`;}},true);
  window.addEventListener('storage',event=>{if(event.key===MEDIA_EDITOR_KEY)render();});
  setInterval(render,1500);
  render();
}

if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',bind);