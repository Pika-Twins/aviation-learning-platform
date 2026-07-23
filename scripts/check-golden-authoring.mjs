import fs from 'node:fs';
import path from 'node:path';
import { evaluateGoldenAuthoringDocument, summarizeGoldenAuthoring } from '../js/golden-authoring-status.js';

const root=process.cwd();
const dir=path.join(root,'data/golden');
const files=fs.readdirSync(dir).filter(name=>name.endsWith('.json')).sort();
const reports=files.map(file=>evaluateGoldenAuthoringDocument(JSON.parse(fs.readFileSync(path.join(dir,file),'utf8')),file));
const summary=summarizeGoldenAuthoring(reports);
const report={type:'alp-golden-authoring-report',version:1,generatedAt:new Date().toISOString(),summary,files:reports};
fs.writeFileSync(path.join(root,'golden-authoring-report.json'),JSON.stringify(report,null,2)+'\n');
console.log(`Golden authoring: ${summary.complete}/${summary.questions} complete (${summary.completionRate}%)`);
console.log(`Authored ${summary.authored} · Approved ${summary.approved} · Skeletons ${summary.skeletons}`);
for(const file of reports){
  console.log(`${file.file}: ${file.status} · ${file.summary.complete}/${file.summary.questions} complete`);
  for(const result of file.results.filter(item=>item.skeleton))console.error(`[error] ${file.file} ${result.id||'(missing id)'} remains an empty scaffold`);
}
if(summary.skeletons>0)process.exitCode=1;
