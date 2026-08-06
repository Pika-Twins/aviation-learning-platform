import {loadPdfJs} from './pdfjs-loader.js';
import {parsePdfQuestionText} from './pdf-question-parser.js';
import {buildSimpleQuestionBank,detectPdfTextLanguage,normalizeSimpleReviewQuestion,simpleQuestionIssues,slugifyQuestionBankTitle,summarizeSimpleReview,SIMPLE_PDF_IMPORT_KEY} from './simple-pdf-cbt-engine.js';
import {replaceLocalBank} from './local-bank-manager-engine.js';

const $=id=>document.getElementById(id);
let selectedFile=null;
let checksum='';
let extractedText='';
let sourceLanguage='en';
let reviewQuestions=[];
let bankCandidate=null;

function toast(message,tone='info'){dispatchEvent(new CustomEvent('alp:toast',{detail:{message,tone}}));const node=$('toast');if(node){node.textContent=message;node.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>node.classList.remove('show'),2600);}}
function escapeHtml(value){return String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));}
function setState(label,tone=''){$('pdfState').textContent=label;$('pdfState').className=`pdf-state ${tone}`.trim();}
function setMessage(message=''){$('pdfMessages').innerHTML=message?`<p>${escapeHtml(message)}</p>`:'';}
function setProgress(value,label){$('extractProgress').classList.remove('hidden');$('extractProgressBar').style.width=`${Math.max(0,Math.min(100,value))}%`;$('extractProgressText').textContent=label;}
function hideProgress(){$('extractProgress').classList.add('hidden');}
function clone(value){return JSON.parse(JSON.stringify(value));}
function downloadJson(name,data){const blob=new Blob([`${JSON.stringify(data,null,2)}\n`],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),500);}
async function digest(file){const hash=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());return `sha256:${[...new Uint8Array(hash)].map(byte=>byte.toString(16).padStart(2,'0')).join('')}`;}

function persistDraft(){
  const payload={title:$('pdfTitle').value,sourceFile:selectedFile?.name||'',checksum,sourceLanguage,extractedText,questions:reviewQuestions,updatedAt:new Date().toISOString()};
  try{localStorage.setItem(SIMPLE_PDF_IMPORT_KEY,JSON.stringify(payload));}catch(error){console.warn('PDF draft persistence failed',error);}
}

function readSelectedLanguage(){const selected=$('pdfLanguage').value;return selected==='auto'?detectPdfTextLanguage(extractedText).language:selected;}

async function selectFile(event){
  const file=event.target.files?.[0];
  if(!file)return;
  if(file.type!=='application/pdf'&&!file.name.toLowerCase().endsWith('.pdf')){toast('PDF 파일만 선택할 수 있습니다.','warning');return;}
  selectedFile=file;checksum='';extractedText='';reviewQuestions=[];bankCandidate=null;
  $('pdfFileName').textContent=`${file.name} · ${(file.size/1024/1024).toFixed(1)} MB`;
  if(!$('pdfTitle').value.trim())$('pdfTitle').value=file.name.replace(/\.pdf$/i,'');
  $('extractPdf').disabled=false;
  $('extractSummaryPanel').classList.add('hidden');$('reviewPanel').classList.add('hidden');$('savePanel').classList.add('hidden');$('openOcr').classList.add('hidden');
  setState('파일 준비','ready');setMessage('');
  checksum=await digest(file);
  toast('PDF 파일을 준비했습니다.','success');
}

function textLineFromItems(items=[]){
  let text='';
  for(const item of items){
    const value=String(item?.str??'');
    if(!value)continue;
    text+=value;
    text+=item.hasEOL?'\n':' ';
  }
  return text.replace(/[ \t]+\n/g,'\n').replace(/[ \t]{2,}/g,' ').trim();
}

async function extractPdfText(){
  if(!selectedFile)return toast('먼저 PDF 파일을 선택하세요.','warning');
  if(!$('pdfTitle').value.trim())return toast('문제은행 제목을 입력하세요.','warning');
  $('extractPdf').disabled=true;setState('PDF 읽는 중');setMessage('');setProgress(3,'PDF.js 준비 중');
  try{
    const {module}=await loadPdfJs();
    const task=module.getDocument({data:new Uint8Array(await selectedFile.arrayBuffer())});
    const document=await task.promise;
    $('pdfPageRange').value=`1–${document.numPages}페이지`;
    const pages=[];
    for(let pageNumber=1;pageNumber<=document.numPages;pageNumber+=1){
      const page=await document.getPage(pageNumber),content=await page.getTextContent(),pageText=textLineFromItems(content.items);
      pages.push(`--- Page ${pageNumber} ---\n${pageText}`);
      setProgress(Math.round(pageNumber/document.numPages*78)+10,`${pageNumber} / ${document.numPages}페이지 읽는 중`);
    }
    extractedText=pages.join('\n\n').trim();
    $('pdfExtractedText').value=extractedText;
    if(extractedText.replace(/--- Page \d+ ---/g,'').trim().length<80){
      setState('OCR 필요','warning');setMessage('텍스트가 거의 없는 스캔 PDF로 보입니다. OCR 화면에서 문자 인식을 진행해 주세요.');$('openOcr').classList.remove('hidden');hideProgress();return;
    }
    sourceLanguage=readSelectedLanguage();
    if(sourceLanguage==='unknown')sourceLanguage='en';
    $('pdfLanguage').value=sourceLanguage;
    parseExtractedText();
    setProgress(100,'자동 추출 완료');setTimeout(hideProgress,700);setState('검수 준비 완료','ready');
  }catch(error){
    console.error(error);setState('변환 실패','error');setMessage(error.message||'PDF를 읽지 못했습니다.');hideProgress();
  }finally{$('extractPdf').disabled=false;}
}

function parseExtractedText(){
  extractedText=$('pdfExtractedText').value;
  sourceLanguage=readSelectedLanguage();
  if(sourceLanguage==='unknown')sourceLanguage='en';
  const bankId=slugifyQuestionBankTitle($('pdfTitle').value).toUpperCase();
  const parsed=parsePdfQuestionText(extractedText,{bankId,idPrefix:'Q',sourceLanguage});
  reviewQuestions=parsed.map((question,index)=>normalizeSimpleReviewQuestion(question,index,{sourceLanguage}));
  bankCandidate=null;
  renderAll();persistDraft();
  if(!reviewQuestions.length)toast('문항 패턴을 찾지 못했습니다. 추출 텍스트를 수정한 뒤 다시 분석하세요.','warning');
  else toast(`${reviewQuestions.length}개 문항 후보를 만들었습니다.`,'success');
  if(sourceLanguage==='en')attemptAutomaticTranslation({silent:true});
}

function questionInput(index,locale,field,value,label){
  return `<label class="review-field">${label}<textarea data-question="${index}" data-locale="${locale}" data-field="${field}">${escapeHtml(value)}</textarea></label>`;
}
function choicesEditor(index,locale,choices=[]){
  return `<div class="review-field"><span>보기</span><div class="choice-editor">${choices.map((choice,choiceIndex)=>`<label class="choice-row"><span>${String.fromCharCode(65+choiceIndex)}</span><input data-question="${index}" data-locale="${locale}" data-field="choice" data-choice="${choiceIndex}" value="${escapeHtml(choice)}" /></label>`).join('')}</div></div>`;
}

function renderQuestionCard(question,index){
  const issues=simpleQuestionIssues(question);
  const badge=issues.length?issues.slice(0,3).map(issue=>`<span class="review-badge">${escapeHtml(issue)}</span>`).join(''):'<span class="review-badge ready">저장 가능</span>';
  const originalTitle=question.sourceLanguage==='ko'?'한글 원문':'영어 원문';
  const translated=question.sourceLanguage==='en'?`<section class="review-locale"><h3>한글 번역</h3>${questionInput(index,'translated','question',question.translated.question,'문제')}${choicesEditor(index,'translated',question.translated.choices)}${questionInput(index,'translated','explanation',question.translated.explanation,'해설')}</section>`:'';
  const options=question.original.choices.map((_,choiceIndex)=>`<option value="${choiceIndex}" ${question.answer===choiceIndex?'selected':''}>${String.fromCharCode(65+choiceIndex)}번</option>`).join('');
  return `<article class="review-question-card" data-card="${index}"><div class="review-question-head"><div><span class="review-index">${index+1}</span><strong>${escapeHtml(question.id)}</strong></div><div class="review-badges">${badge}</div></div><div class="review-columns"><section class="review-locale"><h3>${originalTitle}</h3>${questionInput(index,'original','question',question.original.question,'문제')}${choicesEditor(index,'original',question.original.choices)}${questionInput(index,'original','explanation',question.original.explanation,'해설')}</section>${translated}</div><div class="answer-row"><label>정답<select data-question="${index}" data-field="answer"><option value="">정답 선택</option>${options}</select></label><div class="source-meta">${question.page?`PDF ${question.page}페이지`:''}${question.sourceNumber?` · 원문 ${question.sourceNumber}번`:''}</div></div></article>`;
}

function renderAll(){
  const summary=summarizeSimpleReview(reviewQuestions);
  $('extractSummaryPanel').classList.toggle('hidden',!extractedText);
  $('reviewPanel').classList.toggle('hidden',!reviewQuestions.length);
  $('savePanel').classList.toggle('hidden',!reviewQuestions.length);
  $('parserSummary').innerHTML=[['추출 문제',summary.total],['저장 가능',summary.ready],['검수 필요',summary.review],['번역 대기',summary.translationPending]].map(([label,value])=>`<article><span>${label}</span><strong>${value}</strong></article>`).join('');
  $('parserCandidates').innerHTML=reviewQuestions.map(renderQuestionCard).join('');
  $('reviewStatus').textContent=summary.review?`${summary.review}개 확인 필요`:'검수 완료';$('reviewStatus').className=`pdf-state ${summary.review?'warning':'ready'}`;
  $('translationNotice').classList.toggle('hidden',sourceLanguage!=='en');
  if(sourceLanguage==='en')$('translationNotice').textContent=summary.translationPending?`영문 문제 ${summary.translationPending}개에 한글 번역이 필요합니다. 브라우저 자동 번역을 시도하거나 직접 수정하세요.`:'영어 원문과 한글 번역이 모두 준비되었습니다.';
  $('translateAll').classList.toggle('hidden',sourceLanguage!=='en'||!summary.translationPending);
  $('saveQuestionBank').disabled=summary.total===0||summary.review>0;
  $('downloadQuestionBank').disabled=summary.total===0||summary.review>0;
  $('saveSummary').textContent=summary.review?`문제 ${summary.total}개 중 ${summary.review}개를 확인하면 저장할 수 있습니다.`:`${summary.total}개 문제가 준비되었습니다. 저장하면 바로 학습과 모의시험에서 사용할 수 있습니다.`;
}

function updateQuestionFromInput(event){
  const target=event.target,index=Number(target.dataset.question);
  if(!Number.isInteger(index)||!reviewQuestions[index])return;
  const question=reviewQuestions[index],field=target.dataset.field,locale=target.dataset.locale;
  if(field==='answer')question.answer=target.value===''?null:Number(target.value);
  else if(field==='choice'){const choiceIndex=Number(target.dataset.choice);question[locale].choices[choiceIndex]=target.value;}
  else if(locale&&field)question[locale][field]=target.value;
  bankCandidate=null;renderAll();persistDraft();
}

async function createBrowserTranslator(){
  if(globalThis.Translator?.create)return globalThis.Translator.create({sourceLanguage:'en',targetLanguage:'ko'});
  if(globalThis.translation?.createTranslator)return globalThis.translation.createTranslator({sourceLanguage:'en',targetLanguage:'ko'});
  return null;
}

async function attemptAutomaticTranslation({silent=false}={}){
  if(sourceLanguage!=='en'||!reviewQuestions.length)return;
  let translator;
  try{translator=await createBrowserTranslator();}catch(error){console.warn('Browser translator unavailable',error);}
  if(!translator){if(!silent)toast('이 브라우저는 내장 자동 번역을 지원하지 않습니다. 한글 번역 칸을 직접 수정하세요.','warning');return;}
  $('translateAll').disabled=true;
  try{
    for(let index=0;index<reviewQuestions.length;index+=1){
      const row=reviewQuestions[index];
      if(!row.translated.question)row.translated.question=await translator.translate(row.original.question);
      for(let choiceIndex=0;choiceIndex<row.original.choices.length;choiceIndex+=1)if(!row.translated.choices[choiceIndex])row.translated.choices[choiceIndex]=await translator.translate(row.original.choices[choiceIndex]);
      if(!row.translated.explanation)row.translated.explanation=await translator.translate(row.original.explanation);
      $('translationNotice').textContent=`한글 자동 번역 중 · ${index+1}/${reviewQuestions.length}`;
    }
    renderAll();persistDraft();toast('한글 자동 번역을 완료했습니다. 내용을 검수하세요.','success');
  }catch(error){console.error(error);toast('자동 번역 중 일부 항목을 처리하지 못했습니다. 남은 칸을 직접 수정하세요.','warning');renderAll();}
  finally{$('translateAll').disabled=false;translator?.destroy?.();}
}

function buildCandidate(){
  bankCandidate=buildSimpleQuestionBank({title:$('pdfTitle').value,sourceFile:selectedFile?.name||'',checksum,sourceLanguage,questions:reviewQuestions});
  return bankCandidate;
}
function saveBank(){
  try{const bank=buildCandidate(),result=replaceLocalBank(bank);localStorage.removeItem(SIMPLE_PDF_IMPORT_KEY);toast(`${result.analysis.summary.active}개 문제를 내 문제은행으로 저장했습니다.`,'success');setTimeout(()=>location.href='platform.html#banks',650);}catch(error){toast(error.analysis?.errors?.[0]||error.message,'warning');}
}
function downloadBank(){try{const bank=buildCandidate();downloadJson(`${bank.dataset.id}.json`,bank);toast('문제은행 JSON을 저장했습니다.','success');}catch(error){toast(error.message,'warning');}}
function resetImport(){if(reviewQuestions.length&&!confirm('현재 변환 작업을 지우고 처음부터 시작할까요?'))return;selectedFile=null;checksum='';extractedText='';sourceLanguage='en';reviewQuestions=[];bankCandidate=null;localStorage.removeItem(SIMPLE_PDF_IMPORT_KEY);$('pdfFile').value='';$('pdfTitle').value='';$('pdfFileName').textContent='선택된 파일 없음';$('pdfLanguage').value='auto';$('pdfPageRange').value='전체';$('pdfExtractedText').value='';$('extractPdf').disabled=true;$('extractSummaryPanel').classList.add('hidden');$('reviewPanel').classList.add('hidden');$('savePanel').classList.add('hidden');$('openOcr').classList.add('hidden');setState('파일 대기');setMessage('');hideProgress();}

function restoreDraft(){
  try{
    const saved=JSON.parse(localStorage.getItem(SIMPLE_PDF_IMPORT_KEY)||'null');
    if(!saved?.questions?.length)return;
    if(!confirm('이전에 작업하던 PDF 변환 내용을 이어서 열까요?')){localStorage.removeItem(SIMPLE_PDF_IMPORT_KEY);return;}
    $('pdfTitle').value=saved.title||'';$('pdfFileName').textContent=saved.sourceFile?`${saved.sourceFile} · 이전 작업`:'이전 작업';checksum=saved.checksum||'';sourceLanguage=saved.sourceLanguage||'en';$('pdfLanguage').value=sourceLanguage;extractedText=saved.extractedText||'';$('pdfExtractedText').value=extractedText;reviewQuestions=saved.questions;setState('이전 작업 복원','ready');renderAll();
  }catch(error){console.warn('PDF draft restore failed',error);localStorage.removeItem(SIMPLE_PDF_IMPORT_KEY);}
}

document.addEventListener('DOMContentLoaded',()=>{
  $('pdfFile').addEventListener('change',selectFile);
  $('extractPdf').addEventListener('click',extractPdfText);
  $('resetImport').addEventListener('click',resetImport);
  $('reparseText').addEventListener('click',parseExtractedText);
  $('translateAll').addEventListener('click',()=>attemptAutomaticTranslation());
  $('parserCandidates').addEventListener('change',updateQuestionFromInput);
  $('saveQuestionBank').addEventListener('click',saveBank);
  $('downloadQuestionBank').addEventListener('click',downloadBank);
  $('pdfTitle').addEventListener('input',persistDraft);
  restoreDraft();
});
