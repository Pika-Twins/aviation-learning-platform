import { buildTrendSeries, buildMasteryDistribution, buildWeakAreaRanking, buildSubjectComparison } from './analytics-visualization.js';

const escapeHtml = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');

function renderLineChart(container, rows) {
  if (!rows.some(row => row.count > 0)) {
    container.innerHTML = '<div class="empty-state">학습 기록이 쌓이면 14일 추세가 표시됩니다.</div>';
    return;
  }
  const width = 720;
  const height = 230;
  const padding = { left: 38, right: 18, top: 18, bottom: 38 };
  const max = Math.max(1, ...rows.map(row => row.count));
  const x = index => padding.left + (index * (width - padding.left - padding.right)) / Math.max(1, rows.length - 1);
  const y = value => height - padding.bottom - (value / max) * (height - padding.top - padding.bottom);
  const points = rows.map((row, index) => `${x(index)},${y(row.count)}`).join(' ');
  const labels = rows.map((row, index) => `<text x="${x(index)}" y="${height - 14}" text-anchor="middle">${escapeHtml(row.label)}</text>`).join('');
  const dots = rows.map((row, index) => `<g><circle cx="${x(index)}" cy="${y(row.count)}" r="4"><title>${escapeHtml(row.key)}: ${row.count}문제</title></circle></g>`).join('');
  container.innerHTML = `<svg class="trend-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="최근 14일 학습 문제 수 추세"><line x1="${padding.left}" y1="${height - padding.bottom}" x2="${width - padding.right}" y2="${height - padding.bottom}" class="chart-axis"/><polyline points="${points}" class="chart-line"/>${dots}<g class="chart-labels">${labels}</g></svg>`;
}

function renderMastery(container, records) {
  const rows = buildMasteryDistribution(records);
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  if (!total) {
    container.innerHTML = '<div class="empty-state">문제를 풀면 숙련도 분포가 표시됩니다.</div>';
    return;
  }
  container.innerHTML = `<div class="mastery-distribution">${rows.map(row => {
    const value = Math.round((row.count / total) * 100);
    return `<div class="mastery-segment"><div class="mastery-segment-head"><span>${escapeHtml(row.label)}</span><strong>${row.count}문제 · ${value}%</strong></div><div class="bar-track"><div class="bar-fill mastery-fill-${row.id}" style="width:${value}%"></div></div></div>`;
  }).join('')}</div>`;
}

function renderWeakAreas(container, rows) {
  if (!rows.length) {
    container.innerHTML = '<div class="empty-state">취약 영역 데이터가 아직 없습니다.</div>';
    return;
  }
  container.innerHTML = rows.map((row, index) => `<article class="weak-rank-item"><span class="rank-number">${index + 1}</span><div><strong>${escapeHtml(row.name)}</strong><small>${row.correct}/${row.total} 정답</small><div class="bar-track"><div class="bar-fill weak-fill" style="width:${row.weakness}%"></div></div></div><b>${row.score}%</b></article>`).join('');
}

function renderSubjectBars(container, rows) {
  if (!rows.length) {
    container.innerHTML = '<div class="empty-state">과목별 비교 데이터가 아직 없습니다.</div>';
    return;
  }
  container.innerHTML = rows.map(row => `<article class="subject-compare-item"><div><strong>${escapeHtml(row.name)}</strong><small>${row.total}회 풀이</small></div><div class="subject-compare-bar"><span style="width:${row.score}%"></span></div><b>${row.score}%</b></article>`).join('');
}

export function renderDashboardVisualizations({ analytics, learning, engine }) {
  const trendHost = document.getElementById('learningTrendChart');
  const masteryHost = document.getElementById('masteryDistribution');
  const weakHost = document.getElementById('weakAreaRanking');
  const subjectHost = document.getElementById('subjectComparisonChart');
  if (trendHost) renderLineChart(trendHost, buildTrendSeries(analytics.activity));
  if (masteryHost) renderMastery(masteryHost, learning.all());
  if (weakHost) renderWeakAreas(weakHost, buildWeakAreaRanking(analytics.chapter, id => engine.getChapter(id)));
  if (subjectHost) renderSubjectBars(subjectHost, buildSubjectComparison(analytics.subject, id => engine.getSubject(id)));
}
