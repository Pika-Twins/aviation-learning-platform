import {readPlatformLearningState} from './platform-learning-store.js';
import {hydrateCbtStateFromPlatform,syncCbtStateToPlatform} from './cbt-platform-sync.js';

const LEGACY_KEY='alp-v0.2-state';
const nativeGet=Storage.prototype.getItem;
const nativeSet=Storage.prototype.setItem;

function readLegacy(storage){try{return JSON.parse(nativeGet.call(storage,LEGACY_KEY)||'null')||{}}catch{return {}}}

if(globalThis.localStorage){
  const hydrated=hydrateCbtStateFromPlatform(readLegacy(localStorage),readPlatformLearningState(localStorage));
  nativeSet.call(localStorage,LEGACY_KEY,JSON.stringify(hydrated));

  Storage.prototype.setItem=function(key,value){
    nativeSet.call(this,key,value);
    if(this!==localStorage||key!==LEGACY_KEY)return;
    try{syncCbtStateToPlatform(JSON.parse(value),this)}catch(error){console.warn('CBT platform sync failed:',error)}
  };
}
