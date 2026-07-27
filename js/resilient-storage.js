const clone=value=>value===undefined?undefined:JSON.parse(JSON.stringify(value));

export function readJsonSafely(storage,key,fallback,{validate=()=>true}={}){
  const safeFallback=clone(fallback);
  try{
    const raw=storage.getItem(key);
    if(raw===null)return {value:safeFallback,source:'fallback',error:null};
    const parsed=JSON.parse(raw);
    if(!validate(parsed))throw new Error(`Invalid stored value for ${key}`);
    return {value:parsed,source:'storage',error:null};
  }catch(error){
    return {value:safeFallback,source:'fallback',error};
  }
}

export function writeJsonSafely(storage,key,value,{verify=true,backup=true}={}){
  const serialized=JSON.stringify(value);
  const temporaryKey=`${key}.tmp`;
  const backupKey=`${key}.bak`;
  const previous=storage.getItem(key);
  try{
    storage.setItem(temporaryKey,serialized);
    if(verify&&storage.getItem(temporaryKey)!==serialized)throw new Error(`Temporary write verification failed for ${key}`);
    if(backup&&previous!==null)storage.setItem(backupKey,previous);
    storage.setItem(key,serialized);
    if(verify&&storage.getItem(key)!==serialized)throw new Error(`Write verification failed for ${key}`);
    storage.removeItem(temporaryKey);
    return {ok:true,value,backupCreated:backup&&previous!==null,error:null};
  }catch(error){
    try{
      if(previous===null)storage.removeItem(key);
      else storage.setItem(key,previous);
      storage.removeItem(temporaryKey);
    }catch{}
    return {ok:false,value:null,backupCreated:false,error};
  }
}

export function recoverJsonBackup(storage,key,fallback,{validate=()=>true}={}){
  const backup=readJsonSafely(storage,`${key}.bak`,fallback,{validate});
  if(backup.source!=='storage')return {recovered:false,value:clone(fallback),error:backup.error};
  const written=writeJsonSafely(storage,key,backup.value,{backup:false});
  return {recovered:written.ok,value:written.ok?backup.value:clone(fallback),error:written.error};
}
