export const REQUIRED_CAPABILITIES=Object.freeze(['fetch','localStorage','crypto','serviceWorker','cacheStorage']);

export function summarizeBrowserChecks(checks={}){
  const normalized=REQUIRED_CAPABILITIES.map(id=>({id,ok:Boolean(checks[id]),detail:String(checks[`${id}Detail`]||'')}));
  const passed=normalized.filter(item=>item.ok).length;
  return {items:normalized,passed,total:normalized.length,percent:Math.round((passed/normalized.length)*100),ready:passed===normalized.length};
}

export function summarizeEntryPointChecks(results=[]){
  const items=(Array.isArray(results)?results:[]).map(item=>({url:String(item?.url||''),ok:Boolean(item?.ok),status:Number(item?.status)||0}));
  const passed=items.filter(item=>item.ok).length;
  return {items,passed,total:items.length,ready:items.length>0&&passed===items.length};
}
