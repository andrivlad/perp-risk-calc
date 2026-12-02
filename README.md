# perp-risk-calc

A small command-line calculator for sizing perpetual futures trades.
Give it your balance, risk per trade, entry and stop, and it tells you how big
the position should be, how much margin it needs, where your R-multiple targets
are, and a rough liquidation price. Zero dependencies, runs offline.

Requires Node.js 18.3 or newer.

## Usage

```bash
node riskcalc.js --balance 1000 --risk 1 --entry 100 --stop 95 --leverage 5
```

Output:

```
Side:             LONG
Risk amount:      $10
Stop distance:    5%
Position size:    2
Notional:         $200
Margin required:  $40
Est. liquidation: 80.5

Targets:
  1R  @ 105  (+$10)
  2R  @ 110  (+$20)
  3R  @ 115  (+$30)
```

| Option | Meaning | Default |
|---|---|---|
| `--balance` | Account balance in USD | required |
| `--risk` | Risk per trade, % of balance | required |
| `--entry` | Entry price | required |
| `--stop` | Stop-loss price (below entry = long, above = short) | required |
| `--leverage` | Leverage used | 1 |
| `--mmr` | Maintenance margin rate, % of notional | 0.5 |
| `--fee` | Taker fee per side, % of notional (entry and exit) | 0 |

## How it works

- Risk amount = `balance * risk%`
- Position size = `risk amount / (|entry - stop| + fee% * (entry + stop))`, so the loss at your stop **including entry and exit fees** equals the risk amount (with `--fee 0` this is just `risk amount / |entry - stop|`)
- Margin = `notional / leverage`
- Targets are `entry ± R * |entry - stop|`; with fees, the profit shown is net of entry and exit fees
- Liquidation (isolated margin, estimate): `entry * (1 ∓ (1/leverage - mmr))`

The liquidation price is only an approximation. Real exchanges differ in
maintenance margin tiers, fees and funding, so always check the number on your
exchange before trading.

The tool warns you when the required margin exceeds your balance or when the
estimated liquidation sits before your stop.

## Tests

```bash
npm test
```

## Disclaimer

Educational tool, not financial advice.
