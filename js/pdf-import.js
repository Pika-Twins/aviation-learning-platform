import {buildPdfIntake,createDraftBatch,summarizePdfIntake,validatePdfIntake} from './pdf-import-engine.js';

const $=id=>document.getElementById(id);
let selectedFile=null;
let objectUrl='';
let intake=null;
let draft=null;

function toast(message,tone='info'){dispatchEvent(new CustomEvent('alp:toast',{detail:{message,tone}}));}
function downloadJson(name,data){const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=name;link.click();URL.revokeObjectURL(link.href);}
async function digest(file){const buffer=await file.arrayBuffer();const hash=await crypto.subtle.digest('SHA-256',buffer);return `sha256:${[...new Uint8Array(hash)].map(byte=>byte.toString(16).padStart(2,'0')).join('')}`;}
function setState(label,tone=''){$('pdfState').textContent=label;$('pdfState').className=`pdf-state ${tone}`.trim();}
function renderSummary(){if(!intake)return;const summary=summarizePdfIntake(intake);$('pdfSummary').innerHTML=[['상태',summary.ready?'READY':'BLOCKED'],['페이지',summary.pages],['파일 크기',`${summary.sizeMb} MB`],['문제은행',summary.bankId]].map(([label,value])=>`<article><span>${label}</span><strong>${value}</strong></article>`).join('');$('openContentStudio').classList.toggle('hidden',!summary.ready);}
async function selectFile(event){const file=event.target.files?.[0];if(!file)return;if(file.type!=='application/pdf'&&!file.name.toLowerCase().endsWith('.pdf')){toast('PDF 파일만 선택할 수 있습니다.','warning');return;}selectedFile=file;$('pdfFileName').value=file.name;$('pdfTitle').value=file.name.replace(/\.pdf$/i,'');$('pdfFileSize').textContent=`${Math.round(file.size/1024/1024*10)/10} MB`;setState('체크섬 계산 중');$('pdfChecksum').value=await digest(file);if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=URL.createObjectURL(file);$('pdfPreview').data=objectUrl;setState('파일 준비','ready');toast('PDF 파일을 준비했습니다.','success');}
function build(event){event.preventDefault();if(!selectedFile){toast('먼저 PDF 파일을 선택하세요.','warning');return;}intake=buildPdfIntake({fileName:selectedFile.name,fileSize:selectedFile.size,lastModified:selectedFile.lastModified,pageStart:$('pdfPageStart').value,pageEnd:$('pdfPageEnd').value,title:$('pdfTitle').value,publisher:$('pdfPublisher').value,edition:$('pdfEdition').value,bankId:$('pdfBankId').value,checksum:$('pdfChecksum').value});const validation=validatePdfIntake(intake);$('pdfMessages').innerHTML=validation.issues.map(issue=>`<p>${issue}</p>`).join('');if(!validation.valid){setState('입력 확인','error');renderSummary();return;}draft=createDraftBatch(intake,{questionCount:$('pdfQuestionCount').value});localStorage.setItem('alp-pdf-intake-v1',JSON.stringify({intake,draft}));$('downloadIntake').disabled=false;$('downloadDraft').disabled=false;setState('Draft 준비 완료','ready');renderSummary();toast('PDF Intake와 Draft Batch를 생성했습니다.','success');}

document.addEventListener('DOMContentLoaded',()=>{
  $('pdfFile').addEventListener('change',selectFile);
  $('pdfIntakeForm').addEventListener('submit',build);
  $('downloadIntake').addEventListener('click',()=>intake&&downloadJson(`${intake.intakeId}.json`,intake));
  $('downloadDraft').addEventListener('click',()=>draft&&downloadJson(`${draft.batch.id}.json`,draft));
  addEventListener('beforeunload',()=>{if(objectUrl)URL.revokeObjectURL(objectUrl);});
});
