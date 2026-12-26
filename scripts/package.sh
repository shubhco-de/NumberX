#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
version="$(node -p "require('./extension/release.json').version")"
target="$(pwd)/dist"
name="NumberX-Mac-v$version"
mkdir -p "$target"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/$name"
node - "$work/$name" <<'JS'
const fs=require('node:fs'),path=require('node:path')
for(const file of require('./extension/lib/updates').names){
  const target=path.join(process.argv[2],'extension',file)
  fs.mkdirSync(path.dirname(target),{recursive:true})
  fs.copyFileSync(path.join('extension',file),target)
}
JS
cp "Install NumberX.command" "Uninstall NumberX.command" README.md CHANGELOG.md "$work/$name/"
node scripts/build-offline.js "$work/$name/NumberX-Offline.html"
node scripts/sample.js "$work/$name/Sample"
cd "$work/$name"
find extension Sample NumberX-Offline.html -type f | LC_ALL=C sort | while IFS= read -r file; do shasum -a 256 "$file"; done > SHA256SUMS
shasum -a 256 -c SHA256SUMS >/dev/null
chmod 755 ./*.command
cd "$work"
COPYFILE_DISABLE=1 zip -qrX "$name.zip" "$name" -x '*.DS_Store' '*/._*'
mv "$name.zip" "$target/"
unzip -tq "$target/$name.zip"
shasum -a 256 "$target/$name.zip"
