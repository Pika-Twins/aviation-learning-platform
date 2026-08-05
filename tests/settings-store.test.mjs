import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS, SettingsStore, normalizeSettings, resolveTheme } from '../js/settings-store.js';

class MemoryStorage {
  constructor(){ this.map = new Map(); }
  getItem(key){ return this.map.has(key) ? this.map.get(key) : null; }
  setItem(key,value){ this.map.set(key,String(value)); }
  removeItem(key){ this.map.delete(key); }
}

test('invalid settings normalize to safe Local Edition defaults', () => {
  const value = normalizeSettings({ theme:'neon', fontScale:'huge', examDefaults:{ count:999, minutes:0, passPercent:140 } });
  assert.equal(value.theme, DEFAULT_SETTINGS.theme);
  assert.equal(value.fontScale, DEFAULT_SETTINGS.fontScale);
  assert.equal(value.contentSource, 'base');
  assert.equal(DEFAULT_SETTINGS.contentSource, 'base');
  assert.equal(value.examDefaults.count, 100);
  assert.equal(value.examDefaults.minutes, DEFAULT_SETTINGS.examDefaults.minutes);
  assert.equal(value.examDefaults.passPercent, 100);
});

test('settings store saves, updates and resets values', () => {
  const storage = new MemoryStorage();
  const store = new SettingsStore(storage);
  store.save({ theme:'dark', fontScale:'large', language:'en', contentSource:'base', autoResume:false, reduceMotion:true, examDefaults:{ count:30, minutes:45, passPercent:80 } });
  assert.equal(store.load().theme, 'dark');
  assert.equal(store.update({ examDefaults:{ count:40 } }).examDefaults.minutes, 45);
  assert.deepEqual(store.reset(), DEFAULT_SETTINGS);
});

test('system theme follows media preference', () => {
  assert.equal(resolveTheme('system', () => ({ matches:true })), 'dark');
  assert.equal(resolveTheme('system', () => ({ matches:false })), 'light');
  assert.equal(resolveTheme('light', () => ({ matches:true })), 'light');
});
