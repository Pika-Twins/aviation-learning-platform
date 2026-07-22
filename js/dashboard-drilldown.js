import { QuestionEngine } from './question-engine.js';
import { LearningEngine } from './learning-engine.js';
import { examStorageKeys } from './exam-session.js';
import { collectAttempts, buildExamTrend, groupPerformance, toAnalyticsCsv } from './analytics-drilldown.js';

const $ = id => document.getElementById(id);
const escapeHtml = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
let engine;
let questionMap;
let learning;
let history;

function readJson(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }
function nameFor(type, id) { const item = type === 'subject' ? engine.getSubject(id) : engine.getChapter(id); return item?.name?.ko || item?.name?.en || id; }

function renderExamTrend(rows) {
  const host = $('examScoreTrend');
  if (!rows.length) { host.innerHTML = '<div class="empty-state">선택 기간의 모의시험 기록이 없습니다.</div>'; return; }
  const width=720,height=220,p={l:38,r:18,t:18,b:38};
  const x=i=>p.l+(i*(width-p.l-p.r))/Math.max(1,rows.length-1);
  const y=v=>height-p.b-(v/100)*(height-p.t-p.b);
  const points=rows.map((row,i)=>`${x(i)},${y(row.score)}`).join(' ');
  const dots=rows.map((row,i)=>`<circle cx="${x(i)}" cy="${y(row.score)}" r="5" class="${row.passed?'exam-pass-dot':'exam-fail-dot'}"><title>${escapeHtml(row.label)}: ${row.score}%</title></circle>`).join('');
  const labels=rows.map((row,i)=>`<text x="${x(i)}" y="${height-14}" text-anchor="middle">${escapeHtml(row.label)}</text>`).join('');
  host.innerHTML=`<svg class="trend-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="모의시험 점수 추세"><line x1="${p.l}" y1="${y(70)}" x2="${width-p.r}" y2="${y(70)}" class="pass-line"/><polyline points="${points}" class="chart-line"/>${dots}<g class="chart-labels">${labels}</g></svg>`;
}

function renderDrilldown(type, rows) {
  const host=$('analyticsDrilldown');
  const sorted=[...rows].sort((a,b)=>a.score-b.score||b.total-a.total);
  host.innerHTML=sorted.length?sorted.map(row=>`<button class="drilldown-row" type="button" data-kind="${type}" data-id="${escapeHtml(row.id)}"><div><strong>${escapeHtml(nameFor(type,row.id))}</strong><small>${row.correct}/${row.total} 정답</small></div><div class="bar-track"><div class="bar-fill" style="width:${row.score}%"></div></div><b>${row.score}%</b></button>`).join(''):'<div class="empty-state">선택 기간의 분석 데이터가 없습니다.</div>';
  host.querySelectorAll('[data-kind]').forEach(button=>button.addEventListener('click',()=>{
    const target=new URL('adaptive.html',location.href);
    target.searchParams.set(button.dataset.kind,button.dataset.id);
    location.href=`adaptive.html${target.search}`;
  }));
}

function refresh() {
  const days=$('analyticsPeriod').value;
  const type=$('drilldownType').value;
  const attempts=collectAttempts(learning.all(),days);
  const exams=buildExamTrend(history,days);
  renderExamTrend(exams);
  renderDrilldown(type,groupPerformance(attempts,questionMap,type==='subject'?'subjectId':'chapterId'));
  $('analyticsPeriodSummary').textContent=`${days==='all'?'전체 기간':`최근 ${days}일`} · ${attempts.length}회 풀이 · ${exams.length}회 시험`;
}

function exportCsv(){
  const days=$('analyticsPeriod').value;
  const attempts=collectAttempts(learning.all(),days);
  const exams=buildExamTrend(history,days);
  const blob=new Blob(['\uFEFF'+toAnalyticsCsv({attempts,exams,questionMap})],{type:'text/csv;charset=utf-8'});
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);
  link.download=`alp-analytics-${new Date().toISOString().slice(0,10)}.csv`;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),0);
}

async function init(){
  const response=await fetch('data/questions.json');
  if(!response.ok) throw new Error('Analytics question data unavailable');
  engine=new QuestionEngine(await response.json());
  questionMap=new Map(engine.questions.map(question=>[question.id,question]));
  learning=new LearningEngine(localStorage);
  history=readJson(examStorageKeys.history,[]);
  $('analyticsPeriod').addEventListener('change',refresh);
  $('drilldownType').addEventListener('change',refresh);
  $('exportAnalyticsCsv').addEventListener('click',exportCsv);
  refresh();
}

document.addEventListener('DOMContentLoaded',()=>init().catch(error=>{ if($('analyticsDrilldown')) $('analyticsDrilldown').innerHTML=`<div class="empty-state">${escapeHtml(error.message)}</div>`; }));
