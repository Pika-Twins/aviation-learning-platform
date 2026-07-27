import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {buildQaReleaseReadiness} from '../js/qa-release-readiness.js';

const root=process.cwd();
const reportsDir=path.join(root,'reports');
fs.mkdirSync(reportsDir,{recursive:true});

function readJson(relative,fallback={}){try{return JSON.parse(fs.readFileSync(path.join(root,relative),'utf8'));}catch{return fallback;}}
function hashFile(relative){try{return crypto.createHash('sha256').update(fs.readFileSync(path.join(root,relative))).digest('hex');}catch{return null;}}

const progress=readJson('golden-progress-report.json');
const evidence=readJson('golden-source-evidence-report.json');
const issues=[];
const warnings=[];
if(progress.summary?.errors)issues.push({code:'QA-GOLDEN-ERRORS',message:`Golden validation errors: ${progress.summary.errors}`});
if(evidence.total&&evidence.ready<evidence.total)issues.push({code:'QA-EVIDENCE-INCOMPLETE',message:`Evidence ready ${evidence.ready}/${evidence.total}`});
if(evidence.pendingMedia)issues.push({code:'QA-MEDIA-PENDING',message:`Pending media: ${evidence.pendingMedia}`});
if(!progress.summary)warnings.push({code:'QA-PROGRESS-MISSING',message:'Golden progress report was not available.'});

const integrity={generatedAt:new Date().toISOString(),files:{
  manifest:hashFile('data/golden/manifest.json'),
  questions:hashFile('data/questions.json'),
  media:hashFile('data/media-assets.json')
}};
const readiness=buildQaReleaseReadiness({issues,warnings,metadata:{version:readJson('package.json').version||'unknown',integrity}});
fs.writeFileSync(path.join(reportsDir,'dataset-integrity.json'),JSON.stringify(integrity,null,2)+'\n');
fs.writeFileSync(path.join(reportsDir,'release-readiness.json'),JSON.stringify(readiness,null,2)+'\n');
fs.writeFileSync(path.join(reportsDir,'qa-report.json'),JSON.stringify(readiness,null,2)+'\n');
const rows=Object.entries(readiness.categories).map(([name,item])=>`<tr><th>${name}</th><td>${item.status}</td><td>${item.errors}</td><td>${item.warnings}</td></tr>`).join('');
const html=`<!doctype html><html lang="ko"><meta charset="utf-8"><title>ALP QA Report</title><style>body{font-family:system-ui;margin:40px;color:#172033}table{border-collapse:collapse;width:100%}th,td{border:1px solid #dbe3ec;padding:10px;text-align:left}.ready{color:#166534}.blocked{color:#991b1b}</style><h1>ALP Release Readiness</h1><p class="${readiness.status}"><strong>${readiness.status.toUpperCase()}</strong> · ${readiness.score}/100</p><table><thead><tr><th>Category</th><th>Status</th><th>Errors</th><th>Warnings</th></tr></thead><tbody>${rows}</tbody></table></html>`;
fs.writeFileSync(path.join(reportsDir,'qa-report.html'),html);
console.log(`Release readiness: ${readiness.status} · ${readiness.score}/100 · blockers ${readiness.blocking}`);
