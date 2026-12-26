#!/bin/zsh
set -euo pipefail
base="$HOME/Library/Application Support/Adobe/CEP"
dest="$base/extensions/com.numberx.premiere"
[[ -d "$dest" && ! -L "$dest" ]] || { print "No NumberX panel found in this account."; exit 0; }
/usr/bin/grep -q 'ExtensionBundleId="com.numberx.premiere"' "$dest/CSXS/manifest.xml" || { print "Unrecognised folder. No changes made."; exit 1; }
/bin/mkdir -p "$base/NumberX Backups"
work="$(/usr/bin/mktemp -d "$base/NumberX Backups/removed-XXXXXXXX")"
/bin/mv "$dest" "$work/previous"
print "NumberX moved to $work/previous. Restart Premiere Pro. No project or media files were removed."
