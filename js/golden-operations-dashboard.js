import { evaluateGoldenDataset } from './golden-dataset-quality.js';
import { evaluateGoldenAuthoringDocument } from './golden-authoring-status.js';
import { buildGoldenOperationsModel } from './golden-operations-dashboard-engine.js';

const $=selector=>document.querySelector(selector);
let model=null;

function renderKpis(){
  const items=[['목표',model.kpis.target],['제작',`${model.kpis.created} · ${model.kpis.productionRate}%`],['남음',model.kpis.remaining],['작성 완료',model.kpis.authored],['승인',model.kpis.approved],['오류 / 경고',`${model.kpis.errors} / ${model.kpis.warnings}`]];
  $('#goldenKpis').innerHTML=items.map(([label,value])=>`<article class="kpi-card"><strong>${value}</strong><span>${label}</span></article>`).join('');
}
function renderBatches(){
  const filter=$('#batchFilter').value;
  const rows=model.batches.filter(item=>filter==='all'||item.status===filter);
  $('#batchBoard').innerHTML=rows.map(item=>`<article class="batch-card"><header><strong>${item.batchId}</strong><span class="badge">${item.status}</span></header><div class="progress" style="color:#64748b"><span style="width:${item.completionRate}%"></span></div><footer><span>${item.complete}/${item.questions} 승인</span><span>${item.completionRate}% · 오류 ${item.errors}</span></footer></article>`).join('')||'<p>해당 상태의 배치가 없습니다.</p>';
}
function renderGrid(){
  const query=$('#questionSearch').value.trim().toLowerCase();
  const rows=model.grid.filter(item=>!query||item.id.toLowerCase().includes(query)||String(item.number||'').includes(query));
  $('#questionGrid').innerHTML=rows.map(item=>`<button class="question-cell" data-state="${item.state}" title="${item.id} · ${item.state} · ${item.completionRate||0}%" onclick="location.href='review.html?question=${encodeURIComponent(item.id)}'">${String(item.number||item.id.match(/\d+$/)?.[0]||'').padStart(3,'0')}</button>`).join('');
}
function renderOperations(){
  const max=Math.max(1,...model.heatmap.map(item=>item.count));
  $('#fieldHeatmap').innerHTML=model.heatmap.slice(0,10).map(item=>`<div class="heat-row"><span>${item.label}</span><div class="heat-bar"><span style="width:${Math.round(item.count/max*100)}%"></span></div><strong>${item.count}</strong></div>`).join('')||'<p>미작성 필드가 없습니다.</p>';
  $('#todayTasks').innerHTML=model.todayTasks.map(item=>`<div class="task-item"><span>${item.label}</span><strong>${item.count}</strong></div>`).join('')||'<p>오늘 처리할 미작성 항목이 없습니다.</p>';
  const colors={missing:'#e2e8f0',planned:'#cbd5e1',authoring:'#fde68a',review:'#bfdbfe',approved:'#bbf7d0'};
  const labels={missing:'미제작',planned:'계획',authoring:'작성 중',review:'검수',approved:'승인'};
  $('#questionLegend').innerHTML=Object.keys(colors).map(key=>`<span style="--state:${colors[key]}">${labels[key]} ${model.statusCounts[key]}</span>`).join('');
}
async function load(){
  try{
    const manifest=await fetch('data/golden/manifest.json',{cache:'no-store'}).then(response=>{if(!response.ok)throw new Error('Golden manifest load failed.');return response.json();});
    const documents=await Promise.all(manifest.files.map(async file=>({file,document:await fetch(`data/golden/${file}`,{cache:'no-store'}).then(response=>response.json())})));
    const qualityReports=documents.map(({file,document})=>evaluateGoldenDataset(document,file));
    const authoringReports=documents.map(({file,document})=>evaluateGoldenAuthoringDocument(document,file));
    model=buildGoldenOperationsModel({qualityReports,authoringReports,targetQuestions:manifest.targetQuestions||104,prefix:manifest.prefix||'FAA-ATP-SU6-'});
    renderKpis();renderBatches();renderGrid();renderOperations();
    $('#dashboardStatus').textContent=`${manifest.files.length}개 Golden 파일을 기준으로 갱신했습니다.`;
  }catch(error){$('#dashboardStatus').textContent=`대시보드 로딩 실패: ${error.message}`;}
}
$('#batchFilter').addEventListener('change',renderBatches);
$('#questionSearch').addEventListener('input',renderGrid);
load();
