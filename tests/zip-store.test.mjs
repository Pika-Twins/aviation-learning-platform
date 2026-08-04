import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoredZip,crc32} from '../js/zip-store.js';

test('writes a deterministic stored ZIP with UTF-8 file names',async()=>{
  const zip=await createStoredZip([{name:'assets/figures/figure-1.png',data:new Uint8Array([1,2,3])},{name:'evidence/그림-1.json',data:'{"ok":true}\n'}],{date:new Date('2026-08-04T00:00:00Z')});
  const bytes=new Uint8Array(await zip.arrayBuffer()),text=new TextDecoder().decode(bytes);
  assert.equal(new DataView(bytes.buffer).getUint32(0,true),0x04034b50);
  assert.ok(text.includes('assets/figures/figure-1.png'));
  assert.ok(text.includes('evidence/그림-1.json'));
  assert.ok(bytes.some((_,index)=>index+4<=bytes.length&&new DataView(bytes.buffer,bytes.byteOffset+index,4).getUint32(0,true)===0x06054b50));
});

test('calculates standard CRC32',()=>{
  assert.equal(crc32(new TextEncoder().encode('123456789')),0xcbf43926);
});
