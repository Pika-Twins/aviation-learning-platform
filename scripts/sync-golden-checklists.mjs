import fs from 'node:fs';
import path from 'node:path';
import {evaluateGoldenAuthoringDocument} from '../js/golden-authoring-status.js';
import {buildAuthoringWorklist} from '../js/golden-authoring-worklist.js';
import {reconcileChecklist,renderBatchChecklist,renderGoldenWorklist} from '../js/golden-checklist-sync.js';

const root=process.cwd();
const goldenDir=path.join(root,'data/golden');
const checklistDir=path.join(root,'docs/golden-batches');
const sync=process.argv.includes('--sync');
const files=fs.readdirSync(goldenDir).filter(name=>name.endsWith('.json')).sort();
const documents=files.map(file=>({file,document:JSON.parse(fs.readFileSync(path.join(goldenDir,file),'utf8'))}));
const authoringReports=documents.map(({file,document})=>evaluateGoldenAuthoringDocument(document,file));
const worklist=buildAuthoringWorklist(authoringReports);
fs.mkdirSync(checklistDir,{recursive:true});

const reconciliations=[];
for(const report of authoringReports){
  const batchId=report.batchId||report.datasetId||path.basename(report.file,'.json');
  const checklistPath=path.join(checklistDir,`${batchId}.md`);
  const batch={
    file:report.file,datasetId:report.datasetId,batchId,status:report.status,
    completionRate:report.summary.completionRate,
    remainingQuestions:report.summary.incomplete,
    tasks:worklist.batches.find(item=>item.file===report.file)?.tasks||[],
    questions:report.results.map(item=>({id:item.id,complete:item.complete}))
  };
  if(sync){
    fs.writeFileSync(checklistPath,renderBatchChecklist(batch)+'\n');
  }
  if(fs.existsSync(checklistPath)){
    const markdown=fs.readFileSync(checklistPath,'utf8');
    reconciliations.push({file:path.relative(root,checklistPath),batchId,...reconcileChecklist(batch,markdown)});
  }else{
    reconciliations.push({file:path.relative(root,checklistPath),batchId,valid:true,missingChecklist:true,missingIds:batch.questions.map(item=>item.id),unknownIds:[],duplicates:[],overchecked:[],underchecked:[],expectedCount:batch.questions.length,checklistCount:0});
  }
}

fs.writeFileSync(path.join(root,'golden-authoring-worklist.md'),renderGoldenWorklist(worklist)+'\n');
const summary={
  files:reconciliations.length,
  missingChecklists:reconciliations.filter(item=>item.missingChecklist).length,
  invalidChecklists:reconciliations.filter(item=>!item.valid).length,
  overchecked:reconciliations.reduce((sum,item)=>sum+item.overchecked.length,0),
  unknownIds:reconciliations.reduce((sum,item)=>sum+item.unknownIds.length,0),
  duplicateIds:reconciliations.reduce((sum,item)=>sum+item.duplicates.length,0)
};
const output={type:'alp-golden-checklist-report',version:1,generatedAt:new Date().toISOString(),sync,summary,reconciliations};
fs.writeFileSync(path.join(root,'golden-checklist-report.json'),JSON.stringify(output,null,2)+'\n');
console.log(`Golden checklists: ${summary.files} files · missing ${summary.missingChecklists} · invalid ${summary.invalidChecklists}`);
if(sync)console.log('Batch checklists synchronized from JSON authoring state.');
for(const item of reconciliations.filter(entry=>!entry.valid)){
  item.overchecked.forEach(id=>console.error(`[error] ${item.file}: ${id} is checked but JSON is incomplete`));
  item.unknownIds.forEach(id=>console.error(`[error] ${item.file}: unknown question ID ${id}`));
  item.duplicates.forEach(id=>console.error(`[error] ${item.file}: duplicate checklist ID ${id}`));
}
if(summary.invalidChecklists)process.exitCode=1;
