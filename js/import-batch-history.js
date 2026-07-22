const clone=value=>JSON.parse(JSON.stringify(value));
const text=value=>String(value??'').trim();

export const IMPORT_BATCH_HISTORY_LIMIT=50;

export function createImportBatchRecord({manifest={},report=null,contract=null,mergeResult=null,createdAt=new Date().toISOString()}={}){
  const batchId=text(manifest.batchId)||`batch-${Date.parse(createdAt)||Date.now()}`;
  return {
    id:batchId,
    createdAt,
    updatedAt:createdAt,
    status:text(manifest.reviewStatus)||'draft',
    translationStatus:text(manifest.translationStatus)||'not-started',
    manifest:clone(manifest),
    contract:contract?clone(contract):null,
    report:report?clone(report):null,
    mergeResult:mergeResult?clone(mergeResult):null
  };
}

export function upsertImportBatchHistory(history=[],record,{limit=IMPORT_BATCH_HISTORY_LIMIT}={}){
  const safe=Array.isArray(history)?history:[];
  const next=safe.filter(item=>item?.id!==record?.id);
  if(record?.id)next.unshift(clone(record));
  return next.sort((a,b)=>String(b.updatedAt||b.createdAt).localeCompare(String(a.updatedAt||a.createdAt))).slice(0,Math.max(1,limit));
}

export function removeImportBatchRecord(history=[],id){
  return (Array.isArray(history)?history:[]).filter(item=>item?.id!==id);
}

export function filterImportBatchHistory(history=[],{status='all',query=''}={}){
  const q=text(query).toLowerCase();
  return (Array.isArray(history)?history:[]).filter(item=>{
    if(status!=='all'&&item?.status!==status)return false;
    if(!q)return true;
    const haystack=[item?.id,item?.manifest?.bankId,item?.manifest?.source?.title,item?.manifest?.source?.fileName].map(text).join(' ').toLowerCase();
    return haystack.includes(q);
  });
}

export function createBatchHistoryExport(record){
  if(!record)return null;
  return {
    type:'alp-import-batch-history-export',
    version:1,
    exportedAt:new Date().toISOString(),
    batch:clone(record)
  };
}
