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
# It then refreshes prices and mirrors the frontend to the second server (see the end of this file).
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

# Guides and posts must also declare hreflang="en" so the .in domain doesn't hide them from readers outside India.
if ! python -I "$ROOT/scripts/set_hreflang_en.py" --check; then
  echo "run  python -I scripts/set_hreflang_en.py  and deploy again." >&2
  exit 1
fi

# The AI-readable copies (llms/*.txt, llms-full.txt index, llms.txt section) must match the pages being uploaded.
if ! python -I "$ROOT/scripts/make_llm_txt.py" --check; then
  echo "llms copies are out of date: run  python -I scripts/make_llm_txt.py  and deploy again." >&2
  exit 1
fi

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
# Mirror the FRONTEND to the second server (165.101.251.176, until 26 Dec 2026 138.252.100.45: SFTP only, key
# only, no shell, no cron). The backend (enquiry.php, v.php, stats/) stays on
# this server under api.bigdomainhost.com.
#
#   1. Refresh prices for real on the main server (render.php without
#      --dry-run), so the copy that goes out carries current prices. The
#      second server cannot run the hourly renderer, so prices there are as of
#      the last deploy.
#   2. Pull the rendered site from the main server, minus PHP files, PHP
#      config, stats/ and cgi-bin/.
#   3. Compare SHA-1 hashes with the manifest of the last successful mirror:
#      upload new or changed files, delete files that disappeared.
#
# A failure here only warns: the main deploy above has already succeeded, and
# the next deploy retries (the manifest is only saved on success).
# Skip with MIRROR=0. Override with MIRROR_HOST, MIRROR_USER, MIRROR_KEY.
# ---------------------------------------------------------------------------
MIRROR_HOST="${MIRROR_HOST:-165.101.251.176}"
# Same machine as before the address change, so its host keys are checked against the entry saved for the old address.
MIRROR_KEY_ALIAS="${MIRROR_KEY_ALIAS:-138.252.100.45}"
MIRROR_USER="${MIRROR_USER:-bigdomain}"
MIRROR_KEY="${MIRROR_KEY:-$HOME/.ssh/bigdomain_frontend}"
MIRROR_STATE="$HOME/.config/bigdomainhost"
MIRROR_MANIFEST="$MIRROR_STATE/mirror-$MIRROR_HOST.sha1"

mirror_frontend() {
  local work stage batch newman
  work="$(mktemp -d)"; stage="$work/site"; batch="$work/batch"; newman="$work/manifest"
  mkdir -p "$stage" "$MIRROR_STATE"

  "${SSH[@]}" "/usr/local/bin/php ~/cloud-pricing/render.php" | tail -1 || return 1
  "${SSH[@]}" "tar -czf - -C ~/public_html --exclude=./stats --exclude=./cgi-bin \
      --exclude='*.php' --exclude=./php.ini --exclude=./.user.ini --exclude='./error_log' ." \
    | tar -xzf - -C "$stage" || return 1

  (cd "$stage" && find . -type f -print0 | sort -z | xargs -0 sha1sum) | sed 's#  \./#  #' > "$newman"
  touch "$MIRROR_MANIFEST"
  {
    (cd "$stage" && find . -type d ! -name . | sed 's#^\./##' | sort) | while read -r d; do printf -- '-mkdir "%s"\n' "$d"; done
    # new or changed: lines in the new manifest that are not in the old one
    comm -23 <(sort "$newman") <(sort "$MIRROR_MANIFEST") | cut -c43- | while read -r f; do printf 'put "%s" "%s"\n' "$f" "$f"; done
    # deleted: paths in the old manifest that are not in the new one
    comm -23 <(cut -c43- "$MIRROR_MANIFEST" | sort) <(cut -c43- "$newman" | sort) | while read -r f; do printf -- '-rm "%s"\n' "$f"; done
  } > "$batch"

  local puts rms
  puts="$(grep -c '^put ' "$batch" || true)"; rms="$(grep -c '^-rm ' "$batch" || true)"
  if (cd "$stage" && sftp -q -i "$MIRROR_KEY" -o BatchMode=yes -o StrictHostKeyChecking=yes -o HostKeyAlias="$MIRROR_KEY_ALIAS" \
        -b "$batch" "$MIRROR_USER@$MIRROR_HOST" >/dev/null 2> >(grep -v 'remote mkdir .*: Failure' >&2)); then
    cp "$newman" "$MIRROR_MANIFEST"
    echo "Mirrored frontend to $MIRROR_HOST: $puts uploaded, $rms removed."
  else
    rm -rf "$work"; return 1
  fi
  rm -rf "$work"
}

if [ "${MIRROR:-1}" != "0" ] && [ -f "$MIRROR_KEY" ]; then
  mirror_frontend || echo "WARNING: mirror to $MIRROR_HOST failed; the next deploy will retry." >&2
fi
