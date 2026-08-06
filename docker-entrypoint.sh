#!/bin/sh
set -e

echo "Running database migrations..."
# Invoked directly (not via the node_modules/.bin/prisma symlink): the
# symlink form makes Prisma's CLI resolve __dirname to .bin/ instead of
# prisma/build/, so it fails to find its sibling .wasm file after this
# package is copied across Docker stages.
node node_modules/prisma/build/index.js migrate deploy

echo "Starting LiveList..."
exec "$@"
