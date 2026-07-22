const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

export const IMPORT_CONTRACT_VERSION = '1.0.0';

export function normalizeImportPayload(payload) {
  if (Array.isArray(payload)) {
    return { contractVersion: IMPORT_CONTRACT_VERSION, source: {}, questions: payload };
  }
  if (!isObject(payload)) {
    return { contractVersion: IMPORT_CONTRACT_VERSION, source: {}, questions: [] };
  }
  const questions = Array.isArray(payload.questions)
    ? payload.questions
    : Array.isArray(payload.items)
      ? payload.items
      : payload.question
        ? [payload.question]
        : [];
  return {
    contractVersion: String(payload.contractVersion || payload.schemaVersion || IMPORT_CONTRACT_VERSION),
    source: isObject(payload.source) ? payload.source : {},
    questions,
    metadata: isObject(payload.metadata) ? payload.metadata : {}
  };
}

export function validateImportContract(payload) {
  const normalized = normalizeImportPayload(payload);
  const errors = [];
  const warnings = [];
  if (!normalized.questions.length) errors.push('가져올 문제가 없습니다.');
  if (!/^\d+\.\d+\.\d+$/.test(normalized.contractVersion)) warnings.push('계약 버전은 semver 형식을 권장합니다.');
  const ids = new Set();
  normalized.questions.forEach((question, index) => {
    const label = question?.id || `row-${index + 1}`;
    if (!isObject(question)) {
      errors.push(`${label}: 문제 객체가 아닙니다.`);
      return;
    }
    if (!question.id) errors.push(`${label}: 문제 ID가 없습니다.`);
    else if (ids.has(question.id)) errors.push(`${label}: 입력 파일 내부에 중복 ID가 있습니다.`);
    else ids.add(question.id);
    if (!question.subjectId) errors.push(`${label}: subjectId가 없습니다.`);
    if (!question.chapterId) errors.push(`${label}: chapterId가 없습니다.`);
    const ko = question.content?.ko;
    const en = question.content?.en;
    if (!ko?.question && !en?.question) errors.push(`${label}: 한국어 또는 영어 질문이 필요합니다.`);
    if (!Array.isArray(ko?.choices) && !Array.isArray(en?.choices)) errors.push(`${label}: 보기 배열이 필요합니다.`);
    if (!Number.isInteger(question.answer?.correctChoice)) errors.push(`${label}: correctChoice 정수가 필요합니다.`);
    if (!question.learningObjective) warnings.push(`${label}: learningObjective가 없습니다.`);
    if (!question.source?.reference) warnings.push(`${label}: source.reference가 없습니다.`);
  });
  return { normalized, errors, warnings, valid: errors.length === 0 };
}

export function createImportContractReport(payload, stagedRows = []) {
  const contract = validateImportContract(payload);
  const classifications = stagedRows.reduce((summary, row) => {
    const key = row.classification || 'unknown';
    summary[key] = (summary[key] || 0) + 1;
    return summary;
  }, {});
  return {
    type: 'alp-import-contract-report',
    version: 1,
    generatedAt: new Date().toISOString(),
    contractVersion: contract.normalized.contractVersion,
    source: contract.normalized.source,
    counts: { questions: contract.normalized.questions.length, ...classifications },
    valid: contract.valid,
    errors: contract.errors,
    warnings: contract.warnings
  };
}
