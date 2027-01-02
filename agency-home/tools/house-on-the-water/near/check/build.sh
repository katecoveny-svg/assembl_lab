#!/bin/sh
# builds the scene to /tmp/moonrise.min.js (or the path given) and its helper into the repo. Needs esbuild, three 0.188 on NODE_PATH.
S=$(cd "$(dirname "$0")/../../../../showcase/moonrise" && pwd)
npx esbuild $S/moonrise.js --bundle --minify --format=esm --target=es2022 --outfile=${1:-/tmp/moonrise.min.js} --log-level=warning && npx esbuild $S/shape.js --bundle --minify --format=iife --target=es2022 --outfile=$S/shape.min.js --log-level=warning
