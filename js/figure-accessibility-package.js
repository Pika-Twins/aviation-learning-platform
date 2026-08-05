import {assessAccessibilityAsset} from './figure-accessibility-review-engine.js';
import {applyAccessibilityPackage,assetFingerprint,buildAccessibilityApprovalPackage,mergeAccessibilityRegistries,previewAccessibilityPackage,validateAccessibilityPackage} from './figure-accessibility-package-engine.js';

const MEDIA_EDITOR_STORAGE_KEY='alp-media-assets-editor-v1';
const $=selector=>document.querySelector(selector);
const clean=value=>String(value??'').replace(/\s+/g,' ').trim();
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
let baseRegistry={assets:[]},editorRegistry={assets:[]},workingRegistry={assets:[]},candidates=[],selected=new Set(),builtPackage=null,loadedPackage=null,applyPreview=null,applyResult=null;

function readEditorRegistry(){try{return JSON.parse(localStorage.getItem(MEDIA_EDITOR_STORAGE_KEY)||'null')||{assets:[]};}catch{return {assets:[]};}}
function downloadJson(value,fileName){const blob=new Blob([JSON.stringify(value,null,2)+'\n'],{type:'application/json'}),url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=fileName;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),0);}
function baseMap(){return new Map((baseRegistry.assets||[]).map(asset=>[clean(asset.id),asset]));}
function operationFor(asset){const current=baseMap().get(clean(asset.id));if(!current)return 'create';return assetFingerprint(current)===assetFingerprint(asset)?'unchanged':'update';}
function filteredCandidates(){
  const query=clean($('#packageSearch').value).toLowerCase(),type=clean($('#packageTypeFilter').value);
  return candidates.filter(item=>{const haystack=[item.id,item.displayTitle,item.type,item.reviewer,item.values.titleEn,item.values.titleKo].map(value=>clean(value).toLowerCase()).join(' ');return (!query||haystack.includes(query))&&(!type||item.type===type);});
}
function renderTypeFilter(){const current=$('#packageTypeFilter').value,types=[...new Set(candidates.map(item=>clean(item.type)).filter(Boolean))].sort();$('#packageTypeFilter').innerHTML='<option value="">전체 유형</option>'+types.map(value=>`<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join('');if(types.includes(current))$('#packageTypeFilter').value=current;}
function renderCandidates(){
  const rows=filteredCandidates();$('#packageCandidateCount').textContent=`${rows.length}개`;
  $('#packageCandidateList').innerHTML=rows.map(item=>{const operation=operationFor(item),checked=selected.has(item.id);return `<label class="package-candidate"><input type="checkbox" data-package-asset="${escapeHtml(item.id)}" ${checked?'checked':''}><span><strong>${escapeHtml(item.displayTitle)}</strong><small>${escapeHtml(item.id)} · ${escapeHtml(item.type||'figure')} · ${escapeHtml(item.reviewer||'검수자 미지정')} · ${escapeHtml(item.reviewedAt||'검수 시각 미지정')}</small></span><span data-operation="${operation}">${operation}</span></label>`;}).join('')||'<p>접근성 검수가 완료된 자산이 없습니다.</p>';
  updateSummary();
}
function updateSummary(){
  const selectedAssets=candidates.filter(item=>selected.has(item.id));
  $('#packageBaseCount').textContent=(baseRegistry.assets||[]).length;
  $('#packageReviewedCount').textContent=candidates.length;
  $('#packageSelectedCount').textContent=selected.size;
  $('#packageCreateCount').textContent=selectedAssets.filter(item=>operationFor(item)==='create').length;
  $('#packageUpdateCount').textContent=selectedAssets.filter(item=>operationFor(item)==='update').length;
  $('#packageConflictCount').textContent=applyPreview?.conflicts?.length||0;
}
function resetBuild(){builtPackage=null;$('#downloadAccessibilityPackage').disabled=true;$('#packageBuildPreview').textContent='선택 또는 메타데이터가 변경되어 패키지를 다시 생성해야 합니다.';}
function buildPackage(){
  $('#packageBuildErrors').innerHTML='';
  try{
    builtPackage=buildAccessibilityApprovalPackage(baseRegistry,workingRegistry.assets,[...selected],{approver:$('#packageApprover').value,note:$('#packageNote').value});
    const preview=previewAccessibilityPackage(baseRegistry,builtPackage),validation=validateAccessibilityPackage(builtPackage);
    $('#packageBuildPreview').textContent=JSON.stringify({packageId:builtPackage.packageId,generatedAt:builtPackage.generatedAt,assetCount:builtPackage.assetCount,baseFingerprint:builtPackage.baseRegistry.fingerprint,validation,operations:preview.rows.map(row=>({id:row.id,status:row.status}))},null,2);
    $('#downloadAccessibilityPackage').disabled=!validation.valid;
  }catch(error){builtPackage=null;$('#downloadAccessibilityPackage').disabled=true;$('#packageBuildErrors').innerHTML=`<p>${escapeHtml(error.message)}</p>`;}
}
function renderApplyPreview(){
  if(!applyPreview){$('#packageApplyRows').innerHTML='<tr><td colspan="4">패키지 없음</td></tr>';$('#packageApplyState').textContent='패키지 대기';$('#packageValidation').innerHTML='<p>패키지를 불러오면 현재 데이터셋과 비교합니다.</p>';$('#applyAccessibilityPackage').disabled=true;updateSummary();return;}
  const validation=applyPreview.validation;
  $('#packageApplyRows').innerHTML=applyPreview.rows.map(row=>`<tr data-status="${row.status}"><td>${escapeHtml(row.id)}</td><td>${escapeHtml(row.operation)}</td><td>${escapeHtml(row.status)}</td><td>${escapeHtml(row.message)}</td></tr>`).join('')||'<tr><td colspan="4">작업 없음</td></tr>';
  const messages=[...validation.errors.map(value=>`오류: ${value}`),...validation.warnings.map(value=>`경고: ${value}`),!applyPreview.baseFingerprintMatch?'경고: 전체 데이터셋 fingerprint가 달라졌습니다. 선택 자산별 충돌 여부를 기준으로 적용합니다.':'전체 데이터셋 fingerprint 일치'].filter(Boolean);
  $('#packageValidation').innerHTML=messages.map(message=>`<p>${escapeHtml(message)}</p>`).join('');
  $('#packageApplyState').textContent=applyPreview.applicable?'적용 가능':`차단 · 충돌 ${applyPreview.conflicts.length}개`;
  $('#applyAccessibilityPackage').disabled=!applyPreview.applicable;
  updateSummary();
}
function resetApplyResult(){applyResult=null;for(const id of ['downloadMergedMediaRegistry','downloadIntegrationReport','downloadRollbackPackage'])$('#'+id).disabled=true;}
async function loadPackageFile(file){
  resetApplyResult();$('#packageApplyErrors').innerHTML='';
  try{loadedPackage=JSON.parse(await file.text());applyPreview=previewAccessibilityPackage(baseRegistry,loadedPackage);$('#packageApplyApprover').value=clean(loadedPackage.approver);renderApplyPreview();}
  catch(error){loadedPackage=null;applyPreview=null;renderApplyPreview();$('#packageApplyErrors').innerHTML=`<p>${escapeHtml(error.message)}</p>`;}
}
function applyLoadedPackage(){
  $('#packageApplyErrors').innerHTML='';
  try{applyResult=applyAccessibilityPackage(baseRegistry,loadedPackage,{approver:$('#packageApplyApprover').value});for(const id of ['downloadMergedMediaRegistry','downloadIntegrationReport','downloadRollbackPackage'])$('#'+id).disabled=false;$('#packageApplyState').textContent=`병합 결과 생성 완료 · ${applyResult.report.afterFingerprint}`;}
  catch(error){resetApplyResult();$('#packageApplyErrors').innerHTML=`<p>${escapeHtml(error.message)}</p>`;}
}

$('#packageSearch').addEventListener('input',renderCandidates);$('#packageTypeFilter').addEventListener('change',renderCandidates);
$('#packageCandidateList').addEventListener('change',event=>{const id=event.target?.dataset?.packageAsset;if(!id)return;if(event.target.checked)selected.add(id);else selected.delete(id);resetBuild();updateSummary();});
$('#selectAllReviewedAssets').addEventListener('click',()=>{filteredCandidates().forEach(item=>selected.add(item.id));resetBuild();renderCandidates();});
$('#clearPackageSelection').addEventListener('click',()=>{selected.clear();resetBuild();renderCandidates();});
$('#packageApprover').addEventListener('input',resetBuild);$('#packageNote').addEventListener('input',resetBuild);
$('#buildAccessibilityPackage').addEventListener('click',buildPackage);
$('#downloadAccessibilityPackage').addEventListener('click',()=>{if(builtPackage)downloadJson(builtPackage,`${builtPackage.packageId}.json`);});
$('#accessibilityPackageFile').addEventListener('change',event=>{const file=event.target.files?.[0];if(file)loadPackageFile(file);});
$('#applyAccessibilityPackage').addEventListener('click',applyLoadedPackage);
$('#downloadMergedMediaRegistry').addEventListener('click',()=>{if(applyResult)downloadJson(applyResult.registry,'media-assets.json');});
$('#downloadIntegrationReport').addEventListener('click',()=>{if(applyResult)downloadJson(applyResult.report,`${loadedPackage.packageId}-integration-report.json`);});
$('#downloadRollbackPackage').addEventListener('click',()=>{if(applyResult)downloadJson(applyResult.rollback,`${applyResult.rollback.packageId}.json`);});

async function load(){
  try{
    baseRegistry=await fetch('data/media-assets.json',{cache:'no-store'}).then(response=>{if(!response.ok)throw new Error(`HTTP ${response.status}`);return response.json();});
    editorRegistry=readEditorRegistry();workingRegistry=mergeAccessibilityRegistries(baseRegistry,editorRegistry);
    candidates=(workingRegistry.assets||[]).map(assessAccessibilityAsset).filter(item=>item.reviewed);
    renderTypeFilter();renderCandidates();renderApplyPreview();
    $('#packageWorkspaceStatus').textContent=`기준 ${(baseRegistry.assets||[]).length}개 · 로컬 검수 완료 ${candidates.length}개 · 저장소 직접 수정 없음`;
  }catch(error){$('#packageWorkspaceStatus').textContent=`로딩 실패: ${error.message}`;$('#packageBuildErrors').innerHTML=`<p>${escapeHtml(error.message)}</p>`;}
}
load();
