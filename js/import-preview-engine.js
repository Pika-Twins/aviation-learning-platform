const VALID_STATUSES = new Set(['active', 'draft', 'retired']);
const clone = value => JSON.parse(JSON.stringify(value));
const normalizedText = value => String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

export function questionFingerprint(question) {
  const ko = question?.content?.ko;
  const en = question?.content?.en;
  return [normalizedText(ko?.question), ...(Array.isArray(ko?.choices) ? ko.choices.map(normalizedText) : []), normalizedText(en?.question), ...(Array.isArray(en?.choices) ? en.choices.map(normalizedText) : [])].join('|');
}

export function validateImportQuestion(question, bank) {
  const errors = [], warnings = [];
  if (!question || typeof question !== 'object') return { errors: ['문제 객체가 아닙니다.'], warnings };
  if (!question.id || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(question.id)) errors.push('유효한 문제 ID가 필요합니다.');
  if (!bank.subjects.some(subject => subject.id === question.subjectId)) errors.push('등록되지 않은 과목입니다.');
  if (!bank.chapters.some(chapter => chapter.id === question.chapterId && chapter.subjectId === question.subjectId)) errors.push('과목에 맞는 챕터가 아닙니다.');
  if (!Number.isInteger(question.difficulty) || question.difficulty < 1 || question.difficulty > 5) errors.push('난이도는 1~5여야 합니다.');
  if (!VALID_STATUSES.has(question.status)) errors.push('상태는 active, draft, retired 중 하나여야 합니다.');
  if (![0,1,2,3].includes(question?.answer?.correctChoice)) errors.push('정답 인덱스는 0~3이어야 합니다.');
  for (const lang of ['ko','en']) {
    const content = question?.content?.[lang];
    if (!content?.question?.trim()) warnings.push(`${lang.toUpperCase()} 질문 누락`);
    if (!Array.isArray(content?.choices) || content.choices.length !== 4 || content.choices.some(choice => !String(choice ?? '').trim())) errors.push(`${lang.toUpperCase()} 보기 4개가 필요합니다.`);
    if (!content?.explanation?.trim()) warnings.push(`${lang.toUpperCase()} 해설 누락`);
  }
  return { errors, warnings };
}

export function stageImport(bank, incomingQuestions = []) {
  const existingById = new Map(bank.questions.map(question => [question.id, question]));
  const existingByFingerprint = new Map();
  bank.questions.forEach(question => { const fp = questionFingerprint(question); if (!existingByFingerprint.has(fp)) existingByFingerprint.set(fp, []); existingByFingerprint.get(fp).push(question.id); });
  const seenIncomingIds = new Set();
  return incomingQuestions.map((question,index) => classifyRow(bank, question, index, { existingById, existingByFingerprint, seenIncomingIds }));
}

function classifyRow(bank, question, index, context = {}) {
  const existingById = context.existingById || new Map(bank.questions.map(item => [item.id, item]));
  const existingByFingerprint = context.existingByFingerprint || new Map(bank.questions.map(item => [questionFingerprint(item), [item.id]]));
  const seenIncomingIds = context.seenIncomingIds || new Set();
  const validation = validateImportQuestion(question, bank);
  const duplicateIds = existingByFingerprint.get(questionFingerprint(question)) || [];
  const idConflict = existingById.has(question?.id) || seenIncomingIds.has(question?.id);
  if (question?.id) seenIncomingIds.add(question.id);
  let classification = 'new';
  if (validation.errors.length) classification = 'error';
  else if (idConflict || duplicateIds.length) classification = 'duplicate';
  else if (validation.warnings.length) classification = 'review';
  return { key: `${question?.id || 'row'}-${index}`, index, question: clone(question), classification, errors: validation.errors, warnings: validation.warnings, idConflict, duplicateIds, selected: classification === 'new' || classification === 'review' };
}

export function restageRows(bank, rows = []) { return stageImport(bank, rows.map(row => row.question)); }

export function updateStagedQuestion(bank, rows, key, patch) {
  const updated = rows.map(row => row.key === key ? { ...row, question: { ...clone(row.question), ...clone(patch), content: patch.content ? clone(patch.content) : clone(row.question.content) } } : clone(row));
  return restageRows(bank, updated);
}

export function generateTemporaryId(bank, rows = [], { prefix = 'ATPL-IMP' } = {}) {
  const used = new Set([...bank.questions.map(q => q.id), ...rows.map(row => row.question?.id).filter(Boolean)]);
  let n = 1;
  while (used.has(`${prefix}-${String(n).padStart(4,'0')}`)) n += 1;
  return `${prefix}-${String(n).padStart(4,'0')}`;
}

export function importSummary(rows = []) { return rows.reduce((s,row)=>{ s.total+=1; s[row.classification]=(s[row.classification]||0)+1; if(row.selected)s.selected+=1; return s; },{total:0,new:0,review:0,duplicate:0,error:0,selected:0}); }

export function mergeStagedQuestions(bank, rows, { status='draft', now=new Date().toISOString().slice(0,10) }={}) {
  const selected = rows.filter(row => row.selected && !row.errors.length && row.classification !== 'duplicate');
  const existingIds = new Set(bank.questions.map(question => question.id));
  const mergedQuestions = [...bank.questions]; let added = 0; const addedIds=[];
  selected.forEach(row => { const question=clone(row.question); if(!question.id||existingIds.has(question.id))return; question.status=VALID_STATUSES.has(status)?status:'draft'; question.revision={version:Math.max(1,Number(question.revision?.version)||1),updatedAt:now}; question.source={...(question.source||{}),importStatus:'reviewed-import'}; mergedQuestions.push(question); existingIds.add(question.id); added+=1; addedIds.push(question.id); });
  return { bank:{...clone(bank),dataset:{...(bank.dataset||{}),updatedAt:now},questions:mergedQuestions}, added, addedIds, skipped:selected.length-added };
}

export function createBankSnapshot(bank, createdAt=new Date().toISOString(), label='Import merge') { return { type:'alp-question-bank-snapshot',version:2,createdAt,label,bank:clone(bank) }; }
export function appendSnapshot(history=[], snapshot, limit=10) { return [clone(snapshot), ...history.map(clone)].slice(0,limit); }

export function createImportReport({ rows=[], mergeResult=null, createdAt=new Date().toISOString() }={}) {
  const summary=importSummary(rows);
  return { type:'alp-import-report',version:1,createdAt,summary,merge:mergeResult?{added:mergeResult.added,skipped:mergeResult.skipped,addedIds:mergeResult.addedIds||[]}:null,items:rows.map(row=>({id:row.question?.id||null,classification:row.classification,selected:Boolean(row.selected),errors:[...row.errors],warnings:[...row.warnings],duplicateIds:[...row.duplicateIds]})) };
}
