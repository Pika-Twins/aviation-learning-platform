export const QUARANTINE_PREFIX='alp-quarantine:';

export function safeParseJson(text,{fallback=null,label='JSON'}={}){
  try{return {ok:true,value:JSON.parse(text),error:null};}
  catch(error){return {ok:false,value:fallback,error:{label,message:error.message}};}
}

export function inspectStorage(storage=localStorage,{prefix='alp-'}={}){
  const rows=[];
  for(let index=0;index<storage.length;index+=1){
    const key=storage.key(index);
    if(!key||!key.startsWith(prefix)||key.startsWith(QUARANTINE_PREFIX))continue;
    const raw=storage.getItem(key);
    if(raw===null)continue;
    const parsed=safeParseJson(raw,{label:key});
    rows.push({key,bytes:new Blob([raw]).size,validJson:parsed.ok,error:parsed.error?.message||''});
  }
  return rows.sort((a,b)=>a.key.localeCompare(b.key));
}

export function quarantineStorageEntry(key,storage=localStorage,{at=new Date().toISOString()}={}){
  const raw=storage.getItem(key);
  if(raw===null)return null;
  const quarantineKey=`${QUARANTINE_PREFIX}${at}:${key}`;
  storage.setItem(quarantineKey,JSON.stringify({key,raw,quarantinedAt:at}));
  storage.removeItem(key);
  return quarantineKey;
}

export function recoverCorruptStorage(storage=localStorage,{prefix='alp-',at=new Date().toISOString()}={}){
  const corrupt=inspectStorage(storage,{prefix}).filter(row=>!row.validJson);
  const quarantined=corrupt.map(row=>({key:row.key,quarantineKey:quarantineStorageEntry(row.key,storage,{at})}));
  return {count:quarantined.length,quarantined};
}

export function validateQuestionBankShape(data){
  const issues=[];
  if(!data||typeof data!=='object')issues.push('root-object');
  if(!Array.isArray(data?.questions))issues.push('questions-array');
  if(!Array.isArray(data?.subjects))issues.push('subjects-array');
  if(!Array.isArray(data?.chapters))issues.push('chapters-array');
  const ids=new Set();
  for(const question of data?.questions||[]){
    if(!question?.id)issues.push('question-id');
    else if(ids.has(question.id))issues.push(`duplicate:${question.id}`);
    ids.add(question?.id);
  }
  return {valid:issues.length===0,issues};
}
