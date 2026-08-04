const clean=value=>String(value??'').trim();
const finite=value=>Number.isFinite(Number(value))?Number(value):0;
const clone=value=>JSON.parse(JSON.stringify(value??{}));
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));

export const PDFJS_VERSION='6.1.200';
export const DEFAULT_RENDER_SCALE=2;
export const MAX_RENDER_PIXELS=16000000;
export const PDF_RENDER_HANDOFF_TTL_MS=24*60*60*1000;

export function normalizePdfPageNumber(value,pageCount=1){
  const count=Math.max(1,Math.floor(finite(pageCount)||1));
  return Math.min(count,Math.max(1,Math.floor(finite(value)||1)));
}

export function normalizePdfRotation(value=0){
  const rotation=((Math.round(finite(value)/90)*90)%360+360)%360;
  return [0,90,180,270].includes(rotation)?rotation:0;
}

export function calculatePdfRenderPlan({pageWidth=0,pageHeight=0,requestedScale=DEFAULT_RENDER_SCALE,maxPixels=MAX_RENDER_PIXELS,rotation=0}={}){
  const width=Math.max(1,finite(pageWidth));
  const height=Math.max(1,finite(pageHeight));
  const normalizedRotation=normalizePdfRotation(rotation);
  const rotated=normalizedRotation===90||normalizedRotation===270;
  const baseWidth=rotated?height:width;
  const baseHeight=rotated?width:height;
  const requested=Math.min(4,Math.max(.5,finite(requestedScale)||DEFAULT_RENDER_SCALE));
  const limit=Math.max(1000000,finite(maxPixels)||MAX_RENDER_PIXELS);
  const pixelBound=Math.sqrt(limit/(baseWidth*baseHeight));
  const scale=Math.min(requested,pixelBound);
  const outputWidth=Math.max(1,Math.round(baseWidth*scale));
  const outputHeight=Math.max(1,Math.round(baseHeight*scale));
  return {requestedScale:requested,scale:Number(scale.toFixed(4)),rotation:normalizedRotation,outputWidth,outputHeight,pixels:outputWidth*outputHeight,limited:scale<requested-.0001};
}

export function buildPdfRenderIntakeState(state={},input={}){
  const next=clone(state),existing=next.intake||{},existingSource=existing.source||{};
  const checksum=clean(input.pdfChecksum),sameSource=Boolean(checksum&&clean(existingSource.checksum)===checksum);
  const pageNumber=normalizePdfPageNumber(input.pageNumber,input.pageCount||input.pageNumber||1);
  const fingerprint=checksum.replace(/^sha256:/i,'').slice(0,12).toUpperCase()||String(Date.now());
  next.intake={...existing,intakeId:sameSource&&clean(existing.intakeId)?existing.intakeId:`PDF-RENDER-${fingerprint}`,source:{...(sameSource?existingSource:{}),fileName:clean(input.pdfFileName),checksum,pageRange:{start:pageNumber,end:pageNumber}},target:{...(existing.target||{}),bankId:clean(existing.target?.bankId)||'UNASSIGNED'}};
  return next;
}

function normalizeAssistCrop(value={},width=1,height=1){
  const imageWidth=Math.max(1,Math.floor(finite(width)||1)),imageHeight=Math.max(1,Math.floor(finite(height)||1));
  const x=clamp(Math.round(finite(value.x)),0,imageWidth-1),y=clamp(Math.round(finite(value.y)),0,imageHeight-1);
  const right=clamp(Math.round(finite(value.x)+finite(value.width)),x+1,imageWidth),bottom=clamp(Math.round(finite(value.y)+finite(value.height)),y+1,imageHeight);
  return {x,y,width:right-x,height:bottom-y};
}
function normalizedAssistCrop(crop,width,height){return {x:Number((crop.x/width).toFixed(6)),y:Number((crop.y/height).toFixed(6)),width:Number((crop.width/width).toFixed(6)),height:Number((crop.height/height).toFixed(6))};}
function optionalAssistCrop(value,width,height){return value&&finite(value.width)>0&&finite(value.height)>0?normalizeAssistCrop(value,width,height):null;}

export function normalizePdfLayoutAssist(input={},renderedWidth=1,renderedHeight=1){
  if(!input||typeof input!=='object')return null;
  const candidate=input.selectedCandidate||input.suggestedCrop||null,crop=candidate?.crop?normalizeAssistCrop(candidate.crop,renderedWidth,renderedHeight):candidate?.width?normalizeAssistCrop(candidate,renderedWidth,renderedHeight):null,normalized=crop?normalizedAssistCrop(crop,renderedWidth,renderedHeight):null,deskewAngle=clamp(finite(input.deskew?.angle??input.deskewAngle),-5,5);
  if(!crop&&!deskewAngle&&!input.candidateCount)return null;
  return {schemaVersion:'1.0',type:'alp-pdf-layout-assist',deskew:{angle:deskewAngle,confidence:clamp(finite(input.deskew?.confidence),0,100),applied:Boolean(input.deskew?.applied),method:clean(input.deskew?.method)||'projection-profile-v1'},candidateCount:Math.max(0,Math.floor(finite(input.candidateCount))),selectedCandidate:crop?{id:clean(candidate?.id),score:clamp(finite(candidate?.score),0,100),crop,normalized,method:clean(candidate?.method)||'dark-region-components-v1'}:null,reviewRequired:true};
}

export function normalizePdfCaptionAssist(input={},renderedWidth=1,renderedHeight=1){
  if(!input||typeof input!=='object'||!input.selectedLink)return null;
  const selected=input.selectedLink,crop=selected.captionCrop?normalizeAssistCrop(selected.captionCrop,renderedWidth,renderedHeight):null,reference=clean(selected.reference).toUpperCase();
  if(!reference||!clean(selected.candidateId))return null;
  return {schemaVersion:'1.0',type:'alp-pdf-caption-link-assist',sourceMode:clean(input.sourceMode)||clean(selected.captionSource)||'unknown',pageLayout:{lineCount:Math.max(0,Math.floor(finite(input.pageLayout?.lineCount))),blockCount:Math.max(0,Math.floor(finite(input.pageLayout?.blockCount))),bodyBlockCount:Math.max(0,Math.floor(finite(input.pageLayout?.bodyBlockCount))),captionBlockCount:Math.max(0,Math.floor(finite(input.pageLayout?.captionBlockCount)))},captionCount:Math.max(0,Math.floor(finite(input.captionCount))),linkCount:Math.max(0,Math.floor(finite(input.linkCount))),selectedLink:{id:clean(selected.id),reference,figureNumber:Math.max(0,Math.floor(finite(selected.figureNumber))),suffix:clean(selected.suffix).toUpperCase(),canonical:clean(selected.canonical)||`Figure ${reference}`,captionText:clean(selected.captionText),captionSource:clean(selected.captionSource),captionConfidence:Number.isFinite(Number(selected.captionConfidence))?clamp(finite(selected.captionConfidence),0,100):null,candidateId:clean(selected.candidateId),score:clamp(finite(selected.score),0,100),relation:clean(selected.relation),gap:Math.max(0,finite(selected.gap)),overlap:clamp(finite(selected.overlap),0,1),captionCrop:crop,candidateReviewRequired:true},reviewRequired:true};
}

export function normalizePdfStructureAssist(input={},renderedWidth=1,renderedHeight=1){
  if(!input||typeof input!=='object'||!input.selectedTarget)return null;
  const selected=input.selectedTarget,crop=selected.crop?normalizeAssistCrop(selected.crop,renderedWidth,renderedHeight):null,kind=['table','panel-group','panel'].includes(clean(selected.kind))?clean(selected.kind):'unknown';
  if(!crop||!clean(selected.id))return null;
  const group=(input.panelGroups||[]).find(item=>item.id===selected.parentId||item.id===selected.id),table=(input.tables||[]).find(item=>item.id===selected.id);
  return {schemaVersion:'1.0',type:'alp-pdf-structure-assist',sourceMode:clean(input.sourceMode)||'visual',tableCount:Math.max(0,Math.floor(finite(input.tableCount))),panelGroupCount:Math.max(0,Math.floor(finite(input.panelGroupCount))),panelCount:Math.max(0,Math.floor(finite(input.panelCount))),selectedTarget:{id:clean(selected.id),kind,parentId:clean(selected.parentId),label:clean(selected.label),score:clamp(finite(selected.score),0,100),crop,normalized:normalizedAssistCrop(crop,renderedWidth,renderedHeight),method:clean(selected.method),rows:Math.max(0,Math.floor(finite(selected.rows))),columns:Math.max(0,Math.floor(finite(selected.columns))),row:Math.max(0,Math.floor(finite(selected.row))),column:Math.max(0,Math.floor(finite(selected.column))),panelCount:Math.max(0,Math.floor(finite(selected.panelCount))),panelLabel:clean(selected.panelLabel),labelSource:clean(selected.labelSource),labelConfidence:Number.isFinite(Number(selected.labelConfidence))?clamp(finite(selected.labelConfidence),0,100):null},selectedStructure:table?{id:clean(table.id),kind:'table',rows:Math.max(0,Math.floor(finite(table.rows))),columns:Math.max(0,Math.floor(finite(table.columns))),horizontalRules:Math.max(0,Math.floor(finite(table.horizontalRules))),verticalRules:Math.max(0,Math.floor(finite(table.verticalRules))),crossingRatio:clamp(finite(table.crossingRatio),0,1),method:clean(table.method)}:group?{id:clean(group.id),kind:'panel-group',candidateId:clean(group.candidateId),rows:Math.max(0,Math.floor(finite(group.rows))),columns:Math.max(0,Math.floor(finite(group.columns))),panelCount:Array.isArray(group.panels)?group.panels.length:0,labelCount:Math.max(0,Math.floor(finite(group.labelCount))),method:clean(group.method)}:null,reviewRequired:true};
}

export function normalizePdfChartAssist(input={},renderedWidth=1,renderedHeight=1){
  if(!input||typeof input!=='object'||!input.selectedTarget)return null;
  const selected=input.selectedTarget,crop=optionalAssistCrop(selected.crop,renderedWidth,renderedHeight);
  if(!crop||!clean(selected.id))return null;
  const allowed=['bar','line','scatter','pie','gauge','unknown'],proposedType=allowed.includes(clean(selected.proposedType))?clean(selected.proposedType):'unknown',finalType=allowed.includes(clean(selected.finalType))?clean(selected.finalType):proposedType;
  const normalizeBox=value=>{const box=optionalAssistCrop(value,renderedWidth,renderedHeight);return box?{crop:box,normalized:normalizedAssistCrop(box,renderedWidth,renderedHeight)}:null;};
  const plot=normalizeBox(selected.plotArea),legend=normalizeBox(selected.legendArea),xAxis=normalizeBox(selected.xAxis),yAxis=normalizeBox(selected.yAxis);
  const scores={};for(const type of allowed){if(type==='unknown')continue;if(Number.isFinite(Number(selected.typeScores?.[type])))scores[type]=clamp(finite(selected.typeScores[type]),0,100);}
  return {schemaVersion:'1.0',type:'alp-pdf-chart-assist',sourceMode:clean(input.sourceMode)||'visual',chartCount:Math.max(0,Math.floor(finite(input.chartCount))),typeCounts:clone(input.typeCounts||{}),selectedTarget:{id:clean(selected.id),kind:'chart',candidateId:clean(selected.candidateId),label:clean(selected.label),score:clamp(finite(selected.score),0,100),crop,normalized:normalizedAssistCrop(crop,renderedWidth,renderedHeight),method:clean(selected.method),proposedType,finalType,operatorOverride:Boolean(selected.operatorOverride),typeScores:scores,plotArea:plot?.crop||null,plotAreaNormalized:plot?.normalized||null,xAxis:xAxis?.crop||null,xAxisNormalized:xAxis?.normalized||null,yAxis:yAxis?.crop||null,yAxisNormalized:yAxis?.normalized||null,legendArea:legend?.crop||null,legendAreaNormalized:legend?.normalized||null,units:[...new Set((Array.isArray(selected.units)?selected.units:[]).map(clean).filter(Boolean))].slice(0,12),features:clone(selected.features||{}),candidateReviewRequired:true},reviewRequired:true};
}

export function buildPdfRenderHandoff(input={}){
  if(!(input.blob instanceof Blob))throw new Error('rendered-page-blob-missing');
  const pageNumber=normalizePdfPageNumber(input.pageNumber,input.pageCount||input.pageNumber||1),createdAt=input.createdAt||new Date().toISOString(),id=clean(input.id)||`pdf-page-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,renderedWidth=Math.max(1,Math.floor(finite(input.renderedWidth)||1)),renderedHeight=Math.max(1,Math.floor(finite(input.renderedHeight)||1));
  const assist=normalizePdfLayoutAssist(input.layoutAssist,renderedWidth,renderedHeight),captionAssist=normalizePdfCaptionAssist(input.captionAssist,renderedWidth,renderedHeight),structureAssist=normalizePdfStructureAssist(input.structureAssist,renderedWidth,renderedHeight),chartAssist=normalizePdfChartAssist(input.chartAssist,renderedWidth,renderedHeight);
  return {id,schemaVersion:'1.0',type:'alp-pdf-render-handoff',createdAt,expiresAt:new Date(new Date(createdAt).getTime()+PDF_RENDER_HANDOFF_TTL_MS).toISOString(),blob:input.blob,fileName:clean(input.fileName)||`pdf-page-${pageNumber}.png`,mimeType:clean(input.mimeType)||input.blob.type||'image/png',source:{pdfFileName:clean(input.pdfFileName),pdfChecksum:clean(input.pdfChecksum),pageNumber,pageCount:Math.max(pageNumber,Math.floor(finite(input.pageCount)||pageNumber)),rotation:normalizePdfRotation(input.rotation),deskewAngle:assist?.deskew?.applied?assist.deskew.angle:0,scale:finite(input.scale)||DEFAULT_RENDER_SCALE,renderedWidth,renderedHeight,intakeId:clean(input.intakeId)},context:{figure:clean(input.figure),questionId:clean(input.questionId),returnUrl:clean(input.returnUrl)},assist,captionAssist,structureAssist,chartAssist};
}

export function isPdfRenderHandoffExpired(record={},now=Date.now()){const expiresAt=new Date(record.expiresAt||0).getTime();return !expiresAt||expiresAt<=Number(now);}
export function pdfRenderFileName(pdfFileName='',pageNumber=1){const base=clean(pdfFileName).replace(/\.pdf$/i,'').replace(/[^A-Za-z0-9가-힣._-]+/g,'-').replace(/^-|-$/g,'')||'pdf';return `${base}-page-${normalizePdfPageNumber(pageNumber,99999)}.png`;}
