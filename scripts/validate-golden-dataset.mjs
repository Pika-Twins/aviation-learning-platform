import fs from 'node:fs';
import path from 'node:path';
import { evaluateGoldenDataset, summarizeGoldenDatasets } from '../js/golden-dataset-quality.js';

const root=process.cwd();
const directory=path.join(root,'data','golden');
const outputPath=path.join(root,'golden-validation-report.json');
const strict=process.env.ALP_GOLDEN_STRICT==='1';

if(!fs.existsSync(directory)){
  console.error('Golden Dataset directory is missing: data/golden');
  process.exit(1);
}

const files=fs.readdirSync(directory).filter(file=>file.endsWith('.json')).sort();
const reports=[];
for(const file of files){
  try{
    const document=JSON.parse(fs.readFileSync(path.join(directory,file),'utf8'));
    reports.push(evaluateGoldenDataset(document,file));
  }catch(error){
    reports.push({file,valid:false,errors:[`JSON parse error: ${error.message}`],results:[],summary:{questions:0,bilingual:0,questionErrors:0,warnings:0,pendingMedia:0,duplicates:0}});
  }
}

const summary=summarizeGoldenDatasets(reports);
const report={type:'alp-golden-validation-report',version:1,generatedAt:new Date().toISOString(),strict,summary,reports};
fs.writeFileSync(outputPath,JSON.stringify(report,null,2)+'\n');

console.log(`Golden Dataset: ${summary.files} file(s), ${summary.questions} question(s)`);
console.log(`Bilingual: ${summary.bilingual}/${summary.questions}`);
console.log(`Errors: ${summary.errors}, warnings: ${summary.warnings}, pending media: ${summary.pendingMedia}`);
for(const item of reports){
  console.log(`${item.valid?'PASS':'FAIL'} ${item.file}: ${item.summary.questions} questions, ${item.summary.questionErrors+(item.errors?.length||0)} errors, ${item.summary.warnings} warnings`);
  item.errors?.forEach(message=>console.error(`  ERROR ${message}`));
  item.results?.forEach(question=>{
    question.errors.forEach(message=>console.error(`  ERROR ${question.id||'(no-id)'}: ${message}`));
    if(strict)question.warnings.forEach(message=>console.warn(`  WARNING ${question.id||'(no-id)'}: ${message}`));
  });
}

if(summary.errors>0||(strict&&summary.warnings>0)){
  console.error(`Golden Dataset validation failed${strict?' in strict mode':''}.`);
  process.exit(1);
}
console.log('Golden Dataset validation passed.');
