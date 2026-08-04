import './pdf-table-data-transfer.js';
import {PDF_BATCH_ITEM_LIMIT,addBatchCandidate,buildAvailableBatchCandidates,moveBatchItem,removeBatchItem,validateBatchQueue} from './pdf-batch-extract-engine.js';
import {savePdfBatchHandoff} from './pdf-batch-extract-handoff.js';

const $=id=>document.getElementById(id);
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
let state={available:[],queue:[],source:null,busy:false};

function canvas(){return $('pdfPageCanvas');}
function readDataset(name){try{return JSON.parse(canvas()?.dataset?.[name]||'null');}catch{return null;}}
function rendered(){return Boolean(canvas()?.width&&canvas()?.height&&$('renderEmpty')?.classList.contains('hidden'));}
function toast(message,tone='info'){dispatchEvent(new CustomEvent('alp:toast',{detail:{message,tone}}));}
function readIntake(){try{return JSON.parse(localStorage.getItem('alp-pdf-intake-v1')||'null')?.intake||null;}catch{return null;}}

function refreshAvailable(){
  if(!rendered()){state.available=[];renderPanel();return;}
  state.available=buildAvailableBatchCandidates({layoutCandidates:readDataset('layoutCandidates')||[],structureAssist:readDataset('structureAssist')||{},captionAssist:readDataset('captionAssist')||{},pageNumber:state.source?.pageNumber||1,imageWidth:canvas().width,imageHeight:canvas().height});
  renderPanel();
}
function availableRows(){
  if(!state.available.length)return '<div class="empty-state compact">레이아웃·표·패널 분석 후 후보를 새로고침하세요.</div>';
  return state.available.map(candidate=>{const queued=state.queue.some(item=>item.candidateId===candidate.id);return `<button type="button" class="batch-candidate ${queued?'active':''}" data-batch-candidate="${escapeHtml(candidate.id)}" ${queued?'disabled':''}><span><strong>${escapeHtml(candidate.label)}</strong><small>${escapeHtml(candidate.kind)} · ${candidate.crop.width} × ${candidate.crop.height}px</small></span><span>${queued?'추가됨':'큐 추가'}</span></button>`;}).join('');
}
function queueRows(){
  if(!state.queue.length)return '<div class="empty-state compact">최대 20개 후보를 추가할 수 있습니다.</div>';
  return state.queue.map((item,index)=>`<article class="batch-queue-row" data-batch-queue="${escapeHtml(item.queueId)}"><span class="batch-order">${index+1}</span><div><strong>${escapeHtml(item.sourceCandidate?.label||item.candidateId)}</strong><small>${escapeHtml(item.assetId)} · ${item.crop.width} × ${item.crop.height}px</small></div><div class="batch-row-actions"><button type="button" data-batch-action="up" ${index===0?'disabled':''}>↑</button><button type="button" data-batch-action="down" ${index===state.queue.length-1?'disabled':''}>↓</button><button type="button" data-batch-action="remove">×</button></div></article>`).join('');
}
function renderPanel(){
  const validation=validateBatchQueue(state.queue,{imageWidth:canvas()?.width||1,imageHeight:canvas()?.height||1});
  $('batchQueueState').textContent=state.busy?'전달 중':state.queue.length?`${state.queue.length}/${PDF_BATCH_ITEM_LIMIT}`:'대기';
  $('batchQueueState').className=`render-state ${state.busy?'busy':state.queue.length?'ready':''}`.trim();
  $('batchCandidateList').innerHTML=availableRows();$('batchQueueList').innerHTML=queueRows();
  $('refreshBatchCandidates').disabled=!rendered()||state.busy;$('addAllBatchCandidates').disabled=!state.available.length||state.queue.length>=PDF_BATCH_ITEM_LIMIT||state.busy;$('clearBatchQueue').disabled=!state.queue.length||state.busy;
  $('sendToBatchExtract').disabled=!validation.itemCount||state.busy;
  $('batchQueueSummary').textContent=state.queue.length?`총 ${(validation.pixels/1000000).toFixed(1)}MP · Batch Extract에서 ID·제목·대체텍스트를 최종 검수합니다.`:'후보를 추가하면 추출 순서와 자동 Asset ID가 표시됩니다.';
}
function addCandidate(id){const candidate=state.available.find(item=>item.id===id);if(!candidate)return;const before=state.queue.length;state.queue=addBatchCandidate(state.queue,candidate,{pageNumber:state.source?.pageNumber});if(state.queue.length===before)toast('이미 추가됐거나 큐 제한에 도달했습니다.','warning');renderPanel();}
function addAll(){for(const candidate of state.available){if(state.queue.length>=PDF_BATCH_ITEM_LIMIT)break;state.queue=addBatchCandidate(state.queue,candidate,{pageNumber:state.source?.pageNumber});}renderPanel();}
function queueAction(queueId,action){if(action==='remove')state.queue=removeBatchItem(state.queue,queueId);else if(action==='up')state.queue=moveBatchItem(state.queue,queueId,-1);else if(action==='down')state.queue=moveBatchItem(state.queue,queueId,1);renderPanel();}
function canvasBlob(){return new Promise((resolve,reject)=>canvas().toBlob(blob=>blob?resolve(blob):reject(new Error('일괄 추출용 PNG 생성에 실패했습니다.')),'image/png'));}
async function sendBatch(){
  if(state.busy||!state.queue.length||!state.source)return;state.busy=true;renderPanel();
  try{
    const blob=await canvasBlob(),intake=readIntake(),record=await savePdfBatchHandoff({blob,fileName:state.source.fileName||`pdf-page-${state.source.pageNumber}.png`,pdfFileName:state.source.pdfFileName,pdfChecksum:state.source.pdfChecksum,pageNumber:state.source.pageNumber,pageCount:state.source.pageCount,renderedWidth:canvas().width,renderedHeight:canvas().height,rotation:state.source.rotation,scale:state.source.scale,intakeId:intake?.intakeId,questionId:state.source.questionId,returnUrl:location.href,queue:state.queue});
    location.href=`pdf-batch-extract.html?handoff=${encodeURIComponent(record.id)}&return=${encodeURIComponent(location.href)}`;
  }catch(error){state.busy=false;renderPanel();toast(error.message||'일괄 추출 작업공간 전달에 실패했습니다.','warning');}
}
function reset(event){state={available:[],queue:[],source:{...(event?.detail||{})},busy:false};refreshAvailable();}
function bind(){
  $('refreshBatchCandidates').addEventListener('click',refreshAvailable);$('addAllBatchCandidates').addEventListener('click',addAll);$('clearBatchQueue').addEventListener('click',()=>{state.queue=[];renderPanel();});$('sendToBatchExtract').addEventListener('click',sendBatch);
  $('batchCandidateList').addEventListener('click',event=>{const id=event.target.closest('[data-batch-candidate]')?.dataset.batchCandidate;if(id)addCandidate(id);});
  $('batchQueueList').addEventListener('click',event=>{const row=event.target.closest('[data-batch-queue]'),action=event.target.closest('[data-batch-action]')?.dataset.batchAction;if(row&&action)queueAction(row.dataset.batchQueue,action);});
  addEventListener('alp:pdf-page-rendered',reset);addEventListener('alp:pdf-layout-state',refreshAvailable);addEventListener('alp:pdf-caption-state',refreshAvailable);addEventListener('alp:pdf-structure-state',refreshAvailable);renderPanel();
}
document.addEventListener('DOMContentLoaded',bind);
