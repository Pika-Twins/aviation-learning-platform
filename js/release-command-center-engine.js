const text=value=>String(value??'').trim();

export const RELEASE_CATEGORIES=Object.freeze([
  {id:'platform',label:'Platform',patterns:['Question bank','Local storage','Internal HTML','PWA','index.html','exam.html','dashboard.html','adaptive.html','manifest.json','sw.js']},
  {id:'content',label:'Content',patterns:['Question · Figure · Concept','data/questions.json','data/media-assets.json','data/concepts/']},
  {id:'quality',label:'Quality',patterns:['Service Worker','Cache API','Storage','Online','cache paths']}
]);

function matches(check,patterns=[]){const haystack=`${text(check?.name)} ${text(check?.detail)}`.toLowerCase();return patterns.some(pattern=>haystack.includes(pattern.toLowerCase()));}

export function normalizeReleaseCheck(check={}){
  const status=['pass','warn','fail'].includes(check.status)?check.status:'fail';
  return {name:text(check.name)||'Unnamed check',status,detail:text(check.detail),issues:Array.isArray(check.issues)?check.issues:[]};
}

export function classifyReleaseChecks(checks=[],categories=RELEASE_CATEGORIES){
  const rows=checks.map(normalizeReleaseCheck);
  return categories.map(category=>{
    const categoryChecks=rows.filter(check=>matches(check,category.patterns));
    const fail=categoryChecks.filter(check=>check.status==='fail').length;
    const warn=categoryChecks.filter(check=>check.status==='warn').length;
    const pass=categoryChecks.filter(check=>check.status==='pass').length;
    const status=fail?'fail':warn?'warn':categoryChecks.length?'pass':'warn';
    return {...category,total:categoryChecks.length,pass,warn,fail,status,checks:categoryChecks};
  });
}

export function buildReleaseDecision(report={},options={}){
  const checks=(report.checks||[]).map(normalizeReleaseCheck);
  const categories=classifyReleaseChecks(checks,options.categories||RELEASE_CATEGORIES);
  const failed=checks.filter(check=>check.status==='fail');
  const warnings=checks.filter(check=>check.status==='warn');
  const blockers=[...failed.flatMap(check=>check.issues.length?check.issues.map(issue=>({source:check.name,detail:text(issue.detail||issue.target||issue.id)})):[{source:check.name,detail:check.detail||'검사 실패'}])];
  const releaseReady=failed.length===0;
  const confidence=checks.length?Math.round((checks.filter(check=>check.status==='pass').length+warnings.length*.5)/checks.length*100):0;
  return {
    releaseReady,
    decision:releaseReady?(warnings.length?'GO WITH WARNINGS':'GO'):'NO-GO',
    confidence,
    total:checks.length,
    pass:checks.filter(check=>check.status==='pass').length,
    warn:warnings.length,
    fail:failed.length,
    blockers,
    categories
  };
}

export function buildReleaseChecklist(decision={}){
  return [
    {id:'runtime',label:'런타임 및 필수 경로',done:!decision.categories?.find(item=>item.id==='platform')?.fail},
    {id:'content',label:'문제·Figure·Concept 무결성',done:decision.categories?.find(item=>item.id==='content')?.status==='pass'},
    {id:'quality',label:'PWA 및 브라우저 지원',done:decision.categories?.find(item=>item.id==='quality')?.fail===0},
    {id:'blockers',label:'차단 이슈 0건',done:(decision.blockers||[]).length===0}
  ];
}
