#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
name="NumberX-Mac-v$(node -p "require('./extension/release.json').version")"
base="$(mktemp -d)"
trap 'rm -rf "$base"' EXIT
unzip -q "dist/$name.zip" -d "$base"
cd "$base/$name"
export HOME="$base/mock home"
mkdir -p "$HOME"
dest="$HOME/Library/Application Support/Adobe/CEP/extensions/com.numberx.premiere"
back="$HOME/Library/Application Support/Adobe/CEP/NumberX Backups"
test -x "./Install NumberX.command" && test -x "./Uninstall NumberX.command"
./Install\ NumberX.command
diff -rq extension "$dest"
./Install\ NumberX.command
diff -rq extension "$back"/install-*/previous
printf '\n/* altered */\n' >> extension/core.js
if ./Install\ NumberX.command >"$base/rejected" 2>&1; then echo 'Tampered package was accepted'; exit 1; fi
grep -q 'Package verification failed' "$base/rejected"
echo 'Modified package correctly rejected.'
./Uninstall\ NumberX.command
test ! -e "$dest"
test -e "$back"/removed-*/previous/index.html
test -s NumberX-Offline.html
ffmpeg -nostdin -v error -xerror -i Sample/*.mov -f null -
echo 'Isolated installer and sample checks passed.'
