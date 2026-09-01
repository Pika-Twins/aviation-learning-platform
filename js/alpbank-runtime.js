const clone=value=>value==null?value:(typeof structuredClone==='function'?structuredClone(value):JSON.parse(JSON.stringify(value)));
const clean=value=>String(value??'').trim();
const list=value=>Array.isArray(value)?value:[];
const object=value=>Boolean(value)&&typeof value==='object'&&!Array.isArray(value);
const datePattern=/^\d{4}-\d{2}-\d{2}$/;
const idPattern=/^[A-Za-z0-9][A-Za-z0-9._:-]*$/;

export function isAlpBankRuntimeBank(bank){return bank?.dataset?.installSource==='alpbank';}

export function normalizeAlpBankRuntimeBank(bank){
  const value=clone(bank)||{};value.dataset=value.dataset||{};value.dataset.installSource='alpbank';
  value.subjects=list(value.subjects);value.chapters=list(value.chapters);value.questions=list(value.questions).map(raw=>{
    const q=raw||{},content=object(q.content)?q.content:{};
    const locale=source=>({question:clean(source?.question),choices:list(source?.choices).map(choice=>String(choice??'').trim()),explanation:String(source?.explanation??'')});
    const ko=locale(content.ko),en=locale(content.en),answer=q?.answer?.correctChoice,choiceCount=(ko.choices.length||en.choices.length),scored=q.scored===true&&Number.isInteger(answer)&&answer>=0&&answer<choiceCount;
    return {...q,status:scored?'active':'draft',scored,content:{...content,en,ko},answer:{...(object(q.answer)?q.answer:{}),correctChoice:scored?answer:null},tags:[...new Set([...list(q.tags).map(clean).filter(Boolean),scored?'scored':'review'])],media:list(q.media).map(ref=>ref?.path&&!ref.assetId?{...ref,assetId:ref.path}:ref),source:{...(object(q.source)?q.source:{}),alpbankOriginalStatus:q.status||null,alpbankOriginalScored:q.scored===true}};
  });
  return value;
}

function validateLocale(q,label){
  const ko=q.content?.ko||{},en=q.content?.en||{},primary=clean(ko.question)?ko:en,choices=list(primary.choices),errors=[];
  if(!clean(primary.question))errors.push(`${label}: 문제 본문이 없습니다.`);
  if(choices.length<2||choices.length>6||choices.some(choice=>!clean(choice)))errors.push(`${label}: 보기는 2~6개의 비어 있지 않은 항목이어야 합니다.`);
  return {errors,choiceCount:choices.length};
}

export function validateAlpBankRuntimeBank(bank){
  const normalized=normalizeAlpBankRuntimeBank(bank),errors=[],warnings=[],subjects=list(normalized.subjects),chapters=list(normalized.chapters),questions=list(normalized.questions);
  if(normalized.schemaVersion!=='1.0.0')errors.push(`Bank Studio questions.json schemaVersion 1.0.0이 필요합니다: ${normalized.schemaVersion??'missing'}`);
  if(!clean(normalized.dataset?.id))errors.push('dataset.id가 필요합니다.');
  if(!object(normalized.dataset?.title)||(!clean(normalized.dataset.title.ko)&&!clean(normalized.dataset.title.en)))errors.push('dataset.title이 필요합니다.');
  if(normalized.dataset?.updatedAt&&!datePattern.test(clean(normalized.dataset.updatedAt)))warnings.push('dataset.updatedAt은 YYYY-MM-DD 형식을 권장합니다.');
  const subjectIds=new Set();for(const [i,subject] of subjects.entries()){if(!idPattern.test(clean(subject?.id)))errors.push(`subjects[${i}].id가 올바르지 않습니다.`);else if(subjectIds.has(subject.id))errors.push(`subjects[${i}].id가 중복됩니다.`);else subjectIds.add(subject.id);}
  const chapterMap=new Map();for(const [i,chapter] of chapters.entries()){const id=clean(chapter?.id),subjectId=clean(chapter?.subjectId);if(!idPattern.test(id))errors.push(`chapters[${i}].id가 올바르지 않습니다.`);else if(chapterMap.has(id))errors.push(`chapters[${i}].id가 중복됩니다.`);else chapterMap.set(id,chapter);if(!subjectIds.has(subjectId))errors.push(`chapters[${i}].subjectId를 찾을 수 없습니다.`);}
  const ids=new Set(),questionResults=[];
  for(const [i,q] of questions.entries()){
    const label=`questions[${i}] (${clean(q?.id)||'unknown'})`,local=[];
    if(!idPattern.test(clean(q?.id)))local.push(`${label}: id가 올바르지 않습니다.`);else if(ids.has(q.id))local.push(`${label}: id가 중복됩니다.`);else ids.add(q.id);
    if(!subjectIds.has(clean(q.subjectId)))local.push(`${label}: subjectId를 찾을 수 없습니다.`);
    const chapter=chapterMap.get(clean(q.chapterId));if(!chapter||clean(chapter.subjectId)!==clean(q.subjectId))local.push(`${label}: chapterId를 찾을 수 없습니다.`);
    const locale=validateLocale(q,label);local.push(...locale.errors);
    if(q.scored){if(!Number.isInteger(q.answer?.correctChoice)||q.answer.correctChoice<0||q.answer.correctChoice>=locale.choiceCount)local.push(`${label}: scored 문항의 정답이 보기 범위를 벗어났습니다.`);}else if(q.status!=='draft')local.push(`${label}: 미검수 문항은 draft 상태여야 합니다.`);
    for(const ref of list(q.media)){const path=clean(ref?.path);if(path&&(!path.startsWith('assets/')||path.includes('..')))local.push(`${label}: 안전하지 않은 media 경로입니다: ${path}`);}
    if(!clean(q.source?.reference))warnings.push(`${label}: source.reference가 없어 원본 파일/페이지 메타데이터를 사용합니다.`);
    questionResults.push({valid:local.length===0,question:q,errors:local,warnings:[],index:i});errors.push(...local);
  }
  const active=questionResults.filter(row=>row.valid&&row.question.status==='active').length,draft=questionResults.filter(row=>row.valid&&row.question.status==='draft').length;
  if(draft)warnings.push(`정답 미확정 ${draft}문항은 학습/시험에서 자동 제외됩니다.`);
  return {valid:errors.length===0,errors,warnings,questionResults,counts:{subjects:subjects.length,chapters:chapters.length,questions:questions.length,active,draft},bank:normalized};
}
