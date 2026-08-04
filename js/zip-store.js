const encoder=new TextEncoder();
let crcTable=null;
function table(){
  if(crcTable)return crcTable;crcTable=new Uint32Array(256);
  for(let index=0;index<256;index+=1){let value=index;for(let bit=0;bit<8;bit+=1)value=(value&1)?0xedb88320^(value>>>1):value>>>1;crcTable[index]=value>>>0;}
  return crcTable;
}
export function crc32(bytes){let crc=0xffffffff;const lookup=table();for(const byte of bytes)crc=lookup[(crc^byte)&0xff]^(crc>>>8);return (crc^0xffffffff)>>>0;}
function u16(value){const bytes=new Uint8Array(2);new DataView(bytes.buffer).setUint16(0,value,true);return bytes;}
function u32(value){const bytes=new Uint8Array(4);new DataView(bytes.buffer).setUint32(0,value>>>0,true);return bytes;}
function concat(parts=[]){const length=parts.reduce((sum,part)=>sum+part.length,0),output=new Uint8Array(length);let offset=0;for(const part of parts){output.set(part,offset);offset+=part.length;}return output;}
function dosDateTime(value=new Date()){
  const date=value instanceof Date?value:new Date(value),year=Math.max(1980,date.getFullYear());
  return {time:(date.getHours()<<11)|(date.getMinutes()<<5)|Math.floor(date.getSeconds()/2),date:((year-1980)<<9)|((date.getMonth()+1)<<5)|date.getDate()};
}
async function bytes(value){
  if(value instanceof Uint8Array)return value;
  if(value instanceof ArrayBuffer)return new Uint8Array(value);
  if(value instanceof Blob)return new Uint8Array(await value.arrayBuffer());
  return encoder.encode(String(value??''));
}
export async function createStoredZip(files=[],options={}){
  const local=[],central=[];let offset=0;const stamp=dosDateTime(options.date||new Date());
  for(const file of files){
    const name=encoder.encode(String(file?.name||'file').replace(/^\/+/,'')),data=await bytes(file?.data),checksum=crc32(data),flags=0x0800;
    const header=concat([u32(0x04034b50),u16(20),u16(flags),u16(0),u16(stamp.time),u16(stamp.date),u32(checksum),u32(data.length),u32(data.length),u16(name.length),u16(0),name]);
    local.push(header,data);
    const directory=concat([u32(0x02014b50),u16(20),u16(20),u16(flags),u16(0),u16(stamp.time),u16(stamp.date),u32(checksum),u32(data.length),u32(data.length),u16(name.length),u16(0),u16(0),u16(0),u16(0),u32(0),u32(offset),name]);
    central.push(directory);offset+=header.length+data.length;
  }
  const centralBytes=concat(central),end=concat([u32(0x06054b50),u16(0),u16(0),u16(files.length),u16(files.length),u32(centralBytes.length),u32(offset),u16(0)]);
  return new Blob([concat([...local,centralBytes,end])],{type:'application/zip'});
}
