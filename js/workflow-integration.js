export const WORKFLOW_STAGES=Object.freeze([
  {id:'dashboard',file:'golden-dashboard.html',next:'content-studio'},
  {id:'content-studio',file:'content-studio.html',next:'review'},
  {id:'review',file:'review.html',next:'publish'},
  {id:'publish',file:'publish.html',next:'history'},
  {id:'history',file:'publication-history.html',next:null}
]);

export const WORKFLOW_QUERY_KEYS=Object.freeze({question:'question',field:'field',asset:'asset'});

export function buildWorkflowUrl(stage,{questionId='',field='',assetId=''}={}){
  const item=WORKFLOW_STAGES.find(row=>row.id===stage);
  if(!item)throw new Error(`Unknown workflow stage: ${stage}`);
  const params=new URLSearchParams();
  if(questionId)params.set(WORKFLOW_QUERY_KEYS.question,String(questionId));
  if(field)params.set(WORKFLOW_QUERY_KEYS.field,String(field));
  if(assetId)params.set(WORKFLOW_QUERY_KEYS.asset,String(assetId));
  const query=params.toString();
  return `${item.file}${query?`?${query}`:''}`;
}

export function validateWorkflowContract(files={}){
  const issues=[];
  for(const stage of WORKFLOW_STAGES){
    const html=String(files[stage.file]||'');
    if(!html){issues.push({severity:'error',stage:stage.id,message:`Missing ${stage.file}`});continue;}
    if(stage.next){
      const target=WORKFLOW_STAGES.find(row=>row.id===stage.next)?.file;
      if(target&&!html.includes(target))issues.push({severity:'warning',stage:stage.id,message:`No direct link to ${target}`});
    }
  }
  return {valid:!issues.some(item=>item.severity==='error'),issues};
}
