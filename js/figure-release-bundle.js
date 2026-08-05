import {mergeAccessibilityRegistries} from './figure-accessibility-package-engine.js';
import {FIGURE_RELEASE_ASSET_LIMIT,assessFigureReleaseAssets,buildFigureReleaseBundleManifest,buildFigureReleaseFileEntries,buildFigureReleaseReadinessReport,buildFigureReleaseRegistry,safeReleasePath,summarizeFigureReleaseAssessments,validateFigureReleaseMetadata} from './figure-release-bundle-engine.js';
import {createStoredZip} from './zip-store.js';

const MEDIA_EDITOR_STORAGE_KEY='alp-media-assets-editor-v1';
const RELEASE_STORAGE_KEY='alp-figure-release-bundle-v1';
const $=id=>document.getElementById(id);
const clean=value=>String(value??'').replace(/\s+/g,' ').trim();
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
const clone=value=>JSON.parse(JSON.stringify(value??{}));
const state={registry:{assets:[]},selected:new Set(),manualFiles:new Map(),fileNames:new Map(),binaryById:{},blobsByPath:{},assessments:[],outputs:null,busy:false};

function readLocalRegistry(){try{return JSON.parse(localStorage.getItem(MEDIA_EDITOR_STORAGE_KEY)||'null')||{assets:[]};}catch{return {assets:[]};}}
function download(name,value,type='application/json'){
  const blob=value instanceof Blob?value:new Blob([typeof value==='string'?value:JSON.stringify(value,null,2)],{type}),url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function toast(message,tone='info'){dispatchEvent(new CustomEvent('alp:toast',{detail:{message,tone}}));}
function setError(messages=[],warnings=[]){$('releaseErrors').innerHTML=[...messages.map(message=>`<p>${escapeHtml(message)}</p>`),...warnings.map(message=>`<p class="warning">${escapeHtml(message)}</p>`)].join('');}
function selectedAssets(){return (state.registry.assets||[]).filter(asset=>state.selected.has(clean(asset.id)));}
function metadataFor(asset){return validateFigureReleaseMetadata(asset);}
function basename(path=''){return safeReleasePath(path).split('/').pop()||'';}
function formatBytes(value=0){return `${(Number(value||0)/1024/1024).toFixed(2)} MB`;}
function clearOutputs(){state.binaryById={};state.blobsByPath={};state.assessments=[];state.outputs=null;renderVerification();renderSummary();}

function currentCandidates(){
  const query=clean($('releaseSearch').value).toLowerCase(),type=clean($('releaseTypeFilter').value),filter=clean($('releaseMetadataFilter').value);
  return (state.registry.assets||[]).filter(asset=>{
    const metadata=metadataFor(asset),haystack=[asset.id,asset.type,asset.title?.en,asset.title?.ko,asset.delivery?.path,asset.source?.publisher,asset.source?.edition].map(value=>clean(value).toLowerCase()).join(' ');
    return (!query||haystack.includes(query))&&(!type||clean(asset.type)===type)&&(!filter||(filter==='ready'?metadata.ready:!metadata.ready));
  }).sort((a,b)=>Number(metadataFor(b).ready)-Number(metadataFor(a).ready)||clean(a.id).localeCompare(clean(b.id)));
}
function renderTypes(){
  const current=$('releaseTypeFilter').value,types=[...new Set((state.registry.assets||[]).map(asset=>clean(asset.type)).filter(Boolean))].sort();
  $('releaseTypeFilter').innerHTML='<option value="">전체 유형</option>'+types.map(type=>`<option value="${escapeHtml(type)}">${escapeHtml(type)}</option>`).join('');if(types.includes(current))$('releaseTypeFilter').value=current;
}
function renderCandidates(){
  const rows=currentCandidates();$('releaseCandidateCount').textContent=`${rows.length}개`;
  $('releaseCandidateList').innerHTML=rows.map(asset=>{
    const metadata=metadataFor(asset),issues=[...metadata.blockers,...metadata.warnings].slice(0,3).join(' · ');
    return `<label class="figure-release-card" data-ready="${metadata.ready}"><input type="checkbox" data-release-id="${escapeHtml(asset.id)}" ${state.selected.has(clean(asset.id))?'checked':''}><span><strong>${escapeHtml(asset.title?.ko||asset.title?.en||asset.id)}</strong><small>${escapeHtml(asset.id)} · ${escapeHtml(asset.type||'figure')}</small><small>${escapeHtml(metadata.path||'Delivery 경로 없음')}</small>${issues?`<small>${escapeHtml(issues)}</small>`:''}</span><span class="release-meta-state">${metadata.ready?'준비':'차단'}</span></label>`;
  }).join('')||'<div class="figure-release-empty"><strong>일치하는 Figure가 없습니다.</strong><p>필터 또는 데이터셋을 확인하세요.</p></div>';
}
function renderSummary(){
  const assets=state.registry.assets||[],metadataReady=assets.filter(asset=>metadataFor(asset).ready).length,summary=summarizeFigureReleaseAssessments(state.assessments);
  $('releaseRegistryCount').textContent=assets.length;$('releaseSelectedCount').textContent=state.selected.size;$('releaseMetadataReady').textContent=metadataReady;$('releaseBinaryReady').textContent=summary.ready;$('releaseBlockedCount').textContent=summary.blocked;$('releaseTotalBytes').textContent=formatBytes(summary.totalBytes);
}
function assessmentDetails(row){return [...row.blockers,...row.warnings].join(' · ')||'모든 Release 검증 통과';}
function renderVerification(){
  const rows=state.assessments;
  $('releaseVerificationRows').innerHTML=rows.length?rows.map(row=>`<tr><td><strong>${escapeHtml(row.id)}</strong><small>${escapeHtml(row.asset.type||'figure')}</small></td><td>${escapeHtml(row.path||'—')}</td><td>${row.metadata.ready?'완료':'차단'}<small>${escapeHtml(row.metadata.blockers.join(', ')||row.metadata.warnings.join(', ')||'검수 완료')}</small></td><td>${row.binary.ready?'검증됨':'차단'}<small>${escapeHtml(row.binary.checksum||row.binary.blockers.join(', ')||'체크섬 없음')} · ${escapeHtml(formatBytes(row.binary.bytes))}</small></td><td><span class="figure-release-result ${row.ready?'ready':'blocked'}">${row.ready?'READY':'BLOCKED'}</span><small>${escapeHtml(assessmentDetails(row))}</small></td></tr>`).join(''):'<tr><td colspan="5">검증 결과 없음</td></tr>';
  const summary=summarizeFigureReleaseAssessments(rows),selected=state.selected.size,valid=selected>0&&rows.length===selected&&summary.blocked===0&&!state.busy;
  $('buildFigureReleaseBundle').disabled=!valid;$('releaseValidationState').textContent=state.busy?'검증 중':!rows.length?'검증 대기':valid?'Bundle 생성 가능':`차단 ${summary.blocked}개`;
  const outputReady=Boolean(state.outputs);for(const id of ['downloadFigureReleaseZip','downloadFigureReleaseManifest','downloadFigureReleaseReport','downloadFigureReleaseRegistry'])$(id).disabled=!outputReady;
}
function renderAll(){renderTypes();renderCandidates();renderSummary();renderVerification();}

function registerManualFiles(files=[]){
  state.manualFiles.clear();state.fileNames.clear();
  for(const file of files){
    const raw=safeReleasePath(file.webkitRelativePath||file.name),aliases=new Set([raw,safeReleasePath(file.name)]);
    const marker=raw.indexOf('assets/figures/');if(marker>=0)aliases.add(raw.slice(marker));
    for(const alias of aliases)if(alias)state.manualFiles.set(alias,file);
    const name=basename(file.name),bucket=state.fileNames.get(name)||[];bucket.push(file);state.fileNames.set(name,bucket);
  }
}
function manualFileFor(path=''){
  const safe=safeReleasePath(path),exact=state.manualFiles.get(safe);if(exact)return exact;
  for(const [alias,file] of state.manualFiles)if(alias.endsWith(`/${safe}`)||safe.endsWith(`/${alias}`))return file;
  const rows=state.fileNames.get(basename(safe))||[];return rows.length===1?rows[0]:null;
}
async function resolveImage(asset={}){
  const path=safeReleasePath(asset.delivery?.path),manual=manualFileFor(path);
  if(manual)return {blob:manual,path,source:'local-file',fileName:manual.name};
  const response=await fetch(path,{cache:'no-store'});if(!response.ok)throw new Error(`HTTP ${response.status}`);
  return {blob:await response.blob(),path,source:'delivery-fetch',fileName:basename(path)};
}
async function sha256(blob){const hash=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());return `sha256:${[...new Uint8Array(hash)].map(byte=>byte.toString(16).padStart(2,'0')).join('')}`;}
async function dimensions(blob){
  if(typeof createImageBitmap==='function'){const bitmap=await createImageBitmap(blob);try{return {width:bitmap.width,height:bitmap.height};}finally{bitmap.close();}}
  const url=URL.createObjectURL(blob),image=new Image();try{await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('PNG 디코딩 실패'));image.src=url;});return {width:image.naturalWidth,height:image.naturalHeight};}finally{image.src='';URL.revokeObjectURL(url);}
}
async function verifySelected(){
  const assets=selectedAssets();if(!assets.length){setError(['검증할 Figure를 선택하세요.']);return;}
  state.busy=true;state.outputs=null;state.binaryById={};state.blobsByPath={};state.assessments=[];renderVerification();setError([]);
  for(let index=0;index<assets.length;index+=1){
    const asset=assets[index],id=clean(asset.id),path=safeReleasePath(asset.delivery?.path);$('figureReleaseStatus').textContent=`PNG 검증 중 ${index+1}/${assets.length} · ${id}`;
    try{
      const resolved=await resolveImage(asset),blob=resolved.blob,{width,height}=await dimensions(blob),checksum=await sha256(blob),mimeType=clean(blob.type)||'application/octet-stream';
      state.binaryById[id]={exists:true,path,mimeType,bytes:blob.size,width,height,checksum,source:resolved.source,fileName:resolved.fileName};state.blobsByPath[path]=blob;
    }catch(error){state.binaryById[id]={exists:false,path,mimeType:'',bytes:0,width:0,height:0,checksum:'',source:'unresolved',error:error.message};}
  }
  state.assessments=assessFigureReleaseAssets(assets,state.binaryById);state.busy=false;renderSummary();renderVerification();
  const summary=summarizeFigureReleaseAssessments(state.assessments);$('figureReleaseStatus').textContent=`${assets.length}개 검증 · READY ${summary.ready}개 · 차단 ${summary.blocked}개`;setError(state.assessments.flatMap(row=>row.blockers.map(value=>`${row.id}: ${value}`)).slice(0,12),state.assessments.flatMap(row=>row.warnings.map(value=>`${row.id}: ${value}`)).slice(0,8));
}
async function buildBundle(){
  try{
    state.busy=true;renderVerification();const manifest=buildFigureReleaseBundleManifest(state.registry,state.assessments,{releaseVersion:$('releaseVersion').value,releaser:$('releaseReleaser').value,note:$('releaseNote').value}),report=buildFigureReleaseReadinessReport(manifest,state.assessments),registry=buildFigureReleaseRegistry(state.registry,manifest),files=buildFigureReleaseFileEntries(state.registry,manifest,report,state.blobsByPath),zip=await createStoredZip(files,{date:new Date(manifest.generatedAt)});
    state.outputs={manifest,report,registry,zip};localStorage.setItem(RELEASE_STORAGE_KEY,JSON.stringify({bundleId:manifest.bundleId,bundleFingerprint:manifest.bundleFingerprint,releaseVersion:manifest.releaseVersion,generatedAt:manifest.generatedAt,assetCount:manifest.summary.assetCount,totalBytes:manifest.summary.totalBytes}));$('releaseManifestPreview').textContent=JSON.stringify(manifest,null,2);toast('Figure Release Bundle을 생성했습니다.','success');
  }catch(error){setError([error.message]);}finally{state.busy=false;renderVerification();}
}

$('releaseSearch').addEventListener('input',renderCandidates);$('releaseTypeFilter').addEventListener('change',renderCandidates);$('releaseMetadataFilter').addEventListener('change',renderCandidates);
$('releaseCandidateList').addEventListener('change',event=>{const id=event.target?.dataset?.releaseId;if(!id)return;if(event.target.checked){if(state.selected.size>=FIGURE_RELEASE_ASSET_LIMIT){event.target.checked=false;setError([`한 Bundle에는 최대 ${FIGURE_RELEASE_ASSET_LIMIT}개 자산만 선택할 수 있습니다.`]);return;}state.selected.add(id);}else state.selected.delete(id);clearOutputs();renderCandidates();});
$('selectReleaseReady').addEventListener('click',()=>{for(const asset of currentCandidates()){if(!metadataFor(asset).ready)continue;if(state.selected.size>=FIGURE_RELEASE_ASSET_LIMIT)break;state.selected.add(clean(asset.id));}clearOutputs();renderCandidates();});
$('clearReleaseSelection').addEventListener('click',()=>{state.selected.clear();clearOutputs();renderCandidates();});
$('releaseImageFiles').addEventListener('change',event=>{registerManualFiles([...event.target.files]);clearOutputs();$('figureReleaseStatus').textContent=`로컬 PNG ${event.target.files.length}개 준비 · Figure를 선택해 검증하세요.`;});
$('releaseRegistryFile').addEventListener('change',async event=>{try{const file=event.target.files[0];if(!file)return;const payload=JSON.parse(await file.text());if(!Array.isArray(payload.assets))throw new Error('media-assets.json의 assets 배열이 없습니다.');state.registry=payload;state.selected.clear();clearOutputs();renderAll();$('figureReleaseStatus').textContent=`승인 데이터셋 ${payload.assets.length}개 로드 · ${file.name}`;}catch(error){setError([error.message]);}});
$('verifyReleaseAssets').addEventListener('click',verifySelected);$('buildFigureReleaseBundle').addEventListener('click',buildBundle);
$('downloadFigureReleaseZip').addEventListener('click',()=>state.outputs&&download(`${state.outputs.manifest.bundleId}.zip`,state.outputs.zip,'application/zip'));
$('downloadFigureReleaseManifest').addEventListener('click',()=>state.outputs&&download(`${state.outputs.manifest.bundleId}-manifest.json`,state.outputs.manifest));
$('downloadFigureReleaseReport').addEventListener('click',()=>state.outputs&&download(`${state.outputs.manifest.bundleId}-readiness.json`,state.outputs.report));
$('downloadFigureReleaseRegistry').addEventListener('click',()=>state.outputs&&download('media-assets.json',state.outputs.registry));

async function load(){
  try{
    const base=await fetch('data/media-assets.json',{cache:'no-store'}).then(response=>{if(!response.ok)throw new Error(`HTTP ${response.status}`);return response.json();}),editor=readLocalRegistry();state.registry=mergeAccessibilityRegistries(base,editor);renderAll();$('figureReleaseStatus').textContent=`${state.registry.assets.length}개 자산 · 로컬 검수 override ${editor.assets?.length||0}개 포함`;
  }catch(error){$('figureReleaseStatus').textContent=`로딩 실패: ${error.message}`;setError([error.message]);}
}
load();
