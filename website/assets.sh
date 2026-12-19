#!/bin/sh
# Puts the script and the licenses of what it contains next to the site.
set -e
out=website/dist/public
cp dist/proxmox-restyled.user.js LICENSE "$out/"
cp node_modules/@fontsource-variable/inter/LICENSE "$out/LICENSE-Inter.txt"
cp node_modules/@phosphor-icons/core/LICENSE "$out/LICENSE-Phosphor.txt"
