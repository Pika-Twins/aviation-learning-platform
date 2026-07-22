import './accessibility-shell.js';
import './ux-shell.js';
import './platform-state-shell.js';
import './danger-action-guard.js';
import './list-performance.js';
import { SettingsStore, applySettings } from './settings-store.js';

const store = new SettingsStore(localStorage);
let current = applySettings(store.load());

const media = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
media?.addEventListener?.('change', () => {
  if (current.theme === 'system') current = applySettings(store.load());
});

window.addEventListener('storage', event => {
  if (event.key === 'alp-platform-settings-v1') current = applySettings(store.load());
});

window.addEventListener('alp:settings-changed', event => {
  current = applySettings(event.detail || store.load());
});
