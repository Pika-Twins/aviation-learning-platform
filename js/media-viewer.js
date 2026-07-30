const escapeHtml=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));

export function createTransformController({initialScale=1,minScale=.5,maxScale=6,step=.25}={}){
  let state={scale:clamp(initialScale,minScale,maxScale),rotation:0,x:0,y:0};
  const snapshot=()=>({...state});
  return {
    get value(){return state.scale;},get state(){return snapshot();},
    setScale(value){state.scale=clamp(Number(value)||1,minScale,maxScale);return state.scale;},
    zoomIn(){return this.setScale(state.scale+step);},zoomOut(){return this.setScale(state.scale-step);},
    rotate(delta=90){state.rotation=((state.rotation+Number(delta))%360+360)%360;return state.rotation;},
    panBy(dx=0,dy=0){state.x+=Number(dx)||0;state.y+=Number(dy)||0;return snapshot();},
    setPan(x=0,y=0){state.x=Number(x)||0;state.y=Number(y)||0;return snapshot();},
    reset(){state={scale:1,rotation:0,x:0,y:0};return snapshot();}
  };
}

export function createZoomController(options={}){
  const transform=createTransformController({initialScale:options.initial,minScale:options.min,maxScale:options.max,step:options.step});
  return {get value(){return transform.value;},set:value=>transform.setScale(value),zoomIn:()=>transform.zoomIn(),zoomOut:()=>transform.zoomOut(),reset:()=>transform.reset().scale};
}

function installInteractions({root,stage,image,controller,onFullscreen}){
  const scaleButton=root.querySelector('[data-action="zoom-reset"]');
  const apply=()=>{const state=controller.state;image.style.transform=`translate(${state.x}px, ${state.y}px) rotate(${state.rotation}deg) scale(${state.scale})`;if(scaleButton)scaleButton.textContent=`${Math.round(state.scale*100)}%`;stage.dataset.zoomed=String(state.scale>1||state.rotation!==0||state.x!==0||state.y!==0);};
  const act=action=>{if(action==='zoom-in')controller.zoomIn();if(action==='zoom-out')controller.zoomOut();if(action==='zoom-reset')controller.reset();if(action==='rotate-left')controller.rotate(-90);if(action==='rotate-right')controller.rotate(90);if(action==='fullscreen')onFullscreen?.();apply();};
  root.addEventListener('click',event=>{const action=event.target.closest('button')?.dataset.action;if(action)act(action);});
  stage.addEventListener('keydown',event=>{const actions={'+':'zoom-in','=':'zoom-in','-':'zoom-out','0':'zoom-reset','r':'rotate-right','R':'rotate-left'};if(actions[event.key]){event.preventDefault();act(actions[event.key]);return;}const delta=24;if(event.key==='ArrowLeft')controller.panBy(-delta,0);else if(event.key==='ArrowRight')controller.panBy(delta,0);else if(event.key==='ArrowUp')controller.panBy(0,-delta);else if(event.key==='ArrowDown')controller.panBy(0,delta);else return;event.preventDefault();apply();});
  stage.addEventListener('wheel',event=>{if(!event.ctrlKey&&!event.metaKey)return;event.preventDefault();event.deltaY<0?controller.zoomIn():controller.zoomOut();apply();},{passive:false});
  stage.addEventListener('dblclick',()=>{controller.value>1?controller.reset():controller.setScale(2);apply();});
  let drag=null,pinch=null;
  stage.addEventListener('pointerdown',event=>{if(event.pointerType==='touch')return;drag={x:event.clientX,y:event.clientY};stage.setPointerCapture?.(event.pointerId);stage.classList.add('is-panning');});
  stage.addEventListener('pointermove',event=>{if(!drag)return;controller.panBy(event.clientX-drag.x,event.clientY-drag.y);drag={x:event.clientX,y:event.clientY};apply();});
  const endDrag=()=>{drag=null;stage.classList.remove('is-panning');};stage.addEventListener('pointerup',endDrag);stage.addEventListener('pointercancel',endDrag);
  stage.addEventListener('touchstart',event=>{if(event.touches.length!==2)return;pinch={distance:Math.hypot(event.touches[0].clientX-event.touches[1].clientX,event.touches[0].clientY-event.touches[1].clientY),scale:controller.value};},{passive:true});
  stage.addEventListener('touchmove',event=>{if(!pinch||event.touches.length!==2)return;const distance=Math.hypot(event.touches[0].clientX-event.touches[1].clientX,event.touches[0].clientY-event.touches[1].clientY);controller.setScale(pinch.scale*(distance/pinch.distance));apply();},{passive:true});
  stage.addEventListener('touchend',()=>{pinch=null;},{passive:true});apply();
}

function localized(asset,key,language,fallback=''){return asset?.[key]?.[language]||asset?.[key]?.en||fallback;}
function cardMarkup(asset,language,figureNumber){const title=localized(asset,'title',language,asset.id),alt=asset.delivery?.alt?.[language]||asset.delivery?.alt?.en||title,caption=localized(asset,'caption',language,title),label=figureNumber?`Figure ${figureNumber} · ${title}`:title;return `<div class="media-stage" tabindex="0" aria-label="${escapeHtml(label)}"><img draggable="false" loading="lazy" decoding="async" alt="${escapeHtml(alt)}" src="${escapeHtml(asset.delivery?.path||'')}" /></div><p class="media-caption"><strong>${escapeHtml(label)}</strong>${caption!==title?`<span>${escapeHtml(caption)}</span>`:''}</p><div class="media-toolbar"><button class="btn btn-secondary" data-action="zoom-out" type="button" aria-label="축소">−</button><button class="btn btn-secondary" data-action="zoom-reset" type="button">100%</button><button class="btn btn-secondary" data-action="zoom-in" type="button" aria-label="확대">＋</button><button class="btn btn-secondary" data-action="rotate-left" type="button" aria-label="왼쪽 회전">↶</button><button class="btn btn-secondary" data-action="rotate-right" type="button" aria-label="오른쪽 회전">↷</button><button class="btn btn-primary" data-action="fullscreen" type="button">전체 화면</button></div>`;}

export function renderMediaAsset(container,asset,{language='ko',figureNumber=null}={}){
  container.innerHTML='';if(!asset)return null;const card=document.createElement('section');card.className='media-card';card.dataset.assetId=asset.id;card.innerHTML=cardMarkup(asset,language,figureNumber);container.append(card);const image=card.querySelector('img'),stage=card.querySelector('.media-stage');image.addEventListener('error',()=>{stage.innerHTML=`<div class="media-placeholder"><strong>${escapeHtml(localized(asset,'title',language,asset.id))}</strong><p>이미지를 불러올 수 없습니다.</p><small>${escapeHtml(asset.id)}</small></div>`;});installInteractions({root:card,stage,image,controller:createTransformController(),onFullscreen:()=>openFullscreen(asset,language,figureNumber)});return card;
}

export function renderMediaGallery(container,assets,{language='ko',activeIndex=0}={}){
  container.innerHTML='';const valid=(assets||[]).filter(Boolean);if(!valid.length)return {show:()=>false,get activeIndex(){return -1;}};let index=clamp(activeIndex,0,valid.length-1);const shell=document.createElement('section');shell.className='media-gallery';shell.innerHTML=`<div class="media-gallery-head"><strong data-gallery-status></strong><div class="media-gallery-nav"><button class="btn btn-secondary" data-gallery-prev type="button">이전 Figure</button><button class="btn btn-secondary" data-gallery-next type="button">다음 Figure</button></div></div><div data-gallery-stage></div><div class="media-gallery-tabs" role="tablist"></div>`;container.append(shell);const stage=shell.querySelector('[data-gallery-stage]'),status=shell.querySelector('[data-gallery-status]'),tabs=shell.querySelector('.media-gallery-tabs');
  const render=()=>{renderMediaAsset(stage,valid[index],{language,figureNumber:index+1});status.textContent=`Figure ${index+1} / ${valid.length}`;tabs.innerHTML=valid.map((asset,i)=>`<button type="button" role="tab" aria-selected="${i===index}" data-gallery-index="${i}">${i+1}. ${escapeHtml(localized(asset,'title',language,asset.id))}</button>`).join('');shell.querySelector('[data-gallery-prev]').disabled=index===0;shell.querySelector('[data-gallery-next]').disabled=index===valid.length-1;};
  const show=next=>{const target=clamp(Number(next)||0,0,valid.length-1);if(target===index)return false;index=target;render();return true;};shell.addEventListener('click',event=>{if(event.target.closest('[data-gallery-prev]'))show(index-1);if(event.target.closest('[data-gallery-next]'))show(index+1);const tab=event.target.closest('[data-gallery-index]');if(tab)show(Number(tab.dataset.galleryIndex));});render();return {show,get activeIndex(){return index;}};
}

function openFullscreen(asset,language,figureNumber){const dialog=document.createElement('dialog');dialog.className='media-dialog';dialog.innerHTML=cardMarkup(asset,language,figureNumber).replace('<button class="btn btn-primary" data-action="fullscreen" type="button">전체 화면</button>','<button class="btn btn-secondary" data-close type="button">닫기</button>');document.body.append(dialog);const image=dialog.querySelector('img'),stage=dialog.querySelector('.media-stage');installInteractions({root:dialog,stage,image,controller:createTransformController({maxScale:8})});dialog.querySelector('[data-close]').addEventListener('click',()=>dialog.close());dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});dialog.addEventListener('close',()=>dialog.remove());dialog.showModal();}
