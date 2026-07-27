import fs from 'node:fs';
import path from 'node:path';
import {evaluateSu6Coverage} from '../js/su6-content-scope.js';

const root=process.cwd();
const manifest=JSON.parse(fs.readFileSync(path.join(root,'data/golden/manifest.json'),'utf8'));
const datasets=(manifest.files||[]).map(file=>JSON.parse(fs.readFileSync(path.join(root,'data/golden',file),'utf8')));
const result=evaluateSu6Coverage(manifest,datasets);
fs.mkdirSync(path.join(root,'reports'),{recursive:true});
fs.writeFileSync(path.join(root,'reports','su6-coverage.json'),JSON.stringify(result,null,2)+'\n');
console.log(`SU6 coverage: ${result.uniqueQuestions}/${result.scope.targetQuestions}`);
for(const section of result.sections)console.log(`${section.code}: ${section.present}/${section.expectedQuestions} (${section.completionRate}%)`);
if(result.unexpected.length||result.duplicates.length){
  if(result.unexpected.length)console.error(`Unexpected IDs: ${result.unexpected.join(', ')}`);
  if(result.duplicates.length)console.error(`Duplicate IDs: ${result.duplicates.join(', ')}`);
  process.exitCode=1;
}
if(process.env.ALP_SU6_STRICT==='1'&&result.missing.length){
  console.error(`Missing ${result.missing.length} SU6 question(s).`);
  process.exitCode=1;
}
