import {buildPdfIntakeSession,parseQuestionBlocks,buildGoldenDraft,summarizeDrafts} from './pdf-intake-engine.js';

const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
let session=null;let drafts=[];

function readMetadata(){
  const file=$('pdfIntakeFile').files?.[0];
  session=buildPdfIntakeSession({fileName:file?.name||'',fileSize:file?.size||0,pageStart:$('pdfPageStart').value,pageEnd:$('pdfPageEnd').value,title:$('pdfSourceTitle').value,publisher:$('pdfPublisher').value,edition:$('pdfEdition').value});
  $('pdfFileState').textContent=file?`${file.name} · ${(file.size/1024/1024).toFixed(2)} MB`:'PDF 파일 미선택';
}

function parse(){
  readMetadata();
  drafts=parseQuestionBlocks($('pdfExtractedText').value,{prefix:$('pdfIdPrefix').value||'IMPORT',startNumber:$('pdfStartNumber').value||1});
  render();
}

function render(){
  const summary=summarizeDrafts(drafts);
  $('pdfDraftSummary').innerHTML=`<article><span>초안</span><strong>${summary.total}</strong></article><article><span>즉시 검수 가능</span><strong>${summary.ready}</strong></article><article><span>확인 필요</span><strong>${summary.review}</strong></article>`;
  $('pdfDraftList').innerHTML=drafts.length?drafts.map(item=>`<article class="pdf-draft-row ${item.issues.length?'needs-review':''}"><div><strong>${esc(item.id)}</strong><p>${esc(item.question.en||'질문 미인식')}</p><small>${item.choices.length} choices · ${item.answerIndex===null?'answer unresolved':`answer ${item.answerIndex+1}`}</small></div><span>${item.issues.length?esc(item.issues.join(', ')):'READY'}</span></article>`).join(''):'<div class="empty-state">추출 텍스트를 입력하고 초안을 생성하세요.</div>';
}

function download(){
  if(!session||!drafts.length){toast('먼저 초안을 생성하세요.');return;}
  const payload=buildGoldenDraft(session,drafts);
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
  const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=`${session.id.toLowerCase()}-golden-draft.json`;link.click();URL.revokeObjectURL(link.href);toast('Golden Draft를 내보냈습니다.');
}

function sendToStudio(){
  if(!session||!drafts.length){toast('먼저 초안을 생성하세요.');return;}
  localStorage.setItem('alp-pdf-intake-draft-v1',JSON.stringify(buildGoldenDraft(session,drafts)));
  location.href='content-studio.html?source=pdf-intake';
}

function toast(message){dispatchEvent(new CustomEvent('alp:toast',{detail:{message,tone:'info'}}));}
document.addEventListener('DOMContentLoaded',()=>{
  $('pdfIntakeFile').addEventListener('change',readMetadata);
  $('generatePdfDrafts').addEventListener('click',parse);
  $('downloadPdfDrafts').addEventListener('click',download);
  $('openPdfDraftsInStudio').addEventListener('click',sendToStudio);
  render();
});
