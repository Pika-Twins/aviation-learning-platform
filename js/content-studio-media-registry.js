export const MEDIA_EDITOR_STORAGE_KEY='alp-media-assets-editor-v1';

const clone=value=>JSON.parse(JSON.stringify(value??{}));
const list=value=>Array.isArray(value)?value:[];

export function mergeMediaRegistries(base={},editor={}){
  const next=clone(base);
  const assets=new Map(list(next.assets).map(asset=>[String(asset?.id||''),asset]).filter(([id])=>id));
  for(const asset of list(editor.assets)){
    const id=String(asset?.id||'').trim();
    if(id)assets.set(id,clone(asset));
  }
  next.schemaVersion=editor.schemaVersion||next.schemaVersion||'1.0.0';
  next.dataset={...(next.dataset||{}),...(editor.dataset||{}),id:editor.dataset?.id||next.dataset?.id||'alp-media-assets'};
  next.assets=[...assets.values()];
  return next;
}

function isRegistryRequest(input){
  try{
    const raw=typeof input==='string'?input:input?.url;
    return new URL(raw,location.href).pathname.endsWith('/data/media-assets.json');
  }catch{return false;}
}

function readEditorRegistry(){
  try{return JSON.parse(localStorage.getItem(MEDIA_EDITOR_STORAGE_KEY)||'null');}catch{return null;}
}

if(typeof window!=='undefined'&&typeof window.fetch==='function'){
  const originalFetch=window.fetch.bind(window);
  window.fetch=async function mergedMediaFetch(input,init){
    const response=await originalFetch(input,init);
    if(!response.ok||!isRegistryRequest(input))return response;
    const editor=readEditorRegistry();
    if(!editor?.assets?.length)return response;
    try{
      const base=await response.clone().json();
      const headers=new Headers(response.headers);
      headers.set('content-type','application/json; charset=utf-8');
      headers.delete('content-length');
      headers.delete('content-encoding');
      return new Response(JSON.stringify(mergeMediaRegistries(base,editor)),{status:response.status,statusText:response.statusText,headers});
    }catch{return response;}
  };
}
