export const FLASHCARD_RATINGS=Object.freeze({AGAIN:'again',HARD:'hard',KNOWN:'known'});
export const FLASHCARD_MODES=Object.freeze({PRIORITY:'priority',ALL:'all',WRONG:'wrong',FAVORITE:'favorite',UNSEEN:'unseen'});

function object(value){return value&&typeof value==='object'&&!Array.isArray(value)?value:{}}
function array(value){return Array.isArray(value)?value:[]}
function clamp(value,min,max){return Math.min(max,Math.max(min,Number(value)||min))}
function unique(values){return [...new Set(values.filter(Boolean))]}
function iso(value){return new Date(value).toISOString()}
function timestamp(value=Date.now()){const parsed=typeof value==='number'?value:Date.parse(value);return Number.isFinite(parsed)?parsed:Date.now()}

export function normalizeFlashcardOptions(value={}){
  const mode=Object.values(FLASHCARD_MODES).includes(value.mode)?value.mode:FLASHCARD_MODES.PRIORITY;
  const language=['both','ko','en'].includes(value.language)?value.language:'both';
  return {subjectId:String(value.subjectId||'all'),chapterId:String(value.chapterId||'all'),mode,language,count:clamp(value.count||20,1,100)};
}

export function latestFlashcardRating(questionId,state={}){
  const sessions=array(state.sessions);
  for(let index=sessions.length-1;index>=0;index-=1){const row=sessions[index];if(row?.type==='flashcards'&&Object.values(FLASHCARD_RATINGS).includes(row.ratings?.[questionId]))return row.ratings[questionId];}
  return null;
}

export function flashcardPriority(question,state={},now=Date.now()){
  const answers=object(state.answers),answer=answers[question.id],wrong=new Set(array(state.wrong)),favorites=new Set(array(state.favorites)),flags=new Set(array(state.flags)),rating=latestFlashcardRating(question.id,state);
  let score=Number(question.difficulty||1)*2;
  if(!answer) score+=70;
  if(wrong.has(question.id)||answer?.correct===false) score+=100;
  if(favorites.has(question.id)) score+=24;
  if(flags.has(question.id)) score+=16;
  if(rating===FLASHCARD_RATINGS.AGAIN)score+=60;
  if(rating===FLASHCARD_RATINGS.HARD)score+=30;
  if(rating===FLASHCARD_RATINGS.KNOWN)score-=20;
  if(answer?.answeredAt){const ageDays=Math.max(0,(timestamp(now)-timestamp(answer.answeredAt))/86400000);score+=Math.min(30,ageDays);}
  return Math.round(score*100)/100;
}

function seededShuffle(items,seed='alp-flashcards'){
  let hash=2166136261;
  for(const char of String(seed)){hash^=char.charCodeAt(0);hash=Math.imul(hash,16777619);}
  const rows=[...items];
  for(let index=rows.length-1;index>0;index-=1){hash+=0x6D2B79F5;let value=hash;value=Math.imul(value^(value>>>15),value|1);value^=value+Math.imul(value^(value>>>7),value|61);const random=((value^(value>>>14))>>>0)/4294967296;const target=Math.floor(random*(index+1));[rows[index],rows[target]]=[rows[target],rows[index]];}
  return rows;
}

export function selectFlashcardQuestions({bank={},state={},options={},now=Date.now(),seed}={}){
  const normalized=normalizeFlashcardOptions(options),wrong=new Set(array(state.wrong)),favorites=new Set(array(state.favorites)),answers=object(state.answers);
  let questions=array(bank.questions).filter(question=>question?.id&&question.status==='active'&&question.type==='single-choice');
  if(normalized.subjectId!=='all') questions=questions.filter(question=>question.subjectId===normalized.subjectId);
  if(normalized.chapterId!=='all') questions=questions.filter(question=>question.chapterId===normalized.chapterId);
  if(normalized.mode===FLASHCARD_MODES.WRONG) questions=questions.filter(question=>wrong.has(question.id)||answers[question.id]?.correct===false);
  if(normalized.mode===FLASHCARD_MODES.FAVORITE) questions=questions.filter(question=>favorites.has(question.id));
  if(normalized.mode===FLASHCARD_MODES.UNSEEN) questions=questions.filter(question=>!answers[question.id]);
  if(normalized.mode===FLASHCARD_MODES.PRIORITY) questions=[...questions].sort((a,b)=>flashcardPriority(b,state,now)-flashcardPriority(a,state,now)||a.id.localeCompare(b.id));
  else questions=seededShuffle(questions,seed||`${bank.dataset?.id||'bank'}:${normalized.mode}:${timestamp(now)}`);
  return questions.slice(0,normalized.count);
}

export function normalizeFlashcardSession(value={}){
  const session=object(value),questionIds=unique(array(session.questionIds).map(String)),ratings=object(session.ratings),index=clamp(session.index||0,0,questionIds.length);
  return {id:String(session.id||''),type:'flashcards',bankId:String(session.bankId||'unknown'),datasetId:String(session.datasetId||session.bankId||'unknown'),options:normalizeFlashcardOptions(session.options),questionIds,index,revealed:Boolean(session.revealed),ratings,startedAt:session.startedAt||null,updatedAt:session.updatedAt||null,completedAt:session.completedAt||null};
}

export function createFlashcardSession({bank={},state={},options={},now=Date.now(),seed}={}){
  const normalizedOptions=normalizeFlashcardOptions(options),questions=selectFlashcardQuestions({bank,state,options:normalizedOptions,now,seed}),startedAt=iso(timestamp(now)),datasetId=String(bank.dataset?.id||'unknown');
  return normalizeFlashcardSession({id:`flashcards-${timestamp(now)}-${questions.length}`,bankId:datasetId,datasetId,options:normalizedOptions,questionIds:questions.map(question=>question.id),index:0,revealed:false,ratings:{},startedAt,updatedAt:startedAt});
}

export function revealFlashcardSession(value,now=Date.now()){
  const session=normalizeFlashcardSession(value);
  if(session.index>=session.questionIds.length) return session;
  return {...session,revealed:true,updatedAt:iso(timestamp(now))};
}

export function rateFlashcardSession(value,rating,now=Date.now()){
  const session=normalizeFlashcardSession(value);
  if(!Object.values(FLASHCARD_RATINGS).includes(rating)) throw new Error('Unsupported flashcard rating');
  const questionId=session.questionIds[session.index];
  if(!questionId) return session;
  const nextIndex=Math.min(session.questionIds.length,session.index+1);
  return {...session,index:nextIndex,revealed:false,ratings:{...session.ratings,[questionId]:rating},updatedAt:iso(timestamp(now)),completedAt:nextIndex>=session.questionIds.length?iso(timestamp(now)):null};
}

export function buildFlashcardSummary(value={}){
  const session=normalizeFlashcardSession(value),ratings=Object.values(session.ratings);
  const count=rating=>ratings.filter(value=>value===rating).length;
  return {total:session.questionIds.length,rated:ratings.length,known:count(FLASHCARD_RATINGS.KNOWN),hard:count(FLASHCARD_RATINGS.HARD),again:count(FLASHCARD_RATINGS.AGAIN),complete:session.questionIds.length>0&&session.index>=session.questionIds.length};
}

export function saveFlashcardResume(state={},value={}){
  const session=normalizeFlashcardSession(value),resume={...object(state.resume)};
  if(session.questionIds.length&&session.index<session.questionIds.length) resume.flashcards=session;
  else delete resume.flashcards;
  return {...object(state),resume};
}

export function finalizeFlashcardSession(state={},value={},now=Date.now()){
  const session=normalizeFlashcardSession(value),summary=buildFlashcardSummary(session),resume={...object(state.resume)};delete resume.flashcards;
  const endedAt=session.completedAt||iso(timestamp(now)),durationMs=Math.max(0,timestamp(endedAt)-timestamp(session.startedAt||endedAt));
  const record={id:session.id,type:'flashcards',mode:'flashcards',bankId:session.bankId,datasetId:session.datasetId,questionCount:summary.total,known:summary.known,hard:summary.hard,again:summary.again,questionIds:session.questionIds,ratings:{...session.ratings},startedAt:session.startedAt,endedAt,durationMs};
  return {state:{...object(state),resume,sessions:[...array(state.sessions),record].slice(-100)},record,summary};
}
