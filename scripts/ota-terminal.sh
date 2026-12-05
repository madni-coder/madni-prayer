#!/bin/bash
# Run `npm run ota:publish` in ONE dedicated Paseo terminal named "OTA"
# (created once, reused every time, never your dev terminals). Output is also
# saved to ota-release/last.log so Claude can read it: say "check last.log".
# Extra args pass through, e.g. `npm run ota -- --skip-build`.
P=/Applications/Paseo.app/Contents/Resources/bin/paseo
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$ROOT/ota-release"
rm -f "$ROOT/ota-release/last.log"
$P terminal ls --json | grep -q '"name": "OTA"' || $P terminal create --cwd "$ROOT" --name OTA >/dev/null || exit 1
CMD="clear; npm run ota:publish -- $* 2>&1 | tee ota-release/last.log; echo \"[exit \${PIPESTATUS[0]}] log: ota-release/last.log\""
$P terminal send-keys -l OTA "$CMD" && $P terminal send-keys OTA Enter
echo "Sent to Paseo terminal 'OTA'. Log: ota-release/last.log"
