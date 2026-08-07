import {QUESTION_BANK_SCHEMA_VERSION} from './question-bank-schema.js';
import {validateFrozenQuestionBank} from './question-bank-contract.js';

export const GLEIM_ATP_EXPECTED_TOTAL=1006;
export const GLEIM_ATP_UNITS=Object.freeze([
  {unit:5,title:'Aerodynamics and Airplanes',titleKo:'공기역학 및 항공기',expectedQuestions:276},
  {unit:6,title:'Airspace and Airports',titleKo:'공역 및 공항',expectedQuestions:104},
  {unit:7,title:'Air Traffic Control',titleKo:'항공교통관제',expectedQuestions:86},
  {unit:8,title:'IFR Navigation Equipment, Holding, and Approaches',titleKo:'IFR 항법 장비, 홀딩 및 접근',expectedQuestions:149},
  {unit:15,title:'Aviation Weather',titleKo:'항공 기상',expectedQuestions:151},
  {unit:16,title:'Weather Reports and Forecasts',titleKo:'기상 보고 및 예보',expectedQuestions:86},
  {unit:17,title:'Wind Shear',titleKo:'윈드시어',expectedQuestions:54},
  {unit:18,title:'Aeromedical Factors and Aeronautical Decision Making (ADM)',titleKo:'항공의학 요소 및 항공 의사결정(ADM)',expectedQuestions:100}
]);

const UNIT_BY_NUMBER=new Map(GLEIM_ATP_UNITS.map(item=>[item.unit,item]));
const UNIT_WORDS=Object.freeze({FIVE:5,SIX:6,SEVEN:7,EIGHT:8,FIFTEEN:15,SIXTEEN:16,SEVENTEEN:17,EIGHTEEN:18});
const clean=value=>String(value??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,'').replace(/\u00ad/g,'').replace(/[ \t]+/g,' ').trim();
const clone=value=>JSON.parse(JSON.stringify(value));
const pad=value=>String(value).padStart(3,'0');
const slug=value=>clean(value).toUpperCase().replace(/[^A-Z0-9]+/g,'-').replace(/^-+|-+$/g,'')||'GENERAL';
const today=()=>new Date().toISOString().slice(0,10);
const pageMarker=/^---\s*Page\s+(\d+)\s*---$/i;
const sectionMarker=/^(\d{1,2})\.(\d{1,2})\s+(.+)$/;
const questionMarker=/^(\d{1,3})\.\s+(.+)$/;
const choiceMarker=/^([A-D])\s*[.)—–-]\s*(.*)$/i;
const correctMarker=/^Answer\s*\(([A-D])\)\s+is\s+correct\.\s*(.*)$/i;
const discussionMarker=/^DISCUSSION\s*:\s*(.*)$/i;

function unitSpec(unit){const spec=UNIT_BY_NUMBER.get(Number(unit));if(!spec)throw new Error(`지원하지 않는 Gleim Study Unit입니다: ${unit}`);return spec;}
function isNoise(line,unit){
  if(!line)return true;
  if(/^Copyright ©/i.test(line)||/^Duplication prohibited/i.test(line)||/^Reward for information/i.test(line)||/^Contact copyright@gleim\.com/i.test(line))return true;
  if(/^\d{1,4}$/.test(line))return true;
  if(new RegExp(`^SU\\s+${unit}\\s*:`, 'i').test(line))return true;
  if(/^Figure\s+\d+[A-Z]?\./i.test(line))return true;
  return false;
}
function answerIndex(letter){return letter.toUpperCase().charCodeAt(0)-65;}
function extractReference(tail){
  const value=clean(tail);
  if(!value)return '';
  const matches=[...value.matchAll(/\(([^()]+)\)/g)];
  return matches.length?clean(matches[matches.length-1][1]):value.replace(/^[-–—:]+/,'').trim();
}
function append(list,value){const text=clean(value);if(text)list.push(text);}
function sectionFor(unit,code,title){return {code,chapterId:`GLEIM-SU${unit}-${code.replace('.','-')}`,title:clean(title)||`Study Unit ${unit}`};}

export function detectGleimStudyUnit(text,{fileName=''}={}){
  const body=String(text??'');
  const word=body.match(/STUDY\s+UNIT\s+(FIVE|SIX|SEVEN|EIGHT|FIFTEEN|SIXTEEN|SEVENTEEN|EIGHTEEN)\b/i)?.[1]?.toUpperCase();
  if(word&&UNIT_WORDS[word])return UNIT_WORDS[word];
  const numeric=Number(body.match(/STUDY\s+UNIT\s+(\d{1,2})\b/i)?.[1]);
  if(UNIT_BY_NUMBER.has(numeric))return numeric;
  const fileNumber=Number(String(fileName).match(/(?:^|\D)(5|6|7|8|15|16|17|18)(?:\D|$)/)?.[1]);
  return UNIT_BY_NUMBER.has(fileNumber)?fileNumber:null;
}

function finalizeQuestion(current,questions,unit){
  if(!current)return;
  const question=clean(current.questionParts.join(' '));
  const choices=current.choices.map(item=>clean(item.text));
  const explanation=clean(current.explanationParts.join(' '));
  const issues=[];
  if(!question)issues.push('question-missing');
  if(choices.length<3||choices.length>4||choices.some(value=>!value))issues.push('choices-incomplete');
  if(!Number.isInteger(current.correctChoice)||current.correctChoice<0||current.correctChoice>=choices.length)issues.push('answer-unresolved');
  if(!explanation)issues.push('explanation-missing');
  if(!Number.isInteger(current.page))issues.push('page-unresolved');
  questions.push({
    unit,
    number:current.number,
    page:current.page,
    section:clone(current.section),
    question,
    choices,
    correctChoice:current.correctChoice,
    explanation,
    reference:clean(current.reference),
    issues
  });
}

export function parseGleimStudyUnitText(raw,{unit:fileUnit=null,fileName=''}={}){
  const detected=fileUnit||detectGleimStudyUnit(raw,{fileName});
  const spec=unitSpec(detected);
  const lines=String(raw??'').replace(/\r/g,'').split('\n');
  const questions=[];
  let page=null,inQuestions=false,currentSection=sectionFor(spec.unit,`${spec.unit}.0`,spec.title),current=null;
  for(const original of lines){
    const line=clean(original);
    const pageMatch=line.match(pageMarker);if(pageMatch){page=Number(pageMatch[1]);continue;}
    if(/^QUESTIONS$/i.test(line)){inQuestions=true;continue;}
    if(!inQuestions)continue;
    const sectionMatch=line.match(sectionMarker);
    if(sectionMatch&&Number(sectionMatch[1])===spec.unit){
      if(current&&Number.isInteger(current.correctChoice)){finalizeQuestion(current,questions,spec.unit);current=null;}
      currentSection=sectionFor(spec.unit,`${sectionMatch[1]}.${sectionMatch[2]}`,sectionMatch[3]);
      continue;
    }
    if(isNoise(line,spec.unit))continue;
    const questionMatch=line.match(questionMarker);
    const candidateNumber=questionMatch?Number(questionMatch[1]):null;
    const expectedNext=current?current.number+1:(questions.at(-1)?.number??0)+1;
    if(questionMatch&&(candidateNumber===1&&questions.length===0&&!current||candidateNumber===expectedNext)){
      if(current)finalizeQuestion(current,questions,spec.unit);
      current={number:candidateNumber,page,section:clone(currentSection),questionParts:[questionMatch[2]],choices:[],correctChoice:null,reference:'',explanationParts:[],phase:'question'};
      continue;
    }
    if(!current)continue;
    const correct=line.match(correctMarker);
    if(correct){current.correctChoice=answerIndex(correct[1]);current.reference=extractReference(correct[2]);current.phase='explanation';continue;}
    const discussion=line.match(discussionMarker);
    if(discussion){current.phase='explanation';append(current.explanationParts,discussion[1]);continue;}
    const choice=line.match(choiceMarker);
    if(choice&&current.phase!=='explanation'){
      current.phase='choices';current.choices.push({label:choice[1].toUpperCase(),text:choice[2]});continue;
    }
    if(current.phase==='explanation')append(current.explanationParts,line);
    else if(current.phase==='choices'&&current.choices.length)current.choices[current.choices.length-1].text=clean(`${current.choices[current.choices.length-1].text} ${line}`);
    else append(current.questionParts,line);
  }
  finalizeQuestion(current,questions,spec.unit);
  const numbers=questions.map(item=>item.number),duplicates=numbers.filter((value,index)=>numbers.indexOf(value)!==index),missing=[];
  for(let number=1;number<=spec.expectedQuestions;number+=1)if(!numbers.includes(number))missing.push(number);
  const issueQuestions=questions.filter(item=>item.issues.length);
  return {
    unit:spec.unit,
    title:spec.title,
    expectedQuestions:spec.expectedQuestions,
    questions,
    summary:{parsed:questions.length,expected:spec.expectedQuestions,missing,duplicates:[...new Set(duplicates)],issueQuestions:issueQuestions.map(item=>({number:item.number,issues:item.issues}))},
    valid:questions.length===spec.expectedQuestions&&!missing.length&&!duplicates.length&&!issueQuestions.length
  };
}

export function buildGleimQuestionBank(parsed,{sourceFile='',checksum='',updatedAt=today()}={}){
  const spec=unitSpec(parsed?.unit);
  const subjectId=`GLEIM-SU${spec.unit}`;
  const sectionMap=new Map();
  for(const row of parsed.questions||[]){const section=row.section||sectionFor(spec.unit,`${spec.unit}.0`,spec.title);sectionMap.set(section.chapterId,section);}
  if(!sectionMap.size){const fallback=sectionFor(spec.unit,`${spec.unit}.0`,spec.title);sectionMap.set(fallback.chapterId,fallback);}
  const datasetId=`GLEIM-ATP-2020-SU${spec.unit}`;
  const questions=(parsed.questions||[]).map(row=>{
    const chapterId=row.section?.chapterId||[...sectionMap.keys()][0];
    const questionEn=clean(row.question),choicesEn=row.choices.map(clean),explanationEn=clean(row.explanation);
    return {
      id:`GLEIM-ATP-SU${spec.unit}-Q${pad(row.number)}`,
      bank:datasetId,
      authority:'GLEIM-2020',
      subjectId,
      chapterId,
      learningObjective:`GLEIM.ATP.SU${spec.unit}.${pad(row.number)}`,
      difficulty:3,
      type:'single-choice',
      status:'active',
      content:{
        en:{question:questionEn,choices:choicesEn,explanation:explanationEn},
        ko:{question:questionEn,choices:choicesEn,explanation:explanationEn}
      },
      answer:{correctChoice:row.correctChoice},
      tags:['gleim-atp-2020',`su-${spec.unit}`,slug(row.section?.code||`${spec.unit}.0`).toLowerCase(),'translation-pending'],
      source:{
        type:'user-pdf',
        reference:row.reference||`Gleim ATP 2020 SU ${spec.unit}, Question ${row.number}`,
        publisher:'Gleim Publications',
        edition:'ATP 2020',
        unit:`SU ${spec.unit}: ${spec.title}`,
        fileName:sourceFile,
        page:row.page,
        originalQuestionNumber:String(row.number),
        translation:'source-copy-pending'
      },
      review:{required:true,status:'translation-pending',reasons:['Korean translation pending; Korean fields currently mirror the English source text']},
      revision:{version:1,updatedAt}
    };
  });
  const bank={
    schemaVersion:QUESTION_BANK_SCHEMA_VERSION,
    dataset:{
      id:datasetId,
      title:{en:`Gleim ATP 2020 · SU ${spec.unit}: ${spec.title}`,ko:`Gleim ATP 2020 · SU ${spec.unit}: ${spec.titleKo}`},
      updatedAt,
      status:'local',
      source:{type:'user-pdf',fileName:sourceFile,checksum,publisher:'Gleim Publications',edition:'ATP 2020',unit:spec.unit}
    },
    subjects:[{id:subjectId,name:{en:spec.title,ko:spec.titleKo},order:spec.unit}],
    chapters:[...sectionMap.values()].map((section,index)=>({id:section.chapterId,subjectId,name:{en:section.title,ko:section.title},order:(index+1)*10})),
    questions
  };
  const validation=validateFrozenQuestionBank(bank);
  return {bank,validation,expectedQuestions:spec.expectedQuestions,parsedQuestions:questions.length,valid:validation.valid&&questions.length===spec.expectedQuestions};
}

export function validateGleimBatch(results=[]){
  const rows=Array.isArray(results)?results:[];
  const byUnit=new Map();const duplicateUnits=[];
  for(const row of rows){const unit=Number(row?.unit);if(byUnit.has(unit))duplicateUnits.push(unit);else byUnit.set(unit,row);}
  const units=GLEIM_ATP_UNITS.map(spec=>{
    const row=byUnit.get(spec.unit),count=row?.questions?.length??row?.bank?.questions?.length??0,parseValid=row?.valid===true||row?.validation?.valid===true;
    return {unit:spec.unit,title:spec.title,expected:spec.expectedQuestions,actual:count,present:Boolean(row),valid:Boolean(row)&&count===spec.expectedQuestions&&parseValid};
  });
  const total=units.reduce((sum,row)=>sum+row.actual,0),missingUnits=units.filter(row=>!row.present).map(row=>row.unit),countMismatches=units.filter(row=>row.present&&row.actual!==row.expected).map(row=>({unit:row.unit,expected:row.expected,actual:row.actual}));
  return {valid:!missingUnits.length&&!duplicateUnits.length&&!countMismatches.length&&units.every(row=>row.valid)&&total===GLEIM_ATP_EXPECTED_TOTAL,total,expectedTotal:GLEIM_ATP_EXPECTED_TOTAL,missingUnits,duplicateUnits:[...new Set(duplicateUnits)],countMismatches,units};
}
