import { evaluateGoldenDataset } from './golden-dataset-quality.js';
import { evaluateGoldenAuthoringDocument } from './golden-authoring-status.js';
import { buildGoldenOperationsModel } from './golden-operations-dashboard-engine.js';
import { buildGoldenTaskInbox,appendGoldenHistory,calculateGoldenVelocity } from './golden-task-inbox.js';
import {COLLAB_KEYS} from './content-studio-collaboration.js';
import {readReviewStore} from './review-workflow-engine.js';
import {buildGoldenCollaborationDashboard,filterGoldenCollaborationQuestions} from './golden-collaboration-dashboard.js';

const $=selector=>document.querySelector(selector);
const HISTORY_KEY='alp.golden.operations.history.v1';
let model=null,inbox=null,history=[],collaboration=null;

function escapeHtml(value){return String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));}
function readJson(key,fallback){try{return JSON.parse(localStorage.getItem(key)||'null')??fallback;}catch{return fallback;}}
function readHistory(){return readJson(HISTORY_KEY,[]);}
function writeHistory(value){localStorage.setItem(HISTORY_KEY,JSON.stringify(value));}

function renderKpis(){
  const items=[['목표',model.kpis.target],['제작',`${model.kpis.created} · ${model.kpis.productionRate}%`],['남음',model.kpis.remaining],['작성 완료',model.kpis.authored],['승인',model.kpis.approved],['Health',`${model.kpis.health}/100`],['오류 / 경고',`${model.kpis.errors} / ${model.kpis.warnings}`]];
  $('#goldenKpis').innerHTML=items.map(([label,value])=>`<article class="kpi-card"><strong>${value}</strong><span>${label}</span></article>`).join('');
  const collab=[['담당 배정',collaboration.summary.assigned],['미배정',collaboration.summary.unassigned],['편집 잠금',collaboration.summary.locked],['미해결 댓글',collaboration.summary.unresolvedComments],['Release Ready',`${collaboration.summary.releaseReady}/${collaboration.summary.totalBatches}`]];
  $('#collaborationKpis').innerHTML=collab.map(([label,value])=>`<article class="kpi-card"><strong>${value}</strong><span>${label}</span></article>`).join('');
}
function renderBatches(){
  const filter=$('#batchFilter').value;
  const rows=model.batches.filter(item=>filter==='all'||item.status===filter);
  $('#batchBoard').innerHTML=rows.map(item=>`<article class="batch-card"><header><strong>${escapeHtml(item.batchId)}</strong><span class="badge">${item.status}</span></header><div class="progress" style="color:#64748b"><span style="width:${item.completionRate}%"></span></div><footer><span>${item.complete}/${item.questions} 승인</span><span>${item.completionRate}% · Health ${item.health}</span></footer></article>`).join('')||'<p>해당 상태의 배치가 없습니다.</p>';
}
function renderGrid(){
  const query=$('#questionSearch').value.trim().toLowerCase();
  const rows=model.grid.filter(item=>!query||item.id.toLowerCase().includes(query)||String(item.number||'').includes(query));
  $('#questionGrid').innerHTML=rows.map(item=>`<button class="question-cell" data-state="${item.state}" title="${escapeHtml(item.id)} · ${item.state} · ${item.completionRate||0}%" data-url="content-studio.html?question=${encodeURIComponent(item.id)}">${String(item.number||item.id.match(/\d+$/)?.[0]||'').padStart(3,'0')}</button>`).join('');
  $('#questionGrid').querySelectorAll('[data-url]').forEach(button=>button.addEventListener('click',()=>location.href=button.dataset.url));
}
function renderOperations(){
  const max=Math.max(1,...model.heatmap.map(item=>item.count));
  $('#fieldHeatmap').innerHTML=model.heatmap.slice(0,10).map(item=>`<div class="heat-row"><span>${escapeHtml(item.label)}</span><div class="heat-bar"><span style="width:${Math.round(item.count/max*100)}%"></span></div><strong>${item.count}</strong></div>`).join('')||'<p>미작성 필드가 없습니다.</p>';
  $('#todayTasks').innerHTML=model.todayTasks.map(item=>`<div class="task-item"><span>${escapeHtml(item.label)}</span><strong>${item.count}</strong></div>`).join('')||'<p>오늘 처리할 미작성 항목이 없습니다.</p>';
  const colors={missing:'#e2e8f0',planned:'#cbd5e1',authoring:'#fde68a',review:'#bfdbfe',approved:'#bbf7d0'};
  const labels={missing:'미제작',planned:'계획',authoring:'작성 중',review:'검수',approved:'승인'};
  $('#questionLegend').innerHTML=Object.keys(colors).map(key=>`<span style="--state:${colors[key]}">${labels[key]} ${model.statusCounts[key]}</span>`).join('');
}
function renderTaskInbox(){
  const filter=$('#taskFilter').value;
  const rows=inbox.tasks.filter(item=>filter==='all'||item.kind===filter).slice(0,20);
  $('#taskInbox').innerHTML=rows.map(item=>`<a class="inbox-row" href="${item.url}"><span><strong>${escapeHtml(item.questionId)}</strong><small>${escapeHtml(item.label)} · ${escapeHtml(item.batchId)}</small></span><span class="priority ${item.blocking?'blocking':''}">${item.blocking?'BLOCK':'P'+item.priority}</span></a>`).join('')||'<p>선택한 유형의 작업이 없습니다.</p>';
}
function renderForecast(){
  const velocity=calculateGoldenVelocity(history,model.kpis.remaining);
  $('#velocitySummary').innerHTML=`<strong>${velocity.perDay}</strong><span>문제 / 일</span><strong>${velocity.estimatedDays??'-'}</strong><span>예상 남은 일수</span><small>속도 변화 ${velocity.trend>0?'+':''}${velocity.trend}</small>`;
  const recent=history.slice(-7).reverse();
  $('#healthTrend').innerHTML=recent.map(item=>`<div><span>${escapeHtml(item.date)}</span><strong>${item.health}/100</strong><small>제작 ${item.created} · 승인 ${item.approved}</small></div>`).join('')||'<p>아직 추세 데이터가 없습니다.</p>';
}
function renderCollaboration(){
  const assignee=$('#assigneeFilter').value,state=$('#collaborationFilter').value;
  const rows=filterGoldenCollaborationQuestions(collaboration.questions,{assignee,state}).slice(0,40);
  $('#collaborationQueue').innerHTML=rows.map(item=>`<a href="content-studio.html?question=${encodeURIComponent(item.id)}" class="collaboration-row"><span><strong>${escapeHtml(item.id)}</strong><small>${escapeHtml(item.assignee||'미배정')} · ${escapeHtml(item.assignmentStatus)}${item.dueDate?` · Due ${escapeHtml(item.dueDate)}`:''}</small></span><span class="collaboration-flags">${item.lock?`<b>🔒 ${escapeHtml(item.lock.owner)}</b>`:''}${item.unresolvedComments?`<b>💬 ${item.unresolvedComments}</b>`:''}</span></a>`).join('')||'<p>조건에 맞는 협업 작업이 없습니다.</p>';
}
function renderReleaseGates(){
  $('#releaseGateBoard').innerHTML=collaboration.batches.map(item=>`<article class="release-card" data-ready="${item.gate.ready}"><header><strong>${escapeHtml(item.batchId)}</strong><span>${item.gate.ready?'Release Ready':'Blocked'}</span></header><div class="gate-metrics"><span>Reference ${item.gate.reference}%</span><span>Concept ${item.gate.concept}%</span><span>Translation ${item.gate.translation}%</span><span>Review ${item.gate.review}%</span></div><p>${item.blockers.length?escapeHtml(item.blockers.join(' · ')):'모든 Release Gate 통과'}</p><footer>배정 ${item.assigned}/${item.questions} · 잠금 ${item.locked} · 댓글 ${item.unresolved}</footer></article>`).join('')||'<p>배치 정보가 없습니다.</p>';
}
async function load(){
  try{
    const manifest=await fetch('data/golden/manifest.json',{cache:'no-store'}).then(response=>{if(!response.ok)throw new Error('Golden manifest load failed.');return response.json();});
    const documents=await Promise.all(manifest.files.map(async file=>({file,document:await fetch(`data/golden/${file}`,{cache:'no-store'}).then(response=>response.json())})));
    const qualityReports=documents.map(({file,document})=>evaluateGoldenDataset(document,file));
    const authoringReports=documents.map(({file,document})=>evaluateGoldenAuthoringDocument(document,file));
    model=buildGoldenOperationsModel({qualityReports,authoringReports,targetQuestions:manifest.targetQuestions||104,prefix:manifest.prefix||'FAA-ATP-SU6-'});
    collaboration=buildGoldenCollaborationDashboard({documents,assignments:readJson(COLLAB_KEYS.assignments,{}),locks:readJson(COLLAB_KEYS.locks,{}),comments:readJson(COLLAB_KEYS.comments,[]),reviewStore:readReviewStore()});
    inbox=buildGoldenTaskInbox(model);
    history=appendGoldenHistory(readHistory(),{created:model.kpis.created,approved:model.kpis.approved,health:model.kpis.health});
    writeHistory(history);
    $('#assigneeFilter').innerHTML='<option value="all">전체 담당자</option><option value="unassigned">미배정</option>'+collaboration.assignees.map(name=>`<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join('');
    renderKpis();renderBatches();renderGrid();renderOperations();renderTaskInbox();renderForecast();renderCollaboration();renderReleaseGates();
    $('#dashboardStatus').textContent=`${manifest.files.length}개 Golden 파일 · 우선 작업 ${inbox.total}건 · Release Ready ${collaboration.summary.releaseReady}개 배치`;
  }catch(error){$('#dashboardStatus').textContent=`대시보드 로딩 실패: ${error.message}`;}
}
$('#batchFilter').addEventListener('change',renderBatches);
$('#questionSearch').addEventListener('input',renderGrid);
$('#taskFilter').addEventListener('change',renderTaskInbox);
$('#assigneeFilter').addEventListener('change',renderCollaboration);
$('#collaborationFilter').addEventListener('change',renderCollaboration);
load();
