const clean=value=>String(value??'').trim();
const positive=value=>Math.max(1,Number.parseInt(value,10)||1);

export function buildPdfIntake({fileName,fileSize,lastModified,pageStart=1,pageEnd=1,title='',publisher='',edition='',bankId='FAA-ATP',checksum='',createdAt=new Date().toISOString()}={}){
  const start=positive(pageStart);
  const end=Math.max(start,positive(pageEnd));
  const safeName=clean(fileName);
  const idBase=(safeName.replace(/\.pdf$/i,'').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-|-$/g,'')||'PDF').toUpperCase();
  return {
    schemaVersion:'1.0',
    intakeId:`PDF-${idBase}-${String(createdAt).slice(0,10).replaceAll('-','')}`,
    status:'intake-ready',
    source:{
      type:'pdf',fileName:safeName,fileSize:Number(fileSize)||0,lastModified:Number(lastModified)||0,
      title:clean(title)||safeName.replace(/\.pdf$/i,''),publisher:clean(publisher),edition:clean(edition),checksum:clean(checksum),
      pageRange:{start,end,count:end-start+1}
    },
    target:{bankId:clean(bankId)||'UNASSIGNED',workflow:'pdf-intake-to-content-studio'},
    extraction:{mode:'manual-assisted',textStatus:'pending',figureStatus:'pending',ocrRequired:true},
    createdAt
  };
}

export function validatePdfIntake(intake){
  const issues=[];
  if(!intake?.source?.fileName?.toLowerCase().endsWith('.pdf'))issues.push('PDF 파일명이 필요합니다.');
  if(!(intake?.source?.fileSize>0))issues.push('파일 크기가 올바르지 않습니다.');
  if(!clean(intake?.target?.bankId))issues.push('문제은행 ID가 필요합니다.');
  const range=intake?.source?.pageRange;
  if(!range||range.start<1||range.end<range.start)issues.push('페이지 범위가 올바르지 않습니다.');
  return {valid:issues.length===0,issues};
}

export function createDraftBatch(intake,{questionCount=10}={}){
  const validation=validatePdfIntake(intake);
  if(!validation.valid)throw new Error(validation.issues.join(' '));
  const count=Math.max(1,Number.parseInt(questionCount,10)||1);
  return {
    schemaVersion:'1.0',
    batch:{id:`${intake.intakeId}-DRAFT`,bankId:intake.target.bankId,status:'draft',source:intake.source,createdAt:new Date().toISOString()},
    questions:Array.from({length:count},(_,index)=>({
      id:`${intake.target.bankId}-PDF-DRAFT-${String(index+1).padStart(3,'0')}`,
      status:'draft',source:{intakeId:intake.intakeId,page:null,evidencePending:true},
      question:{en:'',ko:''},choices:[],answer:null,explanation:{en:'',ko:''},media:[]
    }))
  };
}

export function summarizePdfIntake(intake){
  const validation=validatePdfIntake(intake);
  return {
    ready:validation.valid,
    pages:intake?.source?.pageRange?.count||0,
    sizeMb:Math.round(((intake?.source?.fileSize||0)/1024/1024)*10)/10,
    bankId:intake?.target?.bankId||'UNASSIGNED',
    issues:validation.issues
  };
}
