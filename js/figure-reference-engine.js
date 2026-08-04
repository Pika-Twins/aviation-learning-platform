const clean=value=>String(value??'').trim();
const list=value=>Array.isArray(value)?value:[];

function sourceTexts(value){
  if(typeof value==='string')return [value];
  if(Array.isArray(value))return value.flatMap(sourceTexts);
  if(value&&typeof value==='object')return Object.values(value).flatMap(sourceTexts);
  return [];
}

function normalizeReference(raw=''){
  const match=clean(raw).match(/^(\d{1,4})([A-Za-z]?)$/);
  if(!match)return null;
  return {key:`${Number(match[1])}${match[2].toUpperCase()}`,number:Number(match[1]),suffix:match[2].toUpperCase(),label:`Figure ${Number(match[1])}${match[2].toUpperCase()}`};
}

export function extractFigureReferences(value={}){
  const patterns=[
    /\b(?:refer(?:ring)?\s+to\s+)?(?:figure|fig\.?)\s*(?:no\.?|number|#)?\s*(\d{1,4}[A-Za-z]?)/gi,
    /(?:그림|도표|피겨|figure)\s*(?:번호|no\.?|#)?\s*(\d{1,4}[A-Za-z]?)/gi,
    /(\d{1,4}[A-Za-z]?)\s*번\s*(?:그림|도표|피겨)/gi
  ];
  const found=new Map();
  for(const text of sourceTexts(value)){
    for(const pattern of patterns){
      pattern.lastIndex=0;
      for(const match of text.matchAll(pattern)){
        const reference=normalizeReference(match[1]);
        if(reference&&!found.has(reference.key))found.set(reference.key,reference);
      }
    }
  }
  return [...found.values()].sort((a,b)=>a.number-b.number||a.suffix.localeCompare(b.suffix));
}

function assetReferenceKeys(asset={}){
  const keys=new Set();
  const sourceFigure=normalizeReference(asset.source?.figure);
  if(sourceFigure)keys.add(sourceFigure.key);
  for(const reference of extractFigureReferences([asset.id,asset.title?.en,asset.title?.ko]))keys.add(reference.key);
  const idMatch=clean(asset.id).match(/(?:^|[-_.])(?:figure|fig)[-_.]?(\d{1,4}[A-Za-z]?)(?:[-_.]|$)/i);
  const idReference=normalizeReference(idMatch?.[1]);
  if(idReference)keys.add(idReference.key);
  return [...keys];
}

function normalizeSelected(media=[]){return new Set(list(media).map(item=>clean(typeof item==='string'?item:item?.assetId||item?.id)).filter(Boolean));}

function candidateScore(asset,questionId,reference){
  let score=0;
  if(normalizeReference(asset.source?.figure)?.key===reference.key)score+=100;
  if(list(asset.usage?.questionIds).map(clean).includes(clean(questionId)))score+=40;
  if(clean(asset.status)==='ready')score+=20;
  if(clean(asset.id).toLowerCase().startsWith(`figure-${reference.key.toLowerCase()}`))score+=10;
  return score;
}

export function buildFigureLinkState({question={},assets=[],selectedMedia=question.media||[]}={}){
  const references=extractFigureReferences({question:question.content?.en?.question,questionKo:question.content?.ko?.question,explanation:question.content?.en?.explanation,explanationKo:question.content?.ko?.explanation});
  const selected=normalizeSelected(selectedMedia);
  const rows=references.map(reference=>{
    const candidates=list(assets).filter(asset=>assetReferenceKeys(asset).includes(reference.key)).map(asset=>({...asset,score:candidateScore(asset,question.id,reference)})).sort((a,b)=>b.score-a.score||clean(a.id).localeCompare(clean(b.id)));
    const linked=candidates.filter(asset=>selected.has(clean(asset.id)));
    const status=linked.length?'linked':candidates.length?'unlinked':'missing';
    return {reference,status,candidates,linked,recommended:candidates[0]||null};
  });
  const blockers=rows.filter(row=>row.status!=='linked').map(row=>row.status==='missing'?`${row.reference.label} 자산 없음`:`${row.reference.label} 연결 필요`);
  return {
    required:references.length>0,
    ready:blockers.length===0,
    references,
    rows,
    blockers,
    missing:rows.filter(row=>row.status==='missing'),
    unlinked:rows.filter(row=>row.status==='unlinked'),
    linked:rows.filter(row=>row.status==='linked'),
    recommendedAssetIds:[...new Set(rows.filter(row=>row.status==='unlinked'&&row.recommended).map(row=>clean(row.recommended.id)))]
  };
}

function figureContextParams(reference={},questionId='',pageNumber=''){
  const params=new URLSearchParams();
  if(reference.number)params.set('figure',`${reference.number}${reference.suffix||''}`);
  if(clean(questionId))params.set('question',clean(questionId));
  if(Number(pageNumber)>0)params.set('page',String(Math.floor(Number(pageNumber))));
  params.set('return',`content-studio.html?question=${clean(questionId)}`);
  return params;
}

export function figureCropUrl(reference={},questionId=''){
  return `figure-crop.html?${figureContextParams(reference,questionId).toString()}`;
}

export function pdfPageRenderUrl(reference={},questionId='',pageNumber=''){
  return `pdf-page-render.html?${figureContextParams(reference,questionId,pageNumber).toString()}`;
}
