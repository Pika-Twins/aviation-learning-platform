const text=value=>String(value??'').trim();
const list=value=>Array.isArray(value)?value:[];

export function buildGoldenEvidenceDashboard(summary={}){
  const rows=list(summary.rows);
  const batches=new Map();
  rows.forEach(row=>{
    const file=text(row.file)||'unknown';
    if(!batches.has(file))batches.set(file,{file,total:0,ready:0,pendingMedia:0,missingCounts:{},blockers:[]});
    const batch=batches.get(file);batch.total+=1;if(row.ready)batch.ready+=1;batch.pendingMedia+=list(row.pendingMedia).length;
    list(row.missing).forEach(item=>{batch.missingCounts[item.label]=(batch.missingCounts[item.label]||0)+1;});
    if(!row.ready)batch.blockers.push(row);
  });
  const batchRows=[...batches.values()].map(batch=>({...batch,readyRate:batch.total?Math.round(batch.ready/batch.total*100):0,blockers:batch.blockers.sort((a,b)=>a.score-b.score||a.questionId.localeCompare(b.questionId))})).sort((a,b)=>a.file.localeCompare(b.file));
  return {summary:{total:Number(summary.total)||rows.length,ready:Number(summary.ready)||0,readyRate:Number(summary.readyRate)||0,pendingMedia:Number(summary.pendingMedia)||0,blocked:rows.filter(row=>!row.ready).length},rows,batches:batchRows};
}

export function filterGoldenEvidenceRows(rows=[],filter='all'){
  return list(rows).filter(row=>{
    if(filter==='all')return true;
    if(filter==='ready')return row.ready;
    if(filter==='blocked')return !row.ready;
    if(filter==='media')return list(row.pendingMedia).length>0;
    return list(row.missing).some(item=>item.key===filter||item.label===filter);
  });
}
