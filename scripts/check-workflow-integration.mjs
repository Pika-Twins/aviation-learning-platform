import fs from 'node:fs';
import path from 'node:path';
import {WORKFLOW_STAGES,validateWorkflowContract} from '../js/workflow-integration.js';

const root=process.cwd();
const files=Object.fromEntries(WORKFLOW_STAGES.map(stage=>{
  const file=path.join(root,stage.file);
  return [stage.file,fs.existsSync(file)?fs.readFileSync(file,'utf8'):''];
}));
const result=validateWorkflowContract(files);
for(const issue of result.issues)console.log(`[${issue.severity}] ${issue.stage}: ${issue.message}`);
fs.writeFileSync(path.join(root,'workflow-integration-report.json'),JSON.stringify({version:1,generatedAt:new Date().toISOString(),...result},null,2)+'\n');
if(!result.valid)process.exitCode=1;
else console.log(`Workflow integration: ${WORKFLOW_STAGES.length} stages checked · ${result.issues.length} warning(s)`);
