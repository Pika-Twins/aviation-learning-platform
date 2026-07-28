function assertResponse(response,label){if(!response.ok)throw new Error(`${label} load failed: ${response.status}`);return response}
export function normalizeBank(bank={}){return {id:String(bank.id||''),group:String(bank.group||'Other'),title:bank.title||{en:bank.id||'',ko:bank.id||''},status:bank.status||'planned',questionCount:Number(bank.questionCount||0),manifest:bank.manifest||null,studyUrl:bank.studyUrl||null,examUrl:bank.examUrl||null,tags:Array.isArray(bank.tags)?bank.tags:[]}}
export async function loadBankRegistry({url='data/banks.json',fetchImpl=fetch}={}){const payload=await fetchImpl(url,{cache:'no-store'}).then(response=>assertResponse(response,'Bank registry')).then(response=>response.json());return (payload.banks||[]).map(normalizeBank).filter(bank=>bank.id)}
export async function loadBankQuestions(bank,{fetchImpl=fetch}={}){
  const normalized=normalizeBank(bank);if(!normalized.manifest)throw new Error(`Bank ${normalized.id} has no manifest`);
  const base=new URL(normalized.manifest,globalThis.location?.href||'http://localhost/');
  const manifest=await fetchImpl(base.href,{cache:'no-store'}).then(response=>assertResponse(response,'Bank manifest')).then(response=>response.json());
  const files=manifest.files||[];const documents=await Promise.all(files.map(file=>fetchImpl(new URL(file,base).href,{cache:'no-store'}).then(response=>assertResponse(response,file)).then(response=>response.json())));
  return {bank:normalized,manifest,questions:documents.flatMap(document=>document.questions||[])};
}
export function buildStudyUrl(bank,{mode='all',language='both'}={}){const target=bank.studyUrl||'index.html';const url=new URL(target,'http://alp.local/');url.searchParams.set('bank',bank.id);url.searchParams.set('mode',mode);url.searchParams.set('language',language);return `${url.pathname.replace(/^\//,'')}${url.search}`}
