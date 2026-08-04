import {buildFigureTextDraftEvidence} from './figure-text-draft-engine.js';

const clean=value=>String(value??'').trim();
const clone=value=>JSON.parse(JSON.stringify(value??{}));
const list=value=>Array.isArray(value)?value:[];
const clamp=(value,min,max)=>Math.min(max,Math.max(min,Number(value)||0));

export const FIGURE_CROP_STORAGE_KEY='alp-figure-crop-v1';
export const MEDIA_EDITOR_STORAGE_KEY='alp-media-assets-editor-v1';

export function normalizeCropRect(rect={},imageWidth=0,imageHeight=0){
  const width=Math.max(0,Number(imageWidth)||0),height=Math.max(0,Number(imageHeight)||0),x1=clamp(rect.startX??rect.x,0,width),y1=clamp(rect.startY??rect.y,0,height),x2=clamp(rect.endX??((rect.x||0)+(rect.width||0)),0,width),y2=clamp(rect.endY??((rect.y||0)+(rect.height||0)),0,height),x=Math.round(Math.min(x1,x2)),y=Math.round(Math.min(y1,y2)),cropWidth=Math.round(Math.abs(x2-x1)),cropHeight=Math.round(Math.abs(y2-y1));
  return {x,y,width:cropWidth,height:cropHeight,normalized:{x:width?Number((x/width).toFixed(6)):0,y:height?Number((y/height).toFixed(6)):0,width:width?Number((cropWidth/width).toFixed(6)):0,height:height?Number((cropHeight/height).toFixed(6)):0}};
}

export function validateFigureCrop(input={}){
  const crop=normalizeCropRect(input.crop,input.imageWidth,input.imageHeight),errors=[],warnings=[];
  if(!(Number(input.imageWidth)>0&&Number(input.imageHeight)>0))errors.push('image-missing');if(crop.width<20||crop.height<20)errors.push('crop-too-small');if(!clean(input.assetId))errors.push('asset-id-missing');else if(!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(clean(input.assetId)))errors.push('asset-id-invalid');if(!(Number(input.sourcePage)>0))errors.push('source-page-missing');if(!clean(input.titleEn)||!clean(input.titleKo))errors.push('title-missing');if(!clean(input.deliveryPath))errors.push('delivery-path-missing');if(!clean(input.altEn)||!clean(input.altKo))warnings.push('alt-text-incomplete');if(!clean(input.pageImageChecksum))warnings.push('page-image-checksum-missing');
  return {valid:errors.length===0,errors,warnings,crop};
}

function normalizeCaptionLink(value={}){
  if(!value||typeof value!=='object'||!value.selectedLink)return null;const selected=value.selectedLink;if(!clean(selected.reference)||!clean(selected.candidateId))return null;
  return {schemaVersion:clean(value.schemaVersion)||'1.0',type:clean(value.type)||'alp-pdf-caption-link-assist',sourceMode:clean(value.sourceMode),pageLayout:clone(value.pageLayout||{}),captionCount:Math.max(0,Number(value.captionCount)||0),linkCount:Math.max(0,Number(value.linkCount)||0),selectedLink:{id:clean(selected.id),reference:clean(selected.reference),figureNumber:Math.max(0,Number(selected.figureNumber)||0),suffix:clean(selected.suffix),canonical:clean(selected.canonical),captionText:clean(selected.captionText),captionSource:clean(selected.captionSource),captionConfidence:Number.isFinite(Number(selected.captionConfidence))?Number(selected.captionConfidence):null,candidateId:clean(selected.candidateId),score:Number(selected.score)||0,relation:clean(selected.relation),gap:Number(selected.gap)||0,overlap:Number(selected.overlap)||0,captionCrop:clone(selected.captionCrop),candidateReviewRequired:true},reviewRequired:true};
}

function normalizeStructureAssist(value={}){
  if(!value||typeof value!=='object'||!value.selectedTarget)return null;const selected=value.selectedTarget;if(!clean(selected.id)||!clean(selected.kind)||!selected.crop)return null;
  return {schemaVersion:clean(value.schemaVersion)||'1.0',type:clean(value.type)||'alp-pdf-structure-assist',sourceMode:clean(value.sourceMode),tableCount:Math.max(0,Number(value.tableCount)||0),panelGroupCount:Math.max(0,Number(value.panelGroupCount)||0),panelCount:Math.max(0,Number(value.panelCount)||0),selectedTarget:{id:clean(selected.id),kind:clean(selected.kind),parentId:clean(selected.parentId),label:clean(selected.label),score:Number(selected.score)||0,crop:clone(selected.crop),normalized:clone(selected.normalized),method:clean(selected.method),rows:Math.max(0,Number(selected.rows)||0),columns:Math.max(0,Number(selected.columns)||0),row:Math.max(0,Number(selected.row)||0),column:Math.max(0,Number(selected.column)||0),panelCount:Math.max(0,Number(selected.panelCount)||0),panelLabel:clean(selected.panelLabel),labelSource:clean(selected.labelSource),labelConfidence:Number.isFinite(Number(selected.labelConfidence))?Number(selected.labelConfidence):null},selectedStructure:value.selectedStructure?clone(value.selectedStructure):null,reviewRequired:true};
}

function normalizeChartAssist(value={}){
  if(!value||typeof value!=='object'||!value.selectedTarget)return null;const selected=value.selectedTarget;if(!clean(selected.id)||!selected.crop)return null;
  return {schemaVersion:clean(value.schemaVersion)||'1.0',type:clean(value.type)||'alp-pdf-chart-assist',sourceMode:clean(value.sourceMode),chartCount:Math.max(0,Number(value.chartCount)||0),typeCounts:clone(value.typeCounts||{}),selectedTarget:{id:clean(selected.id),kind:'chart',candidateId:clean(selected.candidateId),label:clean(selected.label),score:Number(selected.score)||0,crop:clone(selected.crop),normalized:clone(selected.normalized),method:clean(selected.method),proposedType:clean(selected.proposedType)||'unknown',finalType:clean(selected.finalType)||clean(selected.proposedType)||'unknown',operatorOverride:Boolean(selected.operatorOverride),typeScores:clone(selected.typeScores||{}),plotArea:clone(selected.plotArea),plotAreaNormalized:clone(selected.plotAreaNormalized),xAxis:clone(selected.xAxis),xAxisNormalized:clone(selected.xAxisNormalized),yAxis:clone(selected.yAxis),yAxisNormalized:clone(selected.yAxisNormalized),legendArea:clone(selected.legendArea),legendAreaNormalized:clone(selected.legendAreaNormalized),units:list(selected.units).map(clean).filter(Boolean),features:clone(selected.features||{}),candidateReviewRequired:true},reviewRequired:true};
}

function normalizeLayoutAssist(value={}){
  if(!value||typeof value!=='object')return null;const selected=value.selectedCandidate||null,deskew=value.deskew||{},captionLink=normalizeCaptionLink(value.captionLink),structureAssist=normalizeStructureAssist(value.structureAssist),chartAssist=normalizeChartAssist(value.chartAssist);
  if(!selected&&!Number(deskew.angle)&&!captionLink&&!structureAssist&&!chartAssist)return null;
  return {schemaVersion:clean(value.schemaVersion)||'1.0',type:clean(value.type)||'alp-pdf-layout-assist',deskew:{angle:Number(deskew.angle)||0,confidence:Number(deskew.confidence)||0,applied:Boolean(deskew.applied),method:clean(deskew.method)},candidateCount:Math.max(0,Number(value.candidateCount)||0),selectedCandidate:selected?{id:clean(selected.id),score:Number(selected.score)||0,crop:clone(selected.crop),normalized:clone(selected.normalized),method:clean(selected.method)}:null,captionLink:captionLink||undefined,structureAssist:structureAssist||undefined,chartAssist:chartAssist||undefined,reviewRequired:true};
}

export function buildFigureAssetFromCrop(input={}){
  const validation=validateFigureCrop(input);if(!validation.valid)throw new Error(validation.errors.join(', '));
  const intake=input.intake||{},source=intake.source||{},questionIds=list(input.questionIds).map(clean).filter(Boolean),conceptIds=list(input.conceptIds).map(clean).filter(Boolean),layoutAssist=normalizeLayoutAssist(input.layoutAssist),assetType=clean(input.type)||'figure',textDraft=buildFigureTextDraftEvidence({assetType,type:assetType,sourcePage:Number(input.sourcePage),figureNumber:Number(input.figureNumber),layoutAssist},{titleEn:clean(input.titleEn),titleKo:clean(input.titleKo),altEn:clean(input.altEn),altKo:clean(input.altKo)},{reviewed:Boolean(input.textDraftReviewed),reviewedAt:clean(input.textDraftReviewedAt)||undefined}),reviewReasons=['Source crop verification required','Copyright and permitted-use review required',...(layoutAssist?['Automatic layout assist verification required']:[]),...(layoutAssist?.captionLink?['Automatic caption linkage verification required']:[]),...(layoutAssist?.structureAssist?['Automatic table or panel structure verification required']:[]),...(layoutAssist?.chartAssist?['Automatic chart classification verification required']:[]),...(textDraft.reviewRequired?['Automatic Figure title and alt-text draft verification required']:[]),...validation.warnings];
  return {id:clean(input.assetId),type:assetType,status:'draft',title:{en:clean(input.titleEn),ko:clean(input.titleKo)},source:{publisher:clean(source.publisher),edition:clean(source.edition),figure:Number(input.figureNumber)||undefined,pdfPage:Number(input.sourcePage),intakeId:clean(intake.intakeId),pdfChecksum:clean(source.checksum),pageImage:{fileName:clean(input.pageImageFileName),checksum:clean(input.pageImageChecksum),width:Number(input.imageWidth),height:Number(input.imageHeight)},crop:validation.crop,extractionAssist:layoutAssist||undefined,textDraft},usage:{questionIds,conceptIds},delivery:{path:clean(input.deliveryPath),zoom:true,fullscreen:true,alt:{en:clean(input.altEn),ko:clean(input.altKo)}},review:{required:true,reasons:[...new Set(reviewReasons)]}};
}

export function upsertFigureAssetRegistry(registry={},asset={}){const next=clone(registry);next.schemaVersion=next.schemaVersion||'1.0.0';next.dataset=next.dataset||{id:'alp-media-assets'};next.assets=list(next.assets);const index=next.assets.findIndex(item=>item?.id===asset?.id);if(index>=0)next.assets[index]=clone(asset);else next.assets.push(clone(asset));next.dataset.updatedAt=new Date().toISOString().slice(0,10);return next;}
export function createFigureCropEvidence(asset={},options={}){if(!asset?.id)throw new Error('Figure asset이 필요합니다.');return {schemaVersion:'1.0',type:'alp-figure-crop-evidence',generatedAt:options.generatedAt||new Date().toISOString(),assetId:asset.id,deliveryPath:asset.delivery?.path||'',source:clone(asset.source),usage:clone(asset.usage),review:clone(asset.review)};}
