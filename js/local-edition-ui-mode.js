export const LOCAL_EDITION_SETTINGS_KEY='alp.platform.settings.v1';

function parseSettings(storage){
  if(!storage?.getItem)return {};
  try{
    const value=JSON.parse(storage.getItem(LOCAL_EDITION_SETTINGS_KEY)||'null');
    return value&&typeof value==='object'&&!Array.isArray(value)?value:{};
  }catch{return {};}
}

export function readLocalEditionUiMode(storage=globalThis.localStorage){
  const settings=parseSettings(storage);
  return {ownerTools:settings.ownerTools===true};
}

export function writeLocalEditionUiMode(storage,ownerTools){
  if(!storage?.setItem)throw new Error('설정 저장소를 사용할 수 없습니다.');
  const settings={...parseSettings(storage),ownerTools:ownerTools===true};
  storage.setItem(LOCAL_EDITION_SETTINGS_KEY,JSON.stringify(settings));
  return settings;
}

export function applyOwnerToolVisibility(root,ownerTools){
  const visible=ownerTools===true;
  const nodes=[...(root?.querySelectorAll?.('[data-owner-tool]')||[])];
  for(const node of nodes){
    node.hidden=!visible;
    node.setAttribute?.('aria-hidden',visible?'false':'true');
  }
  if(root?.documentElement?.dataset)root.documentElement.dataset.ownerTools=visible?'visible':'hidden';
  return nodes.length;
}
