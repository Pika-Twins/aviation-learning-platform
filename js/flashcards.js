import {describeQuestionBankSource,loadQuestionBank,readContentMode,writeContentMode} from './content-loader.js';
import {readPlatformLearningState,writePlatformLearningState} from './platform-learning-store.js';
import {buildFlashcardSummary,createFlashcardSession,finalizeFlashcardSession,normalizeFlashcardSession,rateFlashcardSession,revealFlashcardSession,saveFlashcardResume,selectFlashcardQuestions} from './flashcard-engine.js';

const $=id=>document.getElementById(id);
let bank=null;
let state=null;
let session=null;
let questionMap=new Map();
let subjectMap=new Map();
let chapterMap=new Map();

function escapeHtml(value=''){return String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;')}
function toast(message){const node=$('toast');node.textContent=message;node.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>node.classList.remove('show'),2300)}
function sorted(values){return [...values].sort((a,b)=>Number(a.order||0)-Number(b.order||0)||String(a.id).localeCompare(String(b.id)))}
function currentQuestion(){return session?questionMap.get(session.questionIds[session.index]):null}
function visible(id){return !$(id).classList.contains('hidden')}

function setupContentSource(){
  const mode=readContentMode(localStorage),source=describeQuestionBankSource(localStorage),select=$('contentSource');
  const base=select.querySelector('option[value="base"]'),golden=select.querySelector('option[value="golden-airspace"]');
  if(base) base.textContent=source.type==='local'?`내 문제은행 (${source.questionCount}문제)`:'기본 샘플 문제은행';
  if(golden) golden.textContent=source.type==='local'?'내 문제은행 + Golden Airspace':'샘플 + Golden Airspace';
  select.value=mode;
  $('contentSourceStatus').textContent=source.type==='local'?`${source.label} · 활성 ${source.questionCount}문제`:'번들 샘플 데이터 사용 중';
}

function populateSubjects(){
  const options=sorted(subjectMap.values()).map(item=>`<option value="${escapeHtml(item.id)}">${escapeHtml(item.name?.ko||item.id)} / ${escapeHtml(item.name?.en||item.id)}</option>`).join('');
  $('flashcardSubject').innerHTML=`<option value="all">전체 과목</option>${options}`;
  const requested=new URLSearchParams(location.search).get('subject');
  if(requested&&[...$('flashcardSubject').options].some(option=>option.value===requested)) $('flashcardSubject').value=requested;
  populateChapters();
}

function populateChapters(){
  const subjectId=$('flashcardSubject').value;
  const chapters=sorted(chapterMap.values()).filter(item=>subjectId==='all'||item.subjectId===subjectId);
  $('flashcardChapter').innerHTML=`<option value="all">전체 챕터</option>${chapters.map(item=>`<option value="${escapeHtml(item.id)}">${escapeHtml(item.name?.ko||item.id)} / ${escapeHtml(item.name?.en||item.id)}</option>`).join('')}`;
  const requested=new URLSearchParams(location.search).get('chapter');
  if(requested&&[...$('flashcardChapter').options].some(option=>option.value===requested)) $('flashcardChapter').value=requested;
}

function options(){return {subjectId:$('flashcardSubject').value,chapterId:$('flashcardChapter').value,mode:$('flashcardMode').value,count:Number($('flashcardCount').value),language:$('flashcardLanguage').value}}
function selectedQuestions(){return selectFlashcardQuestions({bank,state,options:options(),now:Date.now(),seed:'flashcard-preview'})}

function updatePreview(){
  const rows=selectedQuestions(),answers=state.answers||{},wrong=new Set(state.wrong||[]),favorites=new Set(state.favorites||[]);
  const metrics=[['선정 카드',`${rows.length}개`],['미학습',`${rows.filter(q=>!answers[q.id]).length}개`],['오답 포함',`${rows.filter(q=>wrong.has(q.id)||answers[q.id]?.correct===false).length}개`],['즐겨찾기',`${rows.filter(q=>favorites.has(q.id)).length}개`]];
  $('flashcardPreview').innerHTML=metrics.map(([label,value])=>`<div><strong>${value}</strong><span>${label}</span></div>`).join('');
  $('startFlashcards').disabled=!rows.length;
  updateResumeButton();
}

function resumeCandidate(){
  const candidate=normalizeFlashcardSession(state.resume?.flashcards||{});
  if(!candidate.id||candidate.index>=candidate.questionIds.length) return null;
  if(candidate.datasetId!==String(bank.dataset?.id||'unknown')) return null;
  const validIds=candidate.questionIds.filter(id=>questionMap.has(id));
  if(!validIds.length||candidate.index>=validIds.length) return null;
  return normalizeFlashcardSession({...candidate,questionIds:validIds});
}

function updateResumeButton(){
  const candidate=resumeCandidate(),button=$('resumeFlashcards');
  button.classList.toggle('hidden',!candidate);
  if(candidate) button.textContent=`이전 세션 이어보기 (${candidate.index+1}/${candidate.questionIds.length})`;
}

function persistResume(){state=writePlatformLearningState(saveFlashcardResume(state,session),localStorage)}
function showPanel(id){['flashcardSetup','flashcardSession','flashcardComplete'].forEach(name=>$(name).classList.toggle('hidden',name!==id));window.scrollTo({top:0,behavior:'smooth'})}

function startSession(){
  session=createFlashcardSession({bank,state,options:options(),now:Date.now(),seed:`${Date.now()}`});
  if(!session.questionIds.length) return toast('선택한 범위에 카드가 없습니다.');
  persistResume();showPanel('flashcardSession');renderSession();
}

function resumeSession(){
  const candidate=resumeCandidate();
  if(!candidate) return toast('이어볼 수 있는 플래시카드 세션이 없습니다.');
  session=candidate;showPanel('flashcardSession');renderSession();
}

function languageBlocks(content,field,language){
  const rows=[];
  if(language==='both'||language==='en') rows.push(['EN',content?.en?.[field]||'']);
  if(language==='both'||language==='ko') rows.push(['KO',content?.ko?.[field]||'']);
  return rows.filter(([,text])=>text).map(([tag,text])=>`<span class="language-block"><small class="language-tag">${tag}</small>${escapeHtml(text)}</span>`).join('');
}

function choiceText(question,index,language){
  const en=question.content?.en?.choices?.[index]||'',ko=question.content?.ko?.choices?.[index]||'';
  if(language==='en') return en;
  if(language==='ko') return ko;
  return [en,ko].filter(Boolean).join(' / ');
}

function renderSession(){
  const question=currentQuestion();
  if(!question){finishSession();return}
  const language=session.options.language,total=session.questionIds.length;
  $('flashcardProgress').textContent=`${session.index+1} / ${total}`;
  $('flashcardProgressBar').style.width=`${((session.index+1)/total)*100}%`;
  $('flashcardSubjectBadge').textContent=subjectMap.get(question.subjectId)?.name?.ko||question.subjectId;
  $('flashcardChapterBadge').textContent=chapterMap.get(question.chapterId)?.name?.ko||question.chapterId;
  $('flashcardDifficultyBadge').textContent=`난이도 ${question.difficulty||1}`;
  $('flashcardQuestion').innerHTML=languageBlocks(question.content,'question',language);
  const choiceCount=Math.max(question.content?.en?.choices?.length||0,question.content?.ko?.choices?.length||0);
  $('flashcardChoices').innerHTML=Array.from({length:choiceCount},(_,index)=>`<li>${escapeHtml(choiceText(question,index,language))}</li>`).join('');
  const correctIndex=Number(question.answer?.correctChoice||0);
  $('flashcardCorrect').textContent=`${String.fromCharCode(65+correctIndex)}. ${choiceText(question,correctIndex,language)}`;
  $('flashcardExplanation').innerHTML=languageBlocks(question.content,'explanation',language);
  $('flashcardAnswer').classList.toggle('hidden',!session.revealed);
  $('revealActions').classList.toggle('hidden',session.revealed);
  $('ratingActions').classList.toggle('hidden',!session.revealed);
  $('flashcardCard').focus({preventScroll:true});
}

function reveal(){if(!session||session.revealed)return;session=revealFlashcardSession(session);persistResume();renderSession()}
function rate(rating){
  if(!session?.revealed) return toast('정답과 해설을 먼저 확인하세요.');
  session=rateFlashcardSession(session,rating);
  if(session.index>=session.questionIds.length){finishSession();return}
  persistResume();renderSession();
}

function finishSession(){
  if(!session)return;
  const result=finalizeFlashcardSession(state,session);state=writePlatformLearningState(result.state,localStorage);
  const summary=result.summary;
  $('flashcardSummary').innerHTML=[['전체',`${summary.total}개`],['알겠음',`${summary.known}개`],['어려움',`${summary.hard}개`],['다시',`${summary.again}개`]].map(([label,value])=>`<div><strong>${value}</strong><span>${label}</span></div>`).join('');
  showPanel('flashcardComplete');
}

function exitSession(){if(session)persistResume();showPanel('flashcardSetup');updatePreview();toast('현재 위치를 저장했습니다.')}
function restart(){session=null;showPanel('flashcardSetup');updatePreview()}

function bindEvents(){
  $('contentSource').addEventListener('change',()=>{writeContentMode($('contentSource').value,localStorage);location.reload()});
  $('flashcardSubject').addEventListener('change',()=>{populateChapters();updatePreview()});
  ['flashcardChapter','flashcardMode','flashcardCount','flashcardLanguage'].forEach(id=>$(id).addEventListener('change',updatePreview));
  $('startFlashcards').addEventListener('click',startSession);$('resumeFlashcards').addEventListener('click',resumeSession);$('revealFlashcard').addEventListener('click',reveal);$('exitFlashcards').addEventListener('click',exitSession);$('restartFlashcards').addEventListener('click',restart);
  document.querySelectorAll('[data-rating]').forEach(button=>button.addEventListener('click',()=>rate(button.dataset.rating)));
  document.addEventListener('keydown',event=>{
    if(!visible('flashcardSession')||['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName))return;
    if(event.code==='Space'){event.preventDefault();reveal();return}
    if(!session?.revealed)return;
    const rating={Digit1:'again',Numpad1:'again',Digit2:'hard',Numpad2:'hard',Digit3:'known',Numpad3:'known'}[event.code];if(rating){event.preventDefault();rate(rating)}
  });
}

async function init(){
  setupContentSource();bank=await loadQuestionBank({mode:readContentMode(localStorage),storage:localStorage});state=readPlatformLearningState(localStorage);
  questionMap=new Map((bank.questions||[]).filter(question=>question.status==='active').map(question=>[question.id,question]));subjectMap=new Map((bank.subjects||[]).map(item=>[item.id,item]));chapterMap=new Map((bank.chapters||[]).map(item=>[item.id,item]));
  populateSubjects();
  const params=new URLSearchParams(location.search);['mode','count','language'].forEach(name=>{const node=$(`flashcard${name[0].toUpperCase()}${name.slice(1)}`);const value=params.get(name);if(node&&value&&[...node.options].some(option=>option.value===value))node.value=value});
  bindEvents();updatePreview();
  if(params.get('resume')==='1'&&resumeCandidate())resumeSession();
  if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(console.error);
}

document.addEventListener('DOMContentLoaded',()=>init().catch(error=>{console.error(error);toast(error.message||'플래시카드를 시작할 수 없습니다.')}));
