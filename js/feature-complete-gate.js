const text=value=>String(value??'').trim();

export const FEATURE_COMPLETE_REQUIREMENTS=Object.freeze([
  {id:'workflow',label:'Workflow integration',type:'file',path:'js/workflow-integration.js'},
  {id:'qa',label:'QA readiness model',type:'file',path:'js/qa-release-readiness.js'},
  {id:'architecture',label:'Architecture documentation',type:'file',path:'docs/ARCHITECTURE.md'},
  {id:'dataset',label:'Dataset documentation',type:'file',path:'docs/DATASET.md'},
  {id:'operations',label:'Operations guide',type:'file',path:'docs/OPERATIONS_GUIDE.md'},
  {id:'deployment',label:'Deployment guide',type:'file',path:'docs/DEPLOYMENT.md'},
  {id:'release-notes',label:'Release notes',type:'file',path:'docs/RELEASE_NOTES_v1.0.md'},
  {id:'migration',label:'Migration guide',type:'file',path:'docs/MIGRATION_v1.0.md'},
  {id:'technical-debt',label:'Known technical debt',type:'file',path:'docs/TECHNICAL_DEBT.md'}
]);

export function evaluateFeatureComplete({manifest={},files={},packageVersion='',ciStatus='unknown'}={}){
  const checks=FEATURE_COMPLETE_REQUIREMENTS.map(requirement=>({
    ...requirement,
    passed:Boolean(text(files[requirement.path]))
  }));
  checks.push({id:'version',label:'Package and manifest versions match',type:'version',passed:text(manifest.packageVersion)===text(packageVersion)});
  checks.push({id:'blocking-errors',label:'No blocking errors allowed',type:'quality',passed:Number(manifest.quality?.blockingErrorsAllowed)===0});
  checks.push({id:'ci',label:'CI status is successful',type:'ci',passed:ciStatus==='success',informational:ciStatus==='unknown'});
  const blockers=checks.filter(item=>!item.passed&&!item.informational);
  return {
    ready:blockers.length===0,
    featureComplete:blockers.length===0,
    contentComplete:Boolean(manifest.contentComplete),
    checks,
    blockers,
    ciStatus,
    summary:{passed:checks.filter(item=>item.passed).length,total:checks.length,blocking:blockers.length}
  };
}
