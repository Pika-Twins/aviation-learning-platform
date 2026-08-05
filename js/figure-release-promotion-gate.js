import {currentFigureReleaseEnvironmentState,findActiveFigureReleaseApproval,validateFigureReleaseBundleManifest,validateFigureReleaseLedger} from './figure-release-ledger-engine.js';
import {FIGURE_RELEASE_PROMOTION_PATH,approveFigureReleasePromotion,buildFigureReleasePromotionReceipt,evaluateFigureReleasePromotionGate,recordFigureReleasePromotionDeployment,summarizeFigureReleasePromotionGate} from './figure-release-promotion-policy-engine.js';

const STORAGE_KEY='alp-figure-release-ledger-v1';
const $=id=>document.getElementById(id);
const clean=value=>String(value??'').replace(/\s+/g,' ').trim();
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
const labels={development:'Development',staging:'Staging',production:'Production'};
const state={ledger:null,manifest:null,manifestValidation:null,gate:null,activeApproval:null};

function toast(message,tone='info'){dispatchEvent(new CustomEvent('alp:toast',{detail:{message,tone}}));}
function download(name,value){const blob=new Blob([JSON.stringify(value,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function short(value='',length=24){const text=clean(value);return text.length>length?`${text.slice(0,length)}…`:text||'—';}
function readLedger(){try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||'null')||null;}catch{return null;}}
function persistLedger(ledger){const validation=validateFigureReleaseLedger(ledger);if(!validation.valid)throw new Error(validation.errors[0]);localStorage.setItem(STORAGE_KEY,JSON.stringify(ledger));state.ledger=ledger;}
function localDateTimeValue(date=new Date()){const offset=date.getTimezoneOffset(),local=new Date(date.getTime()-offset*60000);return local.toISOString().slice(0,16);}
function verifiedAtIso(){const value=$('promotionCiVerifiedAt').value;if(!value)return '';const date=new Date(value);return Number.isNaN(date.getTime())?'':date.toISOString();}
function environment(){return $('promotionEnvironment').value;}
function gateOptions(){return {environment:environment(),actor:$('promotionActor').value,note:$('promotionNote').value,target:$('promotionTarget').value,ciConclusion:$('promotionCiConclusion').value,commitSha:$('promotionCommitSha').value,workflowRun:$('promotionWorkflowRun').value,ciVerifiedBy:$('promotionCiVerifiedBy').value,ciVerifiedAt:verifiedAtIso(),deploymentUrl:$('promotionDeploymentUrl').value,externalReceipt:$('promotionExternalReceipt').value};}
function ledgerValidation(){return validateFigureReleaseLedger(state.ledger||{});}
function manifestReady(){return Boolean(state.manifest&&state.manifestValidation?.valid);}
function refreshApproval(){state.activeApproval=manifestReady()&&ledgerValidation().valid?findActiveFigureReleaseApproval(state.ledger,state.manifest.bundleId,state.manifest.bundleFingerprint,environment()):null;}
function setErrors(errors=[],warnings=[]){$('promotionErrors').innerHTML=[...errors.map(value=>`<p>${escapeHtml(value)}</p>`),...warnings.map(value=>`<p class="warning">${escapeHtml(value)}</p>`)].join('');}

function renderManifest(){
  if(!state.manifest){$('promotionManifestState').textContent='Manifest 대기';$('promotionManifestDetails').innerHTML='<div><dt>Bundle</dt><dd>Manifest를 선택하세요.</dd></div>';return;}
  const summary=state.manifestValidation?.summary||{};$('promotionManifestState').textContent=state.manifestValidation?.valid?'Manifest 검증 완료':'Manifest 차단';
  $('promotionManifestDetails').innerHTML=[['Bundle ID',summary.bundleId||'—'],['Release 버전',summary.releaseVersion||'미지정'],['Bundle fingerprint',short(summary.bundleFingerprint,28)],['Registry fingerprint',short(summary.registryFingerprint,26)],['자산',`${summary.assetCount||0}개`],['생성 담당자',summary.releaser||'—']].map(([term,value])=>`<div><dt>${escapeHtml(term)}</dt><dd>${escapeHtml(value)}</dd></div>`).join('');
}
function renderPath(){
  for(const env of Object.keys(FIGURE_RELEASE_PROMOTION_PATH)){
    const card=document.querySelector(`[data-environment="${env}"]`),envState=ledgerValidation().valid?currentFigureReleaseEnvironmentState(state.ledger,env):{activeDeployment:null,pendingRollback:null};let status='';
    if(env===environment())status='active';else if(envState.activeDeployment?.bundleFingerprint===state.manifest?.bundleFingerprint)status='ready';else if(envState.pendingRollback)status='blocked';
    card.dataset.state=status;const label=$(`promotionPath${env[0].toUpperCase()}${env.slice(1)}`);if(envState.activeDeployment)label.textContent=`${envState.activeDeployment.releaseVersion||envState.activeDeployment.bundleId} 활성`;else if(envState.pendingRollback)label.textContent='Rollback 처리 중';else label.textContent=env==='development'?'등록된 Bundle로 시작':env==='staging'?'Development 성공 + CI':'Staging 성공 + CI + 독립 승인';
  }
}
function renderSummary(){
  const validation=ledgerValidation(),summary=state.gate?summarizeFigureReleasePromotionGate(state.gate):null,env=environment(),prerequisite=FIGURE_RELEASE_PROMOTION_PATH[env];
  $('promotionLedgerState').textContent=validation.valid?'VALID':'INVALID';$('promotionLedgerState').className=validation.valid?'state-valid':'state-invalid';$('promotionTargetState').textContent=labels[env];$('promotionPrerequisiteState').textContent=prerequisite?labels[prerequisite]:'없음';
  $('promotionFingerprintState').textContent=!state.gate?'대기':state.gate.prerequisite?.fingerprintMatch?'MATCH':'BLOCKED';$('promotionFingerprintState').className=state.gate?.prerequisite?.fingerprintMatch?'state-ready':state.gate?'state-blocked':'';
  $('promotionCiState').textContent=!state.gate?'선택':state.gate.ci?.required?(state.gate.ci.ready?'READY':'BLOCKED'):'OPTIONAL';$('promotionCiState').className=state.gate?.ci?.ready?'state-ready':state.gate?.ci?.required?'state-blocked':'state-warning';
  $('promotionIndependenceState').textContent=env!=='production'?'N/A':!state.gate?'선택':state.gate.independentApproval?'PASS':'BLOCKED';$('promotionIndependenceState').className=env!=='production'?'':state.gate?.independentApproval?'state-ready':'state-blocked';
  $('promotionGateState').textContent=!summary?'대기':summary.eligible?'ELIGIBLE':'BLOCKED';$('promotionGateState').className=summary?.eligible?'state-ready':summary?'state-blocked':'';$('promotionStatus').textContent=validation.valid?`${labels[env]} 승격 정책 · ${state.activeApproval?'사용 가능한 승인 있음':'승인 대기'}`:`Ledger 체인 오류 ${validation.errors.length}개 · 승격 기능 차단`;
}
function checkCard(title,ready,detail){return `<article class="promotion-check" data-state="${ready?'ready':'blocked'}"><strong>${escapeHtml(title)} · ${ready?'PASS':'BLOCKED'}</strong><small>${escapeHtml(detail)}</small></article>`;}
function renderGate(){
  if(!state.gate){$('promotionDecision').textContent='대기';$('promotionChecks').innerHTML=[checkCard('Bundle 등록',false,'Gate 평가 전'),checkCard('선행 환경',false,'Gate 평가 전'),checkCard('CI 증빙',false,'Gate 평가 전'),checkCard('승인자 독립성',false,'Gate 평가 전')].join('');$('promotionMessages').innerHTML='<p>Manifest와 환경을 선택한 뒤 Gate를 평가하세요.</p>';$('promotionEvidence').textContent='아직 생성된 Gate Evidence가 없습니다.';return;}
  const summary=summarizeFigureReleasePromotionGate(state.gate),prerequisite=state.gate.prerequisiteEnvironment;
  $('promotionDecision').textContent=summary.eligible?'승격 가능':'승격 차단';$('promotionDecision').className=summary.eligible?'state-ready':'state-blocked';$('promotionChecks').innerHTML=[checkCard('Bundle 등록',summary.registrationReady,state.gate.registrationEventId||'등록 이벤트 없음'),checkCard('선행 환경',summary.prerequisiteReady,prerequisite?`${labels[prerequisite]} · ${state.gate.prerequisite?.deploymentEventId||'배포 없음'}`:'Development는 선행 환경 없음'),checkCard('CI 증빙',summary.ciReady,state.gate.ci?.required?`${state.gate.ci.evidence?.conclusion||'미입력'} · ${short(state.gate.ci.evidence?.workflowRun,28)}`:'Development에서는 선택 사항'),checkCard('승인자 독립성',summary.independentApproval,environment()==='production'?'Bundle 생성자·Staging 배포자와 비교':'Production에서만 필수')].join('');
  const messages=[...summary.messages.map(value=>`<p>${escapeHtml(value)}</p>`),...summary.warnings.map(value=>`<p class="warning">${escapeHtml(value)}</p>`)];if(!messages.length)messages.push('<p class="good">모든 승격 조건을 통과했습니다.</p>');$('promotionMessages').innerHTML=messages.join('');$('promotionEvidence').textContent=JSON.stringify(state.gate,null,2);
}
function renderButtons(){
  const validLedger=ledgerValidation().valid,eligible=Boolean(state.gate?.eligible),approval=state.activeApproval,manifestValid=manifestReady();$('approvePromotionGate').disabled=!validLedger||!manifestValid||!eligible||Boolean(approval);$('recordPromotionSuccess').disabled=!validLedger||!manifestValid||!approval;$('recordPromotionFailure').disabled=!validLedger||!manifestValid||!approval;$('downloadPromotionReceipt').disabled=!approval?.promotionGate;
}
function renderAll(){refreshApproval();renderManifest();renderPath();renderSummary();renderGate();renderButtons();const validation=ledgerValidation();setErrors(validation.valid?[]:validation.errors,state.manifestValidation?.warnings||[]);}
function evaluate(){
  if(!state.ledger){setErrors(['Figure Release Ledger가 없습니다. 먼저 배포 Ledger에서 Bundle을 등록하세요.']);return;}
  if(!manifestReady()){setErrors(state.manifestValidation?.errors||['유효한 Figure Release manifest가 필요합니다.']);return;}
  try{state.gate=evaluateFigureReleasePromotionGate(state.ledger,state.manifest,gateOptions());renderAll();}
  catch(error){setErrors([error.message]);}
}
function mutate(action,message){try{const result=action();persistLedger(result.ledger);state.activeApproval=result.event.type==='deployment-approved'?result.event:null;state.gate=null;renderAll();toast(message,'success');}catch(error){setErrors([error.message]);toast(error.message,'warning');}}

$('promotionManifestFile').addEventListener('change',async event=>{try{const file=event.target.files[0];if(!file)return;const manifest=JSON.parse(await file.text());state.manifest=manifest;state.manifestValidation=validateFigureReleaseBundleManifest(manifest);state.gate=null;renderAll();if(!state.manifestValidation.valid)setErrors(state.manifestValidation.errors,state.manifestValidation.warnings);}catch(error){state.manifest=null;state.manifestValidation=null;state.gate=null;renderAll();setErrors([`Manifest 로딩 실패: ${error.message}`]);}});
for(const id of ['promotionEnvironment','promotionActor','promotionTarget','promotionCiConclusion','promotionCommitSha','promotionWorkflowRun','promotionCiVerifiedBy','promotionCiVerifiedAt','promotionDeploymentUrl','promotionExternalReceipt','promotionNote'])$(id).addEventListener(id==='promotionEnvironment'?'change':'input',()=>{state.gate=null;renderAll();});
$('evaluatePromotionGate').addEventListener('click',evaluate);
$('approvePromotionGate').addEventListener('click',()=>{if(!state.gate?.eligible)evaluate();if(!state.gate?.eligible)return;mutate(()=>approveFigureReleasePromotion(state.ledger,state.manifest,{...gateOptions(),evaluatedAt:state.gate.evaluatedAt}),'환경 승격 승인을 Ledger에 기록했습니다.');});
$('recordPromotionSuccess').addEventListener('click',()=>mutate(()=>recordFigureReleasePromotionDeployment(state.ledger,state.manifest,{...gateOptions(),status:'succeeded'}),'승격 배포 성공을 Ledger에 기록했습니다.'));
$('recordPromotionFailure').addEventListener('click',()=>mutate(()=>recordFigureReleasePromotionDeployment(state.ledger,state.manifest,{...gateOptions(),status:'failed'}),'승격 배포 실패를 Ledger에 기록했습니다.'));
$('downloadPromotionReceipt').addEventListener('click',()=>{try{const receipt=buildFigureReleasePromotionReceipt(state.activeApproval);download(`${state.activeApproval.id}-promotion-receipt.json`,receipt);}catch(error){setErrors([error.message]);}});

state.ledger=readLedger();$('promotionCiVerifiedAt').value=localDateTimeValue();renderAll();
