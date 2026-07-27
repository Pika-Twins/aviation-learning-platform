import fs from 'node:fs';
import path from 'node:path';
import {splitSu6Intermediate} from '../js/su6-intermediate-import.js';

const input=process.argv[2]||'data/import/gleim-atp-2020-su6.intermediate.json';
const outputDirectory=process.argv[3]||'data/golden';
if(!fs.existsSync(input)){
  console.error(`SU6 intermediate input not found: ${input}`);
  console.error('Usage: npm run import:su6 -- <input-json> [output-directory]');
  process.exit(1);
}
const source=JSON.parse(fs.readFileSync(input,'utf8'));
const result=splitSu6Intermediate(source,{strict:true});
fs.mkdirSync(outputDirectory,{recursive:true});
for(const batch of result.batches){
  const target=path.join(outputDirectory,batch.file);
  fs.writeFileSync(target,JSON.stringify(batch.document,null,2)+'\n');
  console.log(`WROTE ${target}: ${batch.document.questions.length} questions`);
}
const reportPath=path.join('reports','su6-import.json');
fs.mkdirSync(path.dirname(reportPath),{recursive:true});
fs.writeFileSync(reportPath,JSON.stringify({type:'alp-su6-import-report',version:1,input,outputDirectory,generatedAt:new Date().toISOString(),...result.summary},null,2)+'\n');
console.log(`SU6 import complete: ${result.summary.questions} questions across ${result.summary.files} files.`);
