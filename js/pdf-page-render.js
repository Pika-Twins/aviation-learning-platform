import {buildPdfRenderIntakeState,calculatePdfRenderPlan,normalizePdfPageNumber,normalizePdfRotation,pdfRenderFileName} from './pdf-page-render-engine.js';
import {savePdfRenderHandoff} from './pdf-page-render-handoff.js';
import {loadPdfJs} from './pdfjs-loader.js';

const INTAKE_KEY='alp-pdf-intake-v1';
const $=id=>document.getElementById(id);
let pdfDocument=null,pdfFile=null,pdfChecksum='',pdfEngine=null,currentRenderTask=null,lastPlan=null,rendered=false;

function readJson(key){try{return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}}
function toast(message,tone='info'){dispatchEvent(new CustomEvent('alp:toast',{detail:{message,tone}}));const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),2200);}
function setStatus(message,state=''){$('renderStatus').textContent=message;$('canvasState').textContent=message;$('canvasState').className=`render-state ${state}`.trim();}
function escapeHtml(value){return String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));}
async function digest(buffer){const hash=await crypto.subtle.digest('SHA-256',buffer.slice(0));return `sha256:${[...new Uint8Array(hash)].map(byte=>byte.toString(16).padStart(2,'0')).join('')}`;}
function contextParams(){const params=new URLSearchParams(location.search);return {figure:params.get('figure')||'',questionId:params.get('question')||'',returnUrl:params.get('return')||''};}
function datasetJson(name){try{return JSON.parse($('pdfPageCanvas')?.dataset?.[name]||'null');}catch{return null;}}
const layoutAssistFromCanvas=()=>datasetJson('layoutAssist');
const captionAssistFromCanvas=()=>datasetJson('captionAssist');
const structureAssistFromCanvas=()=>datasetJson('structureAssist');
const chartAssistFromCanvas=()=>datasetJson('chartAssist');

function mapTextItems(textContent={},viewport,pageNumber=1){
  const transform=pdfEngine?.module?.Util?.transform,items=[];if(typeof transform!=='function')return {schemaVersion:'1.0',pageNumber,items};
  for(const [index,item] of (Array.isArray(textContent.items)?textContent.items:[]).slice(0,1800).entries()){
    const text=String(item?.str||'').replace(/\s+/g,' ').trim();if(!text||!Array.isArray(item.transform))continue;
    const matrix=transform(viewport.transform,item.transform),fontHeight=Math.max(1,Math.hypot(matrix[2],matrix[3])||Math.abs(Number(item.height)||0)*viewport.scale||10),width=Math.max(1,Math.abs(Number(item.width)||0)*viewport.scale),x=matrix[4],y=matrix[5]-fontHeight;
    items.push({id:`text-${index+1}`,text,x:Number(x.toFixed(2)),y:Number(y.toFixed(2)),width:Number(width.toFixed(2)),height:Number(fontHeight.toFixed(2)),hasEOL:Boolean(item.hasEOL)});
  }
  return {schemaVersion:'1.0',type:'alp-pdf-text-layout',pageNumber,items};
}

function renderSummary(){
  const page=pdfDocument?normalizePdfPageNumber($('pageNumber').value,pdfDocument.numPages):0,engineLabel=pdfEngine?`PDF.js ${pdfEngine.version} · ${pdfEngine.source}/${pdfEngine.variant}`:'준비 전',canvas=$('pdfPageCanvas'),layout=layoutAssistFromCanvas(),structure=structureAssistFromCanvas(),chart=chartAssistFromCanvas(),layoutLabel=layout?.deskew?.applied?` · 보정 ${layout.deskew.angle>0?'+':''}${layout.deskew.angle.toFixed(2)}°`:'',structureLabel=structure?.selectedTarget?` · ${structure.selectedTarget.label}`:'',chartLabel=chart?.selectedTarget?` · ${chart.selectedTarget.finalType||chart.selectedTarget.proposedType} chart`:'';
  const values=[['PDF',pdfFile?.name||'파일 대기'],['엔진',engineLabel],['페이지',pdfDocument?`${page} / ${pdfDocument.numPages}`:'—'],['렌더링',rendered?`${canvas.width} × ${canvas.height}px${layoutLabel}${structureLabel}${chartLabel}`:lastPlan?`${lastPlan.outputWidth} × ${lastPlan.outputHeight}px`:'—']];
  $('renderSummary').innerHTML=values.map(([label,value])=>`<article><span>${label}</span><strong>${escapeHtml(value)}</strong></article>`).join('');
}
function updateControls(){const ready=Boolean(pdfDocument);for(const id of ['pageNumber','renderScale','renderRotation','renderPage'])$(id).disabled=!ready;$('previousPage').disabled=!ready||Number($('pageNumber').value)<=1;$('nextPage').disabled=!ready||Number($('pageNumber').value)>=Number(pdfDocument?.numPages||0);$('downloadRenderedPage').disabled=!rendered;$('sendToFigureCrop').disabled=!rendered;$('pageCount').textContent=`/ ${pdfDocument?.numPages||0}`;}
function showWarnings(messages=[]){$('renderWarnings').innerHTML=messages.map(message=>`<p>${escapeHtml(message)}</p>`).join('');}
async function loadPdf(file){
  if(!file)return;setStatus('PDF를 분석하는 중입니다.','busy');if(currentRenderTask){try{currentRenderTask.cancel();}catch{}}if(pdfDocument){try{await pdfDocument.destroy();}catch{}}
  rendered=false;lastPlan=null;pdfDocument=null;pdfFile=file;updateControls();renderSummary();const buffer=await file.arrayBuffer();const [engine,checksum]=await Promise.all([loadPdfJs(),digest(buffer)]);pdfEngine=engine;pdfChecksum=checksum;
  const loadingTask=engine.module.getDocument({data:new Uint8Array(buffer),isEvalSupported:false,stopAtErrors:false});loadingTask.onPassword=(updatePassword,reason)=>{const password=prompt(reason===2?'PDF 암호가 올바르지 않습니다. 다시 입력하세요.':'PDF 암호를 입력하세요.');if(password===null){loadingTask.destroy();return;}updatePassword(password);};loadingTask.onProgress=progress=>{if(progress?.total)$('renderStatus').textContent=`PDF 로딩 ${Math.round(progress.loaded/progress.total*100)}%`;};
  pdfDocument=await loadingTask.promise;$('pageNumber').max=pdfDocument.numPages;$('pageNumber').value=normalizePdfPageNumber(new URLSearchParams(location.search).get('page')||1,pdfDocument.numPages);updateControls();renderSummary();await renderCurrentPage();toast(`PDF ${pdfDocument.numPages}페이지를 불러왔습니다.`,'success');
}
async function renderCurrentPage(){
  if(!pdfDocument)return;const pageNumber=normalizePdfPageNumber($('pageNumber').value,pdfDocument.numPages);$('pageNumber').value=pageNumber;if(currentRenderTask){try{currentRenderTask.cancel();}catch{}}
  setStatus(`페이지 ${pageNumber} 렌더링 중`,'busy');rendered=false;updateControls();showWarnings([]);const page=await pdfDocument.getPage(pageNumber),baseViewport=page.getViewport({scale:1,rotation:0}),effectiveRotation=normalizePdfRotation((page.rotate||0)+Number($('renderRotation').value));
  lastPlan=calculatePdfRenderPlan({pageWidth:baseViewport.width,pageHeight:baseViewport.height,requestedScale:$('renderScale').value,rotation:effectiveRotation});const viewport=page.getViewport({scale:lastPlan.scale,rotation:lastPlan.rotation}),canvas=$('pdfPageCanvas'),context=canvas.getContext('2d',{alpha:false});
  for(const key of ['layoutAssist','layoutCandidates','captionAssist','structureAssist','chartAssist','pdfTextLayout'])delete canvas.dataset[key];canvas.width=Math.round(viewport.width);canvas.height=Math.round(viewport.height);
  const textContentPromise=page.getTextContent({includeMarkedContent:false,disableNormalization:false}).catch(()=>({items:[]}));currentRenderTask=page.render({canvasContext:context,viewport,background:'rgb(255,255,255)'});try{await currentRenderTask.promise;}catch(error){if(error?.name==='RenderingCancelledException')return;throw error;}finally{currentRenderTask=null;}
  const textContent=await textContentPromise;canvas.dataset.pdfTextLayout=JSON.stringify(mapTextItems(textContent,viewport,pageNumber));rendered=true;$('renderEmpty').classList.add('hidden');
  const warnings=[];if(lastPlan.limited)warnings.push(`요청 배율 ${lastPlan.requestedScale}×가 메모리 보호를 위해 ${lastPlan.scale}×로 제한되었습니다.`);if(pdfEngine?.source==='cdn')warnings.push('로컬 PDF.js 자산이 없어 CDN 대체 모드로 실행 중입니다. 완전한 오프라인 배포 전 vendor 동기화 스크립트를 실행하세요.');if(pdfEngine?.variant==='legacy')warnings.push('현재 브라우저 호환성을 위해 PDF.js legacy build를 사용합니다.');
  const routeContext=contextParams(),detail={pageNumber,pageCount:pdfDocument.numPages,width:canvas.width,height:canvas.height,renderedWidth:canvas.width,renderedHeight:canvas.height,rotation:lastPlan.rotation,scale:lastPlan.scale,textItemCount:textContent.items?.length||0,pdfFileName:pdfFile?.name||'',pdfChecksum,fileName:pdfRenderFileName(pdfFile?.name,pageNumber),questionId:routeContext.questionId};
  showWarnings(warnings);setStatus(`페이지 ${pageNumber} 준비 완료`,'ready');renderSummary();updateControls();dispatchEvent(new CustomEvent('alp:pdf-page-rendered',{detail}));
}
function canvasBlob(){return new Promise((resolve,reject)=>$('pdfPageCanvas').toBlob(blob=>blob?resolve(blob):reject(new Error('PNG 생성에 실패했습니다.')),'image/png'));}
async function downloadPage(){const blob=await canvasBlob(),url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=pdfRenderFileName(pdfFile?.name,$('pageNumber').value);anchor.click();URL.revokeObjectURL(url);toast('렌더링 페이지 PNG를 다운로드했습니다.','success');}
async function sendToCrop(){
  if(!rendered)return;const blob=await canvasBlob(),context=contextParams(),pageNumber=normalizePdfPageNumber($('pageNumber').value,pdfDocument.numPages),canvas=$('pdfPageCanvas'),layoutAssist=layoutAssistFromCanvas(),captionAssist=captionAssistFromCanvas(),structureAssist=structureAssistFromCanvas(),chartAssist=chartAssistFromCanvas();
  const intakeState=buildPdfRenderIntakeState(readJson(INTAKE_KEY)||{},{pdfFileName:pdfFile?.name,pdfChecksum,pageNumber,pageCount:pdfDocument.numPages});localStorage.setItem(INTAKE_KEY,JSON.stringify(intakeState));setStatus('Figure Crop 전달 데이터를 저장하는 중입니다.','busy');
  const handoff=await savePdfRenderHandoff({blob,fileName:pdfRenderFileName(pdfFile?.name,pageNumber),pdfFileName:pdfFile?.name,pdfChecksum,pageNumber,pageCount:pdfDocument.numPages,rotation:lastPlan?.rotation,scale:lastPlan?.scale,renderedWidth:canvas.width,renderedHeight:canvas.height,intakeId:intakeState.intake?.intakeId,figure:context.figure,questionId:context.questionId,returnUrl:context.returnUrl||`pdf-page-render.html?page=${pageNumber}`,layoutAssist,captionAssist,structureAssist,chartAssist});
  const params=new URLSearchParams({handoff:handoff.id,page:String(pageNumber)});if(context.figure)params.set('figure',context.figure);if(context.questionId)params.set('question',context.questionId);params.set('return',context.returnUrl||`pdf-page-render.html?page=${pageNumber}`);location.href=`figure-crop.html?${params.toString()}`;
}
function movePage(delta){if(!pdfDocument)return;$('pageNumber').value=normalizePdfPageNumber(Number($('pageNumber').value)+delta,pdfDocument.numPages);renderCurrentPage().catch(handleError);}
function handleError(error){console.error(error);setStatus(error.message||'처리 중 오류가 발생했습니다.','error');toast(error.message||'처리 중 오류가 발생했습니다.','warning');}
function bind(){
  $('pdfRenderFile').addEventListener('change',event=>loadPdf(event.target.files?.[0]).catch(handleError));$('previousPage').addEventListener('click',()=>movePage(-1));$('nextPage').addEventListener('click',()=>movePage(1));$('pageNumber').addEventListener('change',()=>renderCurrentPage().catch(handleError));$('renderScale').addEventListener('change',()=>renderCurrentPage().catch(handleError));$('renderRotation').addEventListener('change',()=>renderCurrentPage().catch(handleError));$('renderPage').addEventListener('click',()=>renderCurrentPage().catch(handleError));$('downloadRenderedPage').addEventListener('click',()=>downloadPage().catch(handleError));$('sendToFigureCrop').addEventListener('click',()=>sendToCrop().catch(handleError));
  addEventListener('alp:pdf-layout-applied',renderSummary);addEventListener('alp:pdf-structure-state',renderSummary);addEventListener('alp:pdf-chart-state',renderSummary);const context=contextParams();if(context.returnUrl){$('returnLink').href=context.returnUrl;$('returnLink').classList.remove('hidden');}renderSummary();updateControls();
}
document.addEventListener('DOMContentLoaded',bind);
