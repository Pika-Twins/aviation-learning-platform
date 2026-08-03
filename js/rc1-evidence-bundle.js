function normalizeDecision(value){const decision=String(value||'').trim().toUpperCase();return ['GO','GO WITH WARNINGS','NO-GO'].includes(decision)?decision:'NO-GO';}

export function buildRc1EvidenceBundle({manifest={},acceptance={},readiness={},featureComplete={},commitSha='',ciRunUrl='',generatedAt=new Date().toISOString()}={}){
  const decision=normalizeDecision(acceptance.decision||readiness.decision);
  const checklist=acceptance.checklist&&typeof acceptance.checklist==='object'?acceptance.checklist:{};
  const completed=Object.values(checklist).filter(Boolean).length;
  const total=Object.keys(checklist).length;
  return {
    schemaVersion:1,
    product:manifest.product||'Aviation Learning Platform',
    release:manifest.release||'unknown',
    packageVersion:manifest.packageVersion||'unknown',
    generatedAt,
    commitSha:String(commitSha||''),
    ciRunUrl:String(ciRunUrl||''),
    decision,
    acceptance:{...acceptance,checklist,completed,total,percent:total?Math.round((completed/total)*100):0},
    readiness,
    featureComplete,
    limitations:{featureComplete:Boolean(manifest.featureComplete),contentComplete:Boolean(manifest.contentComplete)},
    evidenceFiles:[manifest?.quality?.releaseReadinessReport,manifest?.quality?.featureCompleteReport].filter(Boolean)
  };
}

export function validateRc1EvidenceBundle(bundle={}){
  const errors=[];
  for(const key of ['product','release','packageVersion','generatedAt','decision'])if(!bundle[key])errors.push(`missing ${key}`);
  if(!['GO','GO WITH WARNINGS','NO-GO'].includes(bundle.decision))errors.push('invalid decision');
  if(bundle.decision==='GO'&&bundle.acceptance?.percent!==100)errors.push('GO requires 100% acceptance');
  if(bundle.decision==='GO'&&!bundle.ciRunUrl)errors.push('GO requires CI run URL');
  if(bundle.decision==='GO'&&!bundle.commitSha)errors.push('GO requires commit SHA');
  return {valid:errors.length===0,errors};
}

export function renderRc1EvidenceMarkdown(bundle={}){
  const acceptance=bundle.acceptance||{};
  return [
    `# ${bundle.product||'Aviation Learning Platform'} ${bundle.release||''} Evidence`,
    '',
    `- Package: ${bundle.packageVersion||'unknown'}`,
    `- Decision: ${bundle.decision||'NO-GO'}`,
    `- Acceptance: ${acceptance.completed||0}/${acceptance.total||0} (${acceptance.percent||0}%)`,
    `- Commit: ${bundle.commitSha||'not recorded'}`,
    `- CI: ${bundle.ciRunUrl||'not recorded'}`,
    `- Generated: ${bundle.generatedAt||'unknown'}`,
    '',
    '## Limitations',
    '',
    `- Feature complete: ${bundle.limitations?.featureComplete?'yes':'no'}`,
    `- Content complete: ${bundle.limitations?.contentComplete?'yes':'no'}`,
    '',
    '## Evidence Files',
    '',
    ...(bundle.evidenceFiles||[]).map(path=>`- ${path}`)
  ].join('\n');
}
