import {deletePdfRenderHandoff,readPdfRenderHandoff} from './pdf-page-render-handoff.js';

const $=id=>document.getElementById(id);
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));

function assignInputFile(input,file){
  try{
    const transfer=new DataTransfer();transfer.items.add(file);input.files=transfer.files;return true;
  }catch{
    try{Object.defineProperty(input,'files',{configurable:true,value:[file]});return true;}catch{return false;}
  }
}

async function waitForCropReady(){
  for(let attempt=0;attempt<30;attempt+=1){
    const summary=$('sourceSummary')?.textContent||'';
    if(summary&&!summary.includes('확인 중'))return true;
    await sleep(100);
  }
  return false;
}

async function waitForImageLoaded(){
  for(let attempt=0;attempt<50;attempt+=1){
    if($('imageInfo')?.classList.contains('ready'))return true;
    await sleep(100);
  }
  return false;
}

function applyMetadata(record){
  const source=record.source||{},context=record.context||{};
  if(source.pageNumber)$('sourcePage').value=source.pageNumber;
  if(context.figure&&!$('figureNumber').value)$('figureNumber').value=Number.parseInt(context.figure,10)||'';
  if(context.questionId){
    const ids=String($('questionIds').value||'').split(',').map(item=>item.trim()).filter(Boolean);
    if(!ids.includes(context.questionId))ids.push(context.questionId);
    $('questionIds').value=ids.join(', ');
  }
  if(context.returnUrl){const link=$('returnToQuestion');link.href=context.returnUrl;link.classList.remove('hidden');link.textContent='이전 작업으로';}
  $('cropForm').dispatchEvent(new Event('input',{bubbles:true}));
}

function applyLayoutAssist(record){
  const assist=record.assist,selected=assist?.selectedCandidate;
  if(!selected?.crop)return false;
  dispatchEvent(new CustomEvent('alp:figure-crop-apply-selection',{detail:{crop:selected.crop,assist}}));
  return true;
}

async function consumeRenderedPage(){
  const handoffId=new URLSearchParams(location.search).get('handoff');
  if(!handoffId)return;
  const ready=await waitForCropReady();
  if(!ready)throw new Error('Figure Crop 초기화를 확인하지 못했습니다.');
  const record=await readPdfRenderHandoff(handoffId);
  if(!record)throw new Error('렌더링 페이지 전달 데이터가 없거나 만료되었습니다. PDF Page Renderer에서 다시 전달하세요.');
  applyMetadata(record);
  const file=new File([record.blob],record.fileName,{type:record.mimeType||'image/png',lastModified:Date.now()});
  const input=$('pageImageInput');
  if(!assignInputFile(input,file))throw new Error('브라우저가 렌더링 페이지 파일 전달을 지원하지 않습니다. PNG를 다운로드해 직접 선택하세요.');
  input.dispatchEvent(new Event('change',{bubbles:true}));
  if(!await waitForImageLoaded())throw new Error('렌더링 페이지를 Figure Crop에 불러오지 못했습니다. 다시 시도하세요.');
  const suggested=applyLayoutAssist(record);
  await deletePdfRenderHandoff(handoffId);
  const deskew=record.assist?.deskew?.applied?` · 기울기 ${record.assist.deskew.angle>0?'+':''}${Number(record.assist.deskew.angle).toFixed(2)}° 보정`:'';
  $('cropStatus').textContent=suggested?`PDF ${record.source.pageNumber}페이지와 자동 Figure 후보를 불러왔습니다${deskew}. 최종 영역을 검수하세요.`:`PDF ${record.source.pageNumber}페이지를 불러왔습니다${deskew}. Figure 영역을 선택하세요.`;
}

if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',()=>consumeRenderedPage().catch(error=>{
  $('cropStatus').textContent=error.message;
  dispatchEvent(new CustomEvent('alp:toast',{detail:{message:error.message,tone:'warning'}}));
}));
