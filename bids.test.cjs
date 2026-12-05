const test = require("node:test");
const assert = require("node:assert/strict");
const { levelBids } = require("./bids.js");
test("default allowance reverses the apparent low bid", () => {
  assert.deepEqual(levelBids(15000), { a: 107000, b: 104000, gap: 3000, winner: "B" });
});
test("handles tie and lower submitted bidder still winning", () => {
  assert.equal(levelBids(12000).winner, null);
  assert.equal(levelBids(0).winner, "A");
});
test("rejects blank, negative, fractional, and excessive allowances", () => {
  for (const n of [NaN, -1, 1.5, 1000000, Infinity]) {
    assert.throws(() => levelBids(n), RangeError);
  }
});
