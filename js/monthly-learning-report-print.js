const pad=value=>String(value).padStart(2,'0');
const text=value=>typeof value==='string'?value.trim():'';
const object=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};

function localizedName(value={}){
  const row=object(value);
  return text(row.ko)||text(row.en)||text(row.label)||text(row.title)||text(row.name);
}

function datasetLabel(bank={}){
  const dataset=object(bank.dataset);
  return localizedName(dataset.name)||localizedName(dataset.title)||localizedName(dataset.label)||text(dataset.name)||text(dataset.title)||text(dataset.label)||text(dataset.id)||'현재 문제은행';
}

function formatLocalDateTime(value){
  const date=new Date(value);
  if(Number.isNaN(date.getTime()))return '';
  return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function safeTitle(value){
  return String(value||'').replace(/[\\/:*?"<>|]+/g,'-').replace(/\s+/g,'_').replace(/_+/g,'_').replace(/^[-_.]+|[-_.]+$/g,'').slice(0,120);
}

export function buildMonthlyReportPrintMetadata({report={},bank={},now=Date.now()}={}){
  const range=object(report.range),summary=object(report.summary),startMonth=text(range.startMonth)||'start',endMonth=text(range.endMonth)||'end',label=datasetLabel(bank),generatedAt=formatLocalDateTime(now);
  const documentTitle=safeTitle(`ALP 월간학습리포트 ${startMonth} ${endMonth}`)||'ALP_월간학습리포트';
  return {
    title:'Aviation Learning Platform 월간 학습 리포트',
    datasetLabel:label,
    rangeLabel:`${startMonth} ~ ${endMonth}`,
    generatedLabel:generatedAt?`${generatedAt} 생성`:'',
    summaryLabel:`문제 풀이 ${Number(summary.questions)||0}회 · 정답률 ${Number(summary.accuracy)||0}% · 활동 ${Number(summary.activeDays)||0}일`,
    documentTitle,
    suggestedFileName:`${documentTitle}.pdf`
  };
}

export function applyMonthlyReportPrintState(documentRef,metadata={}){
  if(!documentRef?.body||!documentRef?.documentElement)return null;
  const previousTitle=documentRef.title;
  documentRef.body.dataset.monthlyReportPrint='true';
  documentRef.documentElement.dataset.monthlyReportPrint='true';
  if(metadata.documentTitle)documentRef.title=metadata.documentTitle;
  const values={monthlyLearningReportPrintTitle:metadata.title,monthlyLearningReportPrintDataset:metadata.datasetLabel,monthlyLearningReportPrintRange:metadata.rangeLabel,monthlyLearningReportPrintGenerated:metadata.generatedLabel,monthlyLearningReportPrintSummary:metadata.summaryLabel};
  for(const [id,value] of Object.entries(values)){const node=documentRef.getElementById?.(id);if(node)node.textContent=String(value||'');}
  return {previousTitle};
}

export function clearMonthlyReportPrintState(documentRef,state={}){
  if(!documentRef?.body||!documentRef?.documentElement)return;
  delete documentRef.body.dataset.monthlyReportPrint;
  delete documentRef.documentElement.dataset.monthlyReportPrint;
  if(typeof state.previousTitle==='string')documentRef.title=state.previousTitle;
}
