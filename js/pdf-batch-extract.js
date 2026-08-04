import {MEDIA_EDITOR_STORAGE_KEY,buildFigureAssetFromCrop,createFigureCropEvidence,upsertFigureAssetRegistry} from './figure-crop-engine.js';
import {buildBatchManifest,moveBatchItem,removeBatchItem,validateBatchQueue} from './pdf-batch-extract-engine.js';
import {readPdfBatchHandoff} from './pdf-batch-extract-handoff.js';
import {createStoredZip} from './zip-store.js';

const SESSION_PREFIX='alp-pdf-batch-extract-v1:';
const $=id=>document.getElementById(id);
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
const clone=value=>JSON.parse(JSON.stringify(value??{}));
let state={record:null,items:[],activeImage:null,activePageKey:'',pageChecksums:{},registry:null,selectedId:'',busy:false,status:'전달 데이터 확인 중'};

function readJson(key){try{return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}}
function toast(message,tone='info'){dispatchEvent(new CustomEvent('alp:toast',{detail:{message,tone}}));const el=$('toast');if(el){el.textContent=message;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),2400);}}
function download(name,blob){const url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function digest(blob){const buffer=await blob.arrayBuffer(),hash=await crypto.subtle.digest('SHA-256',buffer);return `sha256:${[...new Uint8Array(hash)].map(byte=>byte.toString(16).padStart(2,'0')).join('')}`;}
function safePath(value,fallback){const path=String(value||fallback).replace(/\\/g,'/').replace(/^\/+|\.\.(?:\/|$)/g,'').replace(/\/+/g,'/');return path||fallback;}
function selected(){return state.items.find(item=>item.queueId===state.selectedId)||state.items[0]||null;}
function pageForItem(item={}){return state.record?.pages?.find(page=>page.pageKey===item.pageKey)||state.record?.pages?.find(page=>page.pageNumber===item.pageNumber)||state.record?.pages?.[0]||null;}
function usedPages(items=state.items){const keys=new Set(items.filter(item=>item.include!==false).map(item=>item.pageKey));return (state.record?.pages||[]).filter(page=>keys.has(page.pageKey));}
function setStatus(message){state.status=message;$('batchStatus').textContent=message;}
function pageRangeLabel(){const pages=[...new Set(state.items.filter(item=>item.include!==false).map(item=>Number(item.pageNumber)||1))].sort((a,b)=>a-b);if(!pages.length)return '—';return pages.length===1?`${pages[0]} / ${state.record?.source?.pageCount||pages[0]}`:`${pages[0]}–${pages.at(-1)} · ${pages.length}페이지`;}
function intake(){
  const saved=readJson('alp-pdf-intake-v1')?.intake,pages=[...new Set(state.items.map(item=>item.pageNumber))].sort((a,b)=>a-b),source=state.record?.source||{};
  if(saved?.source?.checksum===source.pdfChecksum)return {...saved,source:{...saved.source,pageRange:{start:pages[0]||1,end:pages.at(-1)||1}}};
  return {intakeId:source.intakeId||`PDF-BATCH-${Date.now()}`,source:{fileName:source.pdfFileName,checksum:source.pdfChecksum,pageRange:{start:pages[0]||1,end:pages.at(-1)||1}},target:{bankId:saved?.target?.bankId||'UNASSIGNED'}};
}
function persist(){if(!state.record)return;localStorage.setItem(`${SESSION_PREFIX}${state.record.id}`,JSON.stringify({handoffId:state.record.id,pdfChecksum:state.record.source.pdfChecksum,pageKeys:(state.record.pages||[]).map(page=>page.pageKey),updatedAt:new Date().toISOString(),items:state.items,selectedId:state.selectedId}));}

async function ensurePageImage(pageKey=''){
  const page=(state.record?.pages||[]).find(item=>item.pageKey===pageKey)||state.record?.pages?.[0];if(!page)throw new Error('페이지 스냅샷이 없습니다.');
  if(state.activeImage&&state.activePageKey===page.pageKey)return state.activeImage;
  if(state.activeImage)state.activeImage.src='';const url=URL.createObjectURL(page.blob),image=new Image();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error(`PDF ${page.pageNumber}페이지 이미지를 읽을 수 없습니다.`));image.src=url;});URL.revokeObjectURL(url);state.activeImage=image;state.activePageKey=page.pageKey;return image;
}
async function ensurePageChecksum(pageKey=''){if(state.pageChecksums[pageKey])return state.pageChecksums[pageKey];const page=(state.record?.pages||[]).find(item=>item.pageKey===pageKey);if(!page)throw new Error('페이지 체크섬 대상을 찾을 수 없습니다.');state.pageChecksums[pageKey]=await digest(page.blob);return state.pageChecksums[pageKey];}
async function ensureChecksums(items=[]){for(const page of usedPages(items))await ensurePageChecksum(page.pageKey);}

function renderSummary(){
  const validation=validateBatchQueue(state.items,{pages:state.record?.pages||[]}),source=state.record?.source||{};
  const values=[['PDF',source.pdfFileName||'—'],['페이지',pageRangeLabel()],['추출 항목',`${validation.itemCount}개 · ${validation.pageCount}페이지`],['Crop 픽셀',`${(validation.pixels/1000000).toFixed(1)}MP`]];
  $('batchSummary').innerHTML=values.map(([label,value])=>`<article><span>${label}</span><strong>${escapeHtml(value)}</strong></article>`).join('');
}
async function renderPreview(){
  const item=selected(),canvas=$('batchSourceCanvas'),context=canvas.getContext('2d');if(!item){canvas.width=1;canvas.height=1;$('batchPreviewState').textContent='항목 대기';return;}
  const page=pageForItem(item),image=await ensurePageImage(page?.pageKey);if(selected()?.queueId!==item.queueId)return;
  canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;context.clearRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0);
  context.save();context.fillStyle='rgba(15,23,42,.22)';context.strokeStyle='#e11d48';context.lineWidth=Math.max(4,canvas.width/500);context.setLineDash([Math.max(10,canvas.width/110),Math.max(6,canvas.width/180)]);context.fillRect(item.crop.x,item.crop.y,item.crop.width,item.crop.height);context.strokeRect(item.crop.x,item.crop.y,item.crop.width,item.crop.height);context.restore();
  $('batchPreviewState').textContent=`PDF ${item.pageNumber}페이지 · ${item.sourceCandidate?.label||item.candidateId} · ${item.crop.width} × ${item.crop.height}px`;
}
function itemCard(item,index){
  const active=selected()?.queueId===item.queueId,warnings=[];if(!item.altEn||!item.altKo)warnings.push('대체텍스트 미완성');
  return `<article class="batch-edit-card ${active?'active':''}" data-queue-id="${escapeHtml(item.queueId)}"><header><label class="batch-include"><input type="checkbox" data-field="include" ${item.include!==false?'checked':''}/> 포함</label><button type="button" class="batch-select-preview" data-action="preview"><span>${index+1}. PDF ${item.pageNumber}페이지 · ${escapeHtml(item.sourceCandidate?.label||item.candidateId)}</span><small>${escapeHtml(item.kind)} · ${item.crop.width} × ${item.crop.height}px</small></button><div class="batch-card-actions"><button type="button" data-action="up" ${index===0?'disabled':''}>↑</button><button type="button" data-action="down" ${index===state.items.length-1?'disabled':''}>↓</button><button type="button" data-action="remove">삭제</button></div></header><div class="batch-form-grid"><label>Asset ID<input data-field="assetId" value="${escapeHtml(item.assetId)}"/></label><label>Figure 번호<input data-field="figureNumber" inputmode="numeric" value="${escapeHtml(item.figureNumber)}"/></label><label>영문 제목<input data-field="titleEn" value="${escapeHtml(item.titleEn)}"/></label><label>한국어 제목<input data-field="titleKo" value="${escapeHtml(item.titleKo)}"/></label><label>영문 대체텍스트<textarea data-field="altEn">${escapeHtml(item.altEn)}</textarea></label><label>한국어 대체텍스트<textarea data-field="altKo">${escapeHtml(item.altKo)}</textarea></label><label class="batch-path">저장 경로<input data-field="deliveryPath" value="${escapeHtml(item.deliveryPath)}"/></label></div>${warnings.length?`<p class="batch-card-warning">${warnings.join(' · ')}</p>`:''}</article>`;
}
function errorLabel(code){const base=String(code).split(':')[0];return {'batch-empty':'추출 항목이 없습니다.','batch-item-limit':'20개 항목 제한을 초과했습니다.','batch-page-limit':'12개 페이지 제한을 초과했습니다.','batch-pixel-budget-exceeded':'총 Crop 픽셀이 4천만 픽셀을 초과했습니다.','batch-source-pixel-budget-exceeded':'페이지 스냅샷 픽셀이 1억2천만 픽셀을 초과했습니다.','batch-page-missing':'항목의 페이지 스냅샷이 없습니다.','asset-id-missing':'Asset ID가 비어 있습니다.','asset-id-invalid':'Asset ID 형식이 올바르지 않습니다.','asset-id-duplicate':'Asset ID가 중복되었습니다.','title-missing':'영문·한국어 제목이 필요합니다.','delivery-path-missing':'저장 경로가 필요합니다.','crop-too-small':'Crop 영역이 너무 작습니다.'}[base]||code;}
function renderValidation(){
  const validation=validateBatchQueue(state.items,{pages:state.record?.pages||[]}),missing=validation.pageKeys.filter(key=>!state.record?.pages?.some(page=>page.pageKey===key));if(missing.length)validation.errors.push('batch-page-missing');validation.valid=validation.errors.length===0;
  $('batchValidation').innerHTML=[...validation.errors.map(item=>`<p>${escapeHtml(errorLabel(item))}</p>`),...validation.warnings.slice(0,8).map(()=>'<p class="warning">대체텍스트 미완성 항목이 있습니다.</p>')].join('');
  $('downloadBatchZip').disabled=!validation.valid||state.busy;$('registerBatchAssets').disabled=!validation.valid||state.busy;$('downloadBatchManifest').disabled=!validation.valid||state.busy;
  $('batchWorkspaceState').textContent=state.busy?'처리 중':validation.valid?'준비 완료':'입력 확인';$('batchWorkspaceState').className=`render-state ${state.busy?'busy':validation.valid?'ready':'error'}`;
  return validation;
}
function render(){renderSummary();$('batchItemList').innerHTML=state.items.map(itemCard).join('')||'<div class="empty-state">추출 항목이 없습니다.</div>';renderValidation();persist();renderPreview().catch(error=>toast(error.message,'warning'));}

function updateItem(queueId,field,value){const item=state.items.find(entry=>entry.queueId===queueId);if(!item)return;item[field]=field==='include'?Boolean(value):value;if(field==='assetId'&&(!item.deliveryPath||/assets\/figures\/[^/]+\.png$/i.test(item.deliveryPath)))item.deliveryPath=`assets/figures/${String(value||'figure')}.png`;renderSummary();renderValidation();persist();}
function action(queueId,actionName){
  if(actionName==='preview'){state.selectedId=queueId;render();return;}
  if(actionName==='remove')state.items=removeBatchItem(state.items,queueId);else if(actionName==='up')state.items=moveBatchItem(state.items,queueId,-1);else if(actionName==='down')state.items=moveBatchItem(state.items,queueId,1);
  if(!state.items.some(item=>item.queueId===state.selectedId))state.selectedId=state.items[0]?.queueId||'';render();
}
function layoutAssist(item){
  const source=item.sourceCandidate||{},caption=source.caption||null,structure=['table','panel-group','panel'].includes(item.kind)?{schemaVersion:'1.0',type:'alp-pdf-structure-assist',sourceMode:source.labelSource||'batch-queue',tableCount:item.kind==='table'?1:0,panelGroupCount:item.kind==='panel-group'?1:0,panelCount:item.kind==='panel'?1:Number(source.panelCount)||0,selectedTarget:{id:source.id,kind:item.kind,parentId:source.parentId,label:source.label,score:source.score,crop:clone(item.crop),normalized:clone(item.normalized),method:source.method,rows:source.rows,columns:source.columns,row:source.row,column:source.column,panelCount:source.panelCount,panelLabel:source.panelLabel,labelSource:source.labelSource,labelConfidence:source.labelConfidence},reviewRequired:true}:null;
  return {schemaVersion:'1.0',type:'alp-pdf-layout-assist',deskew:{angle:0,confidence:0,applied:false,method:''},candidateCount:1,selectedCandidate:{id:source.id,score:source.score,crop:clone(item.crop),normalized:clone(item.normalized),method:source.method},captionLink:caption?{schemaVersion:'1.0',type:'alp-pdf-caption-link-assist',sourceMode:caption.source,captionCount:1,linkCount:1,selectedLink:{id:`batch-caption-${source.id}`,reference:caption.reference,figureNumber:caption.figureNumber,suffix:caption.suffix,canonical:caption.canonical,captionText:caption.captionText,captionSource:caption.source,candidateId:source.parentCandidateId||source.id,score:caption.score,relation:'batch-inherited',gap:0,overlap:1},reviewRequired:true}:undefined,structureAssist:structure||undefined,reviewRequired:true};
}
async function buildAssets(items=state.items.filter(item=>item.include!==false)){
  await ensureChecksums(items);const sourceIntake=intake(),questionIds=state.record.context?.questionId?[state.record.context.questionId]:[];
  return items.map(item=>{const page=pageForItem(item);return buildFigureAssetFromCrop({intake:sourceIntake,assetId:item.assetId,type:item.kind==='table'?'table':'figure',figureNumber:item.figureNumber,sourcePage:item.pageNumber,titleEn:item.titleEn,titleKo:item.titleKo,altEn:item.altEn,altKo:item.altKo,deliveryPath:item.deliveryPath,pageImageFileName:page.fileName,pageImageChecksum:state.pageChecksums[page.pageKey],imageWidth:page.renderedWidth,imageHeight:page.renderedHeight,crop:item.crop,layoutAssist:layoutAssist(item),questionIds,conceptIds:[]});});
}
async function cropBlob(item){const page=pageForItem(item),image=await ensurePageImage(page.pageKey);return new Promise((resolve,reject)=>{const target=document.createElement('canvas');target.width=item.crop.width;target.height=item.crop.height;target.getContext('2d',{alpha:false}).drawImage(image,item.crop.x,item.crop.y,item.crop.width,item.crop.height,0,0,item.crop.width,item.crop.height);target.toBlob(blob=>{target.width=0;target.height=0;blob?resolve(blob):reject(new Error(`${item.assetId} PNG 생성 실패`));},'image/png');});}
function outputStem(items=[]){const pages=[...new Set(items.map(item=>item.pageNumber))].sort((a,b)=>a-b);return pages.length===1?`pdf-page-${pages[0]}`:`pdf-pages-${pages[0]}-${pages.at(-1)}`;}
async function packageFiles(){
  const validation=renderValidation();if(!validation.valid)return;state.busy=true;renderValidation();setStatus('여러 페이지의 PNG와 Evidence를 순차 생성하고 있습니다.');
  try{
    const items=validation.items,assets=await buildAssets(items),files=[];
    for(let index=0;index<items.length;index+=1){const item=items[index],asset=assets[index];setStatus(`PDF ${item.pageNumber}페이지 · PNG ${index+1}/${items.length} 생성 중`);files.push({name:safePath(item.deliveryPath,`${item.assetId}.png`),data:await cropBlob(item)});files.push({name:`evidence/${item.assetId}-crop-evidence.json`,data:JSON.stringify(createFigureCropEvidence(asset),null,2)+'\n'});await new Promise(resolve=>setTimeout(resolve,0));}
    const manifest=buildBatchManifest({record:state.record,items,assets,pageImageChecksums:state.pageChecksums});files.push({name:'batch-manifest.json',data:JSON.stringify(manifest,null,2)+'\n'});files.push({name:'media-assets-draft.json',data:JSON.stringify(assets,null,2)+'\n'});
    setStatus('ZIP 생성 중');const zip=await createStoredZip(files);download(`${outputStem(items)}-batch-${items.length}.zip`,zip);setStatus(`${validation.pageCount}개 페이지에서 ${items.length}개 PNG와 Evidence를 생성했습니다.`);toast('다중 페이지 추출 ZIP을 다운로드했습니다.','success');
  }catch(error){setStatus(error.message||'다중 페이지 ZIP 생성에 실패했습니다.');toast(state.status,'warning');}finally{state.busy=false;renderValidation();}
}
async function registerAssets(){
  const validation=renderValidation();if(!validation.valid)return;
  try{const assets=await buildAssets(validation.items);for(const asset of assets)state.registry=upsertFigureAssetRegistry(state.registry,asset);localStorage.setItem(MEDIA_EDITOR_STORAGE_KEY,JSON.stringify(state.registry));setStatus(`${assets.length}개 자산을 Figure Library 편집본에 draft로 등록했습니다.`);$('openFigureLibrary').classList.remove('hidden');toast('Figure Library 초안 등록을 완료했습니다.','success');}catch(error){toast(error.message||'초안 등록에 실패했습니다.','warning');}
}
async function downloadManifest(){const validation=renderValidation();if(!validation.valid)return;const assets=await buildAssets(validation.items),manifest=buildBatchManifest({record:state.record,items:validation.items,assets,pageImageChecksums:state.pageChecksums});download(`${outputStem(validation.items)}-batch-manifest.json`,new Blob([JSON.stringify(manifest,null,2)+'\n'],{type:'application/json'}));}
async function init(){
  const params=new URLSearchParams(location.search),handoffId=params.get('handoff');if(!handoffId)throw new Error('일괄 추출 handoff ID가 없습니다.');
  state.record=await readPdfBatchHandoff(handoffId);if(!state.record)throw new Error('일괄 추출 데이터가 없거나 만료되었습니다. PDF Page Renderer에서 다시 전달하세요.');
  if(!Array.isArray(state.record.pages)||!state.record.pages.length)state.record.pages=[{pageKey:`page-${state.record.source.pageNumber}`,pageNumber:state.record.source.pageNumber,renderedWidth:state.record.source.renderedWidth,renderedHeight:state.record.source.renderedHeight,rotation:state.record.source.rotation,scale:state.record.source.scale,fileName:state.record.fileName,mimeType:state.record.mimeType,blob:state.record.blob}];
  const returnUrl=params.get('return')||state.record.context?.returnUrl;if(returnUrl){$('returnToRenderer').href=returnUrl;$('returnToRenderer').classList.remove('hidden');}
  const baseRegistry=await fetch('data/media-assets.json',{cache:'no-store'}).then(response=>response.json());state.registry=readJson(MEDIA_EDITOR_STORAGE_KEY)||baseRegistry;
  const session=readJson(`${SESSION_PREFIX}${handoffId}`),recordKeys=state.record.pages.map(page=>page.pageKey).sort().join('|'),sessionKeys=(session?.pageKeys||[]).sort().join('|');state.items=session?.pdfChecksum===state.record.source.pdfChecksum&&sessionKeys===recordKeys?session.items:clone(state.record.queue);state.selectedId=session?.selectedId||state.items[0]?.queueId||'';
  setStatus(`${state.record.pages.length}개 페이지에서 ${state.items.length}개 추출 항목을 불러왔습니다.`);render();
}
function bind(){
  $('batchItemList').addEventListener('input',event=>{const card=event.target.closest('[data-queue-id]'),field=event.target.dataset.field;if(card&&field)updateItem(card.dataset.queueId,field,event.target.type==='checkbox'?event.target.checked:event.target.value);});
  $('batchItemList').addEventListener('click',event=>{const card=event.target.closest('[data-queue-id]'),actionName=event.target.closest('[data-action]')?.dataset.action;if(card&&actionName)action(card.dataset.queueId,actionName);});
  $('downloadBatchZip').addEventListener('click',()=>packageFiles());$('registerBatchAssets').addEventListener('click',()=>registerAssets());$('downloadBatchManifest').addEventListener('click',()=>downloadManifest());init().catch(error=>{setStatus(error.message);$('batchValidation').innerHTML=`<p>${escapeHtml(error.message)}</p>`;toast(error.message,'warning');});
}
document.addEventListener('DOMContentLoaded',bind);
