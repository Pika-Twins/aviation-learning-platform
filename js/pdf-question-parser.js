const clean=value=>String(value??'').replace(/\r/g,'').trim();
const compact=value=>clean(value).replace(/[ \t]+/g,' ');
const pageMarker=/^(?:\[?\s*(?:page|페이지)\s+(\d+)\s*\]?|[-–—]{2,}\s*(?:page|페이지)\s+(\d+)\s*[-–—]{2,})$/i;
const questionMarker=/^(?:(?:q|question|문제)\s*)?(\d{1,4})\s*[:.)번-]\s*(.+)$/i;
const choiceMarker=/^(?:\(?([A-H])\)?\s*[.)-]\s*|([1-8])\s*[.)-]\s*|([①②③④⑤⑥⑦⑧])\s*)(.+)$/i;
const answerMarker=/^(?:correct\s+answer|answer|correct|정답|답)\s*[:.)-]\s*(.+)$/i;
const explanationMarker=/^(?:explanation|rationale|discussion|해설|설명)\s*[:.)-]\s*(.*)$/i;
const circled='①②③④⑤⑥⑦⑧';

export function detectQuestionTextLanguage(value){
  const text=String(value??'');
  const korean=(text.match(/[가-힣]/g)||[]).length,latin=(text.match(/[A-Za-z]/g)||[]).length;
  return korean>latin*0.18?'ko':'en';
}

function answerIndexFromToken(value,choices){
  const token=clean(value).match(/(?:^|\b)([A-H]|[1-8])(?:\b|$)/i)?.[1]||clean(value).match(/[①②③④⑤⑥⑦⑧]/)?.[0];
  if(!token)return null;
  const index=/^[A-H]$/i.test(token)?token.toUpperCase().charCodeAt(0)-65:/^[1-8]$/.test(token)?Number(token)-1:circled.indexOf(token);
  return index>=0&&index<choices.length?index:null;
}

function candidateBlocks(raw){
  const normalized=clean(raw);
  if(!normalized)return [];
  const allLines=normalized.split('\n');
  const blocks=[];
  let current=[];
  let currentPage=null;
  let blockPage=null;
  let sawExplicitQuestion=false;
  let previousBlank=true;
  const flush=()=>{const text=clean(current.join('\n'));if(text)blocks.push({text,page:blockPage});current=[];blockPage=currentPage;};
  for(const original of allLines){
    const line=original.trim();
    if(!line){previousBlank=true;current.push(original);continue;}
    const pageMatch=line.match(pageMarker);
    if(pageMatch){currentPage=Number(pageMatch[1]||pageMatch[2]);if(!current.length)blockPage=currentPage;continue;}
    const questionMatch=line.match(questionMarker);
    const explicitQuestion=/^(?:q|question|문제)\s*\d+/i.test(line);
    const numericBoundary=Boolean(questionMatch)&&(current.length===0||previousBlank||current.some(row=>answerMarker.test(row.trim())||explanationMarker.test(row.trim())));
    if(questionMatch&&(explicitQuestion||numericBoundary)){sawExplicitQuestion=true;if(current.length)flush();blockPage=currentPage;}
    current.push(original);previousBlank=false;
  }
  flush();
  if(sawExplicitQuestion)return blocks;
  return normalized.split(/\n\s*\n+/).map(text=>({text:clean(text),page:null})).filter(item=>item.text);
}

function parseBlock(block,index,{bankId='IMPORT',startNumber=1,idPrefix='PDF',sourceLanguage='auto'}={}){
  const rows=block.text.split('\n').map(line=>line.trim()).filter(Boolean);
  let sourceNumber=null,page=block.page;
  const questionParts=[],choices=[];
  let answerToken='';
  const explanationParts=[];
  let phase='question';
  for(const row of rows){
    const pageMatch=row.match(pageMarker);if(pageMatch){page=Number(pageMatch[1]||pageMatch[2]);continue;}
    const answerMatch=row.match(answerMarker);if(answerMatch){answerToken=answerMatch[1];phase='answer';continue;}
    const explanationMatch=row.match(explanationMarker);if(explanationMatch){phase='explanation';if(explanationMatch[1])explanationParts.push(explanationMatch[1]);continue;}
    const questionMatch=row.match(questionMarker);if(questionMatch&&questionParts.length===0&&choices.length===0){sourceNumber=Number(questionMatch[1]);questionParts.push(compact(questionMatch[2]));continue;}
    const choiceMatch=row.match(choiceMarker);if(choiceMatch){phase='choices';const rawLabel=choiceMatch[1]||choiceMatch[2]||choiceMatch[3];choices.push({label:String(rawLabel).toUpperCase(),text:compact(choiceMatch[4])});continue;}
    if(phase==='explanation'||phase==='answer')explanationParts.push(compact(row));
    else if(phase==='choices'&&choices.length)choices[choices.length-1].text=compact(`${choices[choices.length-1].text} ${row}`);
    else questionParts.push(compact(row));
  }
  const choiceTexts=choices.map(item=>item.text),answerIndex=answerIndexFromToken(answerToken,choiceTexts),question=compact(questionParts.join(' ')),explanation=compact(explanationParts.join(' '));
  const language=sourceLanguage==='ko'||sourceLanguage==='en'?sourceLanguage:detectQuestionTextLanguage(`${question}\n${choiceTexts.join('\n')}\n${explanation}`);
  const issues=[];
  if(!question)issues.push('question-missing');
  if(choiceTexts.length<3||choiceTexts.length>4)issues.push('choices-incomplete');
  if(answerIndex===null)issues.push('answer-unresolved');
  if(page===null)issues.push('page-unresolved');
  if(!explanation)issues.push('explanation-missing');
  const confidence=Math.max(0,100-(issues.length*17));
  const sequence=Number(startNumber)+index,suffix=String(sourceNumber??sequence).padStart(3,'0');
  const safeBank=(clean(bankId)||'IMPORT').replace(/[^A-Za-z0-9-]+/g,'-').replace(/^-|-$/g,'').toUpperCase();
  const safePrefix=(clean(idPrefix)||'PDF').replace(/[^A-Za-z0-9-]+/g,'-').replace(/^-|-$/g,'').toUpperCase();
  const localized=value=>language==='ko'?{en:'',ko:value}:{en:value,ko:''};
  return {
    id:`${safeBank}-${safePrefix}-${suffix}`,
    status:issues.length?'review':'draft',
    sourceNumber,
    question:localized(question),
    choices:choiceTexts.map(localized),
    answer:answerIndex,
    explanation:localized(explanation),
    source:{page,evidencePending:page===null},
    review:{required:issues.length>0,issues,confidence,sourceLanguage:language},
    raw:block.text
  };
}

export function parsePdfQuestionText(raw,options={}){return candidateBlocks(raw).map((block,index)=>parseBlock(block,index,options));}
export function summarizeParsedQuestions(questions=[]){return questions.reduce((summary,item)=>{summary.total+=1;if(item.review?.issues?.length)summary.review+=1;else summary.ready+=1;if(item.answer===null)summary.unresolvedAnswers+=1;if(item.source?.page===null)summary.unresolvedPages+=1;return summary;},{total:0,ready:0,review:0,unresolvedAnswers:0,unresolvedPages:0});}
export function createParsedDraftBatch(intake,questions=[],{createdAt=new Date().toISOString()}={}){if(!intake?.intakeId)throw new Error('PDF Intake가 필요합니다.');const summary=summarizeParsedQuestions(questions);return {schemaVersion:'1.0',batch:{id:`${intake.intakeId}-PARSED-DRAFT`,bankId:intake.target?.bankId||'UNASSIGNED',status:summary.review?'review':'draft',source:intake.source,extraction:{mode:'text-layer-assisted',ocrApplied:false,...summary},createdAt},questions:questions.map(item=>({...item,source:{...item.source,intakeId:intake.intakeId,evidencePending:item.source?.page===null}}))};}
