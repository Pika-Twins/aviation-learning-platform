const requiredFragments=Object.freeze([
  'workflow_dispatch:',
  'pull_request:',
  'push:',
  'npm ci',
  'npm run check',
  'npm run check:release',
  'actions/upload-artifact@v4'
]);

export function validateCiWorkflow(source=''){
  const text=String(source||'');
  const missing=requiredFragments.filter(fragment=>!text.includes(fragment));
  const hasValidateJob=/\n\s{2}validate:\s*\n/.test(text);
  const hasReleaseJob=/\n\s{2}release-readiness:\s*\n/.test(text);
  if(!hasValidateJob)missing.push('jobs.validate');
  if(!hasReleaseJob)missing.push('jobs.release-readiness');
  return {
    valid:missing.length===0,
    missing:[...new Set(missing)],
    checks:requiredFragments.length+2
  };
}

export function ciContractSummary(result={}){
  if(result.valid)return `CI contract PASS (${result.checks||0} checks)`;
  return `CI contract FAIL: ${(result.missing||[]).join(', ')}`;
}
