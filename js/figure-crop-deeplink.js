const $=id=>document.getElementById(id);
const split=value=>String(value||'').split(',').map(item=>item.trim()).filter(Boolean);
const slug=value=>String(value||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');

export function buildFigureCropPrefill(search=''){
  const params=new URLSearchParams(search);
  const figure=String(params.get('figure')||'').trim();
  const question=String(params.get('question')||'').trim();
  const returnUrl=String(params.get('return')||'').trim();
  return {figure,figureNumber:Number.parseInt(figure,10)||null,question,returnUrl};
}

function applyPrefill(){
  const value=buildFigureCropPrefill(location.search);
  if(!value.figure&&!value.question&&!value.returnUrl)return;
  if(value.figureNumber)$('figureNumber').value=value.figureNumber;
  if(value.figure){
    if(!$('titleEn').value)$('titleEn').value=`Figure ${value.figure}`;
    if(!$('titleKo').value)$('titleKo').value=`Figure ${value.figure}`;
    if(!$('assetId').value)$('assetId').value=`figure-${slug(value.figure)}-crop`;
    if(!$('deliveryPath').value)$('deliveryPath').value=`assets/figures/${$('assetId').value}.png`;
  }
  if(value.question){
    const questions=[...new Set([...split($('questionIds').value),value.question])];
    $('questionIds').value=questions.join(', ');
  }
  const link=$('returnToQuestion');
  if(link&&value.returnUrl){link.href=value.returnUrl;link.classList.remove('hidden');}
  $('cropForm')?.dispatchEvent(new Event('input',{bubbles:true}));
}

if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',()=>{for(const delay of [100,500,1200])setTimeout(applyPrefill,delay);});
