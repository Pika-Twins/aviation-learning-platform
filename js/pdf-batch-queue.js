import './pdf-table-data-transfer.js';
import {PDF_BATCH_ITEM_LIMIT,PDF_BATCH_PAGE_LIMIT,addBatchCandidate,buildAvailableBatchCandidates,moveBatchItem,removeBatchItem,validateBatchQueue} from './pdf-batch-extract-engine.js';
import {savePdfBatchHandoff} from './pdf-batch-extract-handoff.js';
import {crossPageSessionId,readCrossPageBatchSession,saveCrossPageBatchSession} from './pdf-cross-page-batch-session.js';

const $=id=>document.getElementById(id);
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
let state={available:[],queue:[],pages:[],source:null,busy:false,sessionId:'',restoredChecksum:''};

function canvas(){return $('pdfPageCanvas');}
function readDataset(name){try{return JSON.parse(canvas()?.dataset?.[name]||'null');}catch{return null;}}
function rendered(){return Boolean(canvas()?.width&&canvas()?.height&&$('renderEmpty')?.classList.contains('hidden'));}
function toast(message,tone='info'){dispatchEvent(new CustomEvent('alp:toast',{detail:{message,tone}}));}
function readIntake(){try{return JSON.parse(localStorage.getItem('alp-pdf-intake-v1')||'null')?.intake||null;}catch{return null;}}
function currentPageKey(source=state.source){if(!source)return '';return `page-${source.pageNumber}-r${Math.round(Number(source.rotation)||0)}-${source.renderedWidth||source.width}x${source.renderedHeight||source.height}`;}
function currentPage(){if(!state.source)return null;return {pageKey:currentPageKey(),pageNumber:state.source.pageNumber,renderedWidth:state.source.renderedWidth||state.source.width,renderedHeight:state.source.renderedHeight||state.source.height,rotation:Number(state.source.rotation)||0,scale:Number(state.source.scale)||1,fileName:state.source.fileName||`pdf-page-${state.source.pageNumber}.png`,mimeType:'image/png'};}
function candidateIdentity(candidate={}){return `${candidate.pageNumber||1}:${candidate.id||candidate.candidateId||''}`;}
function queuedCandidate(candidate={}){const identity=candidateIdentity(candidate);return state.queue.some(item=>`${item.pageNumber||1}:${item.candidateId||''}`===identity);}
function referencedPageKeys(){return new Set(state.queue.map(item=>item.pageKey).filter(Boolean));}
function prunePages(){const keys=referencedPageKeys();state.pages=state.pages.filter(page=>keys.has(page.pageKey));}
function canvasBlob(){return new Promise((resolve,reject)=>canvas().toBlob(blob=>blob?resolve(blob):reject(new Error('페이지 스냅샷 PNG 생성에 실패했습니다.')),'image/png'));}
function combinedStructureAssist(){const structure=readDataset('structureAssist')||{},chart=readDataset('chartAssist')||{};return {...structure,targets:[...(Array.isArray(structure.targets)?structure.targets:[]),...(Array.isArray(chart.targets)?chart.targets:[])]};}

async function ensureCurrentPageSnapshot(){
  const page=currentPage();if(!page)throw new Error('현재 페이지 정보가 없습니다.');const existing=state.pages.find(item=>item.pageKey===page.pageKey);if(existing)return existing;
  if(state.pages.length>=PDF_BATCH_PAGE_LIMIT)throw new Error(`페이지 스냅샷은 최대 ${PDF_BATCH_PAGE_LIMIT}개까지 저장할 수 있습니다.`);
  const blob=await canvasBlob(),record={...page,blob};state.pages.push(record);await persistSession();return record;
}
async function persistSession(){if(!state.source?.pdfChecksum)return null;state.sessionId=state.sessionId||crossPageSessionId(state.source.pdfChecksum);return saveCrossPageBatchSession({id:state.sessionId,pdfChecksum:state.source.pdfChecksum,pdfFileName:state.source.pdfFileName,pageCount:state.source.pageCount,pages:state.pages,queue:state.queue,currentPageNumber:state.source.pageNumber});}
async function restoreSession(source={}){
  if(!source.pdfChecksum||state.restoredChecksum===source.pdfChecksum)return;state={...state,available:[],queue:[],pages:[],sessionId:crossPageSessionId(source.pdfChecksum),restoredChecksum:source.pdfChecksum};
  try{const saved=await readCrossPageBatchSession(state.sessionId);if(saved?.pdfChecksum===source.pdfChecksum){state.queue=Array.isArray(saved.queue)?saved.queue:[];state.pages=Array.isArray(saved.pages)?saved.pages:[];if(state.queue.length)toast(`${new Set(state.queue.map(item=>item.pageNumber)).size}개 페이지의 추출 큐를 복원했습니다.`,'success');}}
  catch(error){console.warn(error);toast('이전 다중 페이지 큐를 복원하지 못했습니다. 새 큐로 시작합니다.','warning');}
}

function refreshAvailable(){
  if(!rendered()||!state.source){state.available=[];renderPanel();return;}
  const page=currentPage();state.available=buildAvailableBatchCandidates({layoutCandidates:readDataset('layoutCandidates')||[],structureAssist:combinedStructureAssist(),captionAssist:readDataset('captionAssist')||{},pageNumber:page.pageNumber,pageKey:page.pageKey,imageWidth:page.renderedWidth,imageHeight:page.renderedHeight,rotation:page.rotation,scale:page.scale,fileName:page.fileName});renderPanel();
}
function availableRows(){if(!state.available.length)return '<div class="empty-state compact">현재 페이지의 레이아웃·표·패널·차트 분석 후 후보를 새로고침하세요.</div>';return state.available.map(candidate=>{const queued=queuedCandidate(candidate);return `<button type="button" class="batch-candidate ${queued?'active':''}" data-batch-candidate="${escapeHtml(candidate.candidateKey)}" ${queued?'disabled':''}><span><strong>${escapeHtml(candidate.label)}</strong><small>페이지 ${candidate.pageNumber} · ${escapeHtml(candidate.kind)} · ${candidate.crop.width} × ${candidate.crop.height}px</small></span><span>${queued?'추가됨':'큐 추가'}</span></button>`;}).join('');}
function queueRows(){if(!state.queue.length)return `<div class="empty-state compact">최대 ${PDF_BATCH_ITEM_LIMIT}개 후보와 ${PDF_BATCH_PAGE_LIMIT}개 페이지를 추가할 수 있습니다.</div>`;return state.queue.map((item,index)=>`<article class="batch-queue-row" data-batch-queue="${escapeHtml(item.queueId)}"><span class="batch-order">${index+1}</span><div><strong>${escapeHtml(item.sourceCandidate?.label||item.candidateId)}</strong><small>페이지 ${item.pageNumber} · ${escapeHtml(item.assetId)} · ${item.crop.width} × ${item.crop.height}px</small></div><div class="batch-row-actions"><button type="button" data-batch-action="up" ${index===0?'disabled':''}>↑</button><button type="button" data-batch-action="down" ${index===state.queue.length-1?'disabled':''}>↓</button><button type="button" data-batch-action="remove">×</button></div></article>`).join('');}
function renderPanel(){
  const validation=validateBatchQueue(state.queue,{pages:state.pages});$('batchQueueState').textContent=state.busy?'저장 중':state.queue.length?`${state.queue.length}/${PDF_BATCH_ITEM_LIMIT} · ${validation.pageCount}p`:'대기';$('batchQueueState').className=`render-state ${state.busy?'busy':state.queue.length?'ready':''}`.trim();$('batchCandidateList').innerHTML=availableRows();$('batchQueueList').innerHTML=queueRows();$('refreshBatchCandidates').disabled=!rendered()||state.busy;$('addAllBatchCandidates').disabled=!state.available.length||state.queue.length>=PDF_BATCH_ITEM_LIMIT||state.busy;$('clearBatchQueue').disabled=!state.queue.length||state.busy;$('sendToBatchExtract').disabled=!validation.itemCount||validation.pageKeys.some(key=>!state.pages.some(page=>page.pageKey===key))||state.busy;$('batchQueueSummary').textContent=state.queue.length?`${validation.pageCount}개 페이지 · Crop ${(validation.pixels/1000000).toFixed(1)}MP · 페이지 스냅샷 ${(validation.sourcePixels/1000000).toFixed(1)}MP`:'페이지를 이동해도 큐가 유지됩니다. 후보를 추가할 때 해당 페이지 스냅샷이 IndexedDB에 저장됩니다.';
}
async function addCandidate(key){const candidate=state.available.find(item=>item.candidateKey===key);if(!candidate)return;if(queuedCandidate(candidate)){toast('같은 페이지의 같은 후보가 이미 큐에 있습니다.','warning');return;}state.busy=true;renderPanel();try{await ensureCurrentPageSnapshot();const before=state.queue.length;state.queue=addBatchCandidate(state.queue,candidate,{pageNumber:state.source?.pageNumber,imageWidth:canvas().width,imageHeight:canvas().height,rotation:state.source?.rotation,scale:state.source?.scale});if(state.queue.length===before)toast('큐 제한에 도달했습니다.','warning');await persistSession();}catch(error){toast(error.message||'후보를 추가하지 못했습니다.','warning');}finally{state.busy=false;renderPanel();}}
async function addAll(){if(!state.available.length)return;state.busy=true;renderPanel();try{await ensureCurrentPageSnapshot();for(const candidate of state.available){if(state.queue.length>=PDF_BATCH_ITEM_LIMIT)break;if(!queuedCandidate(candidate))state.queue=addBatchCandidate(state.queue,candidate,{pageNumber:state.source?.pageNumber,imageWidth:canvas().width,imageHeight:canvas().height,rotation:state.source?.rotation,scale:state.source?.scale});}await persistSession();}catch(error){toast(error.message||'현재 페이지 후보를 추가하지 못했습니다.','warning');}finally{state.busy=false;renderPanel();}}
async function queueAction(queueId,action){if(action==='remove')state.queue=removeBatchItem(state.queue,queueId);else if(action==='up')state.queue=moveBatchItem(state.queue,queueId,-1);else if(action==='down')state.queue=moveBatchItem(state.queue,queueId,1);prunePages();renderPanel();await persistSession().catch(console.warn);}
async function clearQueue(){state.queue=[];state.pages=[];renderPanel();await persistSession().catch(console.warn);}
async function sendBatch(){
  if(state.busy||!state.queue.length||!state.source)return;const validation=validateBatchQueue(state.queue,{pages:state.pages});if(!validation.itemCount)return;const missing=validation.pageKeys.filter(key=>!state.pages.some(page=>page.pageKey===key));if(missing.length){toast('일부 페이지 스냅샷이 없습니다. 해당 항목을 제거하고 다시 추가하세요.','warning');return;}state.busy=true;renderPanel();
  try{const intake=readIntake(),pages=state.pages.filter(page=>validation.pageKeys.includes(page.pageKey)),record=await savePdfBatchHandoff({pages,pdfFileName:state.source.pdfFileName,pdfChecksum:state.source.pdfChecksum,pageCount:state.source.pageCount,intakeId:intake?.intakeId,questionId:state.source.questionId,returnUrl:location.href,queue:state.queue});await persistSession();location.href=`pdf-batch-extract.html?handoff=${encodeURIComponent(record.id)}&return=${encodeURIComponent(location.href)}`;}
  catch(error){state.busy=false;renderPanel();toast(error.message||'다중 페이지 추출 작업공간 전달에 실패했습니다.','warning');}
}
async function onPageRendered(event){const source={...(event?.detail||{})};await restoreSession(source);state.source=source;refreshAvailable();renderPanel();}
function bind(){
  $('refreshBatchCandidates').addEventListener('click',refreshAvailable);$('addAllBatchCandidates').addEventListener('click',()=>addAll());$('clearBatchQueue').addEventListener('click',()=>clearQueue());$('sendToBatchExtract').addEventListener('click',()=>sendBatch());$('batchCandidateList').addEventListener('click',event=>{const key=event.target.closest('[data-batch-candidate]')?.dataset.batchCandidate;if(key)addCandidate(key);});$('batchQueueList').addEventListener('click',event=>{const row=event.target.closest('[data-batch-queue]'),action=event.target.closest('[data-batch-action]')?.dataset.batchAction;if(row&&action)queueAction(row.dataset.batchQueue,action);});
  addEventListener('alp:pdf-page-rendered',event=>onPageRendered(event).catch(error=>toast(error.message||'다중 페이지 큐 초기화에 실패했습니다.','warning')));addEventListener('alp:pdf-layout-state',refreshAvailable);addEventListener('alp:pdf-caption-state',refreshAvailable);addEventListener('alp:pdf-structure-state',refreshAvailable);addEventListener('alp:pdf-chart-state',refreshAvailable);renderPanel();
}
document.addEventListener('DOMContentLoaded',bind);
