import {readFile} from 'node:fs/promises';
import {validateCiWorkflow,ciContractSummary} from '../js/ci-contract.js';

const workflow=await readFile('.github/workflows/ci.yml','utf8');
const result=validateCiWorkflow(workflow);
console.log(ciContractSummary(result));
if(!result.valid){
  for(const item of result.missing)console.error(`- missing: ${item}`);
  process.exitCode=1;
}
