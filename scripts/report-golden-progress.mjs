import fs from 'node:fs';
import path from 'node:path';
import { evaluateGoldenDataset } from '../js/golden-dataset-quality.js';
import { buildGoldenProgress, buildGoldenFileProgress } from '../js/golden-dataset-progress.js';
import { analyzeGoldenSequence } from '../js/golden-dataset-sequence.js';

const root=process.cwd();
const dir=path.join(root,'data/golden');
const files=fs.readdirSync(dir).filter(name=>name.endsWith('.json')).sort();
const documents=files.map(file=>({file,document:JSON.parse(fs.readFileSync(path.join(dir,file),'utf8'))}));
const reports=documents.map(({file,document})=>evaluateGoldenDataset(document,file));
const targetQuestions=Number(process.env.ALP_GOLDEN_TARGET||104);
const progress=buildGoldenProgress(reports,{targetQuestions});
const sequence=analyzeGoldenSequence(documents,{targetQuestions,prefix:process.env.ALP_GOLDEN_PREFIX||'FAA-ATP-SU6-'});
const report={type:'alp-golden-progress-report',version:2,generatedAt:new Date().toISOString(),progress,sequence,files:reports.map(buildGoldenFileProgress)};
fs.writeFileSync(path.join(root,'golden-progress-report.json'),JSON.stringify(report,null,2)+'\n');
console.log(`Golden Dataset: ${progress.questions}/${progress.targetQuestions} (${progress.productionRate}%)`);
console.log(`Bilingual: ${progress.bilingual}/${progress.questions} (${progress.bilingualRate}%)`);
console.log(`Approved: ${progress.approved}/${progress.questions} (${progress.approvalRate}%)`);
console.log(`Errors ${progress.errors} · Warnings ${progress.warnings} · Pending media ${progress.pendingMedia}`);
console.log(`Sequence: ${sequence.uniqueQuestions}/${sequence.targetQuestions} unique · missing ${sequence.missingNumbers.length} · duplicates ${sequence.duplicateIds.length}`);
if(sequence.presentRanges.length)console.log(`Present ranges: ${sequence.presentRanges.join(', ')}`);
if(sequence.missingRanges.length)console.log(`Missing ranges: ${sequence.missingRanges.join(', ')}`);
for(const item of progress.priorities)console.log(`[${item.severity}] ${item.label}: ${item.count}`);
if(!sequence.valid){
  sequence.duplicateIds.forEach(item=>console.error(`[error] Duplicate ${item.id}: ${item.files.join(', ')}`));
  sequence.invalidIds.forEach(item=>console.error(`[error] Invalid ID ${item.id||'(empty)'} in ${item.file}`));
  sequence.outOfRange.forEach(number=>console.error(`[error] Out-of-range question number: ${number}`));
  process.exitCode=1;
}
