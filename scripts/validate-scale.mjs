import {mkdir,writeFile} from 'node:fs/promises';
import {generateSyntheticQuestionBank,summarizeSyntheticBank} from './lib/synthetic-question-bank.mjs';
import {runQuestionBankScaleScenario} from './lib/question-bank-scale-scenario.mjs';
import {QUESTION_BANK_CONTRACT} from '../js/question-bank-contract.js';

const counts=(process.env.ALP_SCALE_COUNTS||'1000,5000,10000').split(',').map(value=>Number(value.trim())).filter(value=>Number.isInteger(value)&&value>0);
const scenarios=[];
for(const questionCount of counts){
  const bank=generateSyntheticQuestionBank({questionCount,datasetId:`alp-synthetic-scale-${questionCount}`});
  const scenario=runQuestionBankScaleScenario(bank);
  scenarios.push({...scenario,synthetic:summarizeSyntheticBank(bank)});
  const marker=scenario.passed?'PASS':'FAIL';
  console.log(`[scale] ${marker} ${questionCount} questions · ${scenario.timingsMs.total}ms · bank ${scenario.bankBytes} bytes · backup ${scenario.backupBytes} bytes`);
  for(const error of scenario.errors)console.error(`[scale] ${questionCount}: ${error}`);
}
const report={type:'alp-question-bank-scale-validation',schemaVersion:1,generatedAt:new Date().toISOString(),contract:QUESTION_BANK_CONTRACT,node:process.version,passed:scenarios.every(scenario=>scenario.passed),scenarios};
await mkdir('reports',{recursive:true});
await writeFile('reports/scale-validation.json',`${JSON.stringify(report,null,2)}\n`,'utf8');
console.log('[scale] report: reports/scale-validation.json');
if(!report.passed)process.exitCode=1;
