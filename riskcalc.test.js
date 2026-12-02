"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { calcPosition } = require("./riskcalc");

const base = { balance: 1000, riskPercent: 1, entry: 100, stop: 95, leverage: 5 };

test("long position size risks exactly the chosen amount", () => {
  const r = calcPosition(base);
  assert.equal(r.side, "long");
  assert.equal(r.riskAmount, 10);
  assert.equal(r.size, 2); // $10 risk / $5 stop distance
  assert.equal(r.notional, 200);
  assert.equal(r.margin, 40);
});

test("short is detected when stop is above entry", () => {
  const r = calcPosition({ ...base, stop: 105 });
  assert.equal(r.side, "short");
  assert.equal(r.size, 2);
});

test("targets are R multiples in the trade direction", () => {
  const long = calcPosition(base);
  assert.deepEqual(long.targets.map((t) => t.price), [105, 110, 115]);
  assert.deepEqual(long.targets.map((t) => t.profit), [10, 20, 30]);

  const short = calcPosition({ ...base, stop: 105 });
  assert.deepEqual(short.targets.map((t) => t.price), [95, 90, 85]);
});

test("liquidation sits below entry for longs and above for shorts", () => {
  const long = calcPosition({ ...base, leverage: 5 });
  assert.equal(long.liquidation, 80.5); // 100 * (1 - (1/5 - 0.005))
  const short = calcPosition({ ...base, stop: 105, leverage: 5 });
  assert.equal(short.liquidation, 119.5);
});

test("warns when liquidation comes before the stop", () => {
  const r = calcPosition({ ...base, leverage: 25 });
  assert.ok(r.warnings.some((w) => w.includes("liquidation")));
});

test("warns when margin exceeds balance", () => {
  const r = calcPosition({ balance: 100, riskPercent: 10, entry: 100, stop: 99, leverage: 1 });
  assert.ok(r.warnings.some((w) => w.includes("margin")));
});

test("rejects invalid input", () => {
  assert.throws(() => calcPosition({ ...base, stop: 100 }), /different/);
  assert.throws(() => calcPosition({ ...base, balance: -5 }), /positive/);
  assert.throws(() => calcPosition({ ...base, entry: NaN }), /positive/);
});

test("fees are included in risk: loss at stop plus fees equals risk amount", () => {
  const r = calcPosition({ ...base, feePercent: 0.1 });
  const lossAtStop = r.size * 5 + r.feesAtStop;
  assert.ok(Math.abs(lossAtStop - 10) < 0.01);
  assert.ok(r.size < 2); // smaller than the fee-free size
});

test("target profit is reported net of fees", () => {
  const free = calcPosition(base);
  const withFees = calcPosition({ ...base, feePercent: 0.1 });
  assert.ok(withFees.targets[0].profit < free.targets[0].profit);
  assert.ok(withFees.targets[0].profit > 0);
});

test("zero fee keeps the original numbers", () => {
  const r = calcPosition({ ...base, feePercent: 0 });
  assert.equal(r.feesAtStop, 0);
  assert.equal(r.size, 2);
});

test("rejects negative fee", () => {
  assert.throws(() => calcPosition({ ...base, feePercent: -0.1 }), /feePercent/);
});
