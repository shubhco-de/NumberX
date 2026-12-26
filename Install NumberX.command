#!/bin/zsh
set -euo pipefail
cd "${0:A:h}"
src="$PWD/extension"
base="$HOME/Library/Application Support/Adobe/CEP"
dest="$base/extensions/com.numberx.premiere"
[[ -d "$src" && -f "$src/CSXS/manifest.xml" ]] || { print "Extract the complete NumberX ZIP first."; exit 1; }
if [[ -f SHA256SUMS ]]; then
  /usr/bin/shasum -a 256 -c SHA256SUMS >/dev/null || { print "Package verification failed. Download a fresh copy."; exit 1; }
fi
/usr/bin/xmllint --noout "$src/CSXS/manifest.xml"
[[ ! -L "$dest" ]] || { print "Existing path is a symlink. Installation cancelled."; exit 1; }
if [[ -e "$dest" ]] && ! /usr/bin/grep -q 'ExtensionBundleId="com.numberx.premiere"' "$dest/CSXS/manifest.xml"; then
  print "Unrecognised destination. No changes made."; exit 1
fi
/bin/mkdir -p "$base/extensions" "$base/NumberX Backups"
work="$(/usr/bin/mktemp -d "$base/NumberX Backups/install-XXXXXXXX")"
/usr/bin/ditto "$src" "$work/new"
if [[ -d "$dest" ]]; then
  /bin/mv "$dest" "$work/previous"
  print "Your prior version is in $work/previous"
fi
if ! /bin/mv "$work/new" "$dest"; then
  if [[ -d "$work/previous" ]]; then /bin/mv "$work/previous" "$dest"; fi
  exit 1
fi
print "NumberX installed for your account."
print "Restart Premiere Pro and open Window > Extensions > NumberX."
if [[ "$(/usr/bin/defaults read com.adobe.CSXS.12 PlayerDebugMode 2>/dev/null || true)" != 1 ]]; then
  print "This unsigned beta requires a CEP developer setup. Your system preferences were not changed."
fi
