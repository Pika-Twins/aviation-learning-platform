const object=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
const array=value=>Array.isArray(value)?value:[];
const clamp=(value,min,max,fallback=min)=>Math.max(min,Math.min(max,Number.isFinite(Number(value))?Number(value):fallback));
const pad=value=>String(value).padStart(2,'0');
const timestamp=value=>{const parsed=typeof value==='number'?value:Date.parse(value||'');return Number.isFinite(parsed)?parsed:null};
const iso=value=>new Date(value).toISOString();
const monthKey=value=>{const date=new Date(value);return Number.isNaN(date.getTime())?null:`${date.getFullYear()}-${pad(date.getMonth()+1)}`};
const monthDate=value=>{const match=/^(\d{4})-(\d{2})$/.exec(String(value||''));if(!match)return null;const date=new Date(Number(match[1]),Number(match[2])-1,1);return date.getFullYear()===Number(match[1])&&date.getMonth()===Number(match[2])-1?date:null};
const daysInMonth=value=>{const date=monthDate(value);return date?new Date(date.getFullYear(),date.getMonth()+1,0).getDate():31};
const percent=(part,total)=>total?Math.round(part/total*100):0;
const roundTo=(value,step)=>Math.max(step,Math.round(Number(value||0)/step)*step);

export const MONTHLY_LEARNING_GOAL_LIMIT=24;

export function normalizeMonthlyLearningGoal(value={},options={}){
  const goal=object(value),now=timestamp(options.now)??Date.now(),month=monthDate(goal.month)?String(goal.month):monthKey(now),totalDays=daysInMonth(month),datasetId=String(goal.datasetId||options.datasetId||'unknown').trim()||'unknown';
  const createdAt=timestamp(goal.createdAt)!=null?iso(timestamp(goal.createdAt)):iso(now),updatedAt=timestamp(goal.updatedAt)!=null?iso(timestamp(goal.updatedAt)):createdAt;
  return {
    id:String(goal.id||`monthly-goal-${datasetId}-${month}`),
    month,
    datasetId,
    questions:Math.round(clamp(goal.questions,10,10000,300)),
    activeDays:Math.round(clamp(goal.activeDays,1,totalDays,Math.min(20,totalDays))),
    accuracy:Math.round(clamp(goal.accuracy,50,100,80)),
    createdAt,
    updatedAt
  };
}

export function normalizeMonthlyLearningGoals(value=[],options={}){
  const limit=Math.round(clamp(options.limit,1,60,MONTHLY_LEARNING_GOAL_LIMIT)),deduped=new Map();
  for(const row of array(value)){
    const normalized=normalizeMonthlyLearningGoal(row,options),key=`${normalized.datasetId}|${normalized.month}`,previous=deduped.get(key);
    if(!previous||timestamp(normalized.updatedAt)>=timestamp(previous.updatedAt))deduped.set(key,normalized);
  }
  return [...deduped.values()].sort((a,b)=>b.month.localeCompare(a.month)||Number(timestamp(b.updatedAt)||0)-Number(timestamp(a.updatedAt)||0)||a.datasetId.localeCompare(b.datasetId)).slice(0,limit);
}

export function findMonthlyLearningGoal(value=[],options={}){
  const month=monthDate(options.month)?String(options.month):monthKey(timestamp(options.now)??Date.now()),datasetId=String(options.datasetId||'unknown');
  return normalizeMonthlyLearningGoals(value,options).find(goal=>goal.month===month&&goal.datasetId===datasetId)||null;
}

export function upsertMonthlyLearningGoal(value=[],goal={},options={}){
  const normalized=normalizeMonthlyLearningGoal(goal,options),rows=normalizeMonthlyLearningGoals(value,options).filter(row=>!(row.month===normalized.month&&row.datasetId===normalized.datasetId));
  return normalizeMonthlyLearningGoals([normalized,...rows],options);
}

export function suggestMonthlyLearningGoal({report={},datasetId='unknown',now=Date.now()}={}){
  const month=monthKey(now),current=array(report.monthly).find(row=>row.current||row.key===month),previous=array(report.monthly).filter(row=>!row.current&&row.key!==month&&(row.questions||row.activeDays||row.exams||row.flashcards||row.plans)).slice(-3);
  const average=(rows,key)=>rows.length?rows.reduce((sum,row)=>sum+Number(row[key]||0),0)/rows.length:0;
  const projectedCurrent=current?.elapsedDays?Math.round(Number(current.questions||0)/current.elapsedDays*daysInMonth(month)):0;
  const questions=previous.length?roundTo(average(previous,'questions'),25):projectedCurrent?roundTo(projectedCurrent,25):300;
  const activeDays=previous.length?Math.round(average(previous,'activeDays')):Math.min(20,daysInMonth(month));
  const accuracyRows=previous.filter(row=>row.questions>0),accuracy=accuracyRows.length?Math.round(clamp(average(accuracyRows,'accuracy')+2,70,95,80)):80;
  return normalizeMonthlyLearningGoal({month,datasetId,questions:clamp(questions,100,5000,300),activeDays:clamp(activeDays,6,daysInMonth(month),20),accuracy,createdAt:iso(now),updatedAt:iso(now)},{now,datasetId});
}

function metricStatus(actual,projected,target,{evidence=true}={}){
  if(!evidence)return 'evidence-wait';
  if(actual>=target)return 'achieved';
  if(projected>=target)return 'on-track';
  return 'behind';
}

export function buildMonthlyLearningGoalForecast({report={},goal=null,datasetId='',now=Date.now()}={}){
  const currentMonth=monthKey(now),normalizedGoal=goal?normalizeMonthlyLearningGoal(goal,{now,datasetId}):null;
  if(!normalizedGoal)return {hasGoal:false,month:currentMonth,status:{id:'not-set',label:'목표 미설정'},metrics:{},empty:true};
  if(normalizedGoal.month!==currentMonth)return {hasGoal:false,month:currentMonth,status:{id:'month-mismatch',label:'현재 월 목표 없음'},metrics:{},goal:normalizedGoal,empty:true};
  if(datasetId&&normalizedGoal.datasetId!==String(datasetId))return {hasGoal:false,month:currentMonth,status:{id:'dataset-mismatch',label:'다른 문제은행 목표'},metrics:{},goal:normalizedGoal,empty:true};
  const current=array(report.monthly).find(row=>row.current||row.key===currentMonth)||{key:currentMonth,questions:0,correct:0,accuracy:0,activeDays:0,elapsedDays:new Date(now).getDate(),questionPace:0};
  const totalDays=daysInMonth(currentMonth),elapsedDays=Math.max(1,Math.min(totalDays,Number(current.elapsedDays)||new Date(now).getDate())),daysAvailable=Math.max(1,totalDays-elapsedDays+1),remainingCalendarDays=Math.max(0,totalDays-elapsedDays);
  const questions=Math.max(0,Number(current.questions)||0),activeDays=Math.max(0,Number(current.activeDays)||0),accuracy=questions?Math.max(0,Number(current.accuracy)||0):0;
  const projectedQuestions=elapsedDays>=totalDays?questions:Math.round(questions/elapsedDays*totalDays),projectedActiveDays=elapsedDays>=totalDays?activeDays:Math.min(totalDays,Math.round(activeDays/elapsedDays*totalDays)),projectedAccuracy=accuracy;
  const remainingQuestions=Math.max(0,normalizedGoal.questions-questions),requiredQuestionsPerDay=remainingQuestions?Math.ceil(remainingQuestions/daysAvailable):0,remainingActiveDays=Math.max(0,normalizedGoal.activeDays-activeDays),requiredAccuracyGain=Math.max(0,normalizedGoal.accuracy-accuracy);
  const metrics={
    questions:{actual:questions,target:normalizedGoal.questions,projected:projectedQuestions,progress:Math.min(100,percent(questions,normalizedGoal.questions)),forecastProgress:Math.min(200,percent(projectedQuestions,normalizedGoal.questions)),remaining:remainingQuestions,requiredPerDay:requiredQuestionsPerDay,status:metricStatus(questions,projectedQuestions,normalizedGoal.questions,{evidence:questions>0||elapsedDays>0})},
    activeDays:{actual:activeDays,target:normalizedGoal.activeDays,projected:projectedActiveDays,progress:Math.min(100,percent(activeDays,normalizedGoal.activeDays)),forecastProgress:Math.min(200,percent(projectedActiveDays,normalizedGoal.activeDays)),remaining:remainingActiveDays,requiredPerDay:remainingActiveDays?Math.min(1,remainingActiveDays/daysAvailable):0,status:metricStatus(activeDays,projectedActiveDays,normalizedGoal.activeDays,{evidence:true})},
    accuracy:{actual:accuracy,target:normalizedGoal.accuracy,projected:projectedAccuracy,progress:questions?Math.min(100,percent(accuracy,normalizedGoal.accuracy)):0,forecastProgress:questions?Math.min(200,percent(projectedAccuracy,normalizedGoal.accuracy)):0,remaining:requiredAccuracyGain,requiredPerDay:0,status:metricStatus(accuracy,projectedAccuracy,normalizedGoal.accuracy,{evidence:questions>0})}
  };
  const states=Object.values(metrics).map(row=>row.status),achieved=states.every(state=>state==='achieved'),onTrack=states.every(state=>state==='achieved'||state==='on-track'),positive=states.filter(state=>state==='achieved'||state==='on-track').length;
  const status=achieved?{id:'achieved',label:'이번 달 목표 달성'}:onTrack?{id:'on-track',label:'월말 목표 달성 예상'}:positive>=2?{id:'attention',label:'일부 목표 보완 필요'}:questions===0&&activeDays===0?{id:'evidence-wait',label:'학습 시작 필요'}:{id:'behind',label:'현재 속도로 목표 미달 예상'};
  const actions=[];
  if(metrics.questions.status==='behind')actions.push(`남은 ${daysAvailable}일 동안 하루 ${requiredQuestionsPerDay}회 풀이`);
  if(metrics.activeDays.status==='behind')actions.push(`추가 ${remainingActiveDays}일 학습 활동`);
  if(metrics.accuracy.status==='behind'&&questions)actions.push(`정답률 ${requiredAccuracyGain}%p 보완`);
  if(!actions.length)actions.push(achieved?'목표를 달성했습니다. 현재 학습 리듬을 유지하세요.':'현재 학습 속도를 유지하면 목표 달성이 예상됩니다.');
  return {hasGoal:true,month:currentMonth,goal:normalizedGoal,current,totalDays,elapsedDays,remainingCalendarDays,daysAvailable,metrics,status,actions,empty:false};
}
