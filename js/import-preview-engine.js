const VALID_STATUSES = new Set(['active', 'draft', 'retired']);
const clone = value => JSON.parse(JSON.stringify(value));
const normalizedText = value => String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

function questionFingerprint(question) {
  const ko = question?.content?.ko;
  const en = question?.content?.en;
  return [normalizedText(ko?.question),...(Array.isArray(ko?.choices) ? ko.choices.map(normalizedText) : []),normalizedText(en?.question),...(Array.isArray(en?.choices) ? en.choices.map(normalizedText) : [])].filter(Boolean).join('|');
}

function languageState(content) {
  const question = String(content?.question ?? '').trim();
  const explanation = String(content?.explanation ?? '').trim();
  const choices = Array.isArray(content?.choices) ? content.choices : [];
  const completeChoices = choices.length >= 3 && choices.length <= 4 && choices.every(choice => String(choice ?? '').trim());
  const empty = !question && !explanation && choices.length === 0;
  return { question, explanation, choices, completeChoices, empty, complete: Boolean(question && explanation && completeChoices) };
}

export function validateImportQuestion(question, bank) {
  const errors = [];
  const warnings = [];
  if (!question || typeof question !== 'object') return { errors: ['문제 객체가 아닙니다.'], warnings };
  if (!question.id || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(question.id)) errors.push('유효한 문제 ID가 필요합니다.');
  if (!bank.subjects.some(subject => subject.id === question.subjectId)) errors.push('등록되지 않은 과목입니다.');
  if (!bank.chapters.some(chapter => chapter.id === question.chapterId && chapter.subjectId === question.subjectId)) errors.push('과목에 맞는 챕터가 아닙니다.');
  if (!Number.isInteger(question.difficulty) || question.difficulty < 1 || question.difficulty > 5) errors.push('난이도는 1~5여야 합니다.');
  if (!VALID_STATUSES.has(question.status)) errors.push('상태는 active, draft, retired 중 하나여야 합니다.');
  const states = {ko: languageState(question?.content?.ko),en: languageState(question?.content?.en)};
  const completeLanguages = Object.entries(states).filter(([, state]) => state.complete);
  if (!completeLanguages.length) errors.push('한국어 또는 영어 중 한 언어는 질문·해설·보기 3~4개가 완전해야 합니다.');
  for (const [lang, state] of Object.entries(states)) {
    if (state.empty) {warnings.push(`${lang.toUpperCase()} 번역 누락`);continue;}
    if (!state.question) warnings.push(`${lang.toUpperCase()} 질문 누락`);
    if (!state.completeChoices) warnings.push(`${lang.toUpperCase()} 보기 3~4개 점검 필요`);
    if (!state.explanation) warnings.push(`${lang.toUpperCase()} 해설 누락`);
  }
  const sourceChoiceCount = completeLanguages[0]?.[1]?.choices.length || 0;
  if (!Number.isInteger(question?.answer?.correctChoice) || question.answer.correctChoice < 0 || question.answer.correctChoice >= sourceChoiceCount) errors.push('정답 인덱스가 보기 범위를 벗어났습니다.');
  if (states.ko.complete && states.en.complete && states.ko.choices.length !== states.en.choices.length) errors.push('한국어와 영어 보기 개수가 다릅니다.');
  return { errors, warnings };
}

export function stageImport(bank, incomingQuestions = []) {
  const existingById = new Map(bank.questions.map(question => [question.id, question]));
  const existingByFingerprint = new Map();
  bank.questions.forEach(question => {const fingerprint = questionFingerprint(question);if (!fingerprint) return;if (!existingByFingerprint.has(fingerprint)) existingByFingerprint.set(fingerprint, []);existingByFingerprint.get(fingerprint).push(question.id);});
  const seenIncomingIds = new Set();
  return incomingQuestions.map((question, index) => {
    const validation = validateImportQuestion(question, bank);
    const fingerprint = questionFingerprint(question);
    const duplicateIds = fingerprint ? (existingByFingerprint.get(fingerprint) || []) : [];
    const idConflict = existingById.has(question?.id) || seenIncomingIds.has(question?.id);
    if (question?.id) seenIncomingIds.add(question.id);
    let classification = 'new';
    if (validation.errors.length) classification = 'error';
    else if (idConflict || duplicateIds.length) classification = 'duplicate';
    else if (validation.warnings.length) classification = 'review';
    return {key: `${question?.id || 'row'}-${index}`,index,question: clone(question),classification,errors: validation.errors,warnings: validation.warnings,idConflict,duplicateIds,selected: classification === 'new' || classification === 'review'};
  });
}

export function restageRows(bank, rows = []) {return stageImport(bank, rows.map(row => row.question));}

export function updateStagedQuestion(bank, rows = [], key, question) {
  const incoming=rows.map(row=>row.key===key?question:row.question);
  const staged=stageImport(bank,incoming);
  return staged.map((row,index)=>({...row,key:rows[index]?.key||row.key,selected:rows[index]?.key===key?row.selected:rows[index]?.selected??row.selected}));
}

export function generateTemporaryId(bank={},rows=[],prefix='ATPL-IMP-'){
  const used=new Set([...(bank.questions||[]).map(q=>q.id),...rows.map(row=>row.question?.id)].filter(Boolean));
  let index=1;let id='';
  do{id=`${prefix}${String(index).padStart(4,'0')}`;index+=1;}while(used.has(id));
  return id;
}

export function importSummary(rows = []) {return rows.reduce((summary, row) => {summary.total += 1;summary[row.classification] = (summary[row.classification] || 0) + 1;if (row.selected) summary.selected += 1;return summary;}, { total: 0, new: 0, review: 0, duplicate: 0, error: 0, selected: 0 });}

export function mergeStagedQuestions(bank, rows, { status = 'draft', now = new Date().toISOString().slice(0, 10), batchId = '' } = {}) {
  const selected = rows.filter(row => row.selected && !row.errors.length && row.classification !== 'duplicate');
  const existingIds = new Set(bank.questions.map(question => question.id));
  const mergedQuestions = [...bank.questions];
  const addedIds = [];
  selected.forEach(row => {const question = clone(row.question);if (!question.id || existingIds.has(question.id)) return;question.status = VALID_STATUSES.has(status) ? status : 'draft';question.revision = { version: Math.max(1, Number(question.revision?.version) || 1), updatedAt: now };question.source = { ...(question.source || {}), importStatus: 'reviewed-import', ...(batchId ? { importBatchId: batchId } : {}) };mergedQuestions.push(question);existingIds.add(question.id);addedIds.push(question.id);});
  return {bank: {...clone(bank),dataset: { ...(bank.dataset || {}), updatedAt: now },questions: mergedQuestions},added: addedIds.length,addedIds,skipped: selected.length - addedIds.length};
}

export function createBankSnapshot(bank, createdAt = new Date().toISOString(), label='') {return {type: 'alp-question-bank-snapshot',version: 1,createdAt,label:label||createdAt,bank: clone(bank)};}

export function appendSnapshot(history=[],snapshot,limit=10){return [snapshot,...history].slice(0,Math.max(1,limit));}

export function createImportReport({rows=[],mergeResult={},generatedAt=new Date().toISOString()}={}){
  return {type:'alp-import-report',generatedAt,summary:importSummary(rows),merge:{added:Number(mergeResult.added||0),skipped:Number(mergeResult.skipped||0),addedIds:[...(mergeResult.addedIds||[])]},rows:rows.map(row=>({key:row.key,id:row.question?.id||'',classification:row.classification,errors:[...(row.errors||[])],warnings:[...(row.warnings||[])]}))};
}