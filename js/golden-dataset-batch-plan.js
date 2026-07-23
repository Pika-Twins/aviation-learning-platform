const list=value=>Array.isArray(value)?value:[];
const positiveInteger=(value,fallback)=>Number.isInteger(Number(value))&&Number(value)>0?Number(value):fallback;
const pad=(value,width=3)=>String(value).padStart(width,'0');

function chunk(numbers,size){
  const result=[];
  for(let index=0;index<numbers.length;index+=size)result.push(numbers.slice(index,index+size));
  return result;
}

function compactRanges(numbers=[]){
  const sorted=[...new Set(numbers.filter(Number.isInteger))].sort((a,b)=>a-b);
  if(!sorted.length)return [];
  const ranges=[];
  let start=sorted[0],previous=sorted[0];
  for(const number of sorted.slice(1)){
    if(number===previous+1){previous=number;continue;}
    ranges.push(start===previous?`${start}`:`${start}-${previous}`);
    start=previous=number;
  }
  ranges.push(start===previous?`${start}`:`${start}-${previous}`);
  return ranges;
}

export function buildGoldenBatchPlan(sequence={},options={}){
  const targetQuestions=positiveInteger(options.targetQuestions??sequence.targetQuestions,104);
  const batchSize=positiveInteger(options.batchSize,10);
  const prefix=String(options.prefix||'FAA-ATP-SU6-');
  const filePrefix=String(options.filePrefix||'gleim-atp-su6-airspace-review-');
  const width=positiveInteger(options.numberWidth,3);
  const present=new Set(list(sequence.presentNumbers).filter(number=>Number.isInteger(number)&&number>=1&&number<=targetQuestions));
  const missing=list(sequence.missingNumbers).length
    ? list(sequence.missingNumbers).filter(number=>Number.isInteger(number)&&number>=1&&number<=targetQuestions)
    : Array.from({length:targetQuestions},(_,index)=>index+1).filter(number=>!present.has(number));
  const batches=chunk(missing,batchSize).map((numbers,index)=>{
    const first=numbers[0],last=numbers.at(-1);
    const sequenceNumber=index+1;
    return {
      id:`GOLDEN-BATCH-${pad(sequenceNumber,2)}`,
      order:sequenceNumber,
      targetCount:numbers.length,
      firstNumber:first,
      lastNumber:last,
      ranges:compactRanges(numbers),
      questionIds:numbers.map(number=>`${prefix}${pad(number,width)}`),
      suggestedFile:`${filePrefix}${pad(sequenceNumber,2)}.json`,
      status:'planned',
      priority:index===0?'next':'queued'
    };
  });
  return {
    targetQuestions,
    batchSize,
    plannedQuestions:missing.length,
    batchCount:batches.length,
    nextBatch:batches[0]||null,
    batches
  };
}

export function reconcileGoldenBatchPlan(plan={},documents=[]){
  const existingIds=new Set(list(documents).flatMap(document=>list(document?.questions).map(question=>question?.id).filter(Boolean)));
  const batches=list(plan.batches).map(batch=>{
    const completedIds=list(batch.questionIds).filter(id=>existingIds.has(id));
    const remainingIds=list(batch.questionIds).filter(id=>!existingIds.has(id));
    const completionRate=batch.targetCount?Math.round((completedIds.length/batch.targetCount)*100):0;
    return {
      ...batch,
      completedCount:completedIds.length,
      remainingCount:remainingIds.length,
      completionRate,
      completedIds,
      remainingIds,
      status:remainingIds.length===0?'complete':completedIds.length?'in-progress':'planned'
    };
  });
  const nextBatch=batches.find(batch=>batch.status!=='complete')||null;
  return {...plan,batches,nextBatch};
}
