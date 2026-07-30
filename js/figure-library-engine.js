const text=value=>String(value??'').trim();
const lower=value=>text(value).toLowerCase();
const titleOf=asset=>text(asset?.title?.ko||asset?.title?.en||asset?.id);
const values=value=>Array.isArray(value)?value:[];

export function assessFigureAsset(asset={}){
  const delivery=asset.delivery||{},source=asset.source||{},usage=asset.usage||{},review=asset.review||{};
  const checks={
    hasPath:Boolean(text(delivery.path)),
    hasAlt:Boolean(text(delivery.alt?.ko||delivery.alt?.en)),
    hasSource:Boolean(text(source.publisher)&&text(source.edition)),
    hasFigureReference:Boolean(source.figure||source.printedPage||source.colorPage),
    hasUsage:values(usage.questionIds).length>0||values(usage.conceptIds).length>0,
    reviewCleared:review.required!==true&&asset.status!=='pending-extraction'
  };
  const passed=Object.values(checks).filter(Boolean).length;
  const readiness=Math.round(passed/Object.keys(checks).length*100);
  const blockers=[];
  if(!checks.hasPath)blockers.push('delivery-path');
  if(!checks.hasAlt)blockers.push('alt-text');
  if(!checks.hasSource)blockers.push('source');
  if(!checks.hasFigureReference)blockers.push('source-location');
  if(asset.status==='pending-extraction')blockers.push('extraction');
  if(review.required===true)blockers.push('review');
  return {...asset,title:titleOf(asset),checks,readiness,blockers,usageCount:values(usage.questionIds).length,conceptCount:values(usage.conceptIds).length};
}

export function buildFigureTags(asset={}){
  const assessed=assessFigureAsset(asset),tokens=new Set([asset.type,asset.status,asset.source?.publisher,asset.source?.edition]);
  values(asset.usage?.conceptIds).forEach(id=>tokens.add(id));
  assessed.blockers.forEach(item=>tokens.add(item));
  if(assessed.usageCount===0)tokens.add('unused');
  if(assessed.usageCount>=5)tokens.add('high-usage');
  return [...tokens].map(text).filter(Boolean).sort((a,b)=>a.localeCompare(b));
}

export function findFigureDuplicates(assets=[]){
  const groups=new Map();
  assets.forEach(asset=>{
    const source=asset.source||{},delivery=asset.delivery||{};
    const keys=[
      delivery.path&&`path:${lower(delivery.path)}`,
      source.publisher&&source.edition&&source.figure&&`source:${lower(source.publisher)}|${lower(source.edition)}|${source.figure}`,
      titleOf(asset)&&`title:${lower(titleOf(asset))}`
    ].filter(Boolean);
    keys.forEach(key=>{const rows=groups.get(key)||[];rows.push(asset.id);groups.set(key,rows);});
  });
  return [...groups.entries()].filter(([,ids])=>new Set(ids).size>1).map(([key,ids])=>({key,assetIds:[...new Set(ids)]}));
}

export function filterFigureAssets(assets=[],options={}){
  const query=lower(options.query),status=text(options.status),tag=text(options.tag),sort=text(options.sort||'readiness');
  const rows=assets.map(assessFigureAsset).filter(asset=>{
    const haystack=[asset.id,asset.title,asset.title?.en,asset.title?.ko,asset.source?.publisher,asset.source?.edition,...values(asset.usage?.questionIds),...values(asset.usage?.conceptIds),...buildFigureTags(asset)].map(lower).join(' ');
    return (!query||haystack.includes(query))&&(!status||asset.status===status)&&(!tag||buildFigureTags(asset).includes(tag));
  });
  rows.sort((a,b)=>{
    if(sort==='usage')return b.usageCount-a.usageCount||a.title.localeCompare(b.title);
    if(sort==='title')return a.title.localeCompare(b.title);
    return a.readiness-b.readiness||b.usageCount-a.usageCount||a.title.localeCompare(b.title);
  });
  return rows;
}

export function summarizeFigureAssets(assets=[]){
  const assessed=assets.map(assessFigureAsset),duplicates=findFigureDuplicates(assets);
  return {
    total:assessed.length,
    ready:assessed.filter(item=>item.readiness===100).length,
    pendingExtraction:assessed.filter(item=>item.status==='pending-extraction').length,
    reviewRequired:assessed.filter(item=>item.review?.required===true).length,
    unused:assessed.filter(item=>item.usageCount===0).length,
    duplicateGroups:duplicates.length,
    averageReadiness:assessed.length?Math.round(assessed.reduce((sum,item)=>sum+item.readiness,0)/assessed.length):0
  };
}
