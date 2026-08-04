const clean=value=>String(value??'').replace(/\s+/g,' ').trim();
const finite=value=>Number.isFinite(Number(value))?Number(value):0;
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
const clone=value=>JSON.parse(JSON.stringify(value??{}));

export const PDF_BATCH_SCHEMA_VERSION='1.0';
export const PDF_BATCH_ITEM_LIMIT=20;
export const PDF_BATCH_PIXEL_BUDGET=40000000;
export const PDF_BATCH_HANDOFF_TTL_MS=24*60*60*1000;

export function normalizeBatchCrop(rect={},imageWidth=1,imageHeight=1){
  const width=Math.max(1,Math.floor(finite(imageWidth)||1)),height=Math.max(1,Math.floor(finite(imageHeight)||1));
  const x=clamp(Math.round(finite(rect.x)),0,width-1),y=clamp(Math.round(finite(rect.y)),0,height-1);
  const right=clamp(Math.round(finite(rect.x)+finite(rect.width)),x+1,width),bottom=clamp(Math.round(finite(rect.y)+finite(rect.height)),y+1,height);
  return {x,y,width:right-x,height:bottom-y};
}

export function normalizedBatchCrop(rect={},imageWidth=1,imageHeight=1){
  const width=Math.max(1,finite(imageWidth)||1),height=Math.max(1,finite(imageHeight)||1),crop=normalizeBatchCrop(rect,width,height);
  return {x:Number((crop.x/width).toFixed(6)),y:Number((crop.y/height).toFixed(6)),width:Number((crop.width/width).toFixed(6)),height:Number((crop.height/height).toFixed(6))};
}

function slug(value=''){return clean(value).toLowerCase().normalize('NFKD').replace(/[^a-z0-9가-힣]+/g,'-').replace(/^-|-$/g,'').slice(0,52);}
function captionForCandidate(captionAssist={},candidateId=''){
  const links=Array.isArray(captionAssist?.links)?captionAssist.links:[];
  return links.filter(link=>clean(link.candidateId)===candidateId).sort((a,b)=>finite(b.score)-finite(a.score))[0]||null;
}
function itemLabel(item={}){
  if(item.kind==='table')return item.label||`표 ${item.rows||'?'}×${item.columns||'?'}`;
  if(item.kind==='panel-group')return item.label||'다중 패널 Figure';
  if(item.kind==='panel')return item.panelLabel?`패널 ${item.panelLabel}`:(item.label||'개별 패널');
  return item.caption?.canonical||item.label||'Figure 후보';
}

export function buildAvailableBatchCandidates({layoutCandidates=[],structureAssist={},captionAssist={},pageNumber=1,imageWidth=1,imageHeight=1}={}){
  const result=[],seen=new Set(),add=input=>{
    const id=clean(input.id);if(!id||seen.has(id))return;seen.add(id);
    const crop=normalizeBatchCrop(input.crop,imageWidth,imageHeight),caption=input.caption||captionForCandidate(captionAssist,input.parentCandidateId||id);
    result.push({
      id,kind:clean(input.kind)||'figure',label:itemLabel({...input,caption}),score:clamp(finite(input.score),0,100),crop,normalized:normalizedBatchCrop(crop,imageWidth,imageHeight),
      method:clean(input.method),pageNumber:Math.max(1,Math.floor(finite(pageNumber)||1)),parentId:clean(input.parentId),parentCandidateId:clean(input.parentCandidateId),
      rows:Math.max(0,Math.floor(finite(input.rows))),columns:Math.max(0,Math.floor(finite(input.columns))),row:Math.max(0,Math.floor(finite(input.row))),column:Math.max(0,Math.floor(finite(input.column))),
      panelLabel:clean(input.panelLabel),labelSource:clean(input.labelSource),labelConfidence:Number.isFinite(Number(input.labelConfidence))?clamp(finite(input.labelConfidence),0,100):null,
      caption:caption?{reference:clean(caption.reference),figureNumber:Math.max(0,Math.floor(finite(caption.figureNumber))),suffix:clean(caption.suffix),canonical:clean(caption.canonical),captionText:clean(caption.captionText),score:clamp(finite(caption.score),0,100),source:clean(caption.captionSource)}:null,
      reviewRequired:true
    });
  };
  for(const candidate of Array.isArray(layoutCandidates)?layoutCandidates:[])add({...candidate,kind:'figure',label:`Figure ${candidate.id||''}`,parentCandidateId:candidate.id});
  for(const target of Array.isArray(structureAssist?.targets)?structureAssist.targets:[])add({...target,parentCandidateId:target.kind==='panel-group'?target.parentId:target.kind==='panel'?'':target.parentCandidateId});
  return result.slice(0,PDF_BATCH_ITEM_LIMIT*3);
}

export function suggestBatchItem(candidate={},index=0,context={}){
  const page=Math.max(1,Math.floor(finite(candidate.pageNumber||context.pageNumber)||1)),caption=candidate.caption||{},figureNumber=Math.max(0,Math.floor(finite(caption.figureNumber))),suffix=clean(caption.suffix).toLowerCase(),panel=slug(candidate.panelLabel||'');
  let stem='figure';
  if(candidate.kind==='table')stem=`table-page-${page}-${index+1}`;
  else if(candidate.kind==='panel-group')stem=figureNumber?`figure-${figureNumber}${suffix}-panels`:`figure-page-${page}-panels-${index+1}`;
  else if(candidate.kind==='panel')stem=figureNumber?`figure-${figureNumber}${suffix}-panel-${panel||candidate.row+'-'+candidate.column}`:`figure-page-${page}-panel-${panel||index+1}`;
  else stem=figureNumber?`figure-${figureNumber}${suffix}`:`figure-page-${page}-${slug(candidate.id)||index+1}`;
  const assetId=slug(stem)||`figure-page-${page}-${index+1}`;
  const titleEn=candidate.kind==='table'?`Table from PDF page ${page}`:candidate.kind==='panel'?`Figure panel ${candidate.panelLabel||candidate.row+'-'+candidate.column} from PDF page ${page}`:candidate.kind==='panel-group'?`Multi-panel Figure from PDF page ${page}`:(caption.canonical||`Figure from PDF page ${page}`);
  const titleKo=candidate.kind==='table'?`PDF ${page}페이지 표`:candidate.kind==='panel'?`PDF ${page}페이지 Figure 패널 ${candidate.panelLabel||candidate.row+'-'+candidate.column}`:candidate.kind==='panel-group'?`PDF ${page}페이지 다중 패널 Figure`:(caption.canonical?`${caption.canonical} Figure`:`PDF ${page}페이지 Figure`);
  return {
    queueId:`batch-${Date.now()}-${index+1}-${Math.random().toString(36).slice(2,6)}`,candidateId:clean(candidate.id),kind:clean(candidate.kind)||'figure',include:true,order:index+1,crop:clone(candidate.crop),normalized:clone(candidate.normalized),sourceCandidate:clone(candidate),
    assetId,titleEn,titleKo,altEn:'',altKo:'',deliveryPath:`assets/figures/${assetId}.png`,figureNumber:figureNumber||'',pageNumber:page
  };
}

export function addBatchCandidate(queue=[],candidate={},context={}){
  const next=Array.isArray(queue)?queue.map(clone):[];
  if(next.some(item=>item.candidateId===candidate.id)||next.length>=PDF_BATCH_ITEM_LIMIT)return next;
  next.push(suggestBatchItem(candidate,next.length,context));return reindexBatchQueue(next);
}
export function removeBatchItem(queue=[],queueId=''){return reindexBatchQueue((Array.isArray(queue)?queue:[]).filter(item=>item.queueId!==queueId));}
export function moveBatchItem(queue=[],queueId='',delta=0){
  const next=(Array.isArray(queue)?queue:[]).map(clone),index=next.findIndex(item=>item.queueId===queueId),target=clamp(index+Math.trunc(finite(delta)),0,next.length-1);
  if(index<0||index===target)return reindexBatchQueue(next);const [item]=next.splice(index,1);next.splice(target,0,item);return reindexBatchQueue(next);
}
export function reindexBatchQueue(queue=[]){return (Array.isArray(queue)?queue:[]).slice(0,PDF_BATCH_ITEM_LIMIT).map((item,index)=>({...item,order:index+1}));}

export function validateBatchQueue(queue=[],options={}){
  const items=(Array.isArray(queue)?queue:[]).filter(item=>item.include!==false),errors=[],warnings=[],ids=new Set();let pixels=0;
  if(!items.length)errors.push('batch-empty');
  if(items.length>PDF_BATCH_ITEM_LIMIT)errors.push('batch-item-limit');
  for(const item of items){
    const crop=normalizeBatchCrop(item.crop,options.imageWidth,item?.sourceCandidate?.sourceImageHeight||options.imageHeight);pixels+=crop.width*crop.height;
    const id=clean(item.assetId);
    if(!id)errors.push(`asset-id-missing:${item.queueId}`);else if(!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id))errors.push(`asset-id-invalid:${item.queueId}`);else if(ids.has(id))errors.push(`asset-id-duplicate:${id}`);else ids.add(id);
    if(!clean(item.titleEn)||!clean(item.titleKo))errors.push(`title-missing:${item.queueId}`);
    if(!clean(item.deliveryPath))errors.push(`delivery-path-missing:${item.queueId}`);
    if(crop.width<20||crop.height<20)errors.push(`crop-too-small:${item.queueId}`);
    if(!clean(item.altEn)||!clean(item.altKo))warnings.push(`alt-text-incomplete:${item.queueId}`);
  }
  if(pixels>PDF_BATCH_PIXEL_BUDGET)errors.push('batch-pixel-budget-exceeded');
  return {valid:errors.length===0,errors:[...new Set(errors)],warnings:[...new Set(warnings)],itemCount:items.length,pixels,items};
}

export function buildPdfBatchHandoff(input={}){
  if(!(input.blob instanceof Blob))throw new Error('batch-source-blob-missing');
  const createdAt=input.createdAt||new Date().toISOString(),id=clean(input.id)||`pdf-batch-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
  const width=Math.max(1,Math.floor(finite(input.renderedWidth)||1)),height=Math.max(1,Math.floor(finite(input.renderedHeight)||1)),queue=reindexBatchQueue(input.queue||[]);
  const validation=validateBatchQueue(queue,{imageWidth:width,imageHeight:height});if(!validation.itemCount)throw new Error('batch-empty');
  return {id,schemaVersion:PDF_BATCH_SCHEMA_VERSION,type:'alp-pdf-batch-extract-handoff',createdAt,expiresAt:new Date(new Date(createdAt).getTime()+PDF_BATCH_HANDOFF_TTL_MS).toISOString(),blob:input.blob,fileName:clean(input.fileName)||'pdf-page.png',mimeType:clean(input.mimeType)||input.blob.type||'image/png',source:{pdfFileName:clean(input.pdfFileName),pdfChecksum:clean(input.pdfChecksum),pageNumber:Math.max(1,Math.floor(finite(input.pageNumber)||1)),pageCount:Math.max(1,Math.floor(finite(input.pageCount)||1)),renderedWidth:width,renderedHeight:height,rotation:finite(input.rotation),scale:finite(input.scale),intakeId:clean(input.intakeId)},context:{returnUrl:clean(input.returnUrl),questionId:clean(input.questionId)},queue,reviewRequired:true};
}
export function isPdfBatchHandoffExpired(record={},now=Date.now()){const expiresAt=new Date(record.expiresAt||0).getTime();return !expiresAt||expiresAt<=Number(now);}

export function buildBatchManifest({record={},items=[],assets=[],pageImageChecksum='',generatedAt}={}){
  return {schemaVersion:PDF_BATCH_SCHEMA_VERSION,type:'alp-pdf-batch-extract-manifest',generatedAt:generatedAt||new Date().toISOString(),source:{...clone(record.source),pageImageFileName:record.fileName,pageImageChecksum},itemCount:items.length,items:items.map((item,index)=>({order:index+1,queueId:item.queueId,candidateId:item.candidateId,kind:item.kind,assetId:item.assetId,fileName:`${item.assetId}.png`,deliveryPath:item.deliveryPath,crop:clone(item.crop),sourceCandidate:clone(item.sourceCandidate)})),assets:assets.map(asset=>({id:asset.id,type:asset.type,status:asset.status,deliveryPath:asset.delivery?.path,review:clone(asset.review)})),reviewRequired:true};
}
