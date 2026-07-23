const list=value=>Array.isArray(value)?value:[];
const text=value=>String(value??'').trim();

export function parseGoldenQuestionNumber(id='',{prefix='FAA-ATP-SU6-'}={}){
  const raw=text(id);
  if(!raw.startsWith(prefix))return null;
  const suffix=raw.slice(prefix.length);
  if(!/^\d+$/.test(suffix))return null;
  return Number(suffix);
}

export function compactNumberRanges(numbers=[]){
  const sorted=[...new Set(list(numbers).filter(Number.isInteger).filter(value=>value>0))].sort((a,b)=>a-b);
  const ranges=[];
  let start=null,previous=null;
  for(const value of sorted){
    if(start===null){start=value;previous=value;continue;}
    if(value===previous+1){previous=value;continue;}
    ranges.push(start===previous?String(start):`${start}-${previous}`);
    start=value;previous=value;
  }
  if(start!==null)ranges.push(start===previous?String(start):`${start}-${previous}`);
  return ranges;
}

export function analyzeGoldenSequence(documents=[],{targetQuestions=104,prefix='FAA-ATP-SU6-'}={}){
  const occurrences=new Map();
  const invalidIds=[];
  const fileRanges=[];
  for(const entry of list(documents)){
    const file=text(entry?.file);
    const numbers=[];
    for(const question of list(entry?.document?.questions)){
      const id=text(question?.id);
      const number=parseGoldenQuestionNumber(id,{prefix});
      if(number===null){invalidIds.push({file,id});continue;}
      numbers.push(number);
      if(!occurrences.has(id))occurrences.set(id,[]);
      occurrences.get(id).push(file);
    }
    const sorted=[...new Set(numbers)].sort((a,b)=>a-b);
    fileRanges.push({file,count:numbers.length,unique:sorted.length,min:sorted[0]||null,max:sorted.at(-1)||null,ranges:compactNumberRanges(sorted)});
  }
  const presentNumbers=[...new Set([...occurrences.keys()].map(id=>parseGoldenQuestionNumber(id,{prefix})).filter(Number.isInteger))].sort((a,b)=>a-b);
  const missing=[];
  for(let number=1;number<=targetQuestions;number+=1)if(!presentNumbers.includes(number))missing.push(number);
  const outOfRange=presentNumbers.filter(number=>number>targetQuestions);
  const duplicates=[...occurrences.entries()].filter(([,files])=>files.length>1).map(([id,files])=>({id,files})).sort((a,b)=>a.id.localeCompare(b.id));
  return {
    prefix,targetQuestions,
    uniqueQuestions:presentNumbers.filter(number=>number<=targetQuestions).length,
    presentRanges:compactNumberRanges(presentNumbers.filter(number=>number<=targetQuestions)),
    missingNumbers:missing,
    missingRanges:compactNumberRanges(missing),
    duplicateIds:duplicates,
    invalidIds,
    outOfRange,
    files:fileRanges,
    valid:duplicates.length===0&&invalidIds.length===0&&outOfRange.length===0
  };
}
