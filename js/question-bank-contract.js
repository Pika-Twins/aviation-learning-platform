import {QUESTION_BANK_SCHEMA_VERSION,validateQuestionBank,estimateSerializedBytes} from './question-bank-schema.js';
import {isAlpBankRuntimeBank,validateAlpBankRuntimeBank} from './alpbank-runtime.js';

export const QUESTION_BANK_CONTRACT_ID='alp-question-bank-v1';
export const QUESTION_BANK_CONTRACT_STATUS='frozen';
export const QUESTION_BANK_TESTED_SCALE=Object.freeze([1000,5000,10000]);
export const QUESTION_BANK_BACKUP_LIMIT_BYTES=25*1024*1024;
export const QUESTION_BANK_CONTRACT=Object.freeze({
  id:QUESTION_BANK_CONTRACT_ID,
  schemaVersion:QUESTION_BANK_SCHEMA_VERSION,
  status:QUESTION_BANK_CONTRACT_STATUS,
  testedQuestionCounts:QUESTION_BANK_TESTED_SCALE,
  backupLimitBytes:QUESTION_BANK_BACKUP_LIMIT_BYTES,
  compatibility:'exact-version-only'
});

const clean=value=>String(value??'').trim();
const datePattern=/^\d{4}-\d{2}-\d{2}$/;
const idPattern=/^[A-Za-z0-9][A-Za-z0-9._:-]*$/;
const object=value=>Boolean(value)&&typeof value==='object'&&!Array.isArray(value);

function parseVersion(value){
  const match=/^(\d+)\.(\d+)\.(\d+)$/.exec(clean(value));
  return match?{major:Number(match[1]),minor:Number(match[2]),patch:Number(match[3]),raw:match[0]}:null;
}

function localizedNameErrors(value,label){
  const errors=[];
  if(!object(value))return [`${label}: localized name object is required`];
  if(!clean(value.en))errors.push(`${label}.en is required`);
  if(!clean(value.ko))errors.push(`${label}.ko is required`);
  return errors;
}

export function assessQuestionBankCompatibility(value){
  if(isAlpBankRuntimeBank(value))return {supported:true,exact:false,version:clean(value?.schemaVersion)||null,reason:'alpbank-runtime-profile',message:'Bank Studio .alpbank 1.1 runtime profile'};
  const version=clean(value?.schemaVersion);
  const parsed=parseVersion(version);
  const expected=parseVersion(QUESTION_BANK_SCHEMA_VERSION);
  if(!parsed)return {supported:false,exact:false,version:version||null,reason:'missing-or-invalid-version',message:`schemaVersion ${QUESTION_BANK_SCHEMA_VERSION} is required`};
  if(version===QUESTION_BANK_SCHEMA_VERSION)return {supported:true,exact:true,version,reason:'exact-match',message:'Exact frozen v1 contract match'};
  if(parsed.major!==expected.major)return {supported:false,exact:false,version,reason:'major-version-mismatch',message:`Unsupported major schema version ${parsed.major}`};
  if(parsed.minor>expected.minor||(parsed.minor===expected.minor&&parsed.patch>expected.patch))return {supported:false,exact:false,version,reason:'future-version',message:`Future schema ${version} requires an explicit ALP adapter`};
  return {supported:false,exact:false,version,reason:'legacy-version',message:`Legacy schema ${version} requires an explicit ALP migration`};
}

export function validateFrozenQuestionBank(value){
  if(isAlpBankRuntimeBank(value)){
    const runtime=validateAlpBankRuntimeBank(value),compatibility=assessQuestionBankCompatibility(value);
    return {...runtime,compatibility,bytes:estimateSerializedBytes(runtime.bank),contract:{...QUESTION_BANK_CONTRACT,compatibility:'alpbank-runtime-profile'}};
  }
  const compatibility=assessQuestionBankCompatibility(value);
  const base=validateQuestionBank(value);
  const errors=[...base.errors];
  const warnings=[...base.warnings];
  if(!compatibility.supported&&!errors.some(error=>error.startsWith('Unsupported schemaVersion')))errors.unshift(compatibility.message);
  const bank=object(value)?value:{};
  const dataset=object(bank.dataset)?bank.dataset:{};
  if(!clean(dataset.id))errors.push('dataset.id is required');
  errors.push(...localizedNameErrors(dataset.title,'dataset.title'));
  if(!datePattern.test(clean(dataset.updatedAt)))errors.push('dataset.updatedAt must use YYYY-MM-DD');
  const subjects=Array.isArray(bank.subjects)?bank.subjects:[];
  const chapters=Array.isArray(bank.chapters)?bank.chapters:[];
  subjects.forEach((subject,index)=>{
    if(!idPattern.test(clean(subject?.id)))errors.push(`subjects[${index}].id is invalid`);
    errors.push(...localizedNameErrors(subject?.name,`subjects[${index}].name`));
  });
  chapters.forEach((chapter,index)=>{
    if(!idPattern.test(clean(chapter?.id)))errors.push(`chapters[${index}].id is invalid`);
    if(!clean(chapter?.subjectId))errors.push(`chapters[${index}].subjectId is required`);
    errors.push(...localizedNameErrors(chapter?.name,`chapters[${index}].name`));
  });
  const questions=Array.isArray(bank.questions)?bank.questions:[];
  questions.forEach((question,index)=>{
    const label=`questions[${index}] (${clean(question?.id)||'unknown'})`;
    if(!idPattern.test(clean(question?.id)))errors.push(`${label}: id does not match the frozen v1 pattern`);
    if(!clean(question?.bank))errors.push(`${label}: bank is required`);
    if(!clean(question?.authority))errors.push(`${label}: authority is required`);
    if(!Array.isArray(question?.tags))errors.push(`${label}: tags must be an array`);
    if(!clean(question?.source?.reference))errors.push(`${label}: source.reference is required`);
    if(!Number.isInteger(question?.revision?.version)||question.revision.version<1)errors.push(`${label}: revision.version must be an integer >= 1`);
    if(!datePattern.test(clean(question?.revision?.updatedAt)))errors.push(`${label}: revision.updatedAt must use YYYY-MM-DD`);
  });
  return {...base,valid:errors.length===0,errors,warnings,compatibility,bytes:estimateSerializedBytes(bank),contract:QUESTION_BANK_CONTRACT};
}

export function assertFrozenQuestionBank(value){
  const result=validateFrozenQuestionBank(value);
  if(!result.valid){const error=new Error(result.errors[0]||'Invalid frozen v1 question bank');error.validation=result;throw error;}
  return result;
}

export function buildQuestionBankContractSummary(value){
  const validation=validateFrozenQuestionBank(value);
  return {
    contractId:QUESTION_BANK_CONTRACT_ID,
    schemaVersion:clean(value?.schemaVersion)||null,
    supported:validation.compatibility.supported,
    valid:validation.valid,
    bytes:validation.bytes,
    questions:Array.isArray(value?.questions)?value.questions.length:0,
    active:validation.counts?.active||0,
    errors:validation.errors.length,
    warnings:validation.warnings.length
  };
}
