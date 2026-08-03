const REQUIRED_IDS=Object.freeze(['learner-study','learner-exam','learner-analytics','operator-import','operator-author','operator-review','operator-publish','quality-validation','quality-release']);

export function normalizeChecklist(input={}){
  const source=input&&typeof input==='object'?input:{};
  return REQUIRED_IDS.reduce((result,id)=>{result[id]=Boolean(source[id]);return result;},{});
}

export function summarizeChecklist(input={}){
  const checklist=normalizeChecklist(input);
  const total=REQUIRED_IDS.length;
  const complete=REQUIRED_IDS.filter(id=>checklist[id]).length;
  return {checklist,total,complete,remaining:total-complete,percent:Math.round((complete/total)*100),ready:complete===total};
}

export function toggleChecklistItem(input,id,checked){
  if(!REQUIRED_IDS.includes(id))return normalizeChecklist(input);
  return {...normalizeChecklist(input),[id]:Boolean(checked)};
}

export function buildAcceptanceEvidence(input={},metadata={}){
  const summary=summarizeChecklist(input);
  const generatedAt=metadata.generatedAt||new Date().toISOString();
  return {
    schemaVersion:1,
    releaseCandidate:String(metadata.releaseCandidate||'RC1'),
    packageVersion:String(metadata.packageVersion||'0.42.0-rc.2'),
    generatedAt,
    decision:summary.ready?'GO':'NO-GO',
    summary:{total:summary.total,complete:summary.complete,remaining:summary.remaining,percent:summary.percent,ready:summary.ready},
    checklist:summary.checklist
  };
}

export {REQUIRED_IDS};
