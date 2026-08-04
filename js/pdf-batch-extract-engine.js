const clean=value=>String(value??'').replace(/\s+/g,' ').trim();
const finite=value=>Number.isFinite(Number(value))?Number(value):0;
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
const clone=value=>JSON.parse(JSON.stringify(value??{}));

export const PDF_BATCH_SCHEMA_VERSION='1.1';
export const PDF_BATCH_ITEM_LIMIT=20;
export const PDF_BATCH_PAGE_LIMIT=12;
export const PDF_BATCH_PIXEL_BUDGET=40000000;
export const PDF_BATCH_SOURCE_PIXEL_BUDGET=120000000;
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

function slug(value=''){return clean(value).toLowerCase().normalize('NFKD').replace(/[^a-z0-9가-힣]+/g,'-').replace(/^-|-$/g,'').slice(0,60);}
function pageKey(input={}){return clean(input.pageKey)||`page-${Math.max(1,Math.floor(finite(input.pageNumber)||1))}-r${Math.round(finite(input.rotation))}-${Math.max(1,Math.floor(finite(input.renderedWidth)||1))}x${Math.max(1,Math.floor(finite(input.renderedHeight)||1))}`;}
function normalizeSourcePage(input={}){
  const renderedWidth=Math.max(1,Math.floor(finite(input.renderedWidth||input.width)||1)),renderedHeight=Math.max(1,Math.floor(finite(input.renderedHeight||input.height)||1)),pageNumber=Math.max(1,Math.floor(finite(input.pageNumber)||1));
  return {pageKey:pageKey({...input,pageNumber,renderedWidth,renderedHeight}),pageNumber,renderedWidth,renderedHeight,rotation:finite(input.rotation),scale:finite(input.scale),fileName:clean(input.fileName)||`pdf-page-${pageNumber}.png`,mimeType:clean(input.mimeType)||'image/png'};
}
function candidateIdentity(candidate={}){const page=Math.max(1,Math.floor(finite(candidate.pageNumber||candidate.sourcePage?.pageNumber)||1));return clean(candidate.candidateKey)||`page-${page}:${clean(candidate.id||candidate.candidateId)}`;}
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

export function buildAvailableBatchCandidates({layoutCandidates=[],structureAssist={},captionAssist={},pageNumber=1,pageKey:inputPageKey='',imageWidth=1,imageHeight=1,rotation=0,scale=1,fileName=''}={}){
  const sourcePage=normalizeSourcePage({pageKey:inputPageKey,pageNumber,renderedWidth:imageWidth,renderedHeight:imageHeight,rotation,scale,fileName}),result=[],seen=new Set(),add=input=>{
    const rawId=clean(input.id);if(!rawId)return;const identity=`page-${sourcePage.pageNumber}:${rawId}`;if(seen.has(identity))return;seen.add(identity);
    const crop=normalizeBatchCrop(input.crop,imageWidth,imageHeight),caption=input.caption||captionForCandidate(captionAssist,input.parentCandidateId||rawId);
    result.push({
      id:rawId,candidateKey:identity,kind:clean(input.kind)||'figure',label:itemLabel({...input,caption}),score:clamp(finite(input.score),0,100),crop,normalized:normalizedBatchCrop(crop,imageWidth,imageHeight),
      method:clean(input.method),pageKey:sourcePage.pageKey,pageNumber:sourcePage.pageNumber,sourcePage:clone(sourcePage),parentId:clean(input.parentId),parentCandidateId:clean(input.parentCandidateId),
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
  const sourcePage=normalizeSourcePage(candidate.sourcePage||{pageKey:candidate.pageKey,pageNumber:candidate.pageNumber||context.pageNumber,renderedWidth:context.imageWidth,renderedHeight:context.imageHeight,rotation:context.rotation,scale:context.scale}),page=sourcePage.pageNumber,caption=candidate.caption||{},figureNumber=Math.max(0,Math.floor(finite(caption.figureNumber))),suffix=clean(caption.suffix).toLowerCase(),panel=slug(candidate.panelLabel||'');
  let stem='figure';
  if(candidate.kind==='table')stem=`table-page-${page}-${index+1}`;
  else if(candidate.kind==='panel-group')stem=figureNumber?`figure-${figureNumber}${suffix}-panels`:`figure-page-${page}-panels-${index+1}`;
  else if(candidate.kind==='panel')stem=figureNumber?`figure-${figureNumber}${suffix}-panel-${panel||candidate.row+'-'+candidate.column}`:`figure-page-${page}-panel-${panel||index+1}`;
  else stem=figureNumber?`figure-${figureNumber}${suffix}`:`figure-page-${page}-${slug(candidate.id)||index+1}`;
  let assetId=slug(stem)||`figure-page-${page}-${index+1}`;if(context.existingAssetIds?.includes?.(assetId))assetId=`${assetId}-page-${page}-${index+1}`;
  const titleEn=candidate.kind==='table'?`Table from PDF page ${page}`:candidate.kind==='panel'?`Figure panel ${candidate.panelLabel||candidate.row+'-'+candidate.column} from PDF page ${page}`:candidate.kind==='panel-group'?`Multi-panel Figure from PDF page ${page}`:(caption.canonical||`Figure from PDF page ${page}`);
  const titleKo=candidate.kind==='table'?`PDF ${page}페이지 표`:candidate.kind==='panel'?`PDF ${page}페이지 Figure 패널 ${candidate.panelLabel||candidate.row+'-'+candidate.column}`:candidate.kind==='panel-group'?`PDF ${page}페이지 다중 패널 Figure`:(caption.canonical?`${caption.canonical} Figure`:`PDF ${page}페이지 Figure`);
  return {
    queueId:`batch-${Date.now()}-${index+1}-${Math.random().toString(36).slice(2,6)}`,candidateId:clean(candidate.id),candidateKey:candidateIdentity(candidate),kind:clean(candidate.kind)||'figure',include:true,order:index+1,crop:clone(candidate.crop),normalized:clone(candidate.normalized),sourceCandidate:clone(candidate),sourcePage,
    pageKey:sourcePage.pageKey,assetId,titleEn,titleKo,altEn:'',altKo:'',deliveryPath:`assets/figures/${assetId}.png`,figureNumber:figureNumber||'',pageNumber:page
  };
}

export function addBatchCandidate(queue=[],candidate={},context={}){
  const next=Array.isArray(queue)?queue.map(clone):[],identity=candidateIdentity(candidate);
  if(next.some(item=>candidateIdentity(item)===identity)||next.length>=PDF_BATCH_ITEM_LIMIT)return next;
  next.push(suggestBatchItem(candidate,next.length,{...context,existingAssetIds:next.map(item=>item.assetId)}));return reindexBatchQueue(next);
}
export function removeBatchItem(queue=[],queueId=''){return reindexBatchQueue((Array.isArray(queue)?queue:[]).filter(item=>item.queueId!==queueId));}
export function moveBatchItem(queue=[],queueId='',delta=0){
  const next=(Array.isArray(queue)?queue:[]).map(clone),index=next.findIndex(item=>item.queueId===queueId),target=clamp(index+Math.trunc(finite(delta)),0,next.length-1);
  if(index<0||index===target)return reindexBatchQueue(next);const [item]=next.splice(index,1);next.splice(target,0,item);return reindexBatchQueue(next);
}
export function reindexBatchQueue(queue=[]){return (Array.isArray(queue)?queue:[]).slice(0,PDF_BATCH_ITEM_LIMIT).map((item,index)=>({...item,order:index+1}));}

function dimensionsForItem(item={},options={}){
  const page=item.sourcePage||options.pages?.find?.(entry=>entry.pageKey===item.pageKey)||{};
  return {width:Math.max(1,Math.floor(finite(page.renderedWidth||options.imageWidth)||1)),height:Math.max(1,Math.floor(finite(page.renderedHeight||options.imageHeight)||1))};
}
export function validateBatchQueue(queue=[],options={}){
  const items=(Array.isArray(queue)?queue:[]).filter(item=>item.include!==false),errors=[],warnings=[],ids=new Set(),pageKeys=new Set();let pixels=0;
  if(!items.length)errors.push('batch-empty');
  if(items.length>PDF_BATCH_ITEM_LIMIT)errors.push('batch-item-limit');
  for(const item of items){
    const dimensions=dimensionsForItem(item,options),crop=normalizeBatchCrop(item.crop,dimensions.width,dimensions.height);pixels+=crop.width*crop.height;pageKeys.add(clean(item.pageKey||item.sourcePage?.pageKey)||`page-${item.pageNumber||1}`);
    const id=clean(item.assetId);
    if(!id)errors.push(`asset-id-missing:${item.queueId}`);else if(!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id))errors.push(`asset-id-invalid:${item.queueId}`);else if(ids.has(id))errors.push(`asset-id-duplicate:${id}`);else ids.add(id);
    if(!clean(item.titleEn)||!clean(item.titleKo))errors.push(`title-missing:${item.queueId}`);
    if(!clean(item.deliveryPath))errors.push(`delivery-path-missing:${item.queueId}`);
    if(crop.width<20||crop.height<20)errors.push(`crop-too-small:${item.queueId}`);
    if(!clean(item.altEn)||!clean(item.altKo))warnings.push(`alt-text-incomplete:${item.queueId}`);
  }
  if(pageKeys.size>PDF_BATCH_PAGE_LIMIT)errors.push('batch-page-limit');
  if(pixels>PDF_BATCH_PIXEL_BUDGET)errors.push('batch-pixel-budget-exceeded');
  const pageList=Array.isArray(options.pages)?options.pages.filter(page=>pageKeys.has(page.pageKey)):[];
  const sourcePixels=pageList.reduce((sum,page)=>sum+Math.max(1,finite(page.renderedWidth))*Math.max(1,finite(page.renderedHeight)),0);
  if(sourcePixels>PDF_BATCH_SOURCE_PIXEL_BUDGET)errors.push('batch-source-pixel-budget-exceeded');
  return {valid:errors.length===0,errors:[...new Set(errors)],warnings:[...new Set(warnings)],itemCount:items.length,pageCount:pageKeys.size,pageKeys:[...pageKeys],pixels,sourcePixels,items};
}

function normalizePageRecord(input={}){
  if(!(input.blob instanceof Blob))throw new Error('batch-source-blob-missing');
  const sourcePage=normalizeSourcePage(input);
  return {...sourcePage,blob:input.blob,mimeType:clean(input.mimeType)||input.blob.type||sourcePage.mimeType};
}
function attachQueuePages(queue=[],pages=[]){const first=pages[0];return reindexBatchQueue(queue).map(item=>{const matched=pages.find(page=>page.pageKey===item.pageKey)||pages.find(page=>page.pageNumber===Math.max(1,Math.floor(finite(item.pageNumber)||1)))||first,sourcePage=item.sourcePage?.pageKey?item.sourcePage:{pageKey:matched.pageKey,pageNumber:matched.pageNumber,renderedWidth:matched.renderedWidth,renderedHeight:matched.renderedHeight,rotation:matched.rotation,scale:matched.scale,fileName:matched.fileName,mimeType:matched.mimeType};return {...item,pageKey:matched.pageKey,pageNumber:Math.max(1,Math.floor(finite(item.pageNumber)||matched.pageNumber)),candidateKey:clean(item.candidateKey)||`page-${Math.max(1,Math.floor(finite(item.pageNumber)||matched.pageNumber))}:${clean(item.candidateId)}`,sourcePage};});}
export function buildPdfBatchHandoff(input={}){
  const createdAt=input.createdAt||new Date().toISOString(),id=clean(input.id)||`pdf-batch-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
  const rawPages=Array.isArray(input.pages)&&input.pages.length?input.pages:[{blob:input.blob,fileName:input.fileName,mimeType:input.mimeType,pageKey:input.pageKey,pageNumber:input.pageNumber,renderedWidth:input.renderedWidth,renderedHeight:input.renderedHeight,rotation:input.rotation,scale:input.scale}],pages=rawPages.map(normalizePageRecord);
  const uniquePages=[];for(const page of pages){if(!uniquePages.some(item=>item.pageKey===page.pageKey))uniquePages.push(page);}if(uniquePages.length>PDF_BATCH_PAGE_LIMIT)throw new Error('batch-page-limit');
  const queue=attachQueuePages(input.queue||[],uniquePages),validation=validateBatchQueue(queue,{pages:uniquePages});if(!validation.itemCount)throw new Error('batch-empty');if(validation.errors.includes('batch-page-limit'))throw new Error('batch-page-limit');
  const missing=validation.pageKeys.filter(key=>!uniquePages.some(page=>page.pageKey===key));if(missing.length)throw new Error(`batch-page-missing:${missing.join(',')}`);
  const pageNumbers=[...new Set(uniquePages.map(page=>page.pageNumber))].sort((a,b)=>a-b),first=uniquePages[0],resolvedPageCount=Math.max(1,Math.floor(finite(input.pageCount)||Math.max(...pageNumbers,1)));
  return {id,schemaVersion:PDF_BATCH_SCHEMA_VERSION,type:'alp-pdf-batch-extract-handoff',createdAt,expiresAt:new Date(new Date(createdAt).getTime()+PDF_BATCH_HANDOFF_TTL_MS).toISOString(),pages:uniquePages,blob:first.blob,fileName:first.fileName,mimeType:first.mimeType,source:{pdfFileName:clean(input.pdfFileName),pdfChecksum:clean(input.pdfChecksum),pageNumber:pageNumbers[0]||1,pageNumbers,pageRange:{start:pageNumbers[0]||1,end:pageNumbers.at(-1)||1},pageCount:resolvedPageCount,renderedWidth:first.renderedWidth,renderedHeight:first.renderedHeight,rotation:first.rotation,scale:first.scale,intakeId:clean(input.intakeId)},context:{returnUrl:clean(input.returnUrl),questionId:clean(input.questionId)},queue,reviewRequired:true};
}
export function isPdfBatchHandoffExpired(record={},now=Date.now()){const expiresAt=new Date(record.expiresAt||0).getTime();return !expiresAt||expiresAt<=Number(now);}

export function buildBatchManifest({record={},items=[],assets=[],pageImageChecksums={},pageImageChecksum='',generatedAt}={}){
  const pages=(record.pages||[]).map(page=>({pageKey:page.pageKey,pageNumber:page.pageNumber,fileName:page.fileName,renderedWidth:page.renderedWidth,renderedHeight:page.renderedHeight,rotation:page.rotation,scale:page.scale,pageImageChecksum:pageImageChecksums[page.pageKey]||pageImageChecksum||''})),single=pages.length===1?pages[0]:null;
  return {schemaVersion:PDF_BATCH_SCHEMA_VERSION,type:'alp-pdf-batch-extract-manifest',generatedAt:generatedAt||new Date().toISOString(),source:{pdfFileName:record.source?.pdfFileName,pdfChecksum:record.source?.pdfChecksum,pageCount:record.source?.pageCount,pageNumbers:record.source?.pageNumbers||pages.map(page=>page.pageNumber),pageRange:record.source?.pageRange,pages,pageImageFileName:single?.fileName,pageImageChecksum:single?.pageImageChecksum},itemCount:items.length,pageCount:pages.length,items:items.map((item,index)=>({order:index+1,queueId:item.queueId,candidateId:item.candidateId,candidateKey:item.candidateKey,pageKey:item.pageKey,pageNumber:item.pageNumber,kind:item.kind,assetId:item.assetId,fileName:`${item.assetId}.png`,deliveryPath:item.deliveryPath,crop:clone(item.crop),sourceCandidate:clone(item.sourceCandidate)})),assets:assets.map(asset=>({id:asset.id,type:asset.type,status:asset.status,deliveryPath:asset.delivery?.path,pdfPage:asset.source?.pdfPage,review:clone(asset.review)})),reviewRequired:true};
}
