const clone=value=>JSON.parse(JSON.stringify(value));
const text=value=>String(value??'').trim();
const SEMVER=/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z.-]+))?$/;

export function parseDatasetVersion(value=''){
  const raw=text(value),match=raw.match(SEMVER);
  if(!match)return null;
  return {raw,major:Number(match[1]),minor:Number(match[2]),patch:Number(match[3]),prerelease:match[4]||''};
}

export function compareDatasetVersions(a,b){
  const left=parseDatasetVersion(a),right=parseDatasetVersion(b);
  if(!left||!right)throw new Error('Invalid semantic version.');
  for(const key of ['major','minor','patch'])if(left[key]!==right[key])return left[key]-right[key];
  if(left.prerelease===right.prerelease)return 0;
  if(!left.prerelease)return 1;
  if(!right.prerelease)return -1;
  return left.prerelease.localeCompare(right.prerelease);
}

export function validateNextDatasetVersion(nextVersion,{currentVersion='',history=[]}={}){
  const next=parseDatasetVersion(nextVersion);
  const errors=[];
  if(!next)errors.push('Dataset 버전은 1.2.3 형식이어야 합니다.');
  const used=new Set((Array.isArray(history)?history:[]).map(item=>text(item?.version||item?.publishedVersion)).filter(Boolean));
  if(next&&used.has(next.raw))errors.push('이미 사용된 Dataset 버전입니다.');
  if(next&&currentVersion&&parseDatasetVersion(currentVersion)&&compareDatasetVersions(next.raw,currentVersion)<=0)errors.push('새 버전은 현재 Dataset 버전보다 높아야 합니다.');
  return {valid:errors.length===0,errors,version:next};
}

export function summarizeSnapshot(snapshot={}){
  const bank=snapshot?.bank||{};
  return {
    id:text(snapshot.id),
    label:text(snapshot.label)||text(snapshot.id),
    createdAt:snapshot.createdAt||'',
    batchId:text(snapshot.batchId),
    datasetVersion:text(snapshot.datasetVersion||bank?.dataset?.version),
    questionCount:Array.isArray(bank.questions)?bank.questions.length:0,
    subjectCount:Array.isArray(bank.subjects)?bank.subjects.length:0,
    chapterCount:Array.isArray(bank.chapters)?bank.chapters.length:0,
    sizeBytes:new Blob([JSON.stringify(snapshot)]).size
  };
}

export function rollbackDataset({currentBank={},snapshot=null,history=[],actor='',note='',rolledBackAt=new Date().toISOString()}={}){
  if(!snapshot?.bank)throw new Error('복원 가능한 Snapshot이 아닙니다.');
  const restored=clone(snapshot.bank);
  restored.dataset={...(restored.dataset||{}),updatedAt:rolledBackAt,lastRollbackAt:rolledBackAt,lastRollbackSnapshotId:text(snapshot.id),lastRollbackBy:text(actor)};
  const event={type:'rollback',at:rolledBackAt,snapshotId:text(snapshot.id),fromVersion:text(currentBank?.dataset?.version),toVersion:text(restored?.dataset?.version),actor:text(actor),note:text(note)};
  return {bank:restored,history:[event,...(Array.isArray(history)?clone(history):[])].slice(0,50),event};
}
