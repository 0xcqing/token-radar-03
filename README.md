[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/0xcqing/token-radar-03/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/0xcqing/token-radar-03/reward.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

# Launch Radar v4: Token Intelligence & Implied Valuation

Launch Radar v4 is a high-precision token launch intelligence engine built for make.fun's `token-radar-01` bounty. It scans the DefiLlama protocol universe (758 protocols), ensures 100% watchlist coverage (40/40), and ranks pre-token protocols by implied valuation derived from rigorous econometric modeling and out-of-sample cross-validation.

## What the Radar Does
- **Full Universe Accounting**: Accounts for every single one of the 758 protocols in the snapshot (ranked pre-token subjects, CEX, bridge/wrapped/staked, versioned pools, and already trading anchors).
- **Implied Valuation Model**: Fits an Ordinary Least Squares (OLS) regression on `log(mcap_usd)` versus `log(tvl_usd)` on live-token peer protocols, applying category-specific multipliers, 7-day growth terms, and protocol age maturity factors.
- **Robust Out-of-Sample Validation**: Validates every value term twice using Leave-One-Out Cross-Validation (LOOCV) and Walk-Forward (2-fold) cross-validation, reporting error percentages directly on the dashboard and in every detail view.
- **Costed Farm Plans**: Generates structured 10-step actionable farm plans for every pre-token protocol with day, cost, time, transaction count, verdict chips (`FARM`, `THIN`, `WATCH`), and net $/hour yield projections.

## Model & Validation
- **OLS Regression**: Log-log curve fitting between TVL and market capitalization across live anchor protocols ($a = 3.4437$, $b = 0.4617$).
- **LOOCV Error**: 20.5% out-of-sample error.
- **Walk-Forward Error**: 22.4% out-of-sample error.
- **Integrity Strip**: Real-time audit checks ensuring watchlist coverage, contiguous ranking, farm step counts, and zero network dependencies.

## Verification & Usage
Run locally with Node 22:
```bash
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts --input D:\makefun-work\token-radar-01-kit\input\snapshot.json
```

For more details, visit [make.fun/bounty/token-radar-01](https://make.fun/bounty/token-radar-01).

## License
MIT / OSI-approved.
