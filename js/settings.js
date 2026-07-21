import { SettingsStore, applySettings } from './settings-store.js';
import { setContentSource } from './content-loader.js';

const $ = id => document.getElementById(id);
const store = new SettingsStore(localStorage);
let settings = store.load();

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

function toast(message) {
  const node = $('toast');
  node.textContent = message;
  node.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => node.classList.remove('show'), 1800);
}

function save() {
  settings = store.save(collect());
  setContentSource(settings.contentSource);
  applySettings(settings);
  window.dispatchEvent(new CustomEvent('alp:settings-changed', { detail: settings }));
  $('saveStatus').textContent = `저장됨 · ${new Date().toLocaleTimeString('ko-KR')}`;
}

function bind() {
  document.querySelectorAll('select,input').forEach(node => node.addEventListener('change', save));
  $('resetSettings').addEventListener('click', () => {
    if (!confirm('모든 플랫폼 설정을 기본값으로 복원할까요?')) return;
    settings = store.reset();
    setContentSource(settings.contentSource);
    populate();
    applySettings(settings);
    window.dispatchEvent(new CustomEvent('alp:settings-changed', { detail: settings }));
    toast('기본 설정으로 복원했습니다.');
  });
}

populate();
bind();
