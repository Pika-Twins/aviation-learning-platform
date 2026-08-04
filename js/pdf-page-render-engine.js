const clean=value=>String(value??'').trim();
const finite=value=>Number.isFinite(Number(value))?Number(value):0;
const clone=value=>JSON.parse(JSON.stringify(value??{}));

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
  return {
    requestedScale:requested,
    scale:Number(scale.toFixed(4)),
    rotation:normalizedRotation,
    outputWidth,
    outputHeight,
    pixels:outputWidth*outputHeight,
    limited:scale<requested-.0001
  };
}

export function buildPdfRenderIntakeState(state={},input={}){
  const next=clone(state),existing=next.intake||{},existingSource=existing.source||{};
  const checksum=clean(input.pdfChecksum),sameSource=Boolean(checksum&&clean(existingSource.checksum)===checksum);
  const pageNumber=normalizePdfPageNumber(input.pageNumber,input.pageCount||input.pageNumber||1);
  const fingerprint=checksum.replace(/^sha256:/i,'').slice(0,12).toUpperCase()||String(Date.now());
  next.intake={
    ...existing,
    intakeId:sameSource&&clean(existing.intakeId)?existing.intakeId:`PDF-RENDER-${fingerprint}`,
    source:{
      ...(sameSource?existingSource:{}),
      fileName:clean(input.pdfFileName),
      checksum,
      pageRange:{start:pageNumber,end:pageNumber}
    },
    target:{...(existing.target||{}),bankId:clean(existing.target?.bankId)||'UNASSIGNED'}
  };
  return next;
}

export function buildPdfRenderHandoff(input={}){
  if(!(input.blob instanceof Blob))throw new Error('rendered-page-blob-missing');
  const pageNumber=normalizePdfPageNumber(input.pageNumber,input.pageCount||input.pageNumber||1);
  const createdAt=input.createdAt||new Date().toISOString();
  const id=clean(input.id)||`pdf-page-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
  return {
    id,
    schemaVersion:'1.0',
    type:'alp-pdf-render-handoff',
    createdAt,
    expiresAt:new Date(new Date(createdAt).getTime()+PDF_RENDER_HANDOFF_TTL_MS).toISOString(),
    blob:input.blob,
    fileName:clean(input.fileName)||`pdf-page-${pageNumber}.png`,
    mimeType:clean(input.mimeType)||input.blob.type||'image/png',
    source:{
      pdfFileName:clean(input.pdfFileName),
      pdfChecksum:clean(input.pdfChecksum),
      pageNumber,
      pageCount:Math.max(pageNumber,Math.floor(finite(input.pageCount)||pageNumber)),
      rotation:normalizePdfRotation(input.rotation),
      scale:finite(input.scale)||DEFAULT_RENDER_SCALE,
      renderedWidth:Math.max(1,Math.floor(finite(input.renderedWidth)||1)),
      renderedHeight:Math.max(1,Math.floor(finite(input.renderedHeight)||1)),
      intakeId:clean(input.intakeId)
    },
    context:{
      figure:clean(input.figure),
      questionId:clean(input.questionId),
      returnUrl:clean(input.returnUrl)
    }
  };
}

export function isPdfRenderHandoffExpired(record={},now=Date.now()){
  const expiresAt=new Date(record.expiresAt||0).getTime();
  return !expiresAt||expiresAt<=Number(now);
}

export function pdfRenderFileName(pdfFileName='',pageNumber=1){
  const base=clean(pdfFileName).replace(/\.pdf$/i,'').replace(/[^A-Za-z0-9가-힣._-]+/g,'-').replace(/^-|-$/g,'')||'pdf';
  return `${base}-page-${normalizePdfPageNumber(pageNumber,99999)}.png`;
}
