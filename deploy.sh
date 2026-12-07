#!/bin/bash
set -euo pipefail

REPO="$HOME/Code/Mortgage_Bond_Analyzer_App"
PYTHON=/usr/bin/python3

cd "$REPO"
caffeinate -i -w $$ &
echo "=== Deploy started $(date '+%Y-%m-%d %H:%M:%S') ==="

[ -f "$HOME/.mortgageiq.env" ] && source "$HOME/.mortgageiq.env"
: "${FRED_API_KEY:?FRED_API_KEY not set, aborting before any push}"

$PYTHON pipeline.py --run-once
$PYTHON fetch_stocks.py
$PYTHON inject_signals.py --signals signals_live.json --html Mortgage_IQ_Portfolio_App.html --inplace

# Optional live intraday layer. Non-fatal if the service isn't running.
$PYTHON fetch_intraday.py || echo "  (intraday market data service unreachable, skipping, not fatal)"

git add -A
if git diff --cached --quiet; then
  echo "No changes to deploy"
else
  git commit -m "daily update $(date '+%Y-%m-%d')"
  git pull --rebase --autostash
  git push
fi
echo "Done, app deployed at $(date '+%H:%M:%S')"
