import { renderMediaAsset } from './media-viewer.js';

const DATASETS=[
  'data/golden/gleim-atp-su6-airspace-review-01.json',
  'data/golden/gleim-atp-su6-airspace-review-02.json',
  'data/golden/gleim-atp-su6-airspace-review-03.json',
  'data/golden/gleim-atp-su6-airspace-review-04a.json',
  'data/golden/gleim-atp-su6-airspace-review-04b.json'
];
const el=id=>document.getElementById(id);
let questions=[];
let mediaAssets=[];
let currentIndex=0;
let selectedChoice=null;
let checked=false;

async function init(){
  try{
    const [datasets,media]=await Promise.all([
      Promise.all(DATASETS.map(async path=>{const response=await fetch(path);if(!response.ok) throw new Error(`Unable to load ${path}`);return response.json();})),
      fetch('data/media-assets.json').then(response=>{if(!response.ok) throw new Error('Unable to load media registry');return response.json();})
    ]);
    questions=datasets.flatMap(item=>item.questions||[]).sort((a,b)=>Number(a.source?.originalNumber||0)-Number(b.source?.originalNumber||0));
    mediaAssets=media.assets||[];
    populateQuestionSelect();
    bindEvents();
    render();
    el('datasetStatus').textContent=`Golden Airspace ${questions.length}문제 로드됨\n상태: content-complete / reference-review-pending`;
  }catch(error){
    el('datasetStatus').textContent=`로드 실패: ${error.message}`;
  }
}

function bindEvents(){
  el('questionSelect').addEventListener('change',event=>{currentIndex=Number(event.target.value);resetAnswer();render();});
  el('languageSelect').addEventListener('change',render);
  el('prevQuestionBtn').addEventListener('click',()=>navigate(-1));
  el('nextQuestionBtn').addEventListener('click',()=>navigate(1));
  el('checkAnswerBtn').addEventListener('click',checkAnswer);
  el('toggleDetailBtn').addEventListener('click',()=>{const hidden=el('detailPanel').classList.toggle('hidden');el('toggleDetailBtn').textContent=hidden?'해설 보기':'해설 닫기';});
}

function populateQuestionSelect(){
  el('questionSelect').innerHTML=questions.map((q,index)=>`<option value="${index}">${q.id} — Q${q.source?.originalNumber||index+1}</option>`).join('');
}

function render(){
  const q=questions[currentIndex];
  if(!q) return;
  const lang=el('languageSelect').value;
  const content=q.content?.[lang]||q.content?.en;
  el('questionSelect').value=String(currentIndex);
  el('questionId').textContent=q.id;
  el('reviewState').textContent=q.pedagogy?.reviewState||q.review?.status||'draft';
  el('difficulty').textContent='★'.repeat(Number(q.difficulty||1));
  el('questionText').textContent=content?.question||'';
  el('choices').innerHTML=(content?.choices||[]).map((choice,index)=>`<button class="choice" type="button" data-index="${index}"><span class="choice-letter">${String.fromCharCode(65+index)}</span><span>${escapeHtml(choice)}</span></button>`).join('');
  el('choices').querySelectorAll('.choice').forEach(button=>button.addEventListener('click',()=>selectChoice(Number(button.dataset.index))));
  el('explanation').textContent=content?.explanation||'';
  el('easyExplanation').textContent=q.pedagogy?.easyExplanation?.[lang]||q.pedagogy?.easyExplanation?.en||'';
  el('sourceReference').textContent=[q.source?.reference,q.source?.publisher,q.source?.edition,`Q${q.source?.originalNumber||''}`].filter(Boolean).join(' · ');
  el('terminologyLinks').innerHTML=(q.terminology||[]).map(term=>`<a class="term-link" href="glossary.html?term=${encodeURIComponent(term)}"><span>${escapeHtml(term)}</span></a>`).join('')||'<span>연결된 용어 없음</span>';
  const mediaRef=(q.media||[])[0];
  const asset=mediaAssets.find(item=>item.id===mediaRef?.assetId);
  renderMediaAsset(el('mediaRegion'),asset,{language:lang});
  el('answerResult').className='result-box hidden';
  el('detailPanel').classList.add('hidden');
  el('toggleDetailBtn').textContent='해설 보기';
  el('prevQuestionBtn').disabled=currentIndex===0;
  el('nextQuestionBtn').disabled=currentIndex===questions.length-1;
}

function selectChoice(index){
  if(checked) return;
  selectedChoice=index;
  el('choices').querySelectorAll('.choice').forEach((button,i)=>button.classList.toggle('selected',i===index));
}

function checkAnswer(){
  if(selectedChoice===null) return;
  const q=questions[currentIndex];
  const correct=q.answer?.correctChoice;
  checked=true;
  el('choices').querySelectorAll('.choice').forEach((button,index)=>{
    button.classList.remove('selected');
    if(index===correct) button.classList.add('correct');
    if(index===selectedChoice&&selectedChoice!==correct) button.classList.add('incorrect');
    button.disabled=true;
  });
  const result=el('answerResult');
  const isCorrect=selectedChoice===correct;
  result.className=`result-box ${isCorrect?'correct':'incorrect'}`;
  result.textContent=isCorrect?'정답입니다.':'오답입니다.';
}

function navigate(delta){
  const next=currentIndex+delta;
  if(next<0||next>=questions.length) return;
  currentIndex=next;resetAnswer();render();
}
function resetAnswer(){selectedChoice=null;checked=false;}
function escapeHtml(value=''){return String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');}

init();
