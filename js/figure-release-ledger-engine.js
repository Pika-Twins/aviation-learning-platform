import {fingerprintValue} from './figure-accessibility-package-engine.js';
import {FIGURE_RELEASE_BUNDLE_SCHEMA_VERSION,FIGURE_RELEASE_BUNDLE_TYPE,normalizeSha256,safeReleasePath} from './figure-release-bundle-engine.js';

const clean=value=>String(value??'').replace(/\s+/g,' ').trim();
const clone=value=>JSON.parse(JSON.stringify(value??{}));
const list=value=>Array.isArray(value)?value:[];

export const FIGURE_RELEASE_LEDGER_SCHEMA_VERSION='1.0';
export const FIGURE_RELEASE_LEDGER_TYPE='alp-figure-release-deployment-ledger';
export const FIGURE_RELEASE_LEDGER_EVENT_LIMIT=1000;
export const FIGURE_RELEASE_ENVIRONMENTS=['development','staging','production'];
export const FIGURE_RELEASE_EVENT_TYPES=['bundle-registered','deployment-approved','approval-revoked','deployment-succeeded','deployment-failed','rollback-requested','rollback-succeeded','rollback-failed'];

function canonicalManifest(manifest={}){const next=clone(manifest);delete next.bundleFingerprint;return next;}
function manifestFingerprint(manifest={}){return fingerprintValue(canonicalManifest(manifest));}
function eventFingerprint(event={}){const next=clone(event);delete next.eventFingerprint;return fingerprintValue(next);}
function ledgerCore(ledger={}){return {schemaVersion:ledger.schemaVersion,type:ledger.type,ledgerId:ledger.ledgerId,events:list(ledger.events).map(event=>event.eventFingerprint)};}
function eventId(type,at,sequence,seed={}){return `figure-ledger-${String(at).replace(/[-:.TZ]/g,'').slice(0,14)}-${String(sequence).padStart(4,'0')}-${fingerprintValue({type,at,sequence,...seed}).slice(-8)}`;}
function requireActor(value){const actor=clean(value);if(!actor)throw new Error('운영자 또는 승인자 식별자가 필요합니다.');return actor;}
function requireEnvironment(value){const environment=clean(value).toLowerCase();if(!FIGURE_RELEASE_ENVIRONMENTS.includes(environment))throw new Error('지원하지 않는 배포 환경입니다.');return environment;}
function eventById(ledger={},id=''){return list(ledger.events).find(event=>event.id===clean(id))||null;}
function eventsForBundle(ledger={},bundleId='',environment=''){return list(ledger.events).filter(event=>event.bundleId===clean(bundleId)&&(!environment||event.environment===environment));}
function registrationFor(ledger={},manifest={}){return list(ledger.events).find(event=>event.type==='bundle-registered'&&event.bundleId===clean(manifest.bundleId)&&event.bundleFingerprint===clean(manifest.bundleFingerprint))||null;}
function revokedApprovalIds(ledger={}){return new Set(list(ledger.events).filter(event=>event.type==='approval-revoked').map(event=>event.approvalEventId));}
function consumedApprovalIds(ledger={}){return new Set(list(ledger.events).filter(event=>event.type==='deployment-succeeded').map(event=>event.approvalEventId));}
function completedRollbackRequests(ledger={}){return new Set(list(ledger.events).filter(event=>['rollback-succeeded','rollback-failed'].includes(event.type)).map(event=>event.rollbackRequestEventId));}
function rolledBackDeploymentIds(ledger={}){return new Set(list(ledger.events).filter(event=>event.type==='rollback-succeeded').map(event=>event.deploymentEventId));}

export function validateFigureReleaseBundleManifest(manifest={}){
  const errors=[],warnings=[],assets=list(manifest.assets);
  if(manifest.type!==FIGURE_RELEASE_BUNDLE_TYPE)errors.push('지원하지 않는 Figure Release Bundle 유형입니다.');
  if(clean(manifest.schemaVersion)!==FIGURE_RELEASE_BUNDLE_SCHEMA_VERSION)errors.push('지원하지 않는 Figure Release Bundle 스키마입니다.');
  if(!clean(manifest.bundleId))errors.push('Bundle ID가 없습니다.');
  if(!clean(manifest.bundleFingerprint))errors.push('Bundle fingerprint가 없습니다.');
  else if(clean(manifest.bundleFingerprint)!==manifestFingerprint(manifest))errors.push('Bundle fingerprint가 manifest 내용과 일치하지 않습니다.');
  if(!assets.length)errors.push('Bundle에 Figure 자산이 없습니다.');
  if(Number(manifest.summary?.assetCount)!==assets.length)errors.push('Bundle 자산 수가 manifest summary와 일치하지 않습니다.');
  const ids=new Set(),paths=new Set();let totalBytes=0;
  for(const asset of assets){
    const id=clean(asset.id),path=safeReleasePath(asset.path),checksum=normalizeSha256(asset.binary?.checksum),bytes=Math.max(0,Number(asset.binary?.bytes)||0);
    if(!id)errors.push('Asset ID가 없는 Bundle 항목이 있습니다.');else if(ids.has(id))errors.push(`중복 Asset ID: ${id}`);else ids.add(id);
    if(!path)errors.push(`Delivery 경로가 유효하지 않습니다: ${id||'unknown'}`);else if(paths.has(path))errors.push(`중복 Delivery 경로: ${path}`);else paths.add(path);
    if(!checksum)errors.push(`PNG SHA-256이 유효하지 않습니다: ${id||'unknown'}`);
    if(bytes<=0)errors.push(`PNG 용량이 유효하지 않습니다: ${id||'unknown'}`);totalBytes+=bytes;
  }
  if(Number(manifest.summary?.totalBytes)!==totalBytes)errors.push('Bundle 이미지 용량이 manifest summary와 일치하지 않습니다.');
  if(!clean(manifest.releaseVersion))warnings.push('Release 버전이 비어 있습니다.');
  if(!clean(manifest.releaser))warnings.push('Bundle 생성 담당자가 비어 있습니다.');
  return {valid:errors.length===0,errors,warnings,summary:{bundleId:clean(manifest.bundleId),bundleFingerprint:clean(manifest.bundleFingerprint),releaseVersion:clean(manifest.releaseVersion),generatedAt:manifest.generatedAt||null,releaser:clean(manifest.releaser),assetCount:assets.length,totalBytes,registryFingerprint:clean(manifest.registry?.fingerprint)}};
}

export function createFigureReleaseLedger(options={}){
  const createdAt=options.createdAt||new Date().toISOString();
  return {schemaVersion:FIGURE_RELEASE_LEDGER_SCHEMA_VERSION,type:FIGURE_RELEASE_LEDGER_TYPE,ledgerId:clean(options.ledgerId)||'alp-figure-release-deployments',createdAt,updatedAt:createdAt,events:[]};
}

export function validateFigureReleaseLedger(ledger={}){
  const errors=[],warnings=[],events=list(ledger.events),ids=new Set();
  if(ledger.type!==FIGURE_RELEASE_LEDGER_TYPE)errors.push('지원하지 않는 Ledger 유형입니다.');
  if(clean(ledger.schemaVersion)!==FIGURE_RELEASE_LEDGER_SCHEMA_VERSION)errors.push('지원하지 않는 Ledger 스키마입니다.');
  if(!clean(ledger.ledgerId))errors.push('Ledger ID가 없습니다.');
  if(events.length>FIGURE_RELEASE_LEDGER_EVENT_LIMIT)errors.push(`Ledger 이벤트가 ${FIGURE_RELEASE_LEDGER_EVENT_LIMIT}개를 초과합니다.`);
  let previous=null;
  events.forEach((event,index)=>{
    const sequence=index+1;
    if(!clean(event.id))errors.push(`이벤트 ${sequence}의 ID가 없습니다.`);else if(ids.has(event.id))errors.push(`중복 이벤트 ID: ${event.id}`);else ids.add(event.id);
    if(Number(event.sequence)!==sequence)errors.push(`이벤트 순서가 일치하지 않습니다: ${event.id||sequence}`);
    if(!FIGURE_RELEASE_EVENT_TYPES.includes(event.type))errors.push(`지원하지 않는 이벤트 유형: ${event.type||'unknown'}`);
    if((event.previousEventFingerprint??null)!==previous)errors.push(`이전 이벤트 fingerprint가 일치하지 않습니다: ${event.id||sequence}`);
    const calculated=eventFingerprint(event);if(clean(event.eventFingerprint)!==calculated)errors.push(`이벤트 fingerprint가 일치하지 않습니다: ${event.id||sequence}`);
    previous=clean(event.eventFingerprint)||null;
  });
  if(events.length&&ledger.updatedAt!==events.at(-1).at)warnings.push('Ledger updatedAt이 마지막 이벤트 시각과 다릅니다.');
  return {valid:errors.length===0,errors,warnings,eventCount:events.length,headFingerprint:previous,ledgerFingerprint:fingerprintValue(ledgerCore(ledger))};
}

function assertLedger(ledger={}){const validation=validateFigureReleaseLedger(ledger);if(!validation.valid)throw new Error(validation.errors[0]);return validation;}
function appendEvent(ledger={},type='',fields={},options={}){
  assertLedger(ledger);if(list(ledger.events).length>=FIGURE_RELEASE_LEDGER_EVENT_LIMIT)throw new Error('Ledger 이벤트 제한에 도달했습니다.');
  const next=clone(ledger),at=options.at||new Date().toISOString(),sequence=list(next.events).length+1,previousEventFingerprint=next.events.at(-1)?.eventFingerprint||null;
  const seed={type,at,sequence,bundleId:fields.bundleId||'',environment:fields.environment||'',actor:fields.actor||''},id=eventId(type,at,sequence,seed);
  const event={id,sequence,type,at,previousEventFingerprint,...clone(fields)};event.eventFingerprint=eventFingerprint(event);
  next.events.push(event);next.updatedAt=at;return {ledger:next,event};
}

export function registerFigureReleaseBundle(ledger={},manifest={},options={}){
  assertLedger(ledger);const validation=validateFigureReleaseBundleManifest(manifest);if(!validation.valid)throw new Error(validation.errors[0]);
  const actor=requireActor(options.actor||manifest.releaser),sameId=list(ledger.events).filter(event=>event.type==='bundle-registered'&&event.bundleId===manifest.bundleId);
  if(sameId.some(event=>event.bundleFingerprint!==manifest.bundleFingerprint))throw new Error('같은 Bundle ID에 다른 fingerprint가 이미 등록되어 있습니다.');
  if(sameId.some(event=>event.bundleFingerprint===manifest.bundleFingerprint))throw new Error('같은 Figure Release Bundle이 이미 등록되어 있습니다.');
  return appendEvent(ledger,'bundle-registered',{actor,note:clean(options.note||manifest.note),bundleId:manifest.bundleId,bundleFingerprint:manifest.bundleFingerprint,releaseVersion:clean(manifest.releaseVersion),bundleGeneratedAt:manifest.generatedAt||null,assetCount:validation.summary.assetCount,totalBytes:validation.summary.totalBytes,registryFingerprint:validation.summary.registryFingerprint},options);
}

export function currentFigureReleaseEnvironmentState(ledger={},environment=''){
  assertLedger(ledger);const env=requireEnvironment(environment),rolledBack=rolledBackDeploymentIds(ledger),deployments=list(ledger.events).filter(event=>event.type==='deployment-succeeded'&&event.environment===env&&!rolledBack.has(event.id));
  const active=deployments.at(-1)||null,pendingRollback=list(ledger.events).filter(event=>event.type==='rollback-requested'&&event.environment===env&&!completedRollbackRequests(ledger).has(event.id)).at(-1)||null;
  return {environment:env,activeDeployment:active,pendingRollback};
}

export function findActiveFigureReleaseApproval(ledger={},bundleId='',bundleFingerprint='',environment=''){
  assertLedger(ledger);const env=requireEnvironment(environment),revoked=revokedApprovalIds(ledger),consumed=consumedApprovalIds(ledger);
  return eventsForBundle(ledger,bundleId,env).filter(event=>event.type==='deployment-approved'&&event.bundleFingerprint===clean(bundleFingerprint)&&!revoked.has(event.id)&&!consumed.has(event.id)).at(-1)||null;
}

export function approveFigureReleaseDeployment(ledger={},manifest={},options={}){
  assertLedger(ledger);const manifestValidation=validateFigureReleaseBundleManifest(manifest);if(!manifestValidation.valid)throw new Error(manifestValidation.errors[0]);
  const environment=requireEnvironment(options.environment),actor=requireActor(options.actor),registration=registrationFor(ledger,manifest);if(!registration)throw new Error('Ledger에 동일한 Bundle ID와 fingerprint를 먼저 등록해야 합니다.');
  const state=currentFigureReleaseEnvironmentState(ledger,environment);if(state.activeDeployment?.bundleFingerprint===manifest.bundleFingerprint)throw new Error('같은 Bundle이 해당 환경에 이미 배포되어 있습니다.');
  const active=findActiveFigureReleaseApproval(ledger,manifest.bundleId,manifest.bundleFingerprint,environment);if(active)throw new Error('같은 Bundle과 환경에 사용 가능한 승인이 이미 있습니다.');
  return appendEvent(ledger,'deployment-approved',{actor,note:clean(options.note),environment,bundleId:manifest.bundleId,bundleFingerprint:manifest.bundleFingerprint,releaseVersion:clean(manifest.releaseVersion),registrationEventId:registration.id,approvalScope:'single-success'},options);
}

export function revokeFigureReleaseApproval(ledger={},approvalEventId='',options={}){
  assertLedger(ledger);const approval=eventById(ledger,approvalEventId);if(!approval||approval.type!=='deployment-approved')throw new Error('취소할 배포 승인을 찾을 수 없습니다.');
  if(revokedApprovalIds(ledger).has(approval.id))throw new Error('이미 취소된 배포 승인입니다.');
  if(consumedApprovalIds(ledger).has(approval.id))throw new Error('이미 성공 배포에 사용된 승인은 취소할 수 없습니다.');
  return appendEvent(ledger,'approval-revoked',{actor:requireActor(options.actor),note:clean(options.note),environment:approval.environment,bundleId:approval.bundleId,bundleFingerprint:approval.bundleFingerprint,releaseVersion:approval.releaseVersion,approvalEventId:approval.id},options);
}

export function recordFigureReleaseDeployment(ledger={},manifest={},options={}){
  assertLedger(ledger);const validation=validateFigureReleaseBundleManifest(manifest);if(!validation.valid)throw new Error(validation.errors[0]);
  const environment=requireEnvironment(options.environment),actor=requireActor(options.actor),status=clean(options.status).toLowerCase();if(!['succeeded','failed'].includes(status))throw new Error('배포 결과는 succeeded 또는 failed여야 합니다.');
  const registration=registrationFor(ledger,manifest);if(!registration)throw new Error('등록되지 않았거나 fingerprint가 다른 Bundle입니다.');
  const approval=options.approvalEventId?eventById(ledger,options.approvalEventId):findActiveFigureReleaseApproval(ledger,manifest.bundleId,manifest.bundleFingerprint,environment);
  if(!approval||approval.type!=='deployment-approved'||approval.environment!==environment||approval.bundleFingerprint!==manifest.bundleFingerprint)throw new Error('해당 Bundle과 환경에 유효한 배포 승인이 없습니다.');
  if(revokedApprovalIds(ledger).has(approval.id))throw new Error('취소된 배포 승인입니다.');
  if(status==='succeeded'&&consumedApprovalIds(ledger).has(approval.id))throw new Error('이미 성공 배포에 사용된 승인입니다.');
  const state=currentFigureReleaseEnvironmentState(ledger,environment);if(status==='succeeded'&&state.activeDeployment?.bundleFingerprint===manifest.bundleFingerprint)throw new Error('같은 Bundle이 해당 환경에 이미 활성화되어 있습니다.');
  const type=status==='succeeded'?'deployment-succeeded':'deployment-failed';
  return appendEvent(ledger,type,{actor,note:clean(options.note),environment,target:clean(options.target),bundleId:manifest.bundleId,bundleFingerprint:manifest.bundleFingerprint,releaseVersion:clean(manifest.releaseVersion),registrationEventId:registration.id,approvalEventId:approval.id,previousDeploymentEventId:state.activeDeployment?.id||null,evidence:{commitSha:clean(options.commitSha),workflowRun:clean(options.workflowRun),deploymentUrl:clean(options.deploymentUrl),externalReceipt:clean(options.externalReceipt)}},options);
}

export function requestFigureReleaseRollback(ledger={},deploymentEventId='',options={}){
  assertLedger(ledger);const deployment=eventById(ledger,deploymentEventId);if(!deployment||deployment.type!=='deployment-succeeded')throw new Error('Rollback 대상 성공 배포를 찾을 수 없습니다.');
  const state=currentFigureReleaseEnvironmentState(ledger,deployment.environment);if(state.activeDeployment?.id!==deployment.id)throw new Error('현재 환경의 활성 배포만 Rollback할 수 있습니다.');
  if(state.pendingRollback)throw new Error('해당 환경에 처리 중인 Rollback 요청이 있습니다.');
  return appendEvent(ledger,'rollback-requested',{actor:requireActor(options.actor),note:clean(options.note),environment:deployment.environment,bundleId:deployment.bundleId,bundleFingerprint:deployment.bundleFingerprint,releaseVersion:deployment.releaseVersion,deploymentEventId:deployment.id,restoreDeploymentEventId:deployment.previousDeploymentEventId||null},options);
}

export function recordFigureReleaseRollback(ledger={},rollbackRequestEventId='',options={}){
  assertLedger(ledger);const request=eventById(ledger,rollbackRequestEventId);if(!request||request.type!=='rollback-requested')throw new Error('Rollback 요청을 찾을 수 없습니다.');
  if(completedRollbackRequests(ledger).has(request.id))throw new Error('이미 결과가 기록된 Rollback 요청입니다.');
  const status=clean(options.status).toLowerCase();if(!['succeeded','failed'].includes(status))throw new Error('Rollback 결과는 succeeded 또는 failed여야 합니다.');
  const type=status==='succeeded'?'rollback-succeeded':'rollback-failed';
  return appendEvent(ledger,type,{actor:requireActor(options.actor),note:clean(options.note),environment:request.environment,bundleId:request.bundleId,bundleFingerprint:request.bundleFingerprint,releaseVersion:request.releaseVersion,deploymentEventId:request.deploymentEventId,rollbackRequestEventId:request.id,restoreDeploymentEventId:request.restoreDeploymentEventId||null,evidence:{commitSha:clean(options.commitSha),workflowRun:clean(options.workflowRun),deploymentUrl:clean(options.deploymentUrl),externalReceipt:clean(options.externalReceipt)}},options);
}

export function summarizeFigureReleaseLedger(ledger={}){
  const validation=validateFigureReleaseLedger(ledger),events=list(ledger.events),environments={};
  for(const environment of FIGURE_RELEASE_ENVIRONMENTS){try{environments[environment]=currentFigureReleaseEnvironmentState(ledger,environment);}catch{environments[environment]={environment,activeDeployment:null,pendingRollback:null};}}
  return {valid:validation.valid,eventCount:events.length,bundles:events.filter(event=>event.type==='bundle-registered').length,approvals:events.filter(event=>event.type==='deployment-approved').length,successfulDeployments:events.filter(event=>event.type==='deployment-succeeded').length,failedDeployments:events.filter(event=>event.type==='deployment-failed').length,successfulRollbacks:events.filter(event=>event.type==='rollback-succeeded').length,pendingRollbacks:Object.values(environments).filter(state=>state.pendingRollback).length,activeEnvironments:Object.values(environments).filter(state=>state.activeDeployment).length,headFingerprint:validation.headFingerprint,ledgerFingerprint:validation.ledgerFingerprint,environments};
}

export function buildFigureReleaseLedgerReceipt(ledger={},eventId=''){
  const validation=validateFigureReleaseLedger(ledger);if(!validation.valid)throw new Error(validation.errors[0]);const event=eventById(ledger,eventId);if(!event)throw new Error('Receipt 대상 이벤트를 찾을 수 없습니다.');
  return {schemaVersion:FIGURE_RELEASE_LEDGER_SCHEMA_VERSION,type:'alp-figure-release-ledger-receipt',generatedAt:new Date().toISOString(),ledgerId:ledger.ledgerId,ledgerFingerprint:validation.ledgerFingerprint,headFingerprint:validation.headFingerprint,event:clone(event),eventIndex:event.sequence,eventFingerprint:event.eventFingerprint,previousEventFingerprint:event.previousEventFingerprint};
}
