import test from 'node:test';
import assert from 'node:assert/strict';
import {patchCachedHtml} from '../js/local-pc-lifecycle.js';

function fakeCacheStorage(entries){
  const cache={
    async keys(){return [...entries.keys()].map(url=>new Request(url));},
    async match(request){return entries.get(typeof request==='string'?request:request.url)?.clone()||null;},
    async put(request,response){entries.set(typeof request==='string'?request:request.url,response.clone());}
  };
  return {async keys(){return ['alp-old-cache'];},async open(){return cache;}};
}

test('patches cached HTML so PWA navigation keeps launcher heartbeat',async()=>{
  const url='http://127.0.0.1:41731/platform.html',entries=new Map([[url,new Response('<!doctype html><html><body><h1>ALP</h1></body></html>',{status:200,headers:{'content-type':'text/html; charset=utf-8'}})]]),cacheStorageImpl=fakeCacheStorage(entries);
  const locationImpl={href:url,origin:'http://127.0.0.1:41731',hostname:'127.0.0.1'};
  const first=await patchCachedHtml({cacheStorageImpl,locationImpl});
  assert.equal(first,1);
  assert.match(await entries.get(url).text(),/\/js\/local-pc-lifecycle\.js/);
  const second=await patchCachedHtml({cacheStorageImpl,locationImpl});
  assert.equal(second,0);
});

test('does not touch non-loopback caches',async()=>{
  const url='https://example.com/platform.html',entries=new Map([[url,new Response('<html><body>ALP</body></html>',{headers:{'content-type':'text/html'}})]]),cacheStorageImpl=fakeCacheStorage(entries);
  const result=await patchCachedHtml({cacheStorageImpl,locationImpl:{href:url,origin:'https://example.com',hostname:'example.com'}});
  assert.equal(result,0);
  assert.doesNotMatch(await entries.get(url).text(),/local-pc-lifecycle/);
});
