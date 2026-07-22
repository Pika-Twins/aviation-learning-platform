const escapeHtml=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));

export function createZoomController({initial=1,min=.5,max=4,step=.25}={}){
  let scale=clamp(initial,min,max);
  return {get value(){return scale;},set(value){scale=clamp(Number(value)||1,min,max);return scale;},zoomIn(){return this.set(scale+step);},zoomOut(){return this.set(scale-step);},reset(){return this.set(1);}};
}

function installInteractions({card,stage,image,controller,onFullscreen}){
  const resetButton=card.querySelector('[data-action="zoom-reset"]');
  const apply=()=>{image.style.transform=`scale(${controller.value})`;if(resetButton)resetButton.textContent=`${Math.round(controller.value*100)}%`;};
  card.addEventListener('click',event=>{const action=event.target.closest('button')?.dataset.action;if(action==='zoom-in')controller.zoomIn();if(action==='zoom-out')controller.zoomOut();if(action==='zoom-reset')controller.reset();if(action==='fullscreen')onFullscreen?.();apply();});
  stage.addEventListener('wheel',event=>{if(!event.ctrlKey&&!event.metaKey)return;event.preventDefault();event.deltaY<0?controller.zoomIn():controller.zoomOut();apply();},{passive:false});
  stage.addEventListener('dblclick',()=>{controller.value>1?controller.reset():controller.set(2);apply();});
  let pinchStart=null;
  stage.addEventListener('touchstart',event=>{if(event.touches.length!==2)return;pinchStart={distance:Math.hypot(event.touches[0].clientX-event.touches[1].clientX,event.touches[0].clientY-event.touches[1].clientY),scale:controller.value};},{passive:true});
  stage.addEventListener('touchmove',event=>{if(!pinchStart||event.touches.length!==2)return;const distance=Math.hypot(event.touches[0].clientX-event.touches[1].clientX,event.touches[0].clientY-event.touches[1].clientY);controller.set(pinchStart.scale*(distance/pinchStart.distance));apply();},{passive:true});
  stage.addEventListener('touchend',()=>{pinchStart=null;},{passive:true});
  apply();
}

export function renderMediaAsset(container,asset,{language='ko'}={}){
  container.innerHTML='';if(!asset)return;
  const card=document.createElement('section');card.className='media-card';
  const title=asset.title?.[language]||asset.title?.en||asset.id;
  const alt=asset.delivery?.alt?.[language]||asset.delivery?.alt?.en||title;
  card.innerHTML=`<div class="media-stage" tabindex="0" aria-label="${escapeHtml(title)}"><img draggable="false" alt="${escapeHtml(alt)}" src="${escapeHtml(asset.delivery?.path||'')}" /></div><p class="media-caption">${escapeHtml(title)}</p><div class="media-toolbar"><button class="btn btn-secondary" data-action="zoom-out" type="button">−</button><button class="btn btn-secondary" data-action="zoom-reset" type="button">100%</button><button class="btn btn-secondary" data-action="zoom-in" type="button">＋</button><button class="btn btn-primary" data-action="fullscreen" type="button">전체 화면</button></div>`;
  container.append(card);
  const image=card.querySelector('img'),stage=card.querySelector('.media-stage');
  image.addEventListener('error',()=>{stage.innerHTML=`<div class="media-placeholder"><strong>${escapeHtml(title)}</strong><p>이미지 추출 대기 중입니다.</p><small>${escapeHtml(asset.id)}</small></div>`;});
  installInteractions({card,stage,image,controller:createZoomController(),onFullscreen:()=>openFullscreen(asset,language)});
}

function openFullscreen(asset,language){
  const dialog=document.createElement('dialog');dialog.className='media-dialog';
  const title=asset.title?.[language]||asset.title?.en||asset.id;
  const alt=asset.delivery?.alt?.[language]||asset.delivery?.alt?.en||title;
  dialog.innerHTML=`<div class="media-stage" tabindex="0"><img draggable="false" alt="${escapeHtml(alt)}" src="${escapeHtml(asset.delivery?.path||'')}" /></div><div class="media-toolbar"><strong>${escapeHtml(title)}</strong><button class="btn btn-secondary" data-action="zoom-out" type="button">−</button><button class="btn btn-secondary" data-action="zoom-reset" type="button">100%</button><button class="btn btn-secondary" data-action="zoom-in" type="button">＋</button><button class="btn btn-secondary" data-close type="button">닫기</button></div>`;
  document.body.append(dialog);
  const image=dialog.querySelector('img'),stage=dialog.querySelector('.media-stage');
  image.addEventListener('error',()=>{stage.innerHTML=`<div class="media-placeholder"><strong>${escapeHtml(title)}</strong><p>이미지 추출 대기 중입니다.</p></div>`;});
  installInteractions({card:dialog,stage,image,controller:createZoomController({max:6})});
  dialog.querySelector('[data-close]').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
  dialog.addEventListener('close',()=>dialog.remove());dialog.showModal();
}
