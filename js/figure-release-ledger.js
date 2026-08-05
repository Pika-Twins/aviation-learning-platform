import {approveFigureReleaseDeployment,buildFigureReleaseLedgerReceipt,createFigureReleaseLedger,currentFigureReleaseEnvironmentState,findActiveFigureReleaseApproval,recordFigureReleaseDeployment,recordFigureReleaseRollback,registerFigureReleaseBundle,requestFigureReleaseRollback,revokeFigureReleaseApproval,summarizeFigureReleaseLedger,validateFigureReleaseBundleManifest,validateFigureReleaseLedger} from './figure-release-ledger-engine.js';

const STORAGE_KEY='alp-figure-release-ledger-v1';
const $=id=>document.getElementById(id);
const clean=value=>String(value??'').replace(/\s+/g,' ').trim();
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
const labels={'bundle-registered':'Bundle 등록','deployment-approved':'배포 승인','approval-revoked':'승인 취소','deployment-succeeded':'배포 성공','deployment-failed':'배포 실패','rollback-requested':'Rollback 요청','rollback-succeeded':'Rollback 성공','rollback-failed':'Rollback 실패'};
const environmentLabels={development:'Development',staging:'Staging',production:'Production'};
const state={ledger:null,manifest:null,manifestValidation:null,manifestChecksum:'',activeEventId:'',loadWarning:''};

function toast(message,tone='info'){dispatchEvent(new CustomEvent('alp:toast',{detail:{message,tone}}));}
function download(name,value){const blob=new Blob([JSON.stringify(value,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function setErrors(errors=[],warnings=[]){$('ledgerActionErrors').innerHTML=[...errors.map(value=>`<p>${escapeHtml(value)}</p>`),...warnings.map(value=>`<p class="warning">${escapeHtml(value)}</p>`)].join('');}
function short(value='',length=18){const text=clean(value);return text.length>length?`${text.slice(0,length)}…`:text||'—';}
function readLedger(){
  try{const raw=localStorage.getItem(STORAGE_KEY);if(!raw)return createFigureReleaseLedger();return JSON.parse(raw);}catch(error){state.loadWarning=`기존 Ledger를 읽지 못해 새 Ledger를 시작했습니다: ${error.message}`;return createFigureReleaseLedger();}
}
function persistLedger(ledger){const validation=validateFigureReleaseLedger(ledger);if(!validation.valid)throw new Error(validation.errors[0]);localStorage.setItem(STORAGE_KEY,JSON.stringify(ledger));state.ledger=ledger;}
async function sha256Text(text=''){const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));return `sha256:${[...new Uint8Array(hash)].map(byte=>byte.toString(16).padStart(2,'0')).join('')}`;}
function selectedEnvironment(){return $('ledgerEnvironment').value;}
function actor(){return $('ledgerActor').value;}
function note(){return $('ledgerNote').value;}
function evidenceOptions(){return {target:$('ledgerTarget').value,commitSha:$('ledgerCommitSha').value,workflowRun:$('ledgerWorkflowRun').value,deploymentUrl:$('ledgerDeploymentUrl').value,externalReceipt:$('ledgerExternalReceipt').value};}
function ledgerValidation(){return validateFigureReleaseLedger(state.ledger||{});}
function manifestReady(){return Boolean(state.manifest&&state.manifestValidation?.valid);}
function environmentState(environment=selectedEnvironment()){try{return currentFigureReleaseEnvironmentState(state.ledger,environment);}catch{return {environment,activeDeployment:null,pendingRollback:null};}}
function activeApproval(){if(!manifestReady())return null;try{return findActiveFigureReleaseApproval(state.ledger,state.manifest.bundleId,state.manifest.bundleFingerprint,selectedEnvironment());}catch{return null;}}

function renderManifest(){
  if(!state.manifest){$('ledgerManifestState').textContent='Manifest 대기';$('ledgerManifestDetails').innerHTML='<div><dt>Bundle</dt><dd>파일을 선택하세요.</dd></div>';return;}
  const validation=state.manifestValidation,summary=validation.summary||{},approval=activeApproval();
  $('ledgerManifestState').textContent=validation.valid?'Manifest 검증 완료':'Manifest 차단';
  $('ledgerManifestDetails').innerHTML=[['Bundle ID',summary.bundleId||'—'],['Release 버전',summary.releaseVersion||'미지정'],['Bundle fingerprint',short(summary.bundleFingerprint,26)],['Manifest SHA-256',short(state.manifestChecksum,26)],['자산',`${summary.assetCount||0}개`],['이미지 용량',`${((summary.totalBytes||0)/1024/1024).toFixed(2)} MB`],['Registry fingerprint',short(summary.registryFingerprint,24)],['현재 환경 승인',approval?`${approval.actor} · #${approval.sequence}`:'사용 가능한 승인 없음'],['생성 시각',summary.generatedAt||'—']].map(([term,value])=>`<div><dt>${escapeHtml(term)}</dt><dd>${escapeHtml(value)}</dd></div>`).join('');
}
function renderSummary(){
  const validation=ledgerValidation(),summary=summarizeFigureReleaseLedger(state.ledger||{});
  $('ledgerChainState').textContent=validation.valid?'VALID':'INVALID';$('ledgerChainState').className=validation.valid?'chain-valid':'chain-invalid';
  $('ledgerBundleCount').textContent=summary.bundles;$('ledgerApprovalCount').textContent=summary.approvals;$('ledgerDeployCount').textContent=summary.successfulDeployments;$('ledgerFailureCount').textContent=summary.failedDeployments;$('ledgerRollbackCount').textContent=summary.successfulRollbacks;$('ledgerActiveEnvironmentCount').textContent=summary.activeEnvironments;
  $('figureLedgerStatus').textContent=validation.valid?`${summary.eventCount}개 이벤트 · Head ${short(validation.headFingerprint,22)} · append-only 로컬 Ledger`: `Ledger 체인 오류 ${validation.errors.length}개 · 기록 기능 차단`;
}
function renderEnvironments(){
  const summary=summarizeFigureReleaseLedger(state.ledger||{});
  $('ledgerEnvironmentCards').innerHTML=Object.entries(summary.environments).map(([environment,item])=>{
    const active=item.activeDeployment,pending=item.pendingRollback;
    return `<article class="ledger-environment-card"><header><h3>${escapeHtml(environmentLabels[environment]||environment)}</h3><span data-state="${active?'active':'empty'}">${active?'ACTIVE':'EMPTY'}</span></header>${active?`<p><strong>${escapeHtml(active.releaseVersion||active.bundleId)}</strong></p><small>${escapeHtml(active.bundleId)}</small><small>${escapeHtml(short(active.bundleFingerprint,30))}</small><small>배포 ${escapeHtml(active.at)} · ${escapeHtml(active.actor)}</small>`:'<p>활성 Figure Bundle이 없습니다.</p>'}${pending?`<p><strong>Rollback 처리 중</strong></p><small>#${pending.sequence} · ${escapeHtml(pending.actor)} · ${escapeHtml(pending.at)}</small>`:''}</article>`;
  }).join('');
  const selected=environmentState();$('ledgerEnvironmentState').textContent=`${environmentLabels[selected.environment]} 선택`;
  $('ledgerRollbackTarget').textContent=selected.pendingRollback?`Rollback 요청 #${selected.pendingRollback.sequence} · ${selected.pendingRollback.bundleId}`:selected.activeDeployment?`${selected.activeDeployment.bundleId} · ${short(selected.activeDeployment.bundleFingerprint,24)}`:'현재 활성 배포가 없습니다.';
}
function filteredEvents(){
  const query=clean($('ledgerSearch').value).toLowerCase(),type=$('ledgerEventFilter').value;
  return [...(state.ledger?.events||[])].reverse().filter(event=>{const haystack=[event.id,event.type,event.environment,event.bundleId,event.bundleFingerprint,event.releaseVersion,event.actor,event.note,event.target,event.evidence?.commitSha,event.evidence?.workflowRun,event.evidence?.externalReceipt].map(value=>clean(value).toLowerCase()).join(' ');return (!query||haystack.includes(query))&&(!type||event.type===type);});
}
function renderEvents(){
  const rows=filteredEvents();$('ledgerEventCount').textContent=`${rows.length}개`;
  $('ledgerEventRows').innerHTML=rows.length?rows.map(event=>`<tr data-ledger-event-id="${escapeHtml(event.id)}" data-active="${event.id===state.activeEventId}"><td>${event.sequence}</td><td>${escapeHtml(event.at)}</td><td><strong>${escapeHtml(labels[event.type]||event.type)}</strong><small>${escapeHtml(event.note||'메모 없음')}</small></td><td>${escapeHtml(environmentLabels[event.environment]||event.environment||'—')}</td><td>${escapeHtml(event.releaseVersion||event.bundleId||'—')}<small>${escapeHtml(event.bundleId||'')}</small></td><td>${escapeHtml(event.actor||'—')}</td><td>${escapeHtml(short(event.eventFingerprint,22))}</td></tr>`).join(''):'<tr><td colspan="7">일치하는 이벤트가 없습니다.</td></tr>';
  const active=(state.ledger?.events||[]).find(event=>event.id===state.activeEventId);$('ledgerEventPreview').textContent=active?JSON.stringify(active,null,2):'이벤트를 선택하면 전체 증빙을 표시합니다.';$('downloadLedgerReceipt').disabled=!active||!ledgerValidation().valid;
}
function renderButtons(){
  const ledgerValid=ledgerValidation().valid,manifestValid=manifestReady(),selected=environmentState(),approval=activeApproval(),busyBlock=!ledgerValid;
  $('registerLedgerBundle').disabled=busyBlock||!manifestValid;$('approveLedgerDeployment').disabled=busyBlock||!manifestValid;$('revokeLedgerApproval').disabled=busyBlock||!approval;$('recordLedgerDeploySuccess').disabled=busyBlock||!manifestValid||!approval;$('recordLedgerDeployFailure').disabled=busyBlock||!manifestValid||!approval;
  $('requestLedgerRollback').disabled=busyBlock||!selected.activeDeployment||Boolean(selected.pendingRollback);$('recordLedgerRollbackSuccess').disabled=busyBlock||!selected.pendingRollback;$('recordLedgerRollbackFailure').disabled=busyBlock||!selected.pendingRollback;
}
function renderAll(){renderSummary();renderManifest();renderEnvironments();renderEvents();renderButtons();const validation=ledgerValidation();setErrors(validation.valid?[]:validation.errors,[state.loadWarning,...validation.warnings,...(state.manifestValidation?.warnings||[])].filter(Boolean));}

function mutate(action,successMessage){
  try{const result=action();persistLedger(result.ledger);state.activeEventId=result.event.id;renderAll();toast(successMessage,'success');}
  catch(error){setErrors([error.message],state.manifestValidation?.warnings||[]);toast(error.message,'warning');}
}

$('ledgerManifestFile').addEventListener('change',async event=>{
  try{const file=event.target.files[0];if(!file)return;const raw=await file.text(),manifest=JSON.parse(raw),validation=validateFigureReleaseBundleManifest(manifest);state.manifest=manifest;state.manifestValidation=validation;state.manifestChecksum=await sha256Text(raw);renderAll();if(!validation.valid)setErrors(validation.errors,validation.warnings);}
  catch(error){state.manifest=null;state.manifestValidation=null;state.manifestChecksum='';renderAll();setErrors([`Manifest 로딩 실패: ${error.message}`]);}
});
$('ledgerEnvironment').addEventListener('change',renderAll);$('ledgerSearch').addEventListener('input',renderEvents);$('ledgerEventFilter').addEventListener('change',renderEvents);
$('registerLedgerBundle').addEventListener('click',()=>mutate(()=>registerFigureReleaseBundle(state.ledger,state.manifest,{actor:actor(),note:note()}),'Figure Release Bundle을 Ledger에 등록했습니다.'));
$('approveLedgerDeployment').addEventListener('click',()=>mutate(()=>approveFigureReleaseDeployment(state.ledger,state.manifest,{environment:selectedEnvironment(),actor:actor(),note:note()}),'Figure Bundle 배포를 승인했습니다.'));
$('revokeLedgerApproval').addEventListener('click',()=>{const approval=activeApproval();if(!approval)return;mutate(()=>revokeFigureReleaseApproval(state.ledger,approval.id,{actor:actor(),note:note()}),'사용되지 않은 배포 승인을 취소했습니다.');});
$('recordLedgerDeploySuccess').addEventListener('click',()=>mutate(()=>recordFigureReleaseDeployment(state.ledger,state.manifest,{environment:selectedEnvironment(),actor:actor(),note:note(),status:'succeeded',...evidenceOptions()}),'배포 성공 증빙을 Ledger에 기록했습니다.'));
$('recordLedgerDeployFailure').addEventListener('click',()=>mutate(()=>recordFigureReleaseDeployment(state.ledger,state.manifest,{environment:selectedEnvironment(),actor:actor(),note:note(),status:'failed',...evidenceOptions()}),'배포 실패 증빙을 Ledger에 기록했습니다.'));
$('requestLedgerRollback').addEventListener('click',()=>{const selected=environmentState();if(!selected.activeDeployment)return;mutate(()=>requestFigureReleaseRollback(state.ledger,selected.activeDeployment.id,{actor:actor(),note:note()}),'Rollback 요청을 Ledger에 기록했습니다.');});
$('recordLedgerRollbackSuccess').addEventListener('click',()=>{const selected=environmentState();if(!selected.pendingRollback)return;mutate(()=>recordFigureReleaseRollback(state.ledger,selected.pendingRollback.id,{actor:actor(),note:note(),status:'succeeded',...evidenceOptions()}),'Rollback 성공 증빙을 Ledger에 기록했습니다.');});
$('recordLedgerRollbackFailure').addEventListener('click',()=>{const selected=environmentState();if(!selected.pendingRollback)return;mutate(()=>recordFigureReleaseRollback(state.ledger,selected.pendingRollback.id,{actor:actor(),note:note(),status:'failed',...evidenceOptions()}),'Rollback 실패 증빙을 Ledger에 기록했습니다.');});
$('ledgerEventRows').addEventListener('click',event=>{const id=event.target.closest('[data-ledger-event-id]')?.dataset.ledgerEventId;if(!id)return;state.activeEventId=id;renderEvents();});
$('downloadFigureLedger').addEventListener('click',()=>download(`alp-figure-release-ledger-${new Date().toISOString().slice(0,10)}.json`,state.ledger));
$('downloadLedgerReceipt').addEventListener('click',()=>{try{const receipt=buildFigureReleaseLedgerReceipt(state.ledger,state.activeEventId);download(`${receipt.event.id}-receipt.json`,receipt);}catch(error){setErrors([error.message]);}});
$('importFigureLedger').addEventListener('change',async event=>{try{const file=event.target.files[0];if(!file)return;const candidate=JSON.parse(await file.text()),validation=validateFigureReleaseLedger(candidate);if(!validation.valid)throw new Error(validation.errors[0]);persistLedger(candidate);state.activeEventId=candidate.events?.at(-1)?.id||'';state.loadWarning='';renderAll();toast('검증된 Figure Release Ledger를 가져왔습니다.','success');}catch(error){setErrors([`Ledger 가져오기 실패: ${error.message}`]);}});

state.ledger=readLedger();state.activeEventId=state.ledger.events?.at(-1)?.id||'';renderAll();
