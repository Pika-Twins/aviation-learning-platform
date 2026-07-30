import {assessFigureAsset,buildFigureTags,filterFigureAssets,findFigureDuplicates,summarizeFigureAssets} from './figure-library-engine.js';

const $=selector=>document.querySelector(selector);
const escapeHtml=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
let assets=[],activeId='';

function renderSummary(){
  const summary=summarizeFigureAssets(assets);
  $('#summaryTotal').textContent=summary.total;
  $('#summaryReady').textContent=summary.ready;
  $('#summaryExtraction').textContent=summary.pendingExtraction;
  $('#summaryReview').textContent=summary.reviewRequired;
  $('#summaryDuplicates').textContent=summary.duplicateGroups;
  $('#summaryReadiness').textContent=`${summary.averageReadiness}%`;
}

function renderFilters(){
  const statuses=[...new Set(assets.map(item=>item.status).filter(Boolean))].sort();
  const tags=[...new Set(assets.flatMap(buildFigureTags))].sort((a,b)=>a.localeCompare(b));
  $('#statusFilter').innerHTML='<option value="">전체 상태</option>'+statuses.map(value=>`<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join('');
  $('#tagFilter').innerHTML='<option value="">전체 태그</option>'+tags.map(value=>`<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join('');
}

function currentRows(){
  return filterFigureAssets(assets,{query:$('#figureSearch').value,status:$('#statusFilter').value,tag:$('#tagFilter').value,sort:$('#sortOrder').value});
}

function renderGrid(){
  const rows=currentRows();
  $('#resultCount').textContent=`${rows.length}개`;
  $('#figureGrid').innerHTML=rows.map(item=>{
    const source=[item.source?.publisher,item.source?.edition,item.source?.figure?`Figure ${item.source.figure}`:''].filter(Boolean).join(' · ');
    return `<button type="button" class="figure-card" data-figure-id="${escapeHtml(item.id)}" data-active="${item.id===activeId}">
      <div class="figure-preview"><img src="${escapeHtml(item.delivery?.path||'')}" alt="" loading="lazy"><span>${escapeHtml(item.status||'unknown')}</span></div>
      <div class="figure-card-body"><div><p class="eyebrow">${escapeHtml(item.type||'figure')}</p><h3>${escapeHtml(item.title)}</h3></div><strong>${item.readiness}%</strong></div>
      <p>${escapeHtml(source||'출처 정보 없음')}</p>
      <div class="figure-meta"><span>문제 ${item.usageCount}</span><span>Concept ${item.conceptCount}</span><span>차단 ${item.blockers.length}</span></div>
    </button>`;
  }).join('')||'<div class="empty-state"><strong>일치하는 Figure가 없습니다.</strong><p>검색어 또는 필터를 조정하세요.</p></div>';
  if(activeId&&!rows.some(item=>item.id===activeId)){activeId='';renderDetail();}
}

function renderDetail(){
  const raw=assets.find(item=>item.id===activeId);
  $('#detailEmpty').hidden=Boolean(raw);
  $('#detailContent').hidden=!raw;
  if(!raw)return;
  const item=assessFigureAsset(raw),duplicates=findFigureDuplicates(assets).filter(group=>group.assetIds.includes(item.id));
  const source=item.source||{},delivery=item.delivery||{},usage=item.usage||{},review=item.review||{};
  $('#detailContent').innerHTML=`
    <p class="eyebrow">${escapeHtml(item.id)}</p><h2>${escapeHtml(item.title)}</h2>
    <div class="readiness"><div><span>준비도</span><strong>${item.readiness}%</strong></div><progress max="100" value="${item.readiness}">${item.readiness}%</progress></div>
    <img class="detail-image" src="${escapeHtml(delivery.path||'')}" alt="${escapeHtml(delivery.alt?.ko||delivery.alt?.en||item.title)}">
    <dl><div><dt>상태</dt><dd>${escapeHtml(item.status||'unknown')}</dd></div><div><dt>출처</dt><dd>${escapeHtml([source.publisher,source.edition].filter(Boolean).join(' · ')||'미지정')}</dd></div><div><dt>위치</dt><dd>${escapeHtml([source.figure&&`Figure ${source.figure}`,source.printedPage&&`p.${source.printedPage}`,source.colorPage&&`color p.${source.colorPage}`].filter(Boolean).join(' · ')||'미지정')}</dd></div><div><dt>Delivery</dt><dd>${escapeHtml(delivery.path||'미지정')}</dd></div></dl>
    <section><h3>차단 항목</h3><div class="tag-list">${item.blockers.map(value=>`<span data-kind="blocker">${escapeHtml(value)}</span>`).join('')||'<span data-kind="ready">없음</span>'}</div></section>
    <section><h3>연결 문제</h3><div class="link-list">${(usage.questionIds||[]).map(id=>`<a href="content-studio.html?question=${encodeURIComponent(id)}">${escapeHtml(id)}</a>`).join('')||'<p>연결된 문제가 없습니다.</p>'}</div></section>
    <section><h3>Concept</h3><div class="tag-list">${(usage.conceptIds||[]).map(id=>`<span>${escapeHtml(id)}</span>`).join('')||'<p>연결된 Concept가 없습니다.</p>'}</div></section>
    <section><h3>검수</h3><p>${review.required?'필수':'완료 또는 불필요'}</p><ul>${(review.reasons||[]).map(reason=>`<li>${escapeHtml(reason)}</li>`).join('')}</ul></section>
    <section><h3>중복 후보</h3>${duplicates.length?duplicates.map(group=>`<p><strong>${escapeHtml(group.key)}</strong><br>${group.assetIds.map(escapeHtml).join(', ')}</p>`).join(''):'<p>감지된 중복이 없습니다.</p>'}</section>`;
}

function refresh(){renderGrid();renderDetail();}

['figureSearch','statusFilter','tagFilter','sortOrder'].forEach(id=>$('#'+id).addEventListener(id==='figureSearch'?'input':'change',refresh));
$('#clearFilters').addEventListener('click',()=>{$('#figureSearch').value='';$('#statusFilter').value='';$('#tagFilter').value='';$('#sortOrder').value='readiness';refresh();});
document.addEventListener('click',event=>{const id=event.target.closest('[data-figure-id]')?.dataset.figureId;if(!id)return;activeId=id;renderGrid();renderDetail();});

async function load(){
  try{
    const payload=await fetch('data/media-assets.json',{cache:'no-store'}).then(response=>{if(!response.ok)throw new Error(`HTTP ${response.status}`);return response.json();});
    assets=Array.isArray(payload.assets)?payload.assets:[];
    renderSummary();renderFilters();renderGrid();
    $('#libraryStatus').textContent=`${assets.length}개 자산 · ${payload.dataset?.updatedAt||'업데이트 날짜 미지정'}`;
  }catch(error){$('#libraryStatus').textContent=`로딩 실패: ${error.message}`;}
}
load();
