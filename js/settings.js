import { SettingsStore, applySettings } from './settings-store.js';
import { setContentSource } from './content-loader.js';
import {operatorLabel,readOperatorProfile,writeOperatorProfile} from './operator-profile.js';

const $ = id => document.getElementById(id);
const store = new SettingsStore(localStorage);
let settings = store.load();
let operator = readOperatorProfile();

function populate() {
  $('theme').value = settings.theme;
  $('fontScale').value = settings.fontScale;
  $('language').value = settings.language;
  $('contentSource').value = settings.contentSource;
  $('reduceMotion').checked = settings.reduceMotion;
  $('autoResume').checked = settings.autoResume;
  $('examCount').value = settings.examDefaults.count;
  $('examMinutes').value = settings.examDefaults.minutes;
  $('passPercent').value = settings.examDefaults.passPercent;
  $('operatorName').value=operator.name;
  $('operatorRole').value=operator.role;
  $('operatorTeam').value=operator.team;
  $('operatorPreview').textContent=`협업 표시: ${operatorLabel(operator)}`;
}

function collect() {
  return {
    theme: $('theme').value,
    fontScale: $('fontScale').value,
    language: $('language').value,
    contentSource: $('contentSource').value,
    reduceMotion: $('reduceMotion').checked,
    autoResume: $('autoResume').checked,
    examDefaults: {
      count: Number($('examCount').value),
      minutes: Number($('examMinutes').value),
      passPercent: Number($('passPercent').value)
    }
  };
}

function collectOperator(){return{name:$('operatorName').value,role:$('operatorRole').value,team:$('operatorTeam').value};}

function toast(message) {
  const node = $('toast');
  node.textContent = message;
  node.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => node.classList.remove('show'), 1800);
}

function save() {
  settings = store.save(collect());
  operator=writeOperatorProfile(collectOperator());
  setContentSource(settings.contentSource);
  applySettings(settings);
  $('operatorPreview').textContent=`협업 표시: ${operatorLabel(operator)}`;
  window.dispatchEvent(new CustomEvent('alp:settings-changed', { detail: settings }));
  window.dispatchEvent(new CustomEvent('alp:operator-changed', { detail: operator }));
  $('saveStatus').textContent = `저장됨 · ${new Date().toLocaleTimeString('ko-KR')}`;
}

function bind() {
  document.querySelectorAll('select,input').forEach(node => node.addEventListener('change', save));
  $('operatorName').addEventListener('input',save);
  $('operatorTeam').addEventListener('input',save);
  $('resetSettings').addEventListener('click', () => {
    if (!confirm('모든 플랫폼 설정과 운영자 프로필을 기본값으로 복원할까요?')) return;
    settings = store.reset();
    operator=writeOperatorProfile({});
    setContentSource(settings.contentSource);
    populate();
    applySettings(settings);
    window.dispatchEvent(new CustomEvent('alp:settings-changed', { detail: settings }));
    window.dispatchEvent(new CustomEvent('alp:operator-changed', { detail: operator }));
    toast('기본 설정으로 복원했습니다.');
  });
}

populate();
bind();
