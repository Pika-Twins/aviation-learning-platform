import {QUESTION_PROFILES,validateCanonicalQuestion} from './question-bank-schema.js';

const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

export const IMPORT_CONTRACT_VERSION = '1.0.0';

export function normalizeImportPayload(payload) {
  if (Array.isArray(payload)) return { contractVersion: IMPORT_CONTRACT_VERSION, source: {}, questions: payload };
  if (!isObject(payload)) return { contractVersion: IMPORT_CONTRACT_VERSION, source: {}, questions: [] };
  const questions = Array.isArray(payload.questions) ? payload.questions : Array.isArray(payload.items) ? payload.items : payload.question ? [payload.question] : [];
  return {contractVersion:String(payload.contractVersion || payload.schemaVersion || IMPORT_CONTRACT_VERSION),source:isObject(payload.source) ? payload.source : {},questions,metadata:isObject(payload.metadata) ? payload.metadata : {}};
}

export function validateImportContract(payload) {
  const normalized = normalizeImportPayload(payload);const errors=[];const warnings=[];
  if (!normalized.questions.length) errors.push('가져올 문제가 없습니다.');
  if (!/^\d+\.\d+\.\d+$/.test(normalized.contractVersion)) warnings.push('계약 버전은 semver 형식을 권장합니다.');
  const ids = new Set();
  normalized.questions.forEach((question,index)=>{
    const label=question?.id||`row-${index+1}`;
    const result=validateCanonicalQuestion(question,{profile:QUESTION_PROFILES.IMPORT,label});errors.push(...result.errors);warnings.push(...result.warnings);
    if(result.question.id){if(ids.has(result.question.id))errors.push(`${label}: 입력 파일 내부에 중복 ID가 있습니다.`);else ids.add(result.question.id)}
  });
  return { normalized, errors, warnings, valid: errors.length === 0 };
}

export function createImportContractReport(payload, stagedRows = []) {
  const contract = validateImportContract(payload);
  const classifications = stagedRows.reduce((summary, row) => {const key = row.classification || 'unknown';summary[key] = (summary[key] || 0) + 1;return summary;}, {});
  return {type:'alp-import-contract-report',version:1,generatedAt:new Date().toISOString(),contractVersion:contract.normalized.contractVersion,source:contract.normalized.source,counts:{questions:contract.normalized.questions.length,...classifications},valid:contract.valid,errors:contract.errors,warnings:contract.warnings};
}
