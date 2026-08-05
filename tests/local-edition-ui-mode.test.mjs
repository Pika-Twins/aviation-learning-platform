import test from 'node:test';
import assert from 'node:assert/strict';
import {applyOwnerToolVisibility,LOCAL_EDITION_SETTINGS_KEY,readLocalEditionUiMode,writeLocalEditionUiMode} from '../js/local-edition-ui-mode.js';

function createStorage(initial={}){
  const values=new Map(Object.entries(initial));
  return {getItem:key=>values.has(key)?values.get(key):null,setItem:(key,value)=>values.set(key,String(value)),snapshot:()=>Object.fromEntries(values)};
}

function createNode(){return {hidden:false,attributes:{},setAttribute(name,value){this.attributes[name]=value;}};}

test('owner tools are disabled by default and malformed settings are safe',()=>{
  assert.deepEqual(readLocalEditionUiMode(createStorage()),{ownerTools:false});
  assert.deepEqual(readLocalEditionUiMode(createStorage({[LOCAL_EDITION_SETTINGS_KEY]:'{broken'})),{ownerTools:false});
  assert.deepEqual(readLocalEditionUiMode(createStorage({[LOCAL_EDITION_SETTINGS_KEY]:JSON.stringify({ownerTools:'true'})})),{ownerTools:false});
});

test('writing owner mode preserves normal platform settings',()=>{
  const storage=createStorage({[LOCAL_EDITION_SETTINGS_KEY]:JSON.stringify({language:'ko',mode:'wrong',dailyGoal:35,dark:true})});
  const saved=writeLocalEditionUiMode(storage,true);
  assert.deepEqual(saved,{language:'ko',mode:'wrong',dailyGoal:35,dark:true,ownerTools:true});
  assert.deepEqual(readLocalEditionUiMode(storage),{ownerTools:true});
  assert.deepEqual(JSON.parse(storage.snapshot()[LOCAL_EDITION_SETTINGS_KEY]),saved);
});

test('visibility helper hides every owner tool and exposes the selected mode',()=>{
  const nodes=[createNode(),createNode(),createNode()];
  const root={querySelectorAll:()=>nodes,documentElement:{dataset:{}}};
  assert.equal(applyOwnerToolVisibility(root,false),3);
  assert.equal(root.documentElement.dataset.ownerTools,'hidden');
  for(const node of nodes){assert.equal(node.hidden,true);assert.equal(node.attributes['aria-hidden'],'true');}
  applyOwnerToolVisibility(root,true);
  assert.equal(root.documentElement.dataset.ownerTools,'visible');
  for(const node of nodes){assert.equal(node.hidden,false);assert.equal(node.attributes['aria-hidden'],'false');}
});
