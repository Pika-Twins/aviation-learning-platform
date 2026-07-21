import test from 'node:test';
import assert from 'node:assert/strict';
import { applyExamDefaults, syncContentPreference } from '../js/platform-settings-integrations.js';

class MemoryStorage {
  constructor(){ this.map = new Map(); }
  getItem(key){ return this.map.has(key) ? this.map.get(key) : null; }
  setItem(key,value){ this.map.set(key,String(value)); }
}

function fakeRoot(){
  const nodes = {
    examCount: { value: '10', dataset: {} },
    examMinutes: { value: '20', dataset: {} }
  };
  return { nodes, getElementById(id){ return nodes[id] || null; } };
}

const settings = {
  contentSource: 'golden-airspace',
  examDefaults: { count: 25, minutes: 45, passPercent: 80 }
};

test('applies exam defaults once without overwriting user edits', () => {
  const root = fakeRoot();
  applyExamDefaults(settings, root);
  assert.equal(root.nodes.examCount.value, '25');
  assert.equal(root.nodes.examMinutes.value, '45');
  root.nodes.examCount.value = '12';
  applyExamDefaults(settings, root);
  assert.equal(root.nodes.examCount.value, '12');
});

test('synchronizes the selected content source', () => {
  const storage = new MemoryStorage();
  assert.equal(syncContentPreference(settings, storage), 'golden-airspace');
  assert.equal(storage.getItem('alp-content-mode-v1'), 'golden-airspace');
});
