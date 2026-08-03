const clean=value=>String(value??'').replace(/\r/g,'').trim();
const lines=value=>clean(value).split('\n').map(line=>line.trim()).filter(Boolean);

export function buildPdfIntakeSession({fileName='',fileSize=0,pageStart=1,pageEnd=1,title='',publisher='',edition=''}={}){
  const start=Math.max(1,Number(pageStart)||1);
  const end=Math.max(start,Number(pageEnd)||start);
  return {
    id:`PDF-${Date.now()}`,
    source:{fileName:clean(fileName),fileSize:Number(fileSize)||0,title:clean(title),publisher:clean(publisher),edition:clean(edition),pageStart:start,pageEnd:end},
    status:'draft',createdAt:new Date().toISOString(),drafts:[]
  };
}

export function parseQuestionBlocks(raw,{prefix='IMPORT',startNumber=1}={}){
  const blocks=clean(raw).split(/\n\s*\n+/).map(clean).filter(Boolean);
  return blocks.map((block,index)=>{
    const row=lines(block);
    const questionLine=row.find(line=>/^Q(?:uestion)?\s*[:.)-]/i.test(line))||row[0]||'';
    const answerLine=row.find(line=>/^(?:Answer|Correct)\s*[:.)-]/i.test(line))||'';
    const explanationLine=row.find(line=>/^(?:Explanation|Rationale)\s*[:.)-]/i.test(line))||'';
    const choiceLines=row.filter(line=>/^[A-D][.)]\s+/.test(line));
    const choices=choiceLines.map(line=>line.replace(/^[A-D][.)]\s+/,''));
    const answerToken=(answerLine.match(/\b([A-D])\b/i)||[])[1]?.toUpperCase()||'';
    const answerIndex=answerToken?answerToken.charCodeAt(0)-65:null;
    const id=`${clean(prefix)||'IMPORT'}-${String(Number(startNumber)+index).padStart(3,'0')}`;
    const question=questionLine.replace(/^Q(?:uestion)?\s*[:.)-]\s*/i,'').trim();
    const explanation=explanationLine.replace(/^(?:Explanation|Rationale)\s*[:.)-]\s*/i,'').trim();
    const issues=[];
    if(!question)issues.push('question-missing');
    if(choices.length<2)issues.push('choices-incomplete');
    if(answerIndex===null||answerIndex<0||answerIndex>=choices.length)issues.push('answer-unresolved');
    return {id,status:issues.length?'review':'draft',question:{en:question,ko:''},choices:choices.map(text=>({en:text,ko:''})),answerIndex,explanation:{en:explanation,ko:''},source:{page:null},issues,raw:block};
  });
}

export function buildGoldenDraft(session,drafts){
  return {
    dataset:{id:session.id,title:session.source.title||session.source.fileName,source:session.source,status:'draft',createdAt:session.createdAt},
    questions:drafts.map(item=>({...item,source:{...item.source,fileName:session.source.fileName,pageRange:[session.source.pageStart,session.source.pageEnd]}}))
  };
}

export function summarizeDrafts(drafts=[]){
  return drafts.reduce((acc,item)=>{acc.total+=1;acc[item.issues?.length?'review':'ready']+=1;return acc;},{total:0,ready:0,review:0});
}
