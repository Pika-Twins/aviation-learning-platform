import {buildOcrIntakeState,buildOcrParserHandoff,composeOcrParserText,OCR_HANDOFF_KEY,OCR_WORKSPACE_KEY,summarizeOcrWorkspace} from './pdf-ocr-engine.js';
import {createParsedDraftBatch,parsePdfQuestionText} from './pdf-question-parser.js';
import {PDF_REVIEW_STORAGE_KEY} from './pdf-review-engine.js';

const INTAKE_KEY='alp-pdf-intake-v1';
const $=id=>document.getElementById(id);
function readJson(key){try{return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}}
function toast(message,tone='info'){dispatchEvent(new CustomEvent('alp:toast',{detail:{message,tone}}));const element=$('toast');if(!element)return;element.textContent=message;element.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>element.classList.remove('show'),2600);}
function parserReady(){const summary=summarizeOcrWorkspace(readJson(OCR_WORKSPACE_KEY)||{});return summary.total>0&&!summary.error&&!summary.pending&&!summary.running&&!summary.reviewRemaining&&summary.usable>0;}
function syncGate(){const button=$('sendOcrToParser');if(button)button.disabled=!parserReady();}

function createParsedReview(){
  const workspace=readJson(OCR_WORKSPACE_KEY),summary=summarizeOcrWorkspace(workspace||{});
  if(!workspace?.pages?.length)throw new Error('OCR 작업공간을 찾지 못했습니다.');
  if(summary.error||summary.pending||summary.running)throw new Error('오류 또는 미처리 페이지를 먼저 해결하세요.');
  if(summary.reviewRemaining)throw new Error(`${summary.reviewRemaining}개 페이지를 검수 완료로 표시하세요.`);
  const bankId=String($('ocrBankId')?.value||'FAA-ATP').trim()||'FAA-ATP';
  const text=composeOcrParserText(workspace);
  const questions=parsePdfQuestionText(text,{bankId,idPrefix:'OCR',startNumber:1});
  if(!questions.length)throw new Error('OCR 텍스트에서 문항 후보를 찾지 못했습니다. 페이지 텍스트 형식을 확인하세요.');
  const previous=readJson(INTAKE_KEY)||{};
  const intakeState=buildOcrIntakeState(previous,workspace,bankId);
  intakeState.parsedDraft=createParsedDraftBatch(intakeState.intake,questions);
  intakeState.ocrHandoff=buildOcrParserHandoff(workspace);
  localStorage.setItem(INTAKE_KEY,JSON.stringify(intakeState));
  localStorage.setItem(OCR_HANDOFF_KEY,JSON.stringify(intakeState.ocrHandoff));
  localStorage.removeItem(PDF_REVIEW_STORAGE_KEY);
  return questions.length;
}

function bind(){
  const previous=readJson(INTAKE_KEY),bank=$('ocrBankId');
  if(bank){bank.disabled=false;if(previous?.intake?.target?.bankId)bank.value=previous.intake.target.bankId;}
  $('sendOcrToParser')?.addEventListener('click',event=>{
    event.preventDefault();event.stopImmediatePropagation();
    try{const count=createParsedReview();toast(`${count}개 문항 후보를 생성했습니다.`,'success');location.href='pdf-review.html?from=ocr';}
    catch(error){toast(error.message||'문항 후보 생성에 실패했습니다.','warning');syncGate();}
  },true);
  const root=$('ocrSummary');if(root)new MutationObserver(syncGate).observe(root,{childList:true,subtree:true});
  addEventListener('storage',event=>{if(event.key===OCR_WORKSPACE_KEY)syncGate();});
  syncGate();
}

document.addEventListener('DOMContentLoaded',bind);
