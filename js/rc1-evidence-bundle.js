function normalizeDecision(value){const decision=String(value||'').trim().toUpperCase();return ['GO','GO WITH WARNINGS','NO-GO'].includes(decision)?decision:'NO-GO';}
function isObject(value){return Boolean(value)&&typeof value==='object'&&!Array.isArray(value);}
function isBlockedReadiness(report){const value=String(report?.status||report?.decision||'').trim().toUpperCase();return ['BLOCKED','FAIL','FAILED','NO-GO'].includes(value)||report?.ready===false||report?.blocking===true;}
function isFeatureReady(report){return isObject(report)&&report.ready===true;}

export function buildRc1EvidenceBundle({manifest={},acceptance={},readiness={},featureComplete={},commitSha='',ciRunUrl='',generatedAt=new Date().toISOString()}={}){
  const decision=normalizeDecision(acceptance.decision||readiness.decision);
  const checklist=isObject(acceptance.checklist)?acceptance.checklist:{};
  const completed=Object.values(checklist).filter(Boolean).length;
  const total=Object.keys(checklist).length;
  return {
    schemaVersion:1,
    product:String(manifest.product||''),
    release:String(manifest.release||''),
    packageVersion:String(manifest.packageVersion||''),
    generatedAt,
    commitSha:String(commitSha||''),
    ciRunUrl:String(ciRunUrl||''),
    decision,
    acceptance:{...acceptance,checklist,completed,total,percent:total?Math.round((completed/total)*100):0},
    readiness:isObject(readiness)?readiness:{},
    featureComplete:isObject(featureComplete)?featureComplete:{},
    limitations:{featureComplete:Boolean(manifest.featureComplete),contentComplete:Boolean(manifest.contentComplete)},
    evidenceFiles:[manifest?.quality?.releaseReadinessReport,manifest?.quality?.featureCompleteReport].filter(Boolean)
  };
}

export function validateRc1EvidenceBundle(bundle={}){
  const errors=[];
  for(const key of ['product','release','packageVersion','generatedAt','decision']){
    const value=String(bundle[key]||'').trim();
    if(!value||value.toLowerCase()==='unknown')errors.push(`missing ${key}`);
  }
  if(!['GO','GO WITH WARNINGS','NO-GO'].includes(bundle.decision))errors.push('invalid decision');
  const releasable=['GO','GO WITH WARNINGS'].includes(bundle.decision);
  if(releasable){
    if(bundle.acceptance?.percent!==100)errors.push(`${bundle.decision} requires 100% acceptance`);
    if(!bundle.ciRunUrl)errors.push(`${bundle.decision} requires CI run URL`);
    if(!bundle.commitSha)errors.push(`${bundle.decision} requires commit SHA`);
    if(!isObject(bundle.readiness)||Object.keys(bundle.readiness).length===0)errors.push(`${bundle.decision} requires release-readiness evidence`);
    else if(isBlockedReadiness(bundle.readiness))errors.push(`${bundle.decision} blocked by release readiness`);
    if(!isObject(bundle.featureComplete)||Object.keys(bundle.featureComplete).length===0)errors.push(`${bundle.decision} requires feature-complete evidence`);
    else if(!isFeatureReady(bundle.featureComplete))errors.push(`${bundle.decision} blocked by feature-complete gate`);
  }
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
    '## Automated Gates',
    '',
    `- Release readiness: ${isBlockedReadiness(bundle.readiness)?'blocked':'clear'}`,
    `- Feature complete: ${isFeatureReady(bundle.featureComplete)?'ready':'not ready'}`,
    '',
    '## Limitations',
    '',
    `- Manifest feature complete: ${bundle.limitations?.featureComplete?'yes':'no'}`,
    `- Content complete: ${bundle.limitations?.contentComplete?'yes':'no'}`,
    '',
    '## Evidence Files',
    '',
    ...(bundle.evidenceFiles||[]).map(path=>`- ${path}`)
  ].join('\n');
}
