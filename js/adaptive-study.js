import { QuestionEngine } from './question-engine.js';
import { LearningEngine } from './learning-engine.js';
import { masteryBand, selectAdaptiveQuestions } from './adaptive-engine.js';

const $ = id => document.getElementById(id);
let engine;
let learning;
let session = [];
let currentIndex = 0;
let selected = null;
let checked = false;
let sessionCorrect = 0;

function escapeHtml(value=''){return String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');}
function toast(message){const node=$('toast');node.textContent=message;node.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>node.classList.remove('show'),2200);}

async function init(){
  const response=await fetch('data/questions.json');
  if(!response.ok) throw new Error('문제 데이터를 불러올 수 없습니다.');
  engine=new QuestionEngine(await response.json());
  learning=new LearningEngine();
  populateSubjects();
  bindEvents();
  updatePreview();
  if('serviceWorker' in navigator&&location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(console.error);
}

function bindEvents(){
  $('adaptiveSubject').addEventListener('change',()=>{populateChapters();updatePreview();});
  $('adaptiveChapter').addEventListener('change',updatePreview);
  $('adaptiveCount').addEventListener('change',updatePreview);
  $('startAdaptive').addEventListener('click',startSession);
  $('adaptiveCheck').addEventListener('click',checkAnswer);
  $('adaptiveExplanationBtn').addEventListener('click',toggleExplanation);
  $('adaptivePrev').addEventListener('click',()=>move(-1));
  $('adaptiveNext').addEventListener('click',()=>move(1));
  $('restartAdaptive').addEventListener('click',resetSession);
}

function populateSubjects(){
  $('adaptiveSubject').innerHTML='<option value="all">전체 과목</option>'+[...engine.subjects.values()].map(item=>`<option value="${escapeHtml(item.id)}">${escapeHtml(item.name.ko)} / ${escapeHtml(item.name.en)}</option>`).join('');
  const params=new URLSearchParams(location.search);
  const requested=params.get('subject');
  if(requested&&[...$('adaptiveSubject').options].some(option=>option.value===requested)) $('adaptiveSubject').value=requested;
  populateChapters();
}

function populateChapters(){
  const subjectId=$('adaptiveSubject').value;
  const chapters=[...engine.chapters.values()].filter(item=>subjectId==='all'||item.subjectId===subjectId);
  $('adaptiveChapter').innerHTML='<option value="all">전체 챕터</option>'+chapters.map(item=>`<option value="${escapeHtml(item.id)}">${escapeHtml(item.name.ko)} / ${escapeHtml(item.name.en)}</option>`).join('');
  const requested=new URLSearchParams(location.search).get('chapter');
  if(requested&&[...$('adaptiveChapter').options].some(option=>option.value===requested)) $('adaptiveChapter').value=requested;
}

function selection(){
  return selectAdaptiveQuestions({questions:engine.questions,learningEngine:learning,count:Number($('adaptiveCount').value),subjectId:$('adaptiveSubject').value,chapterId:$('adaptiveChapter').value});
}

function updatePreview(){
  const rows=selection();
  const bands={};
  rows.forEach(row=>{const band=masteryBand(row.record.mastery);bands[band.id]=(bands[band.id]||0)+1;});
  const unseen=rows.filter(row=>!row.record.attempts).length;
  const average=rows.length?Math.round(rows.reduce((sum,row)=>sum+row.record.mastery,0)/rows.length):0;
  $('adaptivePreview').innerHTML=[['선정 문제',`${rows.length}문항`],['미학습',`${unseen}문항`],['평균 숙련도',`${average}%`],['취약 문제',`${(bands['very-weak']||0)+(bands['needs-review']||0)}문항`]].map(([label,value])=>`<div class="preview-card"><strong>${value}</strong><span>${label}</span></div>`).join('');
  $('startAdaptive').disabled=!rows.length;
}

function startSession(){
  session=selection();
  if(!session.length) return toast('선택한 범위에 문제가 없습니다.');
  currentIndex=0;selected=null;checked=false;sessionCorrect=0;
  $('adaptiveSetup').classList.add('hidden');$('adaptiveComplete').classList.add('hidden');$('adaptiveQuiz').classList.remove('hidden');
  renderQuestion();
}

function current(){return session[currentIndex];}
function renderQuestion(){
  const row=current(); if(!row) return;
  const q=row.question; const record=learning.get(q.id); const band=masteryBand(record.mastery);
  selected=null;checked=false;
  $('adaptiveProgress').textContent=`${currentIndex+1} / ${session.length}`;
  $('adaptiveProgressBar').style.width=`${((currentIndex+1)/session.length)*100}%`;
  $('adaptiveReason').textContent=!record.attempts?'미학습 문제 우선':record.lastCorrect===false?'최근 오답 우선':`숙련도 ${record.mastery}% 기반`;
  $('masteryBadge').textContent=`${band.ko} · ${record.mastery}%`;
  $('masteryBadge').className=`mastery-badge ${band.id}`;
  $('adaptiveSubjectBadge').textContent=engine.getSubject(q.subjectId)?.name.ko||q.subjectId;
  $('adaptiveChapterBadge').textContent=engine.getChapter(q.chapterId)?.name.ko||q.chapterId;
  $('adaptiveQuestion').textContent=q.content.ko.question;
  $('adaptiveChoices').innerHTML=q.content.ko.choices.map((choice,index)=>`<button class="choice" type="button" data-choice="${index}"><span class="choice-letter">${String.fromCharCode(65+index)}</span><span>${escapeHtml(choice)}</span></button>`).join('');
  document.querySelectorAll('[data-choice]').forEach(button=>button.addEventListener('click',()=>selectChoice(Number(button.dataset.choice))));
  $('adaptiveResult').className='result-box hidden';$('adaptiveExplanation').classList.add('hidden');$('adaptiveExplanationBtn').classList.add('hidden');$('adaptiveExplanationBtn').textContent='해설 보기';
  $('adaptivePrev').disabled=currentIndex===0;$('adaptiveNext').textContent=currentIndex===session.length-1?'완료':'다음';
}

function selectChoice(index){if(checked)return;selected=index;document.querySelectorAll('[data-choice]').forEach((button,i)=>button.classList.toggle('selected',i===index));}
function checkAnswer(){
  if(selected===null) return toast('답안을 먼저 선택하세요.');
  const q=current().question; const correct=selected===q.answer.correctChoice; checked=true; if(correct) sessionCorrect+=1;
  learning.recordAttempt({questionId:q.id,correct,mode:'study',selected,correctChoice:q.answer.correctChoice});
  document.querySelectorAll('[data-choice]').forEach((button,index)=>{button.classList.remove('selected');button.disabled=true;if(index===q.answer.correctChoice)button.classList.add('correct');if(index===selected&&!correct)button.classList.add('incorrect');});
  const result=$('adaptiveResult');result.className=`result-box ${correct?'correct':'incorrect'}`;result.textContent=correct?'정답입니다.':'오답입니다.';$('adaptiveExplanationBtn').classList.remove('hidden');
  const record=learning.get(q.id);const band=masteryBand(record.mastery);$('masteryBadge').textContent=`${band.ko} · ${record.mastery}%`;$('masteryBadge').className=`mastery-badge ${band.id}`;
}
function toggleExplanation(){const box=$('adaptiveExplanation');const hidden=box.classList.toggle('hidden');if(!hidden)box.textContent=current().question.content.ko.explanation;$('adaptiveExplanationBtn').textContent=hidden?'해설 보기':'해설 닫기';}
function move(delta){
  if(delta>0&&currentIndex===session.length-1){finishSession();return;}
  const next=currentIndex+delta;if(next<0||next>=session.length)return;currentIndex=next;renderQuestion();window.scrollTo({top:0,behavior:'smooth'});
}
function finishSession(){
  $('adaptiveQuiz').classList.add('hidden');$('adaptiveComplete').classList.remove('hidden');
  const percentage=session.length?Math.round((sessionCorrect/session.length)*100):0;
  $('adaptiveScore').innerHTML=[['정답',`${sessionCorrect}/${session.length}`],['정답률',`${percentage}%`],['학습 반영','완료']].map(([label,value])=>`<div><strong>${value}</strong><span>${label}</span></div>`).join('');
}
function resetSession(){$('adaptiveComplete').classList.add('hidden');$('adaptiveSetup').classList.remove('hidden');session=[];updatePreview();}

document.addEventListener('DOMContentLoaded',()=>init().catch(error=>toast(error.message)));
