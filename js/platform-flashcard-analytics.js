const DAY=86400000;
const RATING_SEVERITY=Object.freeze({known:0,hard:1,again:2});
const RATING_LABEL=Object.freeze({known:'알겠음',hard:'어려움',again:'다시'});

const object=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
const array=value=>Array.isArray(value)?value:[];
const clamp=(value,min,max)=>Math.max(min,Math.min(max,Number(value)||min));
const percent=(part,total)=>total?Math.round(part/total*100):0;
const validRating=value=>Object.hasOwn(RATING_SEVERITY,value);
const timestamp=value=>{const parsed=typeof value==='number'?value:Date.parse(value||'');return Number.isFinite(parsed)?parsed:null};
const dateKey=value=>new Date(value).toISOString().slice(0,10);
const addDays=(date,days)=>dateKey(Date.parse(`${date}T00:00:00Z`)+days*DAY);
const bilingualName=(value,fallback='분류 없음')=>value?.name?.ko||value?.name?.en||value?.ko||value?.en||fallback;

export function normalizeFlashcardAnalyticsOptions(value={}){
  return {days:clamp(value.days||28,7,90),difficultLimit:clamp(value.difficultLimit||12,3,50)};
}

export function collectFlashcardRatingEvents(state={}){
  const events=[];
  for(const session of array(state.sessions)){
    if(session?.type!=='flashcards')continue;
    const occurredAt=timestamp(session.endedAt||session.completedAt||session.updatedAt||session.startedAt);
    if(occurredAt==null)continue;
    for(const [questionId,rating] of Object.entries(object(session.ratings))){
      if(!questionId||!validRating(rating))continue;
      events.push({questionId:String(questionId),rating,occurredAt,sessionId:String(session.id||''),datasetId:String(session.datasetId||session.bankId||'unknown')});
    }
  }
  return events.sort((a,b)=>a.occurredAt-b.occurredAt||a.questionId.localeCompare(b.questionId));
}

function buildQuestionContext(bank={}){
  const questions=new Map(array(bank.questions).filter(row=>row?.id).map(row=>[String(row.id),row]));
  const subjects=new Map(array(bank.subjects).filter(row=>row?.id).map(row=>[String(row.id),row]));
  const chapters=new Map(array(bank.chapters).filter(row=>row?.id).map(row=>[String(row.id),row]));
  return {questions,subjects,chapters};
}

function questionLabel(question,questionId){
  return question?.content?.ko?.question||question?.content?.en?.question||questionId;
}

function classifyCardTrend(ratings=[]){
  if(!ratings.length)return {id:'none',label:'기록 없음'};
  const latest=ratings.at(-1),previous=ratings.slice(0,-1);
  if(latest==='again')return {id:'repeat',label:'반복 필요'};
  if(latest==='hard')return {id:'hard',label:'어려움 지속'};
  if(previous.some(value=>value==='again'||value==='hard'))return {id:'improving',label:'개선 중'};
  if(ratings.slice(-2).every(value=>value==='known')&&ratings.length>=2)return {id:'stable',label:'안정'};
  return {id:'known',label:'알겠음'};
}

function buildCardRows(events,context){
  const grouped=new Map();
  for(const event of events){
    const rows=grouped.get(event.questionId)||[];rows.push(event);grouped.set(event.questionId,rows);
  }
  return [...grouped.entries()].map(([questionId,rows])=>{
    const question=context.questions.get(questionId),ratings=rows.map(row=>row.rating),latest=rows.at(-1);
    const known=ratings.filter(value=>value==='known').length,hard=ratings.filter(value=>value==='hard').length,again=ratings.filter(value=>value==='again').length;
    const subjectId=String(question?.subjectId||'unknown'),chapterId=String(question?.chapterId||'unknown');
    const latestSeverity=RATING_SEVERITY[latest.rating],score=again*4+hard*2-known+latestSeverity*3;
    const trend=classifyCardTrend(ratings);
    return {questionId,label:questionLabel(question,questionId),subjectId,subject:bilingualName(context.subjects.get(subjectId),subjectId),chapterId,chapter:bilingualName(context.chapters.get(chapterId),chapterId),attempts:ratings.length,known,hard,again,latestRating:latest.rating,latestLabel:RATING_LABEL[latest.rating],latestAt:new Date(latest.occurredAt).toISOString(),score,trend:trend.id,trendLabel:trend.label};
  }).sort((a,b)=>{
    const difficultA=a.latestRating==='known'?0:1,difficultB=b.latestRating==='known'?0:1;
    return difficultB-difficultA||b.score-a.score||Date.parse(b.latestAt)-Date.parse(a.latestAt)||a.questionId.localeCompare(b.questionId);
  });
}

function buildTimeline(events,startDate,days){
  const buckets=new Map(Array.from({length:days},(_,index)=>{
    const date=addDays(startDate,index);return [date,{date,known:0,hard:0,again:0,total:0,difficult:0,recallRate:0}];
  }));
  for(const event of events){
    const row=buckets.get(dateKey(event.occurredAt));if(!row)continue;
    row[event.rating]+=1;row.total+=1;
  }
  for(const row of buckets.values()){row.difficult=row.hard+row.again;row.recallRate=percent(row.known,row.total);}
  return [...buckets.values()];
}

function buildChapterRows(events,context){
  const rows=new Map();
  for(const event of events){
    const question=context.questions.get(event.questionId),chapterId=String(question?.chapterId||'unknown'),subjectId=String(question?.subjectId||'unknown');
    const row=rows.get(chapterId)||{chapterId,chapter:bilingualName(context.chapters.get(chapterId),chapterId),subjectId,subject:bilingualName(context.subjects.get(subjectId),subjectId),known:0,hard:0,again:0,total:0,questionIds:new Set()};
    row[event.rating]+=1;row.total+=1;row.questionIds.add(event.questionId);rows.set(chapterId,row);
  }
  return [...rows.values()].map(row=>({...row,questionIds:[...row.questionIds],difficult:row.hard+row.again,difficultRate:percent(row.hard+row.again,row.total),recallRate:percent(row.known,row.total)})).sort((a,b)=>b.difficultRate-a.difficultRate||b.total-a.total||a.chapter.localeCompare(b.chapter));
}

function compareWindowTrend(timeline){
  const active=timeline.filter(row=>row.total>0),half=Math.max(1,Math.floor(timeline.length/2));
  const summarize=rows=>{const total=rows.reduce((sum,row)=>sum+row.total,0),difficult=rows.reduce((sum,row)=>sum+row.difficult,0);return {total,difficult,rate:percent(difficult,total)}};
  const previous=summarize(timeline.slice(0,half)),recent=summarize(timeline.slice(half)),delta=recent.rate-previous.rate;
  if(!previous.total||!recent.total)return {id:'insufficient',label:'비교할 기록 부족',delta,previous,recent};
  if(delta<=-10)return {id:'improving',label:`어려운 카드 비율 ${Math.abs(delta)}%p 감소`,delta,previous,recent};
  if(delta>=10)return {id:'declining',label:`어려운 카드 비율 ${delta}%p 증가`,delta,previous,recent};
  return {id:'stable',label:'어려운 카드 비율 유지',delta,previous,recent,activeDays:active.length};
}

export function buildFlashcardAnalytics({state={},bank={},options={},now=Date.now()}={}){
  const normalized=normalizeFlashcardAnalyticsOptions(options),endDate=dateKey(now),startDate=addDays(endDate,-normalized.days+1),startAt=Date.parse(`${startDate}T00:00:00Z`),endAt=Date.parse(`${endDate}T23:59:59.999Z`),datasetId=String(bank.dataset?.id||'');
  const allEvents=collectFlashcardRatingEvents(state),windowEvents=allEvents.filter(row=>row.occurredAt>=startAt&&row.occurredAt<=endAt),events=windowEvents.filter(row=>!datasetId||row.datasetId==='unknown'||row.datasetId===datasetId),context=buildQuestionContext(bank),cards=buildCardRows(events,context),timeline=buildTimeline(events,startDate,normalized.days),chapters=buildChapterRows(events,context);
  const known=events.filter(row=>row.rating==='known').length,hard=events.filter(row=>row.rating==='hard').length,again=events.filter(row=>row.rating==='again').length,difficultCards=cards.filter(row=>row.latestRating!=='known'),improvedCards=cards.filter(row=>row.trend==='improving');
  const sessionIds=new Set(events.map(row=>row.sessionId).filter(Boolean));
  const summary={sessions:sessionIds.size,ratings:events.length,known,hard,again,recallRate:percent(known,events.length),difficultRate:percent(hard+again,events.length),difficultCards:difficultCards.length,improvedCards:improvedCards.length,activeDays:timeline.filter(row=>row.total>0).length,excludedRatings:windowEvents.length-events.length};
  return {datasetId:datasetId||null,options:normalized,range:{startDate,endDate},summary,trend:compareWindowTrend(timeline),timeline,chapters,cards,difficultCards:difficultCards.slice(0,normalized.difficultLimit),empty:events.length===0};
}
