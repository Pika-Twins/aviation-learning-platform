import test from 'node:test';
import assert from 'node:assert/strict';
import {applyMonthlyReportPrintState,buildMonthlyReportPrintMetadata,clearMonthlyReportPrintState} from '../js/monthly-learning-report-print.js';

const pad=value=>String(value).padStart(2,'0');

test('builds stable print metadata and a PDF-friendly document title',()=>{
  const report={range:{startMonth:'2026-03',endMonth:'2026-08'},summary:{questions:142,accuracy:81,activeDays:24}};
  const bank={dataset:{id:'atpl-bank',name:{ko:'ATPL 통합 문제은행',en:'ATPL Bank'}}};
  const now=Date.parse('2026-08-06T09:30:00+09:00'),date=new Date(now),expectedGenerated=`${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())} 생성`;
  const metadata=buildMonthlyReportPrintMetadata({report,bank,now});
  assert.equal(metadata.datasetLabel,'ATPL 통합 문제은행');
  assert.equal(metadata.rangeLabel,'2026-03 ~ 2026-08');
  assert.equal(metadata.generatedLabel,expectedGenerated);
  assert.equal(metadata.summaryLabel,'문제 풀이 142회 · 정답률 81% · 활동 24일');
  assert.equal(metadata.documentTitle,'ALP_월간학습리포트_2026-03_2026-08');
  assert.equal(metadata.suggestedFileName,'ALP_월간학습리포트_2026-03_2026-08.pdf');
});

test('applies print state and restores the original document title',()=>{
  const nodes=new Map(['monthlyLearningReportPrintTitle','monthlyLearningReportPrintDataset','monthlyLearningReportPrintRange','monthlyLearningReportPrintGenerated','monthlyLearningReportPrintSummary'].map(id=>[id,{textContent:''}]));
  const documentRef={title:'Aviation Learning Platform — Local Edition',body:{dataset:{}},documentElement:{dataset:{}},getElementById:id=>nodes.get(id)||null};
  const metadata={title:'월간 리포트',datasetLabel:'내 문제은행',rangeLabel:'2026-05 ~ 2026-08',generatedLabel:'2026-08-06 09:30 생성',summaryLabel:'문제 풀이 50회',documentTitle:'ALP_월간리포트'};
  const state=applyMonthlyReportPrintState(documentRef,metadata);
  assert.equal(documentRef.body.dataset.monthlyReportPrint,'true');
  assert.equal(documentRef.documentElement.dataset.monthlyReportPrint,'true');
  assert.equal(documentRef.title,'ALP_월간리포트');
  assert.equal(nodes.get('monthlyLearningReportPrintDataset').textContent,'내 문제은행');
  clearMonthlyReportPrintState(documentRef,state);
  assert.equal('monthlyReportPrint' in documentRef.body.dataset,false);
  assert.equal(documentRef.title,'Aviation Learning Platform — Local Edition');
});
