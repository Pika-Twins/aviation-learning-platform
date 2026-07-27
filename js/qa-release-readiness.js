const list=value=>Array.isArray(value)?value:[];
const text=value=>String(value??'').trim();

export const QA_CATEGORIES=Object.freeze(['schema','evidence','translation','media','review','workflow']);

export function classifyQaIssue(issue={}){
  const value=`${issue.code||''} ${issue.path||''} ${issue.message||issue}`.toLowerCase();
  if(value.includes('schema')||value.includes('shape'))return 'schema';
  if(value.includes('reference')||value.includes('publisher')||value.includes('edition')||value.includes('page')||value.includes('originalnumber')||value.includes('evidence'))return 'evidence';
  if(value.includes('translation')||value.includes('content.ko'))return 'translation';
  if(value.includes('media')||value.includes('figure')||value.includes('asset'))return 'media';
  if(value.includes('review')||value.includes('approve'))return 'review';
  return 'workflow';
}

export function buildQaReleaseReadiness({issues=[],warnings=[],metadata={}}={}){
  const normalizedIssues=list(issues).map((issue,index)=>{
    const source=typeof issue==='string'?{message:issue}:issue;
    const category=classifyQaIssue(source);
    return {code:text(source.code)||`QA-${category.toUpperCase()}-${String(index+1).padStart(3,'0')}`,category,severity:source.severity||'error',questionId:text(source.questionId),message:text(source.message||source)};
  });
  const normalizedWarnings=list(warnings).map((warning,index)=>({code:text(warning.code)||`QA-WARN-${String(index+1).padStart(3,'0')}`,category:classifyQaIssue(warning),severity:'warning',message:text(warning.message||warning)}));
  const categories=Object.fromEntries(QA_CATEGORIES.map(category=>{
    const errors=normalizedIssues.filter(item=>item.category===category&&item.severity==='error');
    const categoryWarnings=[...normalizedIssues.filter(item=>item.category===category&&item.severity!=='error'),...normalizedWarnings.filter(item=>item.category===category)];
    return [category,{status:errors.length?'fail':categoryWarnings.length?'warn':'pass',errors:errors.length,warnings:categoryWarnings.length}];
  }));
  const blocking=normalizedIssues.filter(item=>item.severity==='error').length;
  const score=Math.max(0,Math.round(100-(blocking*8)-(normalizedWarnings.length*2)));
  return {schemaVersion:1,generatedAt:new Date().toISOString(),status:blocking?'blocked':'ready',score,blocking,warnings:normalizedWarnings.length,categories,issues:normalizedIssues,warningItems:normalizedWarnings,metadata};
}
