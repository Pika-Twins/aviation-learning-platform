const clean=value=>String(value??'').trim();
const finite=value=>Number.isFinite(Number(value))?Number(value):0;
const clone=value=>JSON.parse(JSON.stringify(value??{}));

export const TESSERACT_VERSION='7.0.0';
export const TESSERACT_CORE_VERSION='7.0.0';
export const OCR_WORKSPACE_SCHEMA_VERSION='1.0';
export const OCR_WORKSPACE_KEY='alp-pdf-ocr-workspace-v1';
export const OCR_HANDOFF_KEY='alp-pdf-ocr-handoff-v1';
export const OCR_HANDOFF_TTL_MS=24*60*60*1000;
export const OCR_PAGE_LIMIT=50;
export const OCR_TEXT_LAYER_MIN_CHARS=80;
export const OCR_LANGUAGES=['eng','eng+kor'];

export function normalizeOcrText(value=''){
  return String(value??'')
    .replace(/\r\n?/g,'\n')
    .replace(/[\u00ad\u200b\ufeff]/g,'')
    .replace(/[ \t]+\n/g,'\n')
    .replace(/\n{3,}/g,'\n\n')
    .trim();
}

export function countOcrCharacters(value=''){
  return normalizeOcrText(value).replace(/\s/g,'').length;
}

export function normalizeOcrLanguage(value='eng'){
  const normalized=clean(value).toLowerCase();
  return OCR_LANGUAGES.includes(normalized)?normalized:'eng';
}

export function ocrLanguageCodes(value='eng'){
  return normalizeOcrLanguage(value).split('+').filter(Boolean);
}

export function normalizeOcrPageRange(start=1,end=1,pageCount=1,maxPages=OCR_PAGE_LIMIT){
  const total=Math.max(1,Math.floor(finite(pageCount)||1));
  const first=Math.min(total,Math.max(1,Math.floor(finite(start)||1)));
  const requestedEnd=Math.min(total,Math.max(first,Math.floor(finite(end)||first)));
  const limit=Math.max(1,Math.floor(finite(maxPages)||OCR_PAGE_LIMIT));
  const last=Math.min(requestedEnd,first+limit-1);
  return {start:first,end:last,count:last-first+1,requestedEnd,limited:last<requestedEnd,pageCount:total,maxPages:limit};
}

export function composePdfTextItems(items=[]){
  let output='';
  for(const item of Array.isArray(items)?items:[]){
    const text=clean(item?.str);
    if(!text)continue;
    output+=text;
    output+=item?.hasEOL?'\n':' ';
  }
  return normalizeOcrText(output);
}

export function shouldUseTextLayer(text='',minimumCharacters=OCR_TEXT_LAYER_MIN_CHARS){
  return countOcrCharacters(text)>=Math.max(1,Math.floor(finite(minimumCharacters)||OCR_TEXT_LAYER_MIN_CHARS));
}

export function createOcrPageRecord(pageNumber,input={}){
  const number=Math.max(1,Math.floor(finite(pageNumber)||1));
  const text=normalizeOcrText(input.text);
  return {
    pageNumber:number,
    status:clean(input.status)||'pending',
    source:clean(input.source)||'pending',
    text,
    characterCount:countOcrCharacters(text),
    confidence:Number.isFinite(Number(input.confidence))?Math.max(0,Math.min(100,Math.round(Number(input.confidence)*10)/10)):null,
    reviewed:Boolean(input.reviewed),
    skipped:Boolean(input.skipped),
    durationMs:Math.max(0,Math.floor(finite(input.durationMs))),
    renderScale:Number.isFinite(Number(input.renderScale))?Number(input.renderScale):null,
    renderedWidth:Math.max(0,Math.floor(finite(input.renderedWidth))),
    renderedHeight:Math.max(0,Math.floor(finite(input.renderedHeight))),
    issue:clean(input.issue),
    updatedAt:input.updatedAt||new Date().toISOString()
  };
}

export function buildOcrWorkspace(input={}){
  const range=normalizeOcrPageRange(input.pageStart,input.pageEnd,input.pageCount,input.maxPages);
  const existingPages=new Map((Array.isArray(input.pages)?input.pages:[]).map(page=>[Number(page.pageNumber),page]));
  const pages=[];
  for(let pageNumber=range.start;pageNumber<=range.end;pageNumber+=1){
    pages.push(createOcrPageRecord(pageNumber,existingPages.get(pageNumber)||{}));
  }
  return {
    schemaVersion:OCR_WORKSPACE_SCHEMA_VERSION,
    type:'alp-pdf-ocr-workspace',
    status:clean(input.status)||'ready',
    source:{
      fileName:clean(input.fileName),
      fileSize:Math.max(0,Math.floor(finite(input.fileSize))),
      lastModified:Math.max(0,Math.floor(finite(input.lastModified))),
      checksum:clean(input.checksum),
      pageCount:range.pageCount,
      pageRange:{start:range.start,end:range.end,count:range.count}
    },
    settings:{
      language:normalizeOcrLanguage(input.language),
      renderScale:Math.min(4,Math.max(1,finite(input.renderScale)||2)),
      textLayerMode:clean(input.textLayerMode)==='force-ocr'?'force-ocr':'auto',
      minimumTextCharacters:Math.max(1,Math.floor(finite(input.minimumTextCharacters)||OCR_TEXT_LAYER_MIN_CHARS)),
      maxPages:range.maxPages
    },
    rangeLimited:range.limited,
    requestedPageEnd:range.requestedEnd,
    pages,
    createdAt:input.createdAt||new Date().toISOString(),
    updatedAt:new Date().toISOString()
  };
}

export function updateOcrPage(workspace={},pageNumber,patch={}){
  const next=clone(workspace);
  const target=Math.max(1,Math.floor(finite(pageNumber)||1));
  next.pages=(Array.isArray(next.pages)?next.pages:[]).map(page=>Number(page.pageNumber)===target?createOcrPageRecord(target,{...page,...patch,updatedAt:new Date().toISOString()}):page);
  next.updatedAt=new Date().toISOString();
  return next;
}

export function summarizeOcrWorkspace(workspace={}){
  const pages=Array.isArray(workspace.pages)?workspace.pages:[];
  const counts={pending:0,running:0,complete:0,reviewed:0,skipped:0,error:0,textLayer:0,ocr:0,manual:0};
  for(const page of pages){
    if(page.skipped||page.status==='skipped')counts.skipped+=1;
    else if(page.status==='error')counts.error+=1;
    else if(page.status==='running')counts.running+=1;
    else if(['text-layer','ocr-complete','complete','reviewed'].includes(page.status))counts.complete+=1;
    else counts.pending+=1;
    if(page.reviewed)counts.reviewed+=1;
    if(page.source==='text-layer')counts.textLayer+=1;
    if(page.source==='ocr')counts.ocr+=1;
    if(page.source==='manual')counts.manual+=1;
  }
  const usable=pages.filter(page=>!page.skipped&&page.status!=='error'&&countOcrCharacters(page.text)>0).length;
  const reviewRemaining=pages.filter(page=>!page.skipped&&page.status!=='error'&&!page.reviewed).length;
  const settled=counts.pending===0&&counts.running===0&&counts.error===0;
  return {
    total:pages.length,
    ...counts,
    usable,
    progress:pages.length?Math.round((counts.complete+counts.skipped)/pages.length*100):0,
    settled,
    readyForParser:settled&&usable>0&&reviewRemaining===0,
    reviewRemaining
  };
}

export function composeOcrParserText(workspace={}){
  return (Array.isArray(workspace.pages)?workspace.pages:[])
    .filter(page=>!page.skipped&&page.status!=='error'&&normalizeOcrText(page.text))
    .sort((a,b)=>Number(a.pageNumber)-Number(b.pageNumber))
    .map(page=>`--- Page ${page.pageNumber} ---\n${normalizeOcrText(page.text)}`)
    .join('\n\n')
    .trim();
}

export function buildOcrParserHandoff(workspace={},createdAt=new Date().toISOString()){
  const summary=summarizeOcrWorkspace(workspace);
  if(!summary.readyForParser)throw new Error('OCR 검수 큐가 아직 Parser 전달 조건을 충족하지 못했습니다.');
  const text=composeOcrParserText(workspace);
  if(!text)throw new Error('Parser로 전달할 OCR 텍스트가 없습니다.');
  return {
    schemaVersion:'1.0',
    type:'alp-pdf-ocr-parser-handoff',
    createdAt,
    expiresAt:new Date(new Date(createdAt).getTime()+OCR_HANDOFF_TTL_MS).toISOString(),
    source:{...clone(workspace.source)},
    settings:{...clone(workspace.settings)},
    summary,
    text,
    pages:(workspace.pages||[]).map(page=>({pageNumber:page.pageNumber,status:page.status,source:page.source,confidence:page.confidence,reviewed:page.reviewed,characterCount:page.characterCount}))
  };
}

export function isOcrHandoffExpired(handoff={},now=Date.now()){
  const expiresAt=new Date(handoff.expiresAt||0).getTime();
  return !expiresAt||expiresAt<=Number(now);
}

export function buildOcrIntakeState(state={},workspace={},bankId=''){
  const next=clone(state),existing=next.intake||{},existingSource=existing.source||{};
  const source=workspace.source||{},checksum=clean(source.checksum);
  const sameSource=Boolean(checksum&&clean(existingSource.checksum)===checksum);
  const fingerprint=checksum.replace(/^sha256:/i,'').slice(0,12).toUpperCase()||String(Date.now());
  const range=source.pageRange||{start:1,end:1,count:1};
  next.intake={
    ...existing,
    schemaVersion:'1.0',
    intakeId:sameSource&&clean(existing.intakeId)?existing.intakeId:`PDF-OCR-${fingerprint}`,
    status:'intake-ready',
    source:{
      ...(sameSource?existingSource:{}),
      type:'pdf',
      fileName:clean(source.fileName),
      fileSize:Math.max(0,Math.floor(finite(source.fileSize))),
      lastModified:Math.max(0,Math.floor(finite(source.lastModified))),
      title:sameSource?clean(existingSource.title):clean(source.fileName).replace(/\.pdf$/i,''),
      publisher:sameSource?clean(existingSource.publisher):'',
      edition:sameSource?clean(existingSource.edition):'',
      checksum,
      pageRange:{start:range.start,end:range.end,count:range.count}
    },
    target:{...(existing.target||{}),bankId:clean(bankId)||clean(existing.target?.bankId)||'UNASSIGNED',workflow:'pdf-ocr-to-parser'},
    extraction:{mode:'browser-ocr-assisted',textStatus:'reviewed',figureStatus:existing.extraction?.figureStatus||'pending',ocrRequired:false},
    createdAt:sameSource&&existing.createdAt?existing.createdAt:new Date().toISOString()
  };
  next.ocrWorkspaceSummary=summarizeOcrWorkspace(workspace);
  return next;
}
