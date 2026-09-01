import {normalizeAlpBankRuntimeBank,validateAlpBankRuntimeBank} from './alpbank-runtime.js';

export const ALPBANK_FORMAT='alpbank';
export const ALPBANK_FORMAT_VERSION='1.1';
const MAX_ENTRIES=5000;
const MAX_UNCOMPRESSED_BYTES=256*1024*1024;
const decoder=new TextDecoder('utf-8',{fatal:false});

function bytesOf(input){
  if(input instanceof Uint8Array)return Promise.resolve(input);
  if(input instanceof ArrayBuffer)return Promise.resolve(new Uint8Array(input));
  if(ArrayBuffer.isView(input))return Promise.resolve(new Uint8Array(input.buffer,input.byteOffset,input.byteLength));
  if(input?.arrayBuffer)return input.arrayBuffer().then(buffer=>new Uint8Array(buffer));
  return Promise.reject(new Error('`.alpbank` 파일 데이터를 읽을 수 없습니다.'));
}
function safePath(name){
  const value=String(name||'').replaceAll('\\','/');
  if(!value||value.startsWith('/')||/^[A-Za-z]:\//.test(value)||value.split('/').some(part=>part==='..'))throw new Error(`안전하지 않은 압축 경로입니다: ${name}`);
  return value.replace(/^\.\//,'');
}
function u16(view,offset){return view.getUint16(offset,true);}
function u32(view,offset){return view.getUint32(offset,true);}
function findEocd(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),min=Math.max(0,bytes.byteLength-65557);
  for(let i=bytes.byteLength-22;i>=min;i--)if(u32(view,i)===0x06054b50)return i;
  throw new Error('올바른 ZIP/.alpbank 중앙 디렉터리를 찾지 못했습니다.');
}
function parseDirectory(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),eocd=findEocd(bytes);
  const disk=u16(view,eocd+4),cdDisk=u16(view,eocd+6),entries=u16(view,eocd+10),cdSize=u32(view,eocd+12),cdOffset=u32(view,eocd+16);
  if(disk!==0||cdDisk!==0)throw new Error('분할 ZIP 형식은 지원하지 않습니다.');
  if(entries===0xffff||cdSize===0xffffffff||cdOffset===0xffffffff)throw new Error('ZIP64 형식은 지원하지 않습니다.');
  if(entries>MAX_ENTRIES)throw new Error(`.alpbank 파일 항목이 너무 많습니다 (${entries}개).`);
  if(cdOffset+cdSize>bytes.byteLength)throw new Error('ZIP 중앙 디렉터리 범위가 손상되었습니다.');
  const out=[],seen=new Set();let offset=cdOffset,total=0;
  for(let i=0;i<entries;i++){
    if(offset+46>bytes.byteLength||u32(view,offset)!==0x02014b50)throw new Error('ZIP 중앙 디렉터리가 손상되었습니다.');
    const flags=u16(view,offset+8),method=u16(view,offset+10),crc=u32(view,offset+16),compressedSize=u32(view,offset+20),uncompressedSize=u32(view,offset+24),nameLength=u16(view,offset+28),extraLength=u16(view,offset+30),commentLength=u16(view,offset+32),localOffset=u32(view,offset+42);
    const end=offset+46+nameLength+extraLength+commentLength;if(end>bytes.byteLength)throw new Error('ZIP 항목 메타데이터가 손상되었습니다.');
    const name=safePath(decoder.decode(bytes.subarray(offset+46,offset+46+nameLength)));
    if(seen.has(name))throw new Error(`중복된 ZIP 항목입니다: ${name}`);seen.add(name);
    if(flags&1)throw new Error(`암호화된 ZIP 항목은 지원하지 않습니다: ${name}`);
    if(method!==0&&method!==8)throw new Error(`지원하지 않는 ZIP 압축 방식입니다 (${method}): ${name}`);
    total+=uncompressedSize;if(total>MAX_UNCOMPRESSED_BYTES)throw new Error('.alpbank 압축 해제 크기가 안전 한도를 초과합니다.');
    out.push({name,flags,method,crc,compressedSize,uncompressedSize,localOffset});offset=end;
  }
  return out;
}
async function inflateRaw(bytes){
  if(typeof DecompressionStream!=='function')throw new Error('이 실행 환경은 .alpbank DEFLATE 압축 해제를 지원하지 않습니다. 최신 Chrome/Edge/Safari에서 실행하세요.');
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
async function readEntry(archive,entry){
  const view=new DataView(archive.buffer,archive.byteOffset,archive.byteLength),offset=entry.localOffset;
  if(offset+30>archive.byteLength||u32(view,offset)!==0x04034b50)throw new Error(`ZIP 로컬 헤더가 손상되었습니다: ${entry.name}`);
  const nameLength=u16(view,offset+26),extraLength=u16(view,offset+28),start=offset+30+nameLength+extraLength,end=start+entry.compressedSize;
  if(end>archive.byteLength)throw new Error(`ZIP 항목 데이터가 손상되었습니다: ${entry.name}`);
  const compressed=archive.subarray(start,end),data=entry.method===0?compressed:await inflateRaw(compressed);
  if(data.byteLength!==entry.uncompressedSize)throw new Error(`ZIP 압축 해제 크기가 일치하지 않습니다: ${entry.name}`);
  return data;
}
function parseJson(bytes,name){try{return JSON.parse(decoder.decode(bytes));}catch(error){throw new Error(`${name} JSON을 읽지 못했습니다: ${error.message}`);}}
function mimeForPath(path){
  const ext=path.toLowerCase().split('.').pop();
  return ({png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',svg:'image/svg+xml',pdf:'application/pdf'})[ext]||'application/octet-stream';
}
async function sha256(bytes){
  if(!globalThis.crypto?.subtle)return '';
  const digest=await globalThis.crypto.subtle.digest('SHA-256',bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
  return [...new Uint8Array(digest)].map(value=>value.toString(16).padStart(2,'0')).join('');
}

export async function parseAlpBank(input){
  const archive=await bytesOf(input),entries=parseDirectory(archive),byName=new Map(entries.map(entry=>[entry.name,entry]));
  for(const required of ['manifest.json','questions.json'])if(!byName.has(required))throw new Error(`.alpbank 필수 파일이 없습니다: ${required}`);
  const manifest=parseJson(await readEntry(archive,byName.get('manifest.json')),'manifest.json');
  if(manifest?.format!==ALPBANK_FORMAT)throw new Error('ALP 문제은행 패키지가 아닙니다.');
  if(String(manifest?.formatVersion)!==ALPBANK_FORMAT_VERSION)throw new Error(`지원하지 않는 .alpbank 버전입니다: ${manifest?.formatVersion||'없음'} (지원 ${ALPBANK_FORMAT_VERSION})`);
  const rawBank=parseJson(await readEntry(archive,byName.get('questions.json')),'questions.json'),bank=normalizeAlpBankRuntimeBank(rawBank),validation=validateAlpBankRuntimeBank(bank);
  if(!validation.valid)throw new Error(validation.errors?.[0]||'questions.json Bank Studio 문제은행 구조가 유효하지 않습니다.');
  const id=String(bank?.dataset?.id||'').trim();if(!id)throw new Error('questions.json dataset.id가 없습니다.');
  if(String(manifest.bankId||'')!==id)throw new Error(`manifest bankId와 questions.json dataset.id가 다릅니다: ${manifest.bankId} / ${id}`);
  if(Number.isFinite(Number(manifest.questionCount))&&Number(manifest.questionCount)!==(bank.questions||[]).length)throw new Error('manifest questionCount와 questions.json 문항 수가 다릅니다.');
  const assets=[];
  for(const entry of entries){
    if(!entry.name.startsWith('assets/')||entry.name.endsWith('/'))continue;
    const data=await readEntry(archive,entry);assets.push({path:entry.name,mimeType:mimeForPath(entry.name),size:data.byteLength,blob:new Blob([data],{type:mimeForPath(entry.name)})});
  }
  const packageSha256=await sha256(archive);
  return {manifest,bank,rawBank,assets,validation,packageInfo:{type:'alpbank',formatVersion:ALPBANK_FORMAT_VERSION,version:String(manifest.version||''),createdWith:String(manifest.createdWith||''),fileName:String(input?.name||''),sha256:packageSha256,installedAt:new Date().toISOString()}};
}

export const alpbankInternals={safePath,parseDirectory,mimeForPath};
