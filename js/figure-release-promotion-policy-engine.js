import {fingerprintValue} from './figure-accessibility-package-engine.js';
import {FIGURE_RELEASE_LEDGER_EVENT_LIMIT,currentFigureReleaseEnvironmentState,findActiveFigureReleaseApproval,recordFigureReleaseDeployment,validateFigureReleaseBundleManifest,validateFigureReleaseLedger} from './figure-release-ledger-engine.js';

const clean=value=>String(value??'').replace(/\s+/g,' ').trim();
const clone=value=>JSON.parse(JSON.stringify(value??{}));
const list=value=>Array.isArray(value)?value:[];

export const FIGURE_RELEASE_PROMOTION_POLICY_VERSION='1.0';
export const FIGURE_RELEASE_PROMOTION_PATH={development:null,staging:'development',production:'staging'};
export const FIGURE_RELEASE_CI_REQUIRED_ENVIRONMENTS=['staging','production'];

function unique(values=[]){return [...new Set(values.map(clean).filter(Boolean))];}
function normalizeEnvironment(value=''){const environment=clean(value).toLowerCase();if(!(environment in FIGURE_RELEASE_PROMOTION_PATH))throw new Error('지원하지 않는 승격 환경입니다.');return environment;}
function eventById(ledger={},id=''){return list(ledger.events).find(event=>event.id===clean(id))||null;}
function registrationFor(ledger={},manifest={}){return list(ledger.events).find(event=>event.type==='bundle-registered'&&event.bundleId===clean(manifest.bundleId)&&event.bundleFingerprint===clean(manifest.bundleFingerprint))||null;}
function canonicalEvent(event={}){const next=clone(event);delete next.eventFingerprint;return next;}
function eventFingerprint(event={}){return fingerprintValue(canonicalEvent(event));}
function appendApprovalEvent(ledger={},fields={},options={}){
  const validation=validateFigureReleaseLedger(ledger);if(!validation.valid)throw new Error(validation.errors[0]);if(list(ledger.events).length>=FIGURE_RELEASE_LEDGER_EVENT_LIMIT)throw new Error('Ledger 이벤트 제한에 도달했습니다.');
  const next=clone(ledger),at=options.at||new Date().toISOString(),sequence=list(next.events).length+1,previousEventFingerprint=next.events.at(-1)?.eventFingerprint||null;
  const id=`figure-promotion-${at.replace(/[-:.TZ]/g,'').slice(0,14)}-${String(sequence).padStart(4,'0')}-${fingerprintValue({at,sequence,bundleId:fields.bundleId,environment:fields.environment,actor:fields.actor}).slice(-8)}`;
  const event={id,sequence,type:'deployment-approved',at,previousEventFingerprint,...clone(fields)};event.eventFingerprint=eventFingerprint(event);next.events.push(event);next.updatedAt=at;return {ledger:next,event};
}
function normalizeCiEvidence(options={}){
  const conclusion=clean(options.ciConclusion||options.conclusion).toLowerCase(),commitSha=clean(options.commitSha).toLowerCase(),workflowRun=clean(options.workflowRun),verifiedBy=clean(options.ciVerifiedBy||options.verifiedBy),verifiedAt=clean(options.ciVerifiedAt||options.verifiedAt),provider=clean(options.ciProvider||options.provider)||'github-actions';
  return {provider,conclusion,commitSha,workflowRun,verifiedBy,verifiedAt};
}
function validateCiEvidence(environment,options={}){
  const evidence=normalizeCiEvidence(options),required=FIGURE_RELEASE_CI_REQUIRED_ENVIRONMENTS.includes(environment),blockers=[],warnings=[];
  if(required){
    if(evidence.conclusion!=='success')blockers.push('ci-conclusion-not-success');
    if(!/^[a-f0-9]{40}$/.test(evidence.commitSha))blockers.push('ci-commit-sha-invalid');
    if(!evidence.workflowRun)blockers.push('ci-workflow-run-missing');
    if(!evidence.verifiedBy)blockers.push('ci-verifier-missing');
    if(!evidence.verifiedAt||Number.isNaN(Date.parse(evidence.verifiedAt)))blockers.push('ci-verified-at-invalid');
  }else {
    if(evidence.conclusion&&evidence.conclusion!=='success')warnings.push('development-ci-not-success');
    if(evidence.commitSha&&!/^[a-f0-9]{40}$/.test(evidence.commitSha))warnings.push('development-ci-commit-sha-invalid');
  }
  return {required,ready:blockers.length===0,evidence,blockers,warnings};
}
function promotionApprovalForDeployment(ledger={},deployment={}){const approval=eventById(ledger,deployment?.approvalEventId);return approval?.type==='deployment-approved'?approval:null;}
function blockerMessage(code=''){
  return {
    'bundle-not-registered':'동일한 Bundle ID와 fingerprint를 Ledger에 먼저 등록해야 합니다.',
    'target-environment-rollback-pending':'대상 환경에 처리 중인 Rollback 요청이 있습니다.',
    'bundle-already-active':'같은 Bundle이 대상 환경에 이미 활성화되어 있습니다.',
    'prerequisite-deployment-missing':'선행 환경에 성공 배포된 동일 Bundle이 없습니다.',
    'prerequisite-fingerprint-mismatch':'선행 환경의 활성 Bundle fingerprint가 현재 Bundle과 다릅니다.',
    'prerequisite-policy-approval-missing':'선행 환경 배포가 승격 정책 승인으로 수행되지 않았습니다.',
    'ci-conclusion-not-success':'CI 결론이 success가 아닙니다.',
    'ci-commit-sha-invalid':'CI Commit SHA는 40자리 Git SHA여야 합니다.',
    'ci-workflow-run-missing':'CI Workflow Run 증빙이 필요합니다.',
    'ci-verifier-missing':'CI 검증자 식별자가 필요합니다.',
    'ci-verified-at-invalid':'CI 검증 시각이 필요합니다.',
    'production-approver-not-independent':'Production 승인자는 Bundle 생성자 및 Staging 배포자와 달라야 합니다.',
    'approval-already-active':'같은 Bundle과 환경에 사용 가능한 승인이 이미 있습니다.',
    'promotion-approval-missing':'승격 정책을 통과한 유효한 배포 승인이 없습니다.',
    'approval-policy-version-mismatch':'승인 이벤트의 승격 정책 버전이 일치하지 않습니다.',
    'approval-ci-evidence-mismatch':'배포 결과의 CI 증빙이 승인 당시 증빙과 일치하지 않습니다.',
    'approval-prerequisite-changed':'승인 후 선행 환경의 활성 배포가 변경되었습니다.'
  }[code]||code;
}

export function evaluateFigureReleasePromotionGate(ledger={},manifest={},options={}){
  const ledgerValidation=validateFigureReleaseLedger(ledger),manifestValidation=validateFigureReleaseBundleManifest(manifest),blockers=[],warnings=[];
  if(!ledgerValidation.valid)blockers.push(...ledgerValidation.errors.map(error=>`ledger:${error}`));
  if(!manifestValidation.valid)blockers.push(...manifestValidation.errors.map(error=>`manifest:${error}`));
  let environment='development';try{environment=normalizeEnvironment(options.environment);}catch(error){blockers.push(`environment:${error.message}`);}
  const actor=clean(options.actor),registration=registrationFor(ledger,manifest),prerequisiteEnvironment=FIGURE_RELEASE_PROMOTION_PATH[environment],targetState=ledgerValidation.valid?currentFigureReleaseEnvironmentState(ledger,environment):{activeDeployment:null,pendingRollback:null};
  if(!registration)blockers.push('bundle-not-registered');
  if(targetState.pendingRollback)blockers.push('target-environment-rollback-pending');
  if(targetState.activeDeployment?.bundleFingerprint===clean(manifest.bundleFingerprint))blockers.push('bundle-already-active');
  let prerequisiteDeployment=null,prerequisiteApproval=null,fingerprintMatch=true,prerequisitePolicyReady=true;
  if(prerequisiteEnvironment&&ledgerValidation.valid){
    const prerequisiteState=currentFigureReleaseEnvironmentState(ledger,prerequisiteEnvironment);prerequisiteDeployment=prerequisiteState.activeDeployment;
    if(!prerequisiteDeployment)blockers.push('prerequisite-deployment-missing');
    else {
      fingerprintMatch=prerequisiteDeployment.bundleFingerprint===clean(manifest.bundleFingerprint);if(!fingerprintMatch)blockers.push('prerequisite-fingerprint-mismatch');
      prerequisiteApproval=promotionApprovalForDeployment(ledger,prerequisiteDeployment);prerequisitePolicyReady=Boolean(prerequisiteApproval?.promotionGate?.eligible&&prerequisiteApproval?.promotionGate?.policyVersion===FIGURE_RELEASE_PROMOTION_POLICY_VERSION);
      if(!prerequisitePolicyReady)blockers.push('prerequisite-policy-approval-missing');
    }
  }
  const ci=validateCiEvidence(environment,options);blockers.push(...ci.blockers);warnings.push(...ci.warnings);
  let independentApproval=true;
  if(environment==='production'){
    const disallowed=new Set([clean(manifest.releaser).toLowerCase(),clean(prerequisiteDeployment?.actor).toLowerCase()].filter(Boolean));independentApproval=Boolean(actor)&&!disallowed.has(actor.toLowerCase());if(!independentApproval)blockers.push('production-approver-not-independent');
  }
  if(!actor)blockers.push('actor-missing');
  const existing=ledgerValidation.valid&&manifestValidation.valid?findActiveFigureReleaseApproval(ledger,manifest.bundleId,manifest.bundleFingerprint,environment):null;if(existing)blockers.push('approval-already-active');
  const normalizedBlockers=unique(blockers),normalizedWarnings=unique(warnings),gate={policyVersion:FIGURE_RELEASE_PROMOTION_POLICY_VERSION,environment,prerequisiteEnvironment,eligible:normalizedBlockers.length===0,evaluatedAt:options.evaluatedAt||options.at||new Date().toISOString(),actor,registrationEventId:registration?.id||null,targetEnvironmentState:{activeDeploymentEventId:targetState.activeDeployment?.id||null,pendingRollbackEventId:targetState.pendingRollback?.id||null},prerequisite:{deploymentEventId:prerequisiteDeployment?.id||null,approvalEventId:prerequisiteApproval?.id||null,bundleFingerprint:prerequisiteDeployment?.bundleFingerprint||null,fingerprintMatch,policyReady:prerequisitePolicyReady},bundle:{bundleId:clean(manifest.bundleId),bundleFingerprint:clean(manifest.bundleFingerprint),releaseVersion:clean(manifest.releaseVersion)},ci:clone(ci),independentApproval,blockers:normalizedBlockers,warnings:normalizedWarnings};
  gate.gateFingerprint=fingerprintValue(gate);return gate;
}

export function approveFigureReleasePromotion(ledger={},manifest={},options={}){
  const gate=evaluateFigureReleasePromotionGate(ledger,manifest,options);if(!gate.eligible)throw new Error(blockerMessage(gate.blockers[0]));
  const registration=registrationFor(ledger,manifest),fields={actor:gate.actor,note:clean(options.note),environment:gate.environment,bundleId:manifest.bundleId,bundleFingerprint:manifest.bundleFingerprint,releaseVersion:clean(manifest.releaseVersion),registrationEventId:registration.id,approvalScope:'single-success',promotionGate:gate};
  return appendApprovalEvent(ledger,fields,options);
}

function sameCiEvidence(approved={},current={}){
  if(!approved?.required)return true;return approved.evidence?.conclusion===current.evidence?.conclusion&&approved.evidence?.commitSha===current.evidence?.commitSha&&approved.evidence?.workflowRun===current.evidence?.workflowRun&&approved.evidence?.verifiedBy===current.evidence?.verifiedBy&&approved.evidence?.verifiedAt===current.evidence?.verifiedAt;
}

export function validateFigureReleasePromotionDeployment(ledger={},manifest={},options={}){
  const environment=normalizeEnvironment(options.environment),approval=options.approvalEventId?eventById(ledger,options.approvalEventId):findActiveFigureReleaseApproval(ledger,manifest.bundleId,manifest.bundleFingerprint,environment),blockers=[];
  if(!approval||approval.type!=='deployment-approved'||approval.bundleFingerprint!==clean(manifest.bundleFingerprint)||approval.environment!==environment)blockers.push('promotion-approval-missing');
  else if(approval.promotionGate?.policyVersion!==FIGURE_RELEASE_PROMOTION_POLICY_VERSION||approval.promotionGate?.eligible!==true)blockers.push('approval-policy-version-mismatch');
  const ci=validateCiEvidence(environment,options);if(approval&&!sameCiEvidence(approval.promotionGate?.ci,ci))blockers.push('approval-ci-evidence-mismatch');
  const prerequisiteEnvironment=FIGURE_RELEASE_PROMOTION_PATH[environment];if(prerequisiteEnvironment&&approval){const current=currentFigureReleaseEnvironmentState(ledger,prerequisiteEnvironment).activeDeployment;if(!current||current.id!==approval.promotionGate?.prerequisite?.deploymentEventId||current.bundleFingerprint!==manifest.bundleFingerprint)blockers.push('approval-prerequisite-changed');}
  return {valid:blockers.length===0,blockers:unique(blockers),messages:unique(blockers).map(blockerMessage),approval,ci,environment};
}

export function recordFigureReleasePromotionDeployment(ledger={},manifest={},options={}){
  const validation=validateFigureReleasePromotionDeployment(ledger,manifest,options);if(!validation.valid)throw new Error(validation.messages[0]);
  return recordFigureReleaseDeployment(ledger,manifest,{...options,environment:validation.environment,approvalEventId:validation.approval.id,commitSha:validation.ci.evidence.commitSha||options.commitSha,workflowRun:validation.ci.evidence.workflowRun||options.workflowRun,externalReceipt:clean(options.externalReceipt),deploymentUrl:clean(options.deploymentUrl),target:clean(options.target)});
}

export function summarizeFigureReleasePromotionGate(gate={}){
  return {eligible:Boolean(gate.eligible),environment:gate.environment||'',prerequisiteEnvironment:gate.prerequisiteEnvironment||null,registrationReady:Boolean(gate.registrationEventId),prerequisiteReady:!gate.prerequisiteEnvironment||Boolean(gate.prerequisite?.deploymentEventId&&gate.prerequisite?.fingerprintMatch&&gate.prerequisite?.policyReady),ciReady:Boolean(gate.ci?.ready),independentApproval:Boolean(gate.independentApproval),blockers:list(gate.blockers),warnings:list(gate.warnings),messages:list(gate.blockers).map(blockerMessage),gateFingerprint:gate.gateFingerprint||''};
}

export function buildFigureReleasePromotionReceipt(approvalEvent={}){
  if(approvalEvent?.type!=='deployment-approved'||approvalEvent?.promotionGate?.policyVersion!==FIGURE_RELEASE_PROMOTION_POLICY_VERSION)throw new Error('승격 정책 승인 이벤트가 필요합니다.');
  return {schemaVersion:FIGURE_RELEASE_PROMOTION_POLICY_VERSION,type:'alp-figure-release-promotion-gate-receipt',generatedAt:new Date().toISOString(),approvalEventId:approvalEvent.id,approvalEventFingerprint:approvalEvent.eventFingerprint,bundleId:approvalEvent.bundleId,bundleFingerprint:approvalEvent.bundleFingerprint,releaseVersion:approvalEvent.releaseVersion,environment:approvalEvent.environment,actor:approvalEvent.actor,promotionGate:clone(approvalEvent.promotionGate)};
}
