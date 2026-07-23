import { compareDatasets } from './publish-diff-engine.js';
import { validateResourceLinks } from './integrity-engine.js';

const clone=value=>JSON.parse(JSON.stringify(value));
const text=value=>String(value??'').trim();

export function buildPublicationTimeline(history=[],snapshots=[]){
  const snapshotByVersion=new Map((Array.isArray(snapshots)?snapshots:[]).filter(item=>item?.datasetVersion).map(item=>[text(item.datasetVersion),item]));
  const events=[];
  (Array.isArray(history)?history:[]).forEach(record=>{
    (Array.isArray(record?.publishHistory)?record.publishHistory:[]).forEach(event=>{
      const version=text(event.version||record.publishedVersion);
      events.push({id:`${text(record.id)}:${version}:${event.at||''}`,batchId:text(record.id),version,publisher:text(event.publisher),note:text(event.note),publishedAt:event.at||record.publishedAt||'',snapshot:snapshotByVersion.get(version)||null,releaseNotes:record.releaseNotes||null});
    });
  });
  return events.sort((a,b)=>String(b.publishedAt).localeCompare(String(a.publishedAt)));
}

export function comparePublicationVersions(timeline=[],fromVersion='',toVersion=''){
  const find=version=>(Array.isArray(timeline)?timeline:[]).find(item=>item.version===text(version));
  const from=find(fromVersion),to=find(toVersion);
  if(!from?.snapshot?.bank||!to?.snapshot?.bank)throw new Error('비교할 버전의 Snapshot이 없습니다.');
  return {from,to,diff:compareDatasets(from.snapshot.bank,to.snapshot.bank)};
}

export function planRollback({currentBank={},snapshot=null,mediaRegistry={},conceptDocuments=[]}={}){
  if(!snapshot?.bank)throw new Error('Rollback Snapshot이 필요합니다.');
  const target=clone(snapshot.bank);
  const diff=compareDatasets(currentBank,target);
  const integrity=validateResourceLinks({bank:target,mediaRegistry,conceptDocuments});
  const blockingIssues=integrity.issues.filter(issue=>!['orphan-question','orphan-media'].includes(issue.type));
  return {snapshotId:snapshot.id||'',targetVersion:text(snapshot.datasetVersion||target.dataset?.version),diff,integrity,blockingIssues,eligible:blockingIssues.length===0,targetBank:target};
}

export function applyRollbackPlan(plan,{operator='',note='',rolledBackAt=new Date().toISOString()}={}){
  if(!plan?.eligible||!plan?.targetBank)throw new Error('무결성 검사를 통과한 Rollback 계획만 적용할 수 있습니다.');
  const bank=clone(plan.targetBank);
  bank.dataset={...(bank.dataset||{}),updatedAt:rolledBackAt,lastRollbackAt:rolledBackAt,lastRollbackSnapshotId:plan.snapshotId,lastRollbackBy:text(operator)};
  const event={type:'rollback',at:rolledBackAt,operator:text(operator),note:text(note),snapshotId:plan.snapshotId,targetVersion:plan.targetVersion,diff:clone(plan.diff.summary)};
  return {bank,event};
}
