import {buildPdfIntake,createDraftBatch,summarizePdfIntake,validatePdfIntake} from './pdf-import-engine.js';
import {createParsedDraftBatch,parsePdfQuestionText,summarizeParsedQuestions} from './pdf-question-parser.js';

const $=id=>document.getElementById(id);
let selectedFile=null;
let objectUrl='';
let intake=null;
let draft=null;
let parsedDraft=null;

function toast(message,tone='info'){dispatchEvent(new CustomEvent('alp:toast',{detail:{message,tone}}));}
function escapeHtml(value){return String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));}
function downloadJson(name,data){const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=name;link.click();URL.revokeObjectURL(link.href);}
async function digest(file){const buffer=await file.arrayBuffer();const hash=await crypto.subtle.digest('SHA-256',buffer);return `sha256:${[...new Uint8Array(hash)].map(byte=>byte.toString(16).padStart(2,'0')).join('')}`;}
function setState(label,tone=''){$('pdfState').textContent=label;$('pdfState').className=`pdf-state ${tone}`.trim();}
function persist(){if(!intake)return;const compactParsed=parsedDraft?{...parsedDraft,questions:parsedDraft.questions.map(({raw,...question})=>question)}:null;localStorage.setItem('alp-pdf-intake-v1',JSON.stringify({intake,draft,parsedDraft:compactParsed}));}
function renderSummary(){if(!intake)return;const summary=summarizePdfIntake(intake);$('pdfSummary').innerHTML=[['상태',summary.ready?'READY':'BLOCKED'],['페이지',summary.pages],['파일 크기',`${summary.sizeMb} MB`],['문제은행',summary.bankId]].map(([label,value])=>`<article><span>${label}</span><strong>${value}</strong></article>`).join('');$('openContentStudio').classList.toggle('hidden',!summary.ready);}
function renderParser(){
  const questions=parsedDraft?.questions||[];
  const summary=summarizeParsedQuestions(questions);
  $('parserSummary').innerHTML=summary.total?[['후보',summary.total],['즉시 사용',summary.ready],['검수 필요',summary.review],['정답 미해결',summary.unresolvedAnswers]].map(([label,value])=>`<article><span>${label}</span><strong>${value}</strong></article>`).join(''):'<div class="empty-state">텍스트를 분석하면 문항 후보가 표시됩니다.</div>';
  $('parserCandidates').innerHTML=questions.slice(0,50).map((item,index)=>{
    const issues=item.review?.issues||[];
    const choices=item.choices.map((choice,choiceIndex)=>`<li class="${item.answer===choiceIndex?'is-answer':''}"><strong>${String.fromCharCode(65+choiceIndex)}.</strong> ${escapeHtml(choice.en)}</li>`).join('');
    const issueBadges=issues.length?issues.map(issue=>`<span class="parser-badge warning">${escapeHtml(issue)}</span>`).join(''):'<span class="parser-badge ready">ready</span>';
    return `<article class="parser-candidate"><div class="parser-candidate-head"><div><span class="parser-index">${index+1}</span><strong>${escapeHtml(item.id)}</strong></div><div>${issueBadges}</div></div><p>${escapeHtml(item.question.en)||'<em>Question missing</em>'}</p><ol>${choices}</ol><footer><span>Page ${item.source.page??'?'}</span><span>Confidence ${item.review.confidence}%</span></footer></article>`;
  }).join('');
  $('downloadParsedDraft').disabled=!summary.total;
  $('openParsedReview').classList.toggle('hidden',!summary.total);
  $('parserLimitNotice').classList.toggle('hidden',questions.length<=50);
}
async function selectFile(event){const file=event.target.files?.[0];if(!file)return;if(file.type!=='application/pdf'&&!file.name.toLowerCase().endsWith('.pdf')){toast('PDF 파일만 선택할 수 있습니다.','warning');return;}selectedFile=file;$('pdfFileName').value=file.name;$('pdfTitle').value=file.name.replace(/\.pdf$/i,'');$('pdfFileSize').textContent=`${Math.round(file.size/1024/1024*10)/10} MB`;setState('체크섬 계산 중');$('pdfChecksum').value=await digest(file);if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=URL.createObjectURL(file);$('pdfPreview').data=objectUrl;setState('파일 준비','ready');toast('PDF 파일을 준비했습니다.','success');}
async function selectTextFile(event){const file=event.target.files?.[0];if(!file)return;$('pdfExtractedText').value=await file.text();toast('텍스트 파일을 불러왔습니다.','success');}
function build(event){event.preventDefault();if(!selectedFile){toast('먼저 PDF 파일을 선택하세요.','warning');return;}intake=buildPdfIntake({fileName:selectedFile.name,fileSize:selectedFile.size,lastModified:selectedFile.lastModified,pageStart:$('pdfPageStart').value,pageEnd:$('pdfPageEnd').value,title:$('pdfTitle').value,publisher:$('pdfPublisher').value,edition:$('pdfEdition').value,bankId:$('pdfBankId').value,checksum:$('pdfChecksum').value});const validation=validatePdfIntake(intake);$('pdfMessages').innerHTML=validation.issues.map(issue=>`<p>${escapeHtml(issue)}</p>`).join('');if(!validation.valid){setState('입력 확인','error');renderSummary();return;}draft=createDraftBatch(intake,{questionCount:$('pdfQuestionCount').value});parsedDraft=null;$('downloadIntake').disabled=false;$('downloadDraft').disabled=false;setState('Draft 준비 완료','ready');renderSummary();renderParser();persist();toast('PDF Intake와 빈 Draft Batch를 생성했습니다.','success');}
function parseText(){
  if(!intake){toast('먼저 Intake를 생성하세요.','warning');return;}
  const raw=$('pdfExtractedText').value;
  if(!raw.trim()){toast('분석할 PDF 텍스트를 입력하세요.','warning');return;}
  const questions=parsePdfQuestionText(raw,{bankId:intake.target.bankId,idPrefix:$('pdfParserPrefix').value,startNumber:$('pdfParserStart').value});
  if(!questions.length){toast('문항 후보를 찾지 못했습니다.','warning');return;}
  parsedDraft=createParsedDraftBatch(intake,questions);
  renderParser();persist();toast(`${questions.length}개 문항 후보를 분석했습니다.`,questions.some(item=>item.review.issues.length)?'warning':'success');
}

document.addEventListener('DOMContentLoaded',()=>{
  $('pdfFile').addEventListener('change',selectFile);
  $('pdfTextFile').addEventListener('change',selectTextFile);
  $('pdfIntakeForm').addEventListener('submit',build);
  $('parsePdfText').addEventListener('click',parseText);
  $('clearPdfText').addEventListener('click',()=>{$('pdfExtractedText').value='';parsedDraft=null;renderParser();});
  $('downloadIntake').addEventListener('click',()=>intake&&downloadJson(`${intake.intakeId}.json`,intake));
  $('downloadDraft').addEventListener('click',()=>draft&&downloadJson(`${draft.batch.id}.json`,draft));
  $('downloadParsedDraft').addEventListener('click',()=>parsedDraft&&downloadJson(`${parsedDraft.batch.id}.json`,parsedDraft));
  renderParser();
  addEventListener('beforeunload',()=>{if(objectUrl)URL.revokeObjectURL(objectUrl);});
});