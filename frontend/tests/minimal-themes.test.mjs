import test from 'node:test';
import assert from 'node:assert/strict';
import { minimalThemes, resolveTheme } from '../src/constants/minimal.ts';

test('Match device follows changes unless a color was selected explicitly', () => {
  assert.equal(resolveTheme(undefined, 'dark'), 'Charcoal');
  assert.equal(resolveTheme(undefined, 'light'), 'Paper');
  assert.equal(resolveTheme(undefined, null), 'Paper');
  for (const name of Object.keys(minimalThemes)) {
    assert.equal(resolveTheme(name, 'dark'), name);
    assert.equal(resolveTheme(name, 'light'), name);
  }
});

function luminance(hex) {
  const linear = hex.slice(1).match(/../g)
    .map(pair => parseInt(pair, 16) / 255)
    .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

for (const [name, theme] of Object.entries(minimalThemes)) {
  test(name + ' keeps text readable on sheets, controls and selected days', () => {
    function readable(fg, bg) {
      const ratio = (luminance(theme[fg]) + 0.05) / (luminance(theme[bg]) + 0.05);
      assert.ok(Math.max(ratio, 1 / ratio) >= 4.5, fg + ' against ' + bg);
    }
    for (const bg of ['bg', 'sheet', 'well']) {
      for (const fg of ['text', 'dim', 'tone', 'select', 'blue', 'incident', 'amber', 'lilac', 'rose']) readable(fg, bg);
    }
    readable('on', 'tone');
    readable('on', 'select');
  });
}
