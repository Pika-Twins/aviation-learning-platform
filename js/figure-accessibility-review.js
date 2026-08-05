import {MEDIA_EDITOR_STORAGE_KEY} from './content-studio-media-registry.js';
import {assessAccessibilityAsset,buildAccessibilityReviewReport,filterAccessibilityAssets,reopenAccessibilityReview,summarizeAccessibilityAssets,updateAccessibilityAsset,upsertAccessibilityRegistry} from './figure-accessibility-review-engine.js';

const $=selector=>document.querySelector(selector);
const clean=value=>String(value??'').replace(/\s+/g,' ').trim();
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
const labels={incomplete:'미완성',suggested:'자동 초안',edited:'수정됨',reviewed:'검수 완료',missing:'누락'};
let payload={assets:[]},assets=[],editorRegistry={schemaVersion:'1.0.0',dataset:{id:'alp-media-assets-editor'},assets:[]},activeId='';

function readEditorRegistry(){try{return JSON.parse(localStorage.getItem(MEDIA_EDITOR_STORAGE_KEY)||'null')||editorRegistry;}catch{return editorRegistry;}}
function currentRows(){return filterAccessibilityAssets(assets,{query:$('#accessibilitySearch').value,status:$('#accessibilityStatusFilter').value,type:$('#accessibilityTypeFilter').value,sort:$('#accessibilitySort').value});}
function activeRaw(){return assets.find(item=>item.id===activeId)||null;}
function formValues(){return {titleEn:$('#accessibilityTitleEn').value,titleKo:$('#accessibilityTitleKo').value,altEn:$('#accessibilityAltEn').value,altKo:$('#accessibilityAltKo').value};}
function downloadJson(value,fileName){const blob=new Blob([JSON.stringify(value,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=fileName;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),0);}
function toast(message,tone='success'){dispatchEvent(new CustomEvent('alp:toast',{detail:{message,tone}}));}

function renderSummary(){
  const summary=summarizeAccessibilityAssets(assets);
  $('#accessibilityTotal').textContent=summary.total;
  $('#accessibilityIncomplete').textContent=summary.incomplete;
  $('#accessibilitySuggested').textContent=summary.suggested;
  $('#accessibilityEdited').textContent=summary.edited;
  $('#accessibilityReviewed').textContent=summary.reviewed;
  $('#accessibilityConfidence').textContent=`${summary.averageConfidence}%`;
}
function renderTypeFilter(){
  const current=$('#accessibilityTypeFilter').value,types=[...new Set(assets.map(item=>clean(item.type)).filter(Boolean))].sort();
  $('#accessibilityTypeFilter').innerHTML='<option value="">전체 유형</option>'+types.map(value=>`<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join('');
  if(types.includes(current))$('#accessibilityTypeFilter').value=current;
}
function renderQueue(){
  const rows=currentRows();
  $('#accessibilityResultCount').textContent=`${rows.length}개`;
  $('#accessibilityQueue').innerHTML=rows.map(item=>`<button type="button" class="accessibility-queue-card" data-accessibility-id="${escapeHtml(item.id)}" data-active="${item.id===activeId}" role="option" aria-selected="${item.id===activeId}">
    <img src="${escapeHtml(item.delivery?.path||'')}" alt="" loading="lazy">
    <span class="queue-copy"><strong>${escapeHtml(item.displayTitle)}</strong><small>${escapeHtml(item.id)} · ${escapeHtml(item.type||'figure')} · 근거 ${item.confidence}%</small></span>
    <span class="queue-state" data-status="${item.status}">${labels[item.status]||item.status}</span>
  </button>`).join('')||'<div class="accessibility-empty"><strong>일치하는 검수 대상이 없습니다.</strong><p>검색어나 필터를 조정하세요.</p></div>';
  $('#accessibilityQueue').querySelectorAll('img').forEach(image=>image.addEventListener('error',()=>{image.hidden=true;}));
  if(activeId&&!rows.some(item=>item.id===activeId)){activeId=rows[0]?.id||'';renderDetail();}
}
function evidenceHtml(item){
  const draft=item.source?.textDraft||{},evidence=draft.evidence||{},caption=clean(evidence.caption),structure=evidence.structure||{},chart=evidence.chart||{};
  const rows=[
    ['초안 방식',draft.method||'수동 작성 또는 기존 자산'],
    ['근거 신뢰도',`${item.confidence}%`],
    ['Figure 종류',evidence.kind||item.type||'figure'],
    ['Figure 번호',evidence.figureNumber||item.source?.figure||'미지정'],
    ['원본 페이지',evidence.sourcePage||item.source?.sourcePage||item.source?.printedPage||'미지정'],
    ['캡션',caption||'감지된 캡션 없음'],
    ['구조 Evidence',Object.keys(structure).length?JSON.stringify(structure):'없음'],
    ['차트 Evidence',Object.keys(chart).length?JSON.stringify(chart):'없음']
  ];
  return rows.map(([term,value])=>`<p><strong>${escapeHtml(term)}</strong><br>${escapeHtml(value)}</p>`).join('');
}
function renderFieldStatus(item){
  $('#accessibilityFieldStatus').innerHTML=Object.entries(item.fieldStates).map(([field,state])=>`<span>${escapeHtml(field)} · ${labels[state]||state}</span>`).join('');
}
function fillDetail(item){
  $('#accessibilityAssetId').textContent=item.id;
  $('#accessibilityAssetTitle').textContent=item.displayTitle;
  $('#accessibilityState').textContent=`${labels[item.status]||item.status} · 근거 ${item.confidence}%`;
  $('#accessibilityState').dataset.status=item.status;
  $('#accessibilityTitleEn').value=item.values.titleEn;
  $('#accessibilityTitleKo').value=item.values.titleKo;
  $('#accessibilityAltEn').value=item.values.altEn;
  $('#accessibilityAltKo').value=item.values.altKo;
  $('#suggestionTitleEn').textContent=item.suggestions.titleEn||'자동 제안 없음';
  $('#suggestionTitleKo').textContent=item.suggestions.titleKo||'자동 제안 없음';
  $('#suggestionAltEn').textContent=item.suggestions.altEn||'자동 제안 없음';
  $('#suggestionAltKo').textContent=item.suggestions.altKo||'자동 제안 없음';
  $('#accessibilityReviewer').value=item.reviewer||'';
  $('#accessibilityNote').value=item.note||'';
  const image=$('#accessibilityImage'),fallback=$('#accessibilityImageFallback');image.hidden=false;fallback.hidden=true;image.src=item.delivery?.path||'';image.alt=item.values.altKo||item.values.altEn||item.displayTitle;
  image.onerror=()=>{image.hidden=true;fallback.hidden=false;};
  const source=item.source||{};
  $('#accessibilitySourceMeta').innerHTML=[['Delivery',item.delivery?.path||'미지정'],['출처',[source.publisher,source.edition].filter(Boolean).join(' · ')||'미지정'],['위치',[source.figure&&`Figure ${source.figure}`,source.printedPage&&`p.${source.printedPage}`,source.sourcePage&&`PDF p.${source.sourcePage}`].filter(Boolean).join(' · ')||'미지정'],['연결 문제',`${(item.usage?.questionIds||[]).length}개`]].map(([term,value])=>`<div><dt>${escapeHtml(term)}</dt><dd>${escapeHtml(value)}</dd></div>`).join('');
  $('#accessibilityEvidence').innerHTML=evidenceHtml(item);
  $('#accessibilityReviewReasons').innerHTML=(item.review?.reasons||[]).map(reason=>`<li>${escapeHtml(reason)}</li>`).join('')||'<li>남아 있는 자산 검수 사유가 없습니다.</li>';
  renderFieldStatus(item);
  $('#reopenAccessibilityReview').disabled=!item.reviewed;
  $('#markAccessibilityReviewed').disabled=!item.complete;
  $('#accessibilityErrors').innerHTML='';
}
function renderDetail(){
  const raw=activeRaw();$('#accessibilityEmpty').hidden=Boolean(raw);$('#accessibilityForm').hidden=!raw;if(!raw)return;
  fillDetail(assessAccessibilityAsset(raw));
}
function renderAll(){renderSummary();renderTypeFilter();renderQueue();renderDetail();}

function previewForm(){
  const raw=activeRaw();if(!raw)return;
  try{
    const preview=assessAccessibilityAsset(updateAccessibilityAsset(raw,formValues(),{reviewed:false,reviewer:$('#accessibilityReviewer').value,note:$('#accessibilityNote').value,now:raw.source?.accessibilityReview?.updatedAt||new Date().toISOString()}));
    $('#accessibilityState').textContent=`${labels[preview.status]||preview.status} · 근거 ${preview.confidence}%`;
    $('#accessibilityState').dataset.status=preview.status;
    renderFieldStatus(preview);
    $('#markAccessibilityReviewed').disabled=!preview.complete;
    $('#reopenAccessibilityReview').disabled=true;
    $('#accessibilityErrors').innerHTML=preview.issues.length?`<p>${preview.issues.map(value=>escapeHtml(value)).join(', ')}</p>`:'';
  }catch(error){$('#accessibilityErrors').innerHTML=`<p>${escapeHtml(error.message)}</p>`;}
}
function persistAsset(asset,message){
  editorRegistry=upsertAccessibilityRegistry(readEditorRegistry(),asset);
  localStorage.setItem(MEDIA_EDITOR_STORAGE_KEY,JSON.stringify(editorRegistry));
  const index=assets.findIndex(item=>item.id===asset.id);if(index>=0)assets[index]=asset;else assets.push(asset);
  renderAll();toast(message);
}
function save(reviewed){
  const raw=activeRaw();if(!raw)return;
  try{
    const asset=updateAccessibilityAsset(raw,formValues(),{reviewed,reviewer:$('#accessibilityReviewer').value,note:$('#accessibilityNote').value});
    persistAsset(asset,reviewed?'Figure 접근성 검수를 완료했습니다.':'Figure 접근성 수정 내용을 저장했습니다.');
  }catch(error){$('#accessibilityErrors').innerHTML=`<p>${escapeHtml(error.message)}</p>`;}
}
function move(direction){
  const rows=currentRows(),index=rows.findIndex(item=>item.id===activeId);if(index<0)return;const next=rows[index+direction];if(!next)return;activeId=next.id;renderQueue();renderDetail();$('#accessibilityForm').scrollIntoView({behavior:'smooth',block:'start'});
}

['accessibilitySearch','accessibilityStatusFilter','accessibilityTypeFilter','accessibilitySort'].forEach(id=>$('#'+id).addEventListener(id==='accessibilitySearch'?'input':'change',()=>{renderQueue();renderDetail();}));
$('#accessibilityClearFilters').addEventListener('click',()=>{$('#accessibilitySearch').value='';$('#accessibilityStatusFilter').value='';$('#accessibilityTypeFilter').value='';$('#accessibilitySort').value='status';renderQueue();renderDetail();});
$('#accessibilityQueue').addEventListener('click',event=>{const id=event.target.closest('[data-accessibility-id]')?.dataset.accessibilityId;if(!id)return;activeId=id;renderQueue();renderDetail();});
document.querySelectorAll('[data-accessibility-field]').forEach(control=>control.addEventListener('input',previewForm));
$('#accessibilityReviewer').addEventListener('input',previewForm);$('#accessibilityNote').addEventListener('input',previewForm);
$('#applyAccessibilitySuggestions').addEventListener('click',()=>{const item=assessAccessibilityAsset(activeRaw()||{});for(const [field,value] of Object.entries(item.suggestions)){const control=$(`[data-accessibility-field="${field}"]`);if(control&&value)control.value=value;}previewForm();});
$('#saveAccessibilityDraft').addEventListener('click',()=>save(false));
$('#markAccessibilityReviewed').addEventListener('click',()=>save(true));
$('#reopenAccessibilityReview').addEventListener('click',()=>{const raw=activeRaw();if(!raw)return;persistAsset(reopenAccessibilityReview(raw,{reviewer:$('#accessibilityReviewer').value,note:$('#accessibilityNote').value}),'Figure 접근성 검수를 다시 열었습니다.');});
$('#accessibilityPrevious').addEventListener('click',()=>move(-1));$('#accessibilityNext').addEventListener('click',()=>move(1));
$('#exportAccessibilityReport').addEventListener('click',()=>downloadJson(buildAccessibilityReviewReport(assets),`alp-figure-accessibility-review-${new Date().toISOString().slice(0,10)}.json`));

async function load(){
  try{
    editorRegistry=readEditorRegistry();
    payload=await fetch('data/media-assets.json',{cache:'no-store'}).then(response=>{if(!response.ok)throw new Error(`HTTP ${response.status}`);return response.json();});
    assets=Array.isArray(payload.assets)?payload.assets:[];
    const requested=new URLSearchParams(location.search).get('asset');activeId=assets.some(item=>item.id===requested)?requested:(currentRows()[0]?.id||'');
    renderAll();
    const summary=summarizeAccessibilityAssets(assets);$('#reviewWorkspaceStatus').textContent=`${summary.total}개 자산 · 검수 필요 ${summary.reviewRequired}개 · 브라우저 로컬 registry에 저장`;
  }catch(error){$('#reviewWorkspaceStatus').textContent=`로딩 실패: ${error.message}`;$('#accessibilityErrors').innerHTML=`<p>${escapeHtml(error.message)}</p>`;}
}
load();
