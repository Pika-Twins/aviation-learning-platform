const list=value=>Array.isArray(value)?value:[];
const pad=value=>String(value).padStart(3,'0');

export function expandQuestionRange(start,end,prefix='FAA-ATP-SU6-'){
  const ids=[];
  for(let number=Number(start);number<=Number(end);number+=1)ids.push(`${prefix}${pad(number)}`);
  return ids;
}

export function buildSu6Scope(manifest={}){
  const prefix=manifest.prefix||'FAA-ATP-SU6-';
  const sections=list(manifest.sections).map(section=>{
    const ids=expandQuestionRange(section.start,section.end,prefix);
    return {...section,ids,expectedQuestions:ids.length};
  });
  const allIds=sections.flatMap(section=>section.ids);
  const duplicates=[...new Set(allIds.filter((id,index)=>allIds.indexOf(id)!==index))];
  return {
    targetQuestions:Number(manifest.targetQuestions)||allIds.length,
    prefix,
    sections,
    allIds,
    duplicates,
    complete:duplicates.length===0&&allIds.length===(Number(manifest.targetQuestions)||allIds.length)
  };
}

export function evaluateSu6Coverage(manifest={},datasets=[]){
  const scope=buildSu6Scope(manifest);
  const actualIds=list(datasets).flatMap(dataset=>list(dataset.questions).map(question=>question?.id).filter(Boolean));
  const actualSet=new Set(actualIds);
  const missing=scope.allIds.filter(id=>!actualSet.has(id));
  const unexpected=actualIds.filter(id=>!scope.allIds.includes(id));
  const duplicates=[...new Set(actualIds.filter((id,index)=>actualIds.indexOf(id)!==index))];
  const sections=scope.sections.map(section=>{
    const present=section.ids.filter(id=>actualSet.has(id));
    return {...section,present:present.length,missing:section.ids.filter(id=>!actualSet.has(id)),completionRate:Math.round((present.length/section.expectedQuestions)*100)};
  });
  return {scope,actualQuestions:actualIds.length,uniqueQuestions:actualSet.size,missing,unexpected:[...new Set(unexpected)],duplicates,sections,ready:missing.length===0&&!unexpected.length&&!duplicates.length};
}
