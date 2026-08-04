import {buildOcrIntakeState,buildOcrParserHandoff,buildOcrWorkspace,composeOcrParserText,composePdfTextItems,countOcrCharacters,normalizeOcrText,OCR_HANDOFF_KEY,OCR_PAGE_LIMIT,OCR_WORKSPACE_KEY,shouldUseTextLayer,summarizeOcrWorkspace,updateOcrPage} from './pdf-ocr-engine.js';
import {calculatePdfRenderPlan,normalizePdfRotation} from './pdf-page-render-engine.js';
import {loadPdfJs} from './pdfjs-loader.js';
import {createTesseractWorker} from './tesseract-loader.js';

const INTAKE_KEY='alp-pdf-intake-v1';
const $=id=>document.getElementById(id);
let pdfDocument=null;
let pdfFile=null;
let pdfChecksum='';
let pdfEngine=null;
let workspace=null;
let workerState=null;
let currentRenderTask=null;
let running=false;
let pauseRequested=false;
let persistWarningShown=false;

function readJson(key){try{return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}}
function escapeHtml(value){return String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));}
function toast(message,tone='info'){dispatchEvent(new CustomEvent('alp:toast',{detail:{message,tone}}));const element=$('toast');if(!element)return;element.textContent=message;element.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>element.classList.remove('show'),2400);}
function setStatus(message){$('ocrStatus').textContent=message;}
function setQueueState(label,state=''){$('ocrQueueState').textContent=label;$('ocrQueueState').dataset.state=state;}
function downloadText(name,text){const blob=new Blob([text],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();URL.revokeObjectURL(url);}
async function digest(buffer){const hash=await crypto.subtle.digest('SHA-256',buffer.slice(0));return `sha256:${[...new Uint8Array(hash)].map(byte=>byte.toString(16).padStart(2,'0')).join('')}`;}
function safePdfName(){return (pdfFile?.name||workspace?.source?.fileName||'pdf').replace(/\.pdf$/i,'').replace(/[^A-Za-z0-9가-힣._-]+/g,'-')||'pdf';}
function persist(){if(!workspace)return;try{localStorage.setItem(OCR_WORKSPACE_KEY,JSON.stringify(workspace));persistWarningShown=false;}catch(error){console.error(error);if(!persistWarningShown){toast('OCR 텍스트가 브라우저 저장 한도를 초과했습니다. 현재 화면에서 TXT를 내려받아 백업하세요.','warning');persistWarningShown=true;}}}
function updateProgress(percent,label){const value=Math.max(0,Math.min(100,Number(percent)||0));$('ocrProgress').value=value;$('ocrProgressLabel').textContent=label||`${Math.round(value)}%`;}
function setEngineLabel(label){$('ocrEngineState').textContent=label;}

function currentSettings(){
  return {
    pageStart:$('ocrPageStart').value,
    pageEnd:$('ocrPageEnd').value,
    pageCount:pdfDocument?.numPages||workspace?.source?.pageCount||1,
    maxPages:OCR_PAGE_LIMIT,
    fileName:pdfFile?.name||workspace?.source?.fileName,
    fileSize:pdfFile?.size||workspace?.source?.fileSize,
    lastModified:pdfFile?.lastModified||workspace?.source?.lastModified,
    checksum:pdfChecksum||workspace?.source?.checksum,
    language:$('ocrLanguage').value,
    renderScale:$('ocrScale').value,
    textLayerMode:$('ocrTextLayerMode').value,
    pages:workspace?.source?.checksum===(pdfChecksum||workspace?.source?.checksum)?workspace?.pages:[]
  };
}

function buildWorkspaceFromControls(){
  workspace=buildOcrWorkspace(currentSettings());
  if(workspace.rangeLimited){$('ocrPageEnd').value=workspace.source.pageRange.end;toast(`한 작업공간은 최대 ${OCR_PAGE_LIMIT}페이지입니다. 종료 페이지를 ${workspace.source.pageRange.end}로 조정했습니다.`,'warning');}
  persist();render();return workspace;
}

function pageStatusLabel(page){
  if(page.skipped||page.status==='skipped')return '제외';
  if(page.status==='running')return '처리 중';
  if(page.status==='error')return '오류';
  if(page.reviewed)return '검수 완료';
  if(page.source==='text-layer')return '텍스트 레이어';
  if(page.source==='ocr')return 'OCR 완료';
  if(page.source==='manual')return '수동 수정';
  return '대기';
}
function pageSource(page){if(page.status==='error')return 'error';return page.source||'pending';}

function renderSummary(){
  const summary=summarizeOcrWorkspace(workspace||{});
  const values=[['PDF',pdfFile?.name||workspace?.source?.fileName||'파일 대기'],['페이지',summary.total],['완료',summary.complete],['검수 필요',summary.reviewRemaining],['오류',summary.error]];
  $('ocrSummary').innerHTML=values.map(([label,value])=>`<article><span>${label}</span><strong>${escapeHtml(value)}</strong></article>`).join('');
  updateProgress(summary.progress,`${summary.complete+summary.skipped} / ${summary.total||0} 페이지`);
  const ready=summary.readyForParser;
  $('downloadOcrText').disabled=!summary.usable;
  $('sendOcrToParser').disabled=!ready;
  setQueueState(running?'OCR 실행 중':ready?'Parser 전달 준비':'페이지 검수 필요',running?'running':summary.error?'error':ready?'ready':'');
}

function renderQueue(){
  const pages=workspace?.pages||[];
  if(!pages.length){$('ocrQueue').innerHTML='<div class="empty-state">PDF를 선택하면 페이지 검수 큐가 생성됩니다.</div>';return;}
  $('ocrQueue').innerHTML=pages.map(page=>{
    const source=pageSource(page),confidence=page.confidence===null?'—':`${page.confidence}%`,text=escapeHtml(page.text),issue=page.issue?`<p class="ocr-page-issue">${escapeHtml(page.issue)}</p>`:'';
    return `<article class="ocr-page" data-page="${page.pageNumber}" data-status="${escapeHtml(page.status)}"><div class="ocr-page-head"><div class="ocr-page-title"><strong>Page ${page.pageNumber}</strong><span class="ocr-badge" data-source="${source}">${escapeHtml(pageStatusLabel(page))}</span></div><div class="ocr-page-meta"><span>${page.characterCount||0} chars</span><span>Confidence ${confidence}</span>${page.durationMs?`<span>${Math.round(page.durationMs/100)/10}s</span>`:''}</div></div>${issue}<textarea data-page-text="${page.pageNumber}" spellcheck="false" ${page.skipped?'disabled':''} placeholder="추출된 텍스트가 없습니다.">${text}</textarea><div class="ocr-page-actions"><button type="button" data-action="review" data-page="${page.pageNumber}" aria-pressed="${page.reviewed}">${page.reviewed?'검수 완료 취소':'검수 완료'}</button><button type="button" data-action="retry" data-page="${page.pageNumber}" ${running||!pdfDocument?'disabled':''}>이 페이지 OCR 재실행</button><button type="button" data-action="skip" data-page="${page.pageNumber}" aria-pressed="${Boolean(page.skipped)}">${page.skipped?'제외 취소':'Parser에서 제외'}</button></div></article>`;
  }).join('');
}

function renderWarnings(){
  const messages=[];
  if(workspace?.rangeLimited)messages.push(`처리 범위가 ${OCR_PAGE_LIMIT}페이지로 제한되었습니다.`);
  if(pdfEngine?.source==='cdn')messages.push('로컬 PDF.js 자산이 없어 CDN 대체 모드로 실행 중입니다.');
  if(workerState?.source==='cdn')messages.push('로컬 Tesseract 자산이 없어 OCR 엔진과 언어 데이터를 네트워크에서 불러왔습니다.');
  if(workspace&&summarizeOcrWorkspace(workspace).reviewRemaining)messages.push('Parser 전달 전 각 사용 페이지를 검수 완료로 표시하세요.');
  $('ocrWarnings').innerHTML=messages.map(message=>`<p>${escapeHtml(message)}</p>`).join('');
}

function updateControls(){
  const hasPdf=Boolean(pdfDocument),hasWorkspace=Boolean(workspace?.pages?.length);
  for(const id of ['ocrPageStart','ocrPageEnd','ocrLanguage','ocrScale','ocrTextLayerMode'])$(id).disabled=!hasPdf||running;
  $('startOcr').disabled=!hasPdf||running;
  $('pauseOcr').disabled=!running;
  $('resetOcr').disabled=!hasWorkspace||running;
}
function render(){renderSummary();renderQueue();renderWarnings();updateControls();}

async function terminateWorker(){
  if(workerState?.worker){try{await workerState.worker.terminate();}catch(error){console.warn(error);}}
  workerState=null;setEngineLabel('엔진 준비 전');
}
async function destroyPdf(){
  if(currentRenderTask){try{currentRenderTask.cancel();}catch{}}
  if(pdfDocument){try{await pdfDocument.destroy();}catch{}}
  pdfDocument=null;pdfEngine=null;
}

async function loadPdf(file){
  if(!file)return;
  if(file.type!=='application/pdf'&&!file.name.toLowerCase().endsWith('.pdf')){toast('PDF 파일만 선택할 수 있습니다.','warning');return;}
  running=false;pauseRequested=false;await terminateWorker();await destroyPdf();
  pdfFile=file;setStatus('PDF 체크섬과 페이지 정보를 확인하는 중입니다.');
  $('ocrFileName').value=file.name;
  const buffer=await file.arrayBuffer();
  const [engine,checksum]=await Promise.all([loadPdfJs(),digest(buffer)]);
  pdfEngine=engine;pdfChecksum=checksum;
  const loadingTask=engine.module.getDocument({data:new Uint8Array(buffer),isEvalSupported:false,stopAtErrors:false});
  loadingTask.onPassword=(updatePassword,reason)=>{const password=prompt(reason===2?'PDF 암호가 올바르지 않습니다. 다시 입력하세요.':'PDF 암호를 입력하세요.');if(password===null){loadingTask.destroy();return;}updatePassword(password);};
  loadingTask.onProgress=progress=>{if(progress?.total)setStatus(`PDF 로딩 ${Math.round(progress.loaded/progress.total*100)}%`);};
  pdfDocument=await loadingTask.promise;
  $('ocrPageCount').textContent=pdfDocument.numPages;
  $('ocrPageStart').max=pdfDocument.numPages;$('ocrPageEnd').max=pdfDocument.numPages;
  const saved=readJson(OCR_WORKSPACE_KEY);
  if(saved?.source?.checksum===pdfChecksum){
    workspace=saved;
    $('ocrPageStart').value=saved.source.pageRange?.start||1;$('ocrPageEnd').value=saved.source.pageRange?.end||Math.min(pdfDocument.numPages,OCR_PAGE_LIMIT);
    $('ocrLanguage').value=saved.settings?.language||'eng';$('ocrScale').value=String(saved.settings?.renderScale||2);$('ocrTextLayerMode').value=saved.settings?.textLayerMode||'auto';
    toast('같은 PDF의 기존 OCR 작업공간을 복원했습니다.','success');
  }else{
    $('ocrPageStart').value=1;$('ocrPageEnd').value=Math.min(pdfDocument.numPages,OCR_PAGE_LIMIT);
    workspace=buildOcrWorkspace(currentSettings());persist();
  }
  setStatus(`PDF ${pdfDocument.numPages}페이지를 준비했습니다.`);render();
}

async function ensureWorker(){
  const language=workspace?.settings?.language||$('ocrLanguage').value;
  if(workerState&&workerState.languages.join('+')===language)return workerState;
  await terminateWorker();setEngineLabel('Tesseract 초기화 중');
  workerState=await createTesseractWorker({
    language,
    logger:event=>{if(event?.status){const progress=Math.round((Number(event.progress)||0)*100);setEngineLabel(`${event.status} ${progress}%`);}},
    errorHandler:error=>console.error('Tesseract worker',error)
  });
  setEngineLabel(`Tesseract ${workerState.version} · ${workerState.source}`);renderWarnings();return workerState;
}

async function extractTextLayer(page){
  const content=await page.getTextContent({includeMarkedContent:false,disableNormalization:false});
  return composePdfTextItems(content.items||[]);
}

async function renderPageForOcr(page){
  const base=page.getViewport({scale:1,rotation:0}),rotation=normalizePdfRotation(page.rotate||0);
  const plan=calculatePdfRenderPlan({pageWidth:base.width,pageHeight:base.height,requestedScale:workspace.settings.renderScale,rotation});
  const viewport=page.getViewport({scale:plan.scale,rotation:plan.rotation});
  const canvas=document.createElement('canvas');canvas.width=Math.round(viewport.width);canvas.height=Math.round(viewport.height);
  const context=canvas.getContext('2d',{alpha:false});
  currentRenderTask=page.render({canvasContext:context,viewport,background:'rgb(255,255,255)'});
  try{await currentRenderTask.promise;}finally{currentRenderTask=null;}
  return {canvas,plan};
}

async function processPage(pageNumber,{forceOcr=false}={}){
  const started=performance.now();workspace=updateOcrPage(workspace,pageNumber,{status:'running',issue:'',reviewed:false,skipped:false});persist();render();
  let page=null,canvas=null;
  try{
    page=await pdfDocument.getPage(pageNumber);
    const textLayer=forceOcr||workspace.settings.textLayerMode==='force-ocr'?'':await extractTextLayer(page);
    if(!forceOcr&&workspace.settings.textLayerMode!=='force-ocr'&&shouldUseTextLayer(textLayer,workspace.settings.minimumTextCharacters)){
      workspace=updateOcrPage(workspace,pageNumber,{status:'text-layer',source:'text-layer',text:textLayer,confidence:100,durationMs:performance.now()-started,renderScale:null,renderedWidth:0,renderedHeight:0});
    }else{
      const rendered=await renderPageForOcr(page);canvas=rendered.canvas;
      const engine=await ensureWorker();
      const result=await engine.worker.recognize(canvas);
      const text=normalizeOcrText(result?.data?.text||'');
      workspace=updateOcrPage(workspace,pageNumber,{status:'ocr-complete',source:'ocr',text,confidence:result?.data?.confidence,durationMs:performance.now()-started,renderScale:rendered.plan.scale,renderedWidth:canvas.width,renderedHeight:canvas.height,issue:text?'':'OCR 결과가 비어 있습니다. 페이지를 확인하거나 수동 입력하세요.'});
    }
  }catch(error){
    console.error(error);workspace=updateOcrPage(workspace,pageNumber,{status:'error',source:'error',durationMs:performance.now()-started,issue:error.message||'페이지 처리 중 오류가 발생했습니다.'});
  }finally{
    if(canvas){canvas.width=0;canvas.height=0;}
    if(page){try{page.cleanup();}catch{}}
    persist();render();
  }
}

async function startQueue(){
  if(running||!pdfDocument)return;
  buildWorkspaceFromControls();running=true;pauseRequested=false;setStatus('OCR 페이지 큐를 처리하고 있습니다.');render();
  try{
    for(const page of workspace.pages){
      if(pauseRequested)break;
      const current=workspace.pages.find(item=>item.pageNumber===page.pageNumber);
      if(current?.skipped||current?.reviewed||(['text-layer','ocr-complete','complete'].includes(current?.status)&&countOcrCharacters(current.text)>0))continue;
      await processPage(page.pageNumber);
    }
  }finally{
    running=false;await terminateWorker();workspace={...workspace,status:pauseRequested?'paused':'review',updatedAt:new Date().toISOString()};persist();
    const summary=summarizeOcrWorkspace(workspace);
    setStatus(pauseRequested?'현재 페이지 처리 후 일시정지했습니다.':summary.error?'OCR 처리가 끝났지만 오류 페이지가 있습니다.':'OCR 처리가 끝났습니다. 페이지별 결과를 검수하세요.');
    render();
  }
}

function pauseQueue(){if(!running)return;pauseRequested=true;$('pauseOcr').disabled=true;setStatus('현재 페이지 완료 후 일시정지합니다.');}
async function retryPage(pageNumber){if(running||!pdfDocument)return;running=true;setStatus(`Page ${pageNumber} OCR을 다시 실행합니다.`);render();try{await processPage(pageNumber,{forceOcr:true});}finally{running=false;await terminateWorker();setStatus(`Page ${pageNumber} OCR 재실행이 끝났습니다.`);render();}}
function resetWorkspace(){
  if(!workspace||!confirm('현재 OCR 텍스트와 검수 상태를 초기화할까요?'))return;
  localStorage.removeItem(OCR_WORKSPACE_KEY);workspace=buildOcrWorkspace({...currentSettings(),pages:[]});persist();setStatus('OCR 작업공간을 초기화했습니다.');render();
}
function updatePageText(pageNumber,text){workspace=updateOcrPage(workspace,pageNumber,{status:'complete',source:'manual',text,reviewed:false,issue:normalizeOcrText(text)?'':'텍스트가 비어 있습니다.'});persist();renderSummary();renderWarnings();}
function toggleReview(pageNumber){const page=workspace.pages.find(item=>item.pageNumber===pageNumber);if(!page||page.skipped)return;if(!normalizeOcrText(page.text)){toast('텍스트가 없는 페이지는 검수 완료로 표시할 수 없습니다.','warning');return;}workspace=updateOcrPage(workspace,pageNumber,{reviewed:!page.reviewed,status:page.reviewed?(page.source==='ocr'?'ocr-complete':page.source==='text-layer'?'text-layer':'complete'):'reviewed'});persist();render();}
function toggleSkip(pageNumber){const page=workspace.pages.find(item=>item.pageNumber===pageNumber);if(!page)return;const skipped=!page.skipped;workspace=updateOcrPage(workspace,pageNumber,{skipped,reviewed:skipped?false:page.reviewed,status:skipped?'skipped':countOcrCharacters(page.text)?(page.source==='ocr'?'ocr-complete':page.source==='text-layer'?'text-layer':'complete'):'pending'});persist();render();}
function exportText(){const text=composeOcrParserText(workspace);if(!text){toast('내려받을 페이지 텍스트가 없습니다.','warning');return;}downloadText(`${safePdfName()}-ocr-pages.txt`,`${text}\n`);toast('페이지 마커가 포함된 OCR TXT를 생성했습니다.','success');}
function sendToParser(){
  try{
    const handoff=buildOcrParserHandoff(workspace),intakeState=buildOcrIntakeState(readJson(INTAKE_KEY)||{},workspace);
    localStorage.setItem(OCR_HANDOFF_KEY,JSON.stringify(handoff));localStorage.setItem(INTAKE_KEY,JSON.stringify(intakeState));
    location.href='pdf-import.html?from=ocr';
  }catch(error){toast(error.message,'warning');}
}

function bind(){
  $('ocrFile').addEventListener('change',event=>loadPdf(event.target.files?.[0]).catch(error=>{console.error(error);setStatus(error.message||'PDF 로딩에 실패했습니다.');toast(error.message||'PDF 로딩에 실패했습니다.','warning');}));
  $('startOcr').addEventListener('click',()=>startQueue().catch(error=>{console.error(error);toast(error.message||'OCR 실행에 실패했습니다.','warning');}));
  $('pauseOcr').addEventListener('click',pauseQueue);$('resetOcr').addEventListener('click',resetWorkspace);$('downloadOcrText').addEventListener('click',exportText);$('sendOcrToParser').addEventListener('click',sendToParser);
  for(const id of ['ocrPageStart','ocrPageEnd','ocrLanguage','ocrScale','ocrTextLayerMode'])$(id).addEventListener('change',()=>{if(pdfDocument)buildWorkspaceFromControls();});
  $('ocrQueue').addEventListener('input',event=>{const pageNumber=Number(event.target.dataset.pageText);if(pageNumber)updatePageText(pageNumber,event.target.value);});
  $('ocrQueue').addEventListener('click',event=>{const button=event.target.closest('[data-action]');if(!button)return;const pageNumber=Number(button.dataset.page);if(button.dataset.action==='review')toggleReview(pageNumber);if(button.dataset.action==='skip')toggleSkip(pageNumber);if(button.dataset.action==='retry')retryPage(pageNumber).catch(error=>toast(error.message,'warning'));});
  addEventListener('beforeunload',()=>{pauseRequested=true;if(currentRenderTask){try{currentRenderTask.cancel();}catch{}}if(workerState?.worker)workerState.worker.terminate().catch(()=>{});});
  render();
}

document.addEventListener('DOMContentLoaded',bind);
