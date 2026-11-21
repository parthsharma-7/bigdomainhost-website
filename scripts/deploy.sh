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
# It then mirrors the changed files to the second server (see the end of this file).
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

# ---------------------------------------------------------------------------
# Mirror to the second server (SFTP-only, key-only, no shell; see the
# website-repo note). Uploads files changed since the last mirror, applies the
# same --rm list, and skips stats/ and cgi-bin/ (they can't run there).
# A failure here only warns: the main deploy above has already succeeded.
# Skip with MIRROR=0. Override with MIRROR_HOST, MIRROR_USER, MIRROR_KEY.
# The stamp file (outside the repo) records the last successful mirror.
# ---------------------------------------------------------------------------
MIRROR_HOST="${MIRROR_HOST:-138.252.100.45}"
MIRROR_USER="${MIRROR_USER:-bigdomain}"
MIRROR_KEY="${MIRROR_KEY:-$HOME/.ssh/bigdomain_frontend}"
MIRROR_STAMP="$HOME/.config/bigdomainhost/mirror-138.252.100.45.stamp"

if [ "${MIRROR:-1}" != "0" ] && [ -f "$MIRROR_KEY" ]; then
  mkdir -p "$(dirname "$MIRROR_STAMP")"
  NEW_STAMP="$(mktemp)"
  BATCH="$(mktemp)"
  (
    cd "$ROOT/public_html"
    if [ -f "$MIRROR_STAMP" ]; then NEWER=(-newer "$MIRROR_STAMP"); else NEWER=(); fi
    # directories first (-mkdir ignores "already exists"), then files
    find . -path ./stats -prune -o -path ./cgi-bin -prune -o -type d ! -name . -print \
      | sed 's#^\./##' | sort | while read -r d; do printf -- '-mkdir "%s"\n' "$d"; done
    find . -path ./stats -prune -o -path ./cgi-bin -prune -o -type f "${NEWER[@]+"${NEWER[@]}"}" -print \
      | sed 's#^\./##' | while read -r f; do printf 'put "%s" "%s"\n' "$f" "$f"; done
    for f in "${RM[@]+"${RM[@]}"}"; do printf -- '-rm "%s"\n' "$f"; done
  ) > "$BATCH"
  COUNT="$(grep -c '^put ' "$BATCH" || true)"
  if (cd "$ROOT/public_html" && sftp -q -i "$MIRROR_KEY" -o BatchMode=yes -o StrictHostKeyChecking=yes \
        -b "$BATCH" "$MIRROR_USER@$MIRROR_HOST" >/dev/null 2> >(grep -v 'remote mkdir .*: Failure' >&2)); then
    mv "$NEW_STAMP" "$MIRROR_STAMP"
    echo "Mirrored $COUNT changed file(s) to $MIRROR_HOST."
  else
    rm -f "$NEW_STAMP"
    echo "WARNING: mirror to $MIRROR_HOST failed; the next deploy will retry these files." >&2
  fi
  rm -f "$BATCH"
fi
