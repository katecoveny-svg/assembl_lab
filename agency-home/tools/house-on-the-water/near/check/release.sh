#!/bin/sh
# builds both bundles and puts the right keys on every page that loads them
cd "$(dirname "$0")/../../../../.."; M=agency-home/showcase/moonrise; OLD=$(grep -o 'moonrise.min.js?v=[a-z0-9]*' agency-home/showcase/home.js | head -1 | sed 's/.*=//')
sh agency-home/tools/house-on-the-water/near/check/build.sh || exit 1; { head -1 $M/moonrise.min.js; cat /tmp/moonrise.min.js; } > /tmp/mm.js && cp /tmp/mm.js $M/moonrise.min.js
V=$(sha256sum $M/moonrise.min.js | cut -c1-12); for f in index.html lab/ui/home.js agency-home/showcase/tools.html agency-home/showcase/home.js; do sed -i "s/$OLD/$V/g" $f; done
H0=$(grep -o 'home.js?v=[a-z0-9]*' agency-home/showcase/tools.html | head -1 | sed 's/.*=//'); H=$(sha256sum agency-home/showcase/home.js | cut -c1-12); sed -i "s/home.js?v=$H0/home.js?v=$H/g" agency-home/showcase/tools.html
L0=$(grep -o 'lab/ui/home.js?v=[a-z0-9]*' index.html | head -1 | sed 's/.*=//'); L=$(sha256sum lab/ui/home.js | cut -c1-12); sed -i "s#lab/ui/home.js?v=$L0#lab/ui/home.js?v=$L#g" index.html
echo "scene $OLD -> $V, home $H0 -> $H, lab $L0 -> $L"
