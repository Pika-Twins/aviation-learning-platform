import {mkdir,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {generateSyntheticQuestionBank,summarizeSyntheticBank} from './lib/synthetic-question-bank.mjs';
import {validateFrozenQuestionBank} from '../js/question-bank-contract.js';

function readArg(name,fallback=null){const index=process.argv.indexOf(`--${name}`);return index>=0?process.argv[index+1]??fallback:fallback}
function hasFlag(name){return process.argv.includes(`--${name}`)}

const questionCount=Number(readArg('questions',1000));
const subjectCount=Number(readArg('subjects',10));
const chaptersPerSubject=Number(readArg('chapters-per-subject',10));
const output=resolve(readArg('out',`reports/synthetic-question-bank-${questionCount}.json`));
const bank=generateSyntheticQuestionBank({questionCount,subjectCount,chaptersPerSubject,datasetId:readArg('dataset-id',`alp-synthetic-scale-${questionCount}`),updatedAt:readArg('updated-at','2026-08-05')});
const validation=validateFrozenQuestionBank(bank);
if(!validation.valid){console.error(validation.errors.join('\n'));process.exit(1)}
await mkdir(dirname(output),{recursive:true});
await writeFile(output,`${JSON.stringify(bank,null,hasFlag('pretty')?2:0)}\n`,'utf8');
console.log(JSON.stringify({output,bytes:validation.bytes,...summarizeSyntheticBank(bank)},null,2));
