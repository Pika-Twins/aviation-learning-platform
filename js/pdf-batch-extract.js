import {MEDIA_EDITOR_STORAGE_KEY,buildFigureAssetFromCrop,createFigureCropEvidence,upsertFigureAssetRegistry} from './figure-crop-engine.js';
import {buildBatchManifest,moveBatchItem,removeBatchItem,validateBatchQueue} from './pdf-batch-extract-engine.js';
import {readPdfBatchHandoff} from './pdf-batch-extract-handoff.js';
import {createStoredZip} from './zip-store.js';

const SESSION_PREFIX='alp-pdf-batch-extract-v1:';
const $=id=>document.getElementById(id);
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
let state={record:null,items:[],image:null,pageImageChecksum:'',registry:null,selectedId:'',busy:false,status:'전달 데이터 확인 중'};

function readJson(key){try{return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}}
function toast(message,tone='info'){dispatchEvent(new CustomEvent('alp:toast',{detail:{message,tone}}));const el=$('toast');if(el){el.textContent=message;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),2400);}}
function clone(value){return JSON.parse(JSON.stringify(value??{}));}
function download(name,blob){const url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function digest(blob){const buffer=await blob.arrayBuffer(),hash=await crypto.subtle.digest('SHA-256',buffer);return `sha256:${[...new Uint8Array(hash)].map(byte=>byte.toString(16).padStart(2,'0')).join('')}`;}
function safePath(value,fallback){const path=String(value||fallback).replace(/\\/g,'/').replace(/^\/+|\.\.(?:\/|$)/g,'').replace(/\/+/g,'/');return path||fallback;}
function intake(){
  const saved=readJson('alp-pdf-intake-v1')?.intake;if(saved?.source?.checksum===state.record?.source?.pdfChecksum)return saved;
  return {intakeId:state.record?.source?.intakeId||`PDF-BATCH-${Date.now()}`,source:{fileName:state.record?.source?.pdfFileName,checksum:state.record?.source?.pdfChecksum,pageRange:{start:state.record?.source?.pageNumber,end:state.record?.source?.pageNumber}},target:{bankId:saved?.target?.bankId||'UNASSIGNED'}};
}
function persist(){if(!state.record)return;localStorage.setItem(`${SESSION_PREFIX}${state.record.id}`,JSON.stringify({handoffId:state.record.id,pdfChecksum:state.record.source.pdfChecksum,pageNumber:state.record.source.pageNumber,updatedAt:new Date().toISOString(),items:state.items,selectedId:state.selectedId}));}
function selected(){return state.items.find(item=>item.queueId===state.selectedId)||state.items[0]||null;}
function setStatus(message){state.status=message;$('batchStatus').textContent=message;}

function renderSummary(){
  const validation=validateBatchQueue(state.items,{imageWidth:state.record?.source?.renderedWidth||1,imageHeight:state.record?.source?.renderedHeight||1}),source=state.record?.source||{};
  const values=[['PDF',source.pdfFileName||'—'],['페이지',source.pageNumber?`${source.pageNumber} / ${source.pageCount}`:'—'],['추출 항목',`${validation.itemCount}개`],['Crop 픽셀',`${(validation.pixels/1000000).toFixed(1)}MP`]];
  $('batchSummary').innerHTML=values.map(([label,value])=>`<article><span>${label}</span><strong>${escapeHtml(value)}</strong></article>`).join('');
}
function renderPreview(){
  const item=selected(),canvas=$('batchSourceCanvas'),context=canvas.getContext('2d');if(!state.image)return;
  canvas.width=state.image.naturalWidth;canvas.height=state.image.naturalHeight;context.clearRect(0,0,canvas.width,canvas.height);context.drawImage(state.image,0,0);
  if(item?.crop){context.save();context.fillStyle='rgba(15,23,42,.22)';context.strokeStyle='#e11d48';context.lineWidth=Math.max(4,canvas.width/500);context.setLineDash([Math.max(10,canvas.width/110),Math.max(6,canvas.width/180)]);context.fillRect(item.crop.x,item.crop.y,item.crop.width,item.crop.height);context.strokeRect(item.crop.x,item.crop.y,item.crop.width,item.crop.height);context.restore();$('batchPreviewState').textContent=`${item.sourceCandidate?.label||item.candidateId} · ${item.crop.width} × ${item.crop.height}px`;}else $('batchPreviewState').textContent='항목 대기';
}
function itemCard(item,index){
  const active=selected()?.queueId===item.queueId,warnings=[];if(!item.altEn||!item.altKo)warnings.push('대체텍스트 미완성');
  return `<article class="batch-edit-card ${active?'active':''}" data-queue-id="${escapeHtml(item.queueId)}"><header><label class="batch-include"><input type="checkbox" data-field="include" ${item.include!==false?'checked':''}/> 포함</label><button type="button" class="batch-select-preview" data-action="preview"><span>${index+1}. ${escapeHtml(item.sourceCandidate?.label||item.candidateId)}</span><small>${escapeHtml(item.kind)} · ${item.crop.width} × ${item.crop.height}px</small></button><div class="batch-card-actions"><button type="button" data-action="up" ${index===0?'disabled':''}>↑</button><button type="button" data-action="down" ${index===state.items.length-1?'disabled':''}>↓</button><button type="button" data-action="remove">삭제</button></div></header><div class="batch-form-grid"><label>Asset ID<input data-field="assetId" value="${escapeHtml(item.assetId)}"/></label><label>Figure 번호<input data-field="figureNumber" inputmode="numeric" value="${escapeHtml(item.figureNumber)}"/></label><label>영문 제목<input data-field="titleEn" value="${escapeHtml(item.titleEn)}"/></label><label>한국어 제목<input data-field="titleKo" value="${escapeHtml(item.titleKo)}"/></label><label>영문 대체텍스트<textarea data-field="altEn">${escapeHtml(item.altEn)}</textarea></label><label>한국어 대체텍스트<textarea data-field="altKo">${escapeHtml(item.altKo)}</textarea></label><label class="batch-path">저장 경로<input data-field="deliveryPath" value="${escapeHtml(item.deliveryPath)}"/></label></div>${warnings.length?`<p class="batch-card-warning">${warnings.join(' · ')}</p>`:''}</article>`;
}
function errorLabel(code){const base=String(code).split(':')[0];return {'batch-empty':'추출 항목이 없습니다.','batch-item-limit':'20개 항목 제한을 초과했습니다.','batch-pixel-budget-exceeded':'총 Crop 픽셀이 4천만 픽셀을 초과했습니다.','asset-id-missing':'Asset ID가 비어 있습니다.','asset-id-invalid':'Asset ID 형식이 올바르지 않습니다.','asset-id-duplicate':'Asset ID가 중복되었습니다.','title-missing':'영문·한국어 제목이 필요합니다.','delivery-path-missing':'저장 경로가 필요합니다.','crop-too-small':'Crop 영역이 너무 작습니다.'}[base]||code;}
function renderValidation(){
  const validation=validateBatchQueue(state.items,{imageWidth:state.record?.source?.renderedWidth||1,imageHeight:state.record?.source?.renderedHeight||1});
  $('batchValidation').innerHTML=[...validation.errors.map(item=>`<p>${escapeHtml(errorLabel(item))}</p>`),...validation.warnings.slice(0,8).map(()=>'<p class="warning">대체텍스트 미완성 항목이 있습니다.</p>')].join('');
  $('downloadBatchZip').disabled=!validation.valid||state.busy;$('registerBatchAssets').disabled=!validation.valid||state.busy;$('downloadBatchManifest').disabled=!validation.valid||state.busy;
  $('batchWorkspaceState').textContent=state.busy?'처리 중':validation.valid?'준비 완료':'입력 확인';$('batchWorkspaceState').className=`render-state ${state.busy?'busy':validation.valid?'ready':'error'}`;
  return validation;
}
function render(){renderSummary();$('batchItemList').innerHTML=state.items.map(itemCard).join('')||'<div class="empty-state">추출 항목이 없습니다.</div>';renderPreview();renderValidation();persist();}

function updateItem(queueId,field,value){const item=state.items.find(entry=>entry.queueId===queueId);if(!item)return;item[field]=field==='include'?Boolean(value):value;if(field==='assetId'&&(!item.deliveryPath||/assets\/figures\/[^/]+\.png$/i.test(item.deliveryPath)))item.deliveryPath=`assets/figures/${String(value||'figure')}.png`;renderSummary();renderValidation();persist();}
function action(queueId,action){
  if(action==='preview'){state.selectedId=queueId;render();return;}
  if(action==='remove')state.items=removeBatchItem(state.items,queueId);else if(action==='up')state.items=moveBatchItem(state.items,queueId,-1);else if(action==='down')state.items=moveBatchItem(state.items,queueId,1);
  if(!state.items.some(item=>item.queueId===state.selectedId))state.selectedId=state.items[0]?.queueId||'';render();
}
function layoutAssist(item){
  const source=item.sourceCandidate||{},caption=source.caption||null,structure=['table','panel-group','panel'].includes(item.kind)?{schemaVersion:'1.0',type:'alp-pdf-structure-assist',sourceMode:source.labelSource||'batch-queue',tableCount:item.kind==='table'?1:0,panelGroupCount:item.kind==='panel-group'?1:0,panelCount:item.kind==='panel'?1:Number(source.panelCount)||0,selectedTarget:{id:source.id,kind:item.kind,parentId:source.parentId,label:source.label,score:source.score,crop:clone(item.crop),normalized:clone(item.normalized),method:source.method,rows:source.rows,columns:source.columns,row:source.row,column:source.column,panelCount:source.panelCount,panelLabel:source.panelLabel,labelSource:source.labelSource,labelConfidence:source.labelConfidence},reviewRequired:true}:null;
  return {schemaVersion:'1.0',type:'alp-pdf-layout-assist',deskew:{angle:0,confidence:0,applied:false,method:''},candidateCount:1,selectedCandidate:{id:source.id,score:source.score,crop:clone(item.crop),normalized:clone(item.normalized),method:source.method},captionLink:caption?{schemaVersion:'1.0',type:'alp-pdf-caption-link-assist',sourceMode:caption.source,captionCount:1,linkCount:1,selectedLink:{id:`batch-caption-${source.id}`,reference:caption.reference,figureNumber:caption.figureNumber,suffix:caption.suffix,canonical:caption.canonical,captionText:caption.captionText,captionSource:caption.source,candidateId:source.parentCandidateId||source.id,score:caption.score,relation:'batch-inherited',gap:0,overlap:1},reviewRequired:true}:undefined,structureAssist:structure||undefined,reviewRequired:true};
}
function buildAssets(){
  const source=state.record.source,sourceIntake=intake(),questionIds=state.record.context?.questionId?[state.record.context.questionId]:[];
  return state.items.filter(item=>item.include!==false).map(item=>buildFigureAssetFromCrop({intake:sourceIntake,assetId:item.assetId,type:item.kind==='table'?'table':'figure',figureNumber:item.figureNumber,sourcePage:item.pageNumber,titleEn:item.titleEn,titleKo:item.titleKo,altEn:item.altEn,altKo:item.altKo,deliveryPath:item.deliveryPath,pageImageFileName:state.record.fileName,pageImageChecksum:state.pageImageChecksum,imageWidth:source.renderedWidth,imageHeight:source.renderedHeight,crop:item.crop,layoutAssist:layoutAssist(item),questionIds,conceptIds:[]}));
}
function cropBlob(item){return new Promise((resolve,reject)=>{const target=document.createElement('canvas');target.width=item.crop.width;target.height=item.crop.height;target.getContext('2d',{alpha:false}).drawImage(state.image,item.crop.x,item.crop.y,item.crop.width,item.crop.height,0,0,item.crop.width,item.crop.height);target.toBlob(blob=>{target.width=0;target.height=0;blob?resolve(blob):reject(new Error(`${item.assetId} PNG 생성 실패`));},'image/png');});}
async function packageFiles(){
  const validation=renderValidation();if(!validation.valid)return;state.busy=true;renderValidation();setStatus('PNG와 Evidence를 순차 생성하고 있습니다.');
  try{
    const items=validation.items,assets=buildAssets(),files=[];
    for(let index=0;index<items.length;index+=1){const item=items[index],asset=assets[index];setStatus(`PNG ${index+1}/${items.length} 생성 중`);files.push({name:safePath(item.deliveryPath,`${item.assetId}.png`),data:await cropBlob(item)});files.push({name:`evidence/${item.assetId}-crop-evidence.json`,data:JSON.stringify(createFigureCropEvidence(asset),null,2)+'\n'});await new Promise(resolve=>setTimeout(resolve,0));}
    const manifest=buildBatchManifest({record:state.record,items,assets,pageImageChecksum:state.pageImageChecksum});files.push({name:'batch-manifest.json',data:JSON.stringify(manifest,null,2)+'\n'});files.push({name:'media-assets-draft.json',data:JSON.stringify(assets,null,2)+'\n'});
    setStatus('ZIP 생성 중');const zip=await createStoredZip(files);download(`pdf-page-${state.record.source.pageNumber}-batch-${items.length}.zip`,zip);setStatus(`${items.length}개 PNG와 Evidence ZIP을 생성했습니다.`);toast('일괄 추출 ZIP을 다운로드했습니다.','success');
  }catch(error){setStatus(error.message||'일괄 ZIP 생성에 실패했습니다.');toast(state.status,'warning');}finally{state.busy=false;renderValidation();}
}
function registerAssets(){
  const validation=renderValidation();if(!validation.valid)return;
  try{const assets=buildAssets();for(const asset of assets)state.registry=upsertFigureAssetRegistry(state.registry,asset);localStorage.setItem(MEDIA_EDITOR_STORAGE_KEY,JSON.stringify(state.registry));setStatus(`${assets.length}개 자산을 Figure Library 편집본에 draft로 등록했습니다.`);$('openFigureLibrary').classList.remove('hidden');toast('Figure Library 초안 등록을 완료했습니다.','success');}catch(error){toast(error.message||'초안 등록에 실패했습니다.','warning');}
}
function downloadManifest(){const validation=renderValidation();if(!validation.valid)return;const assets=buildAssets(),manifest=buildBatchManifest({record:state.record,items:validation.items,assets,pageImageChecksum:state.pageImageChecksum});download(`pdf-page-${state.record.source.pageNumber}-batch-manifest.json`,new Blob([JSON.stringify(manifest,null,2)+'\n'],{type:'application/json'}));}
async function loadImage(blob){const url=URL.createObjectURL(blob),image=new Image();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('렌더링 페이지 이미지를 읽을 수 없습니다.'));image.src=url;});state.image=image;URL.revokeObjectURL(url);}
async function init(){
  const params=new URLSearchParams(location.search),handoffId=params.get('handoff');if(!handoffId)throw new Error('일괄 추출 handoff ID가 없습니다.');
  state.record=await readPdfBatchHandoff(handoffId);if(!state.record)throw new Error('일괄 추출 데이터가 없거나 만료되었습니다. PDF Page Renderer에서 다시 전달하세요.');
  const returnUrl=params.get('return')||state.record.context?.returnUrl;if(returnUrl){$('returnToRenderer').href=returnUrl;$('returnToRenderer').classList.remove('hidden');}
  const [checksum,baseRegistry]=await Promise.all([digest(state.record.blob),fetch('data/media-assets.json',{cache:'no-store'}).then(response=>response.json())]);state.pageImageChecksum=checksum;state.registry=readJson(MEDIA_EDITOR_STORAGE_KEY)||baseRegistry;
  const session=readJson(`${SESSION_PREFIX}${handoffId}`);state.items=session?.pdfChecksum===state.record.source.pdfChecksum&&session?.pageNumber===state.record.source.pageNumber?session.items:clone(state.record.queue);state.selectedId=session?.selectedId||state.items[0]?.queueId||'';
  await loadImage(state.record.blob);setStatus(`${state.items.length}개 추출 항목을 불러왔습니다.`);render();
  $('batchItemList').addEventListener('click',event=>{const card=event.target.closest('[data-queue-id]'),name=event.target.closest('[data-action]')?.dataset.action;if(card&&name)action(card.dataset.queueId,name);});
  $('batchItemList').addEventListener('input',event=>{const card=event.target.closest('[data-queue-id]'),field=event.target.dataset.field;if(card&&field)updateItem(card.dataset.queueId,field,field==='include'?event.target.checked:event.target.value);});
  $('downloadBatchZip').addEventListener('click',packageFiles);$('registerBatchAssets').addEventListener('click',registerAssets);$('downloadBatchManifest').addEventListener('click',downloadManifest);
}
document.addEventListener('DOMContentLoaded',()=>init().catch(error=>{setStatus(error.message);toast(error.message,'warning');$('batchWorkspaceState').textContent='오류';$('batchWorkspaceState').className='render-state error';}));
