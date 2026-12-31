const test = require('node:test');
const assert = require('node:assert');
const U = require('../utils.js');

test('formatTime', () => {
  assert.strictEqual(U.formatTime(0), '00:00.00');
  assert.strictEqual(U.formatTime(65.25), '01:05.25');
  assert.strictEqual(U.formatTime(-3), '00:00.00');
});

test('clipDuration menghormati trim dan kecepatan', () => {
  assert.strictEqual(U.clipDuration({ duration: 10, trimIn: 2, trimOut: 8, speed: 2 }), 3);
  assert.strictEqual(U.clipDuration({ duration: 4, trimIn: 0, trimOut: 4, speed: 0.5 }), 8);
});

test('totalDuration dan locate', () => {
  const clips = [
    { duration: 5, trimIn: 0, trimOut: 5, speed: 1 },
    { duration: 6, trimIn: 1, trimOut: 5, speed: 2 },
  ];
  assert.strictEqual(U.totalDuration(clips), 7);
  const loc = U.locate(clips, 6);
  assert.strictEqual(loc.index, 1);
  assert.strictEqual(loc.offset, 1);
  assert.strictEqual(U.locate([], 0), null);
});
