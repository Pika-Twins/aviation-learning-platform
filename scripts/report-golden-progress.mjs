import fs from 'node:fs';
import path from 'node:path';
import { evaluateGoldenDataset } from '../js/golden-dataset-quality.js';
import { buildGoldenProgress, buildGoldenFileProgress } from '../js/golden-dataset-progress.js';

const root=process.cwd();
const dir=path.join(root,'data/golden');
const files=fs.readdirSync(dir).filter(name=>name.endsWith('.json')).sort();
const reports=files.map(file=>evaluateGoldenDataset(JSON.parse(fs.readFileSync(path.join(dir,file),'utf8')),file));
const progress=buildGoldenProgress(reports,{targetQuestions:Number(process.env.ALP_GOLDEN_TARGET||104)});
const report={type:'alp-golden-progress-report',version:1,generatedAt:new Date().toISOString(),progress,files:reports.map(buildGoldenFileProgress)};
fs.writeFileSync(path.join(root,'golden-progress-report.json'),JSON.stringify(report,null,2)+'\n');
console.log(`Golden Dataset: ${progress.questions}/${progress.targetQuestions} (${progress.productionRate}%)`);
console.log(`Bilingual: ${progress.bilingual}/${progress.questions} (${progress.bilingualRate}%)`);
console.log(`Approved: ${progress.approved}/${progress.questions} (${progress.approvalRate}%)`);
console.log(`Errors ${progress.errors} · Warnings ${progress.warnings} · Pending media ${progress.pendingMedia}`);
for(const item of progress.priorities)console.log(`[${item.severity}] ${item.label}: ${item.count}`);
