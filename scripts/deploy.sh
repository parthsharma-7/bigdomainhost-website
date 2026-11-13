#!/usr/bin/env bash
# Deploy public_html/ to bigdomainhost.com (shared cPanel host).
#
# What it does:
#   1. Packs public_html/ into a tarball and uploads it to ~/tmp on the server.
#   2. Backs up the live ~/public_html to ~/deploy-backups/public_html-<timestamp>.tgz.
#   3. Extracts the new files over ~/public_html.
#   4. Runs the price renderer in dry-run mode; it should report "no change".
#
# Files deleted from the repo are NOT removed from the server automatically.
# Pass them with --rm, e.g.:  scripts/deploy.sh --rm old-page.html --rm assets/img/x.png
#
# After deploying: purge the Cloudflare cache and submit changed URLs to IndexNow.
#
# Override the connection with env vars: DEPLOY_HOST, DEPLOY_USER, DEPLOY_PORT, DEPLOY_KEY.
set -euo pipefail

HOST="${DEPLOY_HOST:-148.113.35.111}"
USER_="${DEPLOY_USER:-bigdomai}"
PORT="${DEPLOY_PORT:-1988}"
KEY="${DEPLOY_KEY:-$HOME/.ssh/bigdomainhost_ed25519}"

RM=()
while [ $# -gt 0 ]; do
  case "$1" in
    --rm) RM+=("$2"); shift 2 ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
STAMP="$(date +%Y%m%d-%H%M%S)"
TAR="site-$STAMP.tgz"
SSH=(ssh -i "$KEY" -p "$PORT" "$USER_@$HOST")

tar -czf "/tmp/$TAR" -C "$ROOT/public_html" .
scp -i "$KEY" -P "$PORT" "/tmp/$TAR" "$USER_@$HOST:tmp/$TAR"
rm -f "/tmp/$TAR"

RM_CMD=""
for f in "${RM[@]+"${RM[@]}"}"; do
  case "$f" in /*|*..*) echo "refusing unsafe path: $f" >&2; exit 2 ;; esac
  RM_CMD+="rm -f -- ~/public_html/'$f'; "
done

"${SSH[@]}" "set -e
  mkdir -p ~/deploy-backups
  tar -czf ~/deploy-backups/public_html-$STAMP.tgz -C ~ public_html
  tar -xzf ~/tmp/$TAR -C ~/public_html
  rm -f ~/tmp/$TAR
  $RM_CMD
  /usr/local/bin/php ~/cloud-pricing/render.php --dry-run"

echo "Deployed. Backup: ~/deploy-backups/public_html-$STAMP.tgz"
