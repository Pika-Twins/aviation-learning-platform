import {operatorLabel,readOperatorProfile} from './operator-profile.js';

const profile=readOperatorProfile();
localStorage.setItem('alp-user-name',profile.name);
document.documentElement.dataset.operatorRole=profile.role;
document.documentElement.dataset.operatorTeam=profile.team;
window.ALP_OPERATOR_PROFILE=profile;
window.dispatchEvent(new CustomEvent('alp:operator-ready',{detail:profile}));

document.addEventListener('DOMContentLoaded',()=>{
  document.querySelectorAll('[data-operator-label]').forEach(node=>{node.textContent=operatorLabel(profile);});
});
