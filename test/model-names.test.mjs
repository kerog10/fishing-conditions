import { test } from 'node:test';
import assert from 'node:assert/strict';
import { modelName } from '../js/ui-slot.js';
import { CONFIG } from '../js/config.js';

test('every requested model has a short, readable name', () => {
  const names = [...CONFIG.models.forecast, ...CONFIG.models.marine].map(modelName);
  assert.deepEqual(names, ['GFS', 'ICON', 'ECMWF', 'GWAM', 'Météo-France']);
});

test('ECMWF reads the same at either resolution', () => {
  assert.equal(modelName('ecmwf_ifs'), 'ECMWF');
  assert.equal(modelName('ecmwf_ifs025'), 'ECMWF');
  assert.equal(modelName('ecmwf_wam025'), 'ECMWF-WAM');
});
