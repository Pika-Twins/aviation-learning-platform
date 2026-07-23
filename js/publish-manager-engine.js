const clone=value=>JSON.parse(JSON.stringify(value));
const text=value=>String(value??'').trim();

export function buildPublishBatches(history=[],questions=[],reviewStore={}){
  const safeHistory=Array.isArray(history)?history:[];
  return safeHistory.map(record=>{
    const batchId=text(record?.id||record?.manifest?.batchId);
    const batchQuestions=(Array.isArray(questions)?questions:[]).filter(question=>text(question?.source?.importBatchId||question?.source?.batchId)===batchId);
    const approved=batchQuestions.filter(question=>(reviewStore?.[question.id]?.state||'draft')==='approved').length;
    const active=batchQuestions.filter(question=>question.status==='active').length;
    const status=record?.publishedAt?'published':record?.status==='approved'?'approved':'review';
    return {
      id:batchId,
      status,
      title:text(record?.manifest?.source?.title)||batchId,
      bankId:text(record?.manifest?.bankId),
      total:batchQuestions.length,
      approved,
      active,
      approvedAt:record?.approvedAt||'',
      publishedAt:record?.publishedAt||'',
      record:clone(record)
    };
  }).filter(item=>item.id);
}

export function summarizePublishBatches(batches=[]){
  return (Array.isArray(batches)?batches:[]).reduce((summary,batch)=>{
    summary.total+=1;
    summary[batch.status]=(summary[batch.status]||0)+1;
    return summary;
  },{total:0,review:0,approved:0,published:0});
}

export function markBatchPublished(history=[],batchId,{version='',publisher='',note='',publishedAt=new Date().toISOString()}={}){
  const id=text(batchId);
  if(!id)throw new Error('batchId is required.');
  const safe=Array.isArray(history)?clone(history):[];
  const index=safe.findIndex(record=>text(record?.id||record?.manifest?.batchId)===id);
  if(index<0)throw new Error('Import batch was not found.');
  const current=safe[index];
  if(current.status!=='approved')throw new Error('Only approved batches can be published.');
  const event={type:'published',at:publishedAt,version:text(version),publisher:text(publisher),note:text(note)};
  safe[index]={...current,status:'published',publishedAt,publishedBy:text(publisher),publishedVersion:text(version),publishNote:text(note),publishHistory:[event,...(Array.isArray(current.publishHistory)?current.publishHistory:[])].slice(0,50),updatedAt:publishedAt};
  return {history:safe,event,batch:safe[index]};
}

export function createPublicationSnapshot(bank={},metadata={}){
  const createdAt=metadata.createdAt||new Date().toISOString();
  return {type:'alp-publication-snapshot',version:1,id:metadata.id||`publish-${createdAt}`,createdAt,batchId:text(metadata.batchId),datasetVersion:text(metadata.datasetVersion),label:text(metadata.label)||`Publish ${text(metadata.datasetVersion)||text(metadata.batchId)}`,bank:clone(bank)};
}
