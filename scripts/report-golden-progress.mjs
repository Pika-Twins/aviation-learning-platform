import fs from 'node:fs';
import path from 'node:path';
import { evaluateGoldenDataset } from '../js/golden-dataset-quality.js';
import { buildGoldenProgress, buildGoldenFileProgress } from '../js/golden-dataset-progress.js';
import { analyzeGoldenSequence } from '../js/golden-dataset-sequence.js';
import { buildGoldenBatchPlan, reconcileGoldenBatchPlan } from '../js/golden-dataset-batch-plan.js';
import { evaluateGoldenAuthoringDocument, summarizeGoldenAuthoring } from '../js/golden-authoring-status.js';
import { buildAuthoringWorklist } from '../js/golden-authoring-worklist.js';

const root=process.cwd();
const dir=path.join(root,'data/golden');
const files=fs.readdirSync(dir).filter(name=>name.endsWith('.json')).sort();
const documents=files.map(file=>({file,document:JSON.parse(fs.readFileSync(path.join(dir,file),'utf8'))}));
const reports=documents.map(({file,document})=>evaluateGoldenDataset(document,file));
const authoringReports=documents.map(({file,document})=>evaluateGoldenAuthoringDocument(document,file));
const targetQuestions=Number(process.env.ALP_GOLDEN_TARGET||104);
const prefix=process.env.ALP_GOLDEN_PREFIX||'FAA-ATP-SU6-';
const progress=buildGoldenProgress(reports,{targetQuestions});
const sequence=analyzeGoldenSequence(documents,{targetQuestions,prefix});
const planned=buildGoldenBatchPlan(sequence,{targetQuestions,prefix,batchSize:Number(process.env.ALP_GOLDEN_BATCH_SIZE||10),filePrefix:process.env.ALP_GOLDEN_FILE_PREFIX||'gleim-atp-su6-airspace-review-'});
const batchPlan=reconcileGoldenBatchPlan(planned,documents.map(item=>item.document));
const authoring={summary:summarizeGoldenAuthoring(authoringReports),worklist:buildAuthoringWorklist(authoringReports)};
const report={type:'alp-golden-progress-report',version:4,generatedAt:new Date().toISOString(),progress,sequence,batchPlan,authoring,files:reports.map(buildGoldenFileProgress)};
fs.writeFileSync(path.join(root,'golden-progress-report.json'),JSON.stringify(report,null,2)+'\n');
console.log(`Golden Dataset: ${progress.questions}/${progress.targetQuestions} (${progress.productionRate}%)`);
console.log(`Bilingual: ${progress.bilingual}/${progress.questions} (${progress.bilingualRate}%)`);
console.log(`Approved: ${progress.approved}/${progress.questions} (${progress.approvalRate}%)`);
console.log(`Errors ${progress.errors} · Warnings ${progress.warnings} · Pending media ${progress.pendingMedia}`);
console.log(`Sequence: ${sequence.uniqueQuestions}/${sequence.targetQuestions} unique · missing ${sequence.missingNumbers.length} · duplicates ${sequence.duplicateIds.length}`);
if(sequence.presentRanges.length)console.log(`Present ranges: ${sequence.presentRanges.join(', ')}`);
if(sequence.missingRanges.length)console.log(`Missing ranges: ${sequence.missingRanges.join(', ')}`);
console.log(`Production plan: ${batchPlan.batchCount} batch(es) · ${batchPlan.plannedQuestions} planned question(s)`);
if(batchPlan.nextBatch)console.log(`Next production batch: ${batchPlan.nextBatch.id} · ${batchPlan.nextBatch.ranges.join(', ')} · ${batchPlan.nextBatch.suggestedFile}`);
console.log(`Authoring: ${authoring.summary.complete}/${authoring.summary.questions} complete · ${authoring.summary.skeletons} scaffold(s)`);
if(authoring.worklist.nextBatch){
  const next=authoring.worklist.nextBatch;
  console.log(`Next authoring batch: ${next.batchId||next.datasetId||next.file} · ${next.remainingQuestions} question(s) remaining`);
  next.tasks.slice(0,5).forEach(task=>console.log(`[authoring] ${task.label}: ${task.count}`));
}
for(const item of progress.priorities)console.log(`[${item.severity}] ${item.label}: ${item.count}`);
if(!sequence.valid){
  sequence.duplicateIds.forEach(item=>console.error(`[error] Duplicate ${item.id}: ${item.files.join(', ')}`));
  sequence.invalidIds.forEach(item=>console.error(`[error] Invalid ID ${item.id||'(empty)'} in ${item.file}`));
  sequence.outOfRange.forEach(number=>console.error(`[error] Out-of-range question number: ${number}`));
  process.exitCode=1;
}
