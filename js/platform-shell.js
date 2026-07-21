import './theme-bootstrap.js';

function ensureThemeStyles(){
  if(document.querySelector('link[href="css/theme.css"]')) return;
  const link=document.createElement('link');
  link.rel='stylesheet';
  link.href='css/theme.css';
  document.head.append(link);
}

function ensureSettingsLink(){
  const nav=document.querySelector('.header-actions');
  if(!nav||nav.querySelector('a[href="settings.html"]')) return;
  const link=document.createElement('a');
  link.className='btn btn-secondary';
  link.href='settings.html';
  link.textContent='설정';
  nav.append(link);
}

function markCurrentPage(){
  const page=location.pathname.split('/').pop()||'index.html';
  document.querySelectorAll('.header-actions a[href]').forEach(link=>{
    const target=link.getAttribute('href')?.split('?')[0];
    if(target===page) link.setAttribute('aria-current','page');
  });
}

ensureThemeStyles();
if(document.readyState==='loading'){
  document.addEventListener('DOMContentLoaded',()=>{ensureSettingsLink();markCurrentPage();},{once:true});
}else{
  ensureSettingsLink();
  markCurrentPage();
}
