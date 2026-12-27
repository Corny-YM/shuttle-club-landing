const test = require('node:test');
const assert = require('node:assert');
const { split } = require('../public/js/split.js');

test('buổi mẫu: 780.000đ, 13 người cả buổi và 1 người nửa buổi', () => {
  const r = split(780000, [...Array(13).fill(1), 0.5]);
  assert.deepEqual([r[0], r[13]], [58000, 29000]);
});
test('chia chẵn thì không bị làm tròn thêm', () => {
  assert.deepEqual(split(600000, [1, 1, 1]), [200000, 200000, 200000]);
});
test('người vắng trả 0đ, không ai chơi thì tất cả 0đ', () => {
  assert.deepEqual(split(100000, [1, 0]), [100000, 0]);
  assert.deepEqual(split(100000, [0, 0]), [0, 0]);
});
test('tổng thu luôn đủ chi phí', () => {
  for (let n = 1; n <= 16; n++) for (let t = 0; t <= 2000000; t += 35000) {
    const w = Array.from({ length: n }, (_, i) => (i % 3 === 2 ? 0.5 : 1));
    assert.ok(split(t, w).reduce((a, b) => a + b, 0) >= t);
  }
});
