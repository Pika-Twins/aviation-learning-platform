import { SettingsStore } from './settings-store.js';
import { writeContentMode } from './content-loader.js';

export function applyExamDefaults(settings, root = document) {
  const count = root.getElementById?.('examCount');
  const minutes = root.getElementById?.('examMinutes');
  if (count && !count.dataset.settingsApplied) {
    count.value = String(settings.examDefaults.count);
    count.dataset.settingsApplied = 'true';
  }
  if (minutes && !minutes.dataset.settingsApplied) {
    minutes.value = String(settings.examDefaults.minutes);
    minutes.dataset.settingsApplied = 'true';
  }
}

export function syncContentPreference(settings, storage = localStorage) {
  return writeContentMode(settings.contentSource, storage);
}

export function applyPlatformDefaults(settings, root = document, storage = localStorage) {
  syncContentPreference(settings, storage);
  applyExamDefaults(settings, root);
  return settings;
}

function init() {
  const store = new SettingsStore(localStorage);
  let settings = store.load();
  applyPlatformDefaults(settings);

  window.addEventListener('alp:settings-changed', event => {
    settings = event.detail || store.load();
    applyPlatformDefaults(settings);
  });

  window.addEventListener('storage', event => {
    if (event.key !== 'alp-platform-settings-v1') return;
    settings = store.load();
    applyPlatformDefaults(settings);
  });
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
}
