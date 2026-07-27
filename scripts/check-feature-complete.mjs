import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {evaluateFeatureComplete,FEATURE_COMPLETE_REQUIREMENTS} from '../js/feature-complete-gate.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=async file=>{try{return await fs.readFile(path.join(root,file),'utf8');}catch{return '';}};
const packageJson=JSON.parse(await read('package.json'));
const manifest=JSON.parse(await read('release-manifest.json'));
const files=Object.fromEntries(await Promise.all(FEATURE_COMPLETE_REQUIREMENTS.map(async item=>[item.path,await read(item.path)])));
const ciStatus=process.env.ALP_CI_STATUS||'unknown';
const report=evaluateFeatureComplete({manifest,files,packageVersion:packageJson.version,ciStatus});
const output={generatedAt:new Date().toISOString(),version:packageJson.version,...report};
await fs.mkdir(path.join(root,'reports'),{recursive:true});
await fs.writeFile(path.join(root,'reports/feature-complete.json'),JSON.stringify(output,null,2)+'\n');
console.log(`Feature complete gate: ${report.summary.passed}/${report.summary.total} passed; blockers ${report.summary.blocking}; CI ${ciStatus}`);
for(const blocker of report.blockers)console.error(`BLOCK: ${blocker.label}`);
if(!report.ready)process.exitCode=1;
