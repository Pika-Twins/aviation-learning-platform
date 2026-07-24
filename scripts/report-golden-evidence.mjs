import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {summarizeGoldenSourceEvidence} from '../js/golden-source-evidence.js';

const root=process.cwd();
const manifest=JSON.parse(await readFile(join(root,'data/golden/manifest.json'),'utf8'));
const documents=await Promise.all(manifest.files.map(async file=>({file,document:JSON.parse(await readFile(join(root,'data/golden',file),'utf8'))})));
const summary=summarizeGoldenSourceEvidence(documents);
const report={version:1,generatedAt:new Date().toISOString(),targetQuestions:manifest.targetQuestions||104,...summary};
await writeFile(join(root,'golden-source-evidence-report.json'),JSON.stringify(report,null,2)+'\n');
console.log(`Golden source evidence: ${summary.ready}/${summary.total} ready (${summary.readyRate}%)`);
console.log(`Pending media: ${summary.pendingMedia}`);
for(const [label,count] of Object.entries(summary.missingCounts))console.log(`Missing ${label}: ${count}`);
if(summary.blockers.length)console.log(`Next blocker: ${summary.blockers[0].questionId} · score ${summary.blockers[0].score}%`);
