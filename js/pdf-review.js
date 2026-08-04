import {PDF_REVIEW_STORAGE_KEY,IMPORT_HANDOFF_STORAGE_KEY,buildPdfImportContract,createImportHandoff,normalizePdfReviewQuestion,summarizePdfReview,updatePdfReviewQuestion,validatePdfReviewDefaults,validatePdfReviewQuestion} from './pdf-review-engine.js';

const INTAKE_KEY='alp-pdf-intake-v1';
const $=id=>document.getElementById(id);
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
const ISSUE_LABELS={
  'id-missing':'문제 ID가 없습니다.','question-missing':'영문 질문이 없습니다.','choices-incomplete':'선택지를 모두 입력하세요.',
  'answer-unresolved':'정답을 선택하세요.','page-unresolved':'PDF 페이지를 입력하세요.','explanation-missing':'영문 해설이 없습니다.',
  'subject-missing':'과목 ID를 입력하세요.','chapter-missing':'챕터 ID를 입력하세요.','objective-prefix-missing':'학습목표 Prefix를 입력하세요.'
};
let state=null;
let activeId='';
let saveTimer=null;

function readJson(key){try{return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}}
function defaultSettings(intake){const source=intake.source||{},bank=intake.target?.bankId||'PDF';return {subjectId:'',chapterId:'',authority:[source.publisher,source.edition].filter(Boolean).join('-')||'PDF-IMPORT',learningObjectivePrefix:`${bank}.PDF`,difficulty:3,tags:['pdf-import'],referencePrefix:source.title||source.fileName||intake.intakeId};}
function loadState(){
  const intakeState=readJson(INTAKE_KEY);
  if(!intakeState?.intake||!intakeState?.parsedDraft?.questions?.length)return null;
  const saved=readJson(PDF_REVIEW_STORAGE_KEY);
  if(saved?.intakeId===intakeState.intake.intakeId&&Array.isArray(saved.questions))return {...saved,intake:intakeState.intake,questions:saved.questions.map(normalizePdfReviewQuestion)};
  return {version:1,intakeId:intakeState.intake.intakeId,intake:intakeState.intake,questions:intakeState.parsedDraft.questions.map(normalizePdfReviewQuestion),defaults:defaultSettings(intakeState.intake),updatedAt:new Date().toISOString()};
}
function persist(announce=false){if(!state)return;clearTimeout(saveTimer);state.updatedAt=new Date().toISOString();localStorage.setItem(PDF_REVIEW_STORAGE_KEY,JSON.stringify({...state,intake:undefined}));$('saveState').textContent=`저장됨 · ${new Date(state.updatedAt).toLocaleTimeString()}`;if(announce)$('reviewStatus').textContent='검수 초안을 브라우저에 저장했습니다.';}
function schedulePersist(){clearTimeout(saveTimer);$('saveState').textContent='저장 대기';saveTimer=setTimeout(()=>persist(false),500);}
function activeQuestion(){return state?.questions.find(item=>item.id===activeId)||state?.questions[0]||null;}
function summary(){return summarizePdfReview(state?.questions||[]);}
function defaultsFromForm(){return {subjectId:$('batchSubject').value,chapterId:$('batchChapter').value,authority:$('batchAuthority').value,learningObjectivePrefix:$('batchObjectivePrefix').value,difficulty:Number($('batchDifficulty').value),tags:$('batchTags').value.split(',').map(value=>value.trim()).filter(Boolean),referencePrefix:$('batchReference').value};}
function fillDefaults(){const d=state.defaults||defaultSettings(state.intake);$('batchSubject').value=d.subjectId||'';$('batchChapter').value=d.chapterId||'';$('batchAuthority').value=d.authority||'';$('batchObjectivePrefix').value=d.learningObjectivePrefix||'';$('batchDifficulty').value=d.difficulty||3;$('batchTags').value=(d.tags||[]).join(', ');$('batchReference').value=d.referencePrefix||'';}
function renderSource(){const source=state.intake.source||{};$('sourceSummary').innerHTML=[['Intake',state.intake.intakeId],['문제은행',state.intake.target?.bankId||'—'],['원본',source.fileName||'—'],['페이지',source.pageRange?`${source.pageRange.start}-${source.pageRange.end}`:'—']].map(([label,value])=>`<article><span>${label}</span><strong>${escapeHtml(value)}</strong></article>`).join('');}
function renderSummary(){const s=summary();$('reviewTotal').textContent=s.total;$('reviewReady').textContent=s.ready;$('reviewNeeds').textContent=s.review;$('reviewPages').textContent=s.unresolvedPages;const defaultsValidation=validatePdfReviewDefaults(state.defaults||{});const ready=s.total>0&&s.review===0&&defaultsValidation.valid;$('downloadImport').disabled=!ready;$('sendImport').disabled=!ready;$('handoffState').dataset.ready=String(ready);$('handoffState').textContent=ready?'Import Preview 전달 준비 완료':`${s.review}개 문항과 ${defaultsValidation.issues.length}개 배치 설정을 확인하세요.`;}
function filteredQuestions(){const query=$('reviewSearch').value.trim().toLowerCase(),filter=$('reviewFilter').value;return state.questions.filter(item=>{const validation=validatePdfReviewQuestion(item);const status=validation.valid?'ready':'review';return (filter==='all'||filter===status)&&(!query||item.id.toLowerCase().includes(query)||item.question.en.toLowerCase().includes(query));});}
function renderList(){const rows=filteredQuestions();$('questionCount').textContent=`${rows.length}개 표시`;$('questionList').innerHTML=rows.map(item=>{const v=validatePdfReviewQuestion(item);return `<button type="button" class="review-row ${item.id===activeId?'active':''}" data-select-id="${escapeHtml(item.id)}" data-valid="${v.valid}"><span>${escapeHtml(item.id)}</span><small>Page ${item.source.page??'?'} · ${v.valid?'READY':`${v.issues.length} issues`}</small></button>`;}).join('')||'<div class="empty-state">일치하는 문항이 없습니다.</div>';}
function renderValidation(){const q=activeQuestion();if(!q)return;const v=validatePdfReviewQuestion(q);const rows=[...v.issues,...v.warnings];$('validationIssues').innerHTML=rows.map(issue=>`<span data-tone="${v.issues.includes(issue)?'error':'warning'}">${escapeHtml(ISSUE_LABELS[issue]||issue)}</span>`).join('')||'<span data-tone="success">필수 검수 항목이 해결되었습니다.</span>';}
function renderChoices(q){$('choiceList').innerHTML=q.choices.map((choice,index)=>`<div class="review-choice"><strong>${String.fromCharCode(65+index)}</strong><input data-choice-index="${index}" value="${escapeHtml(choice.en)}" aria-label="선택지 ${String.fromCharCode(65+index)}"><button type="button" class="btn btn-secondary" data-remove-choice="${index}" ${q.choices.length<=2?'disabled':''}>삭제</button></div>`).join('');$('answerSelect').innerHTML='<option value="">정답 선택</option>'+q.choices.map((_,index)=>`<option value="${index}" ${q.answer===index?'selected':''}>${String.fromCharCode(65+index)}</option>`).join('');}
function renderEditor(){const q=activeQuestion();if(!q){$('questionEditor').classList.add('hidden');return;}$('questionEditor').classList.remove('hidden');$('activeId').value=q.id;$('sourceNumber').value=q.sourceNumber??'';$('sourcePage').value=q.source.page??'';$('questionEn').value=q.question.en;$('explanationEn').value=q.explanation.en;renderChoices(q);renderValidation();}
function renderAll(){renderSource();fillDefaults();renderSummary();renderList();renderEditor();}
function replaceActive(next){const index=state.questions.findIndex(item=>item.id===activeId);if(index<0)return;const previousId=activeId;state.questions[index]=normalizePdfReviewQuestion(next);activeId=state.questions[index].id||previousId;state.defaults=defaultsFromForm();schedulePersist();renderSummary();renderList();renderValidation();}
function buildContract(){state.defaults=defaultsFromForm();return buildPdfImportContract({intake:state.intake,questions:state.questions,defaults:state.defaults});}
function downloadJson(name,data){const blob=new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}),url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();URL.revokeObjectURL(url);}
function exportContract(){try{const contract=buildContract();persist(false);downloadJson(`${state.intakeId}-IMPORT.json`,contract);$('reviewStatus').textContent='Import Contract JSON을 다운로드했습니다.';}catch(error){$('reviewStatus').textContent=error.message;}}
function sendToImport(){try{const contract=buildContract();const handoff=createImportHandoff(contract,{fileName:`${state.intakeId}-IMPORT.json`});persist(false);localStorage.setItem(IMPORT_HANDOFF_STORAGE_KEY,JSON.stringify(handoff));location.href='import.html?handoff=pdf-review';}catch(error){$('reviewStatus').textContent=error.message;}}
function init(){state=loadState();if(!state){$('emptyReview').classList.remove('hidden');$('reviewWorkspace').classList.add('hidden');$('reviewStatus').textContent='PDF Import에서 Parsed Draft를 먼저 생성하세요.';return;}activeId=state.questions[0]?.id||'';fillDefaults();renderAll();$('reviewStatus').textContent=`${state.intakeId} Parsed Draft 검수 중`;
  $('reviewSearch').addEventListener('input',renderList);$('reviewFilter').addEventListener('change',renderList);
  $('questionList').addEventListener('click',event=>{const id=event.target.closest('[data-select-id]')?.dataset.selectId;if(id){activeId=id;renderList();renderEditor();}});
  $('questionEditor').addEventListener('input',event=>{const q=activeQuestion();if(!q)return;const target=event.target;if(target.dataset.choiceIndex!==undefined){const choices=q.choices.map(choice=>({...choice}));choices[Number(target.dataset.choiceIndex)].en=target.value;replaceActive({...q,choices});return;}const path=target.dataset.path;if(!path)return;let value=target.value;if(target.type==='number')value=value?Number(value):null;if(path==='answer')value=value===''?null:Number(value);replaceActive(updatePdfReviewQuestion(q,{[path]:value}));});
  $('choiceList').addEventListener('click',event=>{const raw=event.target.closest('[data-remove-choice]')?.dataset.removeChoice;if(raw===undefined)return;const q=activeQuestion(),index=Number(raw),choices=q.choices.filter((_,choiceIndex)=>choiceIndex!==index),answer=q.answer===index?null:q.answer>index?q.answer-1:q.answer;replaceActive({...q,choices,answer});renderEditor();});
  $('addChoice').addEventListener('click',()=>{const q=activeQuestion();if(q.choices.length>=8)return;replaceActive({...q,choices:[...q.choices,{en:'',ko:''}]});renderEditor();});
  document.querySelectorAll('[data-default]').forEach(node=>node.addEventListener('input',()=>{state.defaults=defaultsFromForm();schedulePersist();renderSummary();}));
  $('saveReview').addEventListener('click',()=>persist(true));$('downloadImport').addEventListener('click',exportContract);$('sendImport').addEventListener('click',sendToImport);
  $('resetReview').addEventListener('click',()=>{localStorage.removeItem(PDF_REVIEW_STORAGE_KEY);location.reload();});
}
document.addEventListener('DOMContentLoaded',init);
