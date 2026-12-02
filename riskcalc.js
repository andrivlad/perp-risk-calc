#!/usr/bin/env node
"use strict";

/**
 * perp-risk-calc: position sizing for perpetual futures.
 * Given balance, risk %, entry and stop, it returns position size, margin,
 * R-multiple targets and a rough liquidation price (isolated margin estimate).
 */

function round(value, digits = 4) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function calcPosition({
  balance,
  riskPercent,
  entry,
  stop,
  leverage = 1,
  maintenanceMargin = 0.5, // percent of notional, exchange dependent
  targets = [1, 2, 3], // R multiples
}) {
  const values = { balance, riskPercent, entry, stop, leverage };
  for (const [name, v] of Object.entries(values)) {
    if (!Number.isFinite(v) || v <= 0) {
      throw new Error(`${name} must be a positive number`);
    }
  }
  if (entry === stop) {
    throw new Error("entry and stop must be different");
  }

  const side = stop < entry ? "long" : "short";
  const direction = side === "long" ? 1 : -1;
  const riskAmount = (balance * riskPercent) / 100;
  const stopDistance = Math.abs(entry - stop);
  const size = riskAmount / stopDistance; // units of the asset
  const notional = size * entry;
  const margin = notional / leverage;
  const mmr = maintenanceMargin / 100;

  // Rough isolated-margin liquidation estimate, ignores fees and funding.
  const liquidation = entry * (1 - direction * (1 / leverage - mmr));

  const warnings = [];
  if (margin > balance) {
    warnings.push("Required margin exceeds balance: lower risk %, widen leverage or tighten the stop.");
  }
  const liqBeforeStop = side === "long" ? liquidation >= stop : liquidation <= stop;
  if (liqBeforeStop) {
    warnings.push("Estimated liquidation is hit before your stop: lower leverage.");
  }

  return {
    side,
    riskAmount: round(riskAmount, 2),
    stopDistancePercent: round((stopDistance / entry) * 100, 2),
    size: round(size, 6),
    notional: round(notional, 2),
    margin: round(margin, 2),
    liquidation: round(liquidation, 4),
    targets: targets.map((r) => ({
      r,
      price: round(entry + direction * r * stopDistance, 4),
      profit: round(r * riskAmount, 2),
    })),
    warnings,
  };
}

function formatResult(result) {
  const lines = [
    `Side:             ${result.side.toUpperCase()}`,
    `Risk amount:      $${result.riskAmount}`,
    `Stop distance:    ${result.stopDistancePercent}%`,
    `Position size:    ${result.size}`,
    `Notional:         $${result.notional}`,
    `Margin required:  $${result.margin}`,
    `Est. liquidation: ${result.liquidation}`,
    "",
    "Targets:",
    ...result.targets.map((t) => `  ${t.r}R  @ ${t.price}  (+$${t.profit})`),
  ];
  if (result.warnings.length) {
    lines.push("", ...result.warnings.map((w) => `WARNING: ${w}`));
  }
  return lines.join("\n");
}

function main(argv) {
  const { parseArgs } = require("node:util");
  const { values } = parseArgs({
    args: argv,
    options: {
      balance: { type: "string" },
      risk: { type: "string" },
      entry: { type: "string" },
      stop: { type: "string" },
      leverage: { type: "string", default: "1" },
      mmr: { type: "string", default: "0.5" },
      help: { type: "boolean", short: "h" },
    },
  });

  if (values.help || !values.balance) {
    console.log(
      "Usage: node riskcalc.js --balance 1000 --risk 1 --entry 100 --stop 95 [--leverage 10] [--mmr 0.5]"
    );
    return 0;
  }

  try {
    const result = calcPosition({
      balance: Number(values.balance),
      riskPercent: Number(values.risk),
      entry: Number(values.entry),
      stop: Number(values.stop),
      leverage: Number(values.leverage),
      maintenanceMargin: Number(values.mmr),
    });
    console.log(formatResult(result));
    return 0;
  } catch (err) {
    console.error(`Error: ${err.message}`);
    return 1;
  }
}

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}

module.exports = { calcPosition, formatResult };
