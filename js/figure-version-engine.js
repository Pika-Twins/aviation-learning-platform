const clone=value=>JSON.parse(JSON.stringify(value));
const text=value=>String(value??'').trim();

export function createFigureRevision(asset,{previous=null,operator='local-editor',now=Date.now(),reason='manual-save'}={}){
  const version=Math.max(1,Number(previous?.version||0)+1);
  return {
    id:`${text(asset?.id)||'figure'}-v${version}`,
    assetId:text(asset?.id),
    version,
    createdAt:new Date(now).toISOString(),
    operator:text(operator)||'local-editor',
    reason:text(reason)||'manual-save',
    snapshot:clone(asset)
  };
}

export function appendFigureRevision(history=[],asset,options={}){
  const rows=Array.isArray(history)?history:[];
  const previous=[...rows].reverse().find(item=>item.assetId===asset?.id)||null;
  const revision=createFigureRevision(asset,{...options,previous});
  return [...rows,revision].slice(-200);
}

export function listFigureRevisions(history=[],assetId=''){
  return (Array.isArray(history)?history:[])
    .filter(item=>item.assetId===assetId)
    .sort((a,b)=>b.version-a.version||Date.parse(b.createdAt)-Date.parse(a.createdAt));
}

export function restoreFigureRevision(history=[],revisionId=''){
  const revision=(Array.isArray(history)?history:[]).find(item=>item.id===revisionId);
  return revision?clone(revision.snapshot):null;
}

export function summarizeFigureHistory(history=[],assetId=''){
  const rows=listFigureRevisions(history,assetId);
  return {count:rows.length,latestVersion:rows[0]?.version||0,latestAt:rows[0]?.createdAt||null,rows};
}
