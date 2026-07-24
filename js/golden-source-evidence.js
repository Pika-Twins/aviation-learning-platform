const text=value=>String(value??'').trim();
const list=value=>Array.isArray(value)?value:[];

export function evaluateGoldenSourceEvidence(question={}){
  const source=question.source||{};
  const media=list(question.media);
  const checks=[
    ['publisher',Boolean(text(source.publisher)),'출판사'],
    ['edition',Boolean(text(source.edition)),'판본'],
    ['page',Number.isFinite(Number(source.printedPage||source.pdfPage)),'원본 페이지'],
    ['reference',Boolean(text(source.reference)),'규정·참고자료'],
    ['originalNumber',Boolean(text(source.originalNumber)),'원문 문제번호'],
    ['translation',Boolean(text(source.translation)),'번역 상태']
  ];
  const missing=checks.filter(([,valid])=>!valid).map(([key,,label])=>({key,label}));
  const pendingMedia=media.filter(item=>text(item.status).includes('pending')).map(item=>text(item.assetId||item.figure||item.type)).filter(Boolean);
  const score=Math.round(checks.filter(([,valid])=>valid).length/checks.length*100);
  return {questionId:text(question.id),score,ready:missing.length===0&&pendingMedia.length===0,missing,pendingMedia,reference:text(source.reference),printedPage:source.printedPage??null,pdfPage:source.pdfPage??null};
}

export function summarizeGoldenSourceEvidence(documents=[]){
  const rows=list(documents).flatMap(item=>list(item.document?.questions).map(question=>({...evaluateGoldenSourceEvidence(question),file:text(item.file)})));
  const ready=rows.filter(row=>row.ready).length;
  const missingCounts={};
  rows.forEach(row=>row.missing.forEach(item=>{missingCounts[item.label]=(missingCounts[item.label]||0)+1;}));
  const pendingMedia=rows.reduce((sum,row)=>sum+row.pendingMedia.length,0);
  const blockers=rows.filter(row=>!row.ready).sort((a,b)=>a.score-b.score||a.questionId.localeCompare(b.questionId));
  return {total:rows.length,ready,readyRate:rows.length?Math.round(ready/rows.length*100):0,pendingMedia,missingCounts,blockers,rows};
}
