const escapeHtml=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');

export function renderMediaAsset(container,asset,{language='ko'}={}){
  container.innerHTML='';
  if(!asset) return;
  const card=document.createElement('section');
  card.className='media-card';
  const title=asset.title?.[language]||asset.title?.en||asset.id;
  const alt=asset.delivery?.alt?.[language]||asset.delivery?.alt?.en||title;
  card.innerHTML=`<div class="media-stage"><img alt="${escapeHtml(alt)}" src="${escapeHtml(asset.delivery?.path||'')}" /></div><p class="media-caption">${escapeHtml(title)}</p><div class="media-toolbar"><button class="btn btn-secondary" data-action="zoom-out" type="button">−</button><button class="btn btn-secondary" data-action="zoom-reset" type="button">100%</button><button class="btn btn-secondary" data-action="zoom-in" type="button">＋</button><button class="btn btn-primary" data-action="fullscreen" type="button">전체 화면</button></div>`;
  container.append(card);
  const image=card.querySelector('img');
  const stage=card.querySelector('.media-stage');
  let scale=1;
  const applyScale=()=>{image.style.transform=`scale(${scale})`;card.querySelector('[data-action="zoom-reset"]').textContent=`${Math.round(scale*100)}%`;};
  image.addEventListener('error',()=>{stage.innerHTML=`<div class="media-placeholder"><strong>${escapeHtml(title)}</strong><p>이미지 추출 대기 중입니다.</p><small>${escapeHtml(asset.id)}</small></div>`;});
  card.addEventListener('click',event=>{
    const action=event.target.closest('button')?.dataset.action;
    if(action==='zoom-in'){scale=Math.min(3,scale+.25);applyScale();}
    if(action==='zoom-out'){scale=Math.max(.5,scale-.25);applyScale();}
    if(action==='zoom-reset'){scale=1;applyScale();}
    if(action==='fullscreen') openFullscreen(asset,language);
  });
}

function openFullscreen(asset,language){
  const dialog=document.createElement('dialog');
  dialog.className='media-dialog';
  const title=asset.title?.[language]||asset.title?.en||asset.id;
  const alt=asset.delivery?.alt?.[language]||asset.delivery?.alt?.en||title;
  dialog.innerHTML=`<div class="media-stage"><img alt="${escapeHtml(alt)}" src="${escapeHtml(asset.delivery?.path||'')}" /></div><div class="media-toolbar"><strong>${escapeHtml(title)}</strong><button class="btn btn-secondary" data-close type="button">닫기</button></div>`;
  document.body.append(dialog);
  const img=dialog.querySelector('img');
  img.addEventListener('error',()=>{dialog.querySelector('.media-stage').innerHTML=`<div class="media-placeholder"><strong>${escapeHtml(title)}</strong><p>이미지 추출 대기 중입니다.</p></div>`;});
  dialog.querySelector('[data-close]').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>dialog.remove());
  dialog.showModal();
}
