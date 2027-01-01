#!/bin/sh
# Publishes this folder: source to main, built page to gh-pages. Commits with GitHub's no-reply address.
set -eu
cd "$(dirname "$0")/.."; HERE=$PWD; REPO=nicksonthc/trip-maker; W=$(mktemp -d)
node tools/build.mjs
for p in @fontsource/b612 @fontsource/big-shoulders-display flag-icons; do [ -f "node_modules/$p/LICENSE" ] && cp "node_modules/$p/LICENSE" "dist/LICENSE-$(basename $p).txt"; done
ID=$(gh api user --jq .id); NAME=$(gh api user --jq .login); MAIL="$ID+$NAME@users.noreply.github.com"
MSG=${1:-Update}
push() { # folder branch
  cd "$1"; git init -q -b "$2"; git remote add origin "git@github.com:$REPO.git"; git config user.name "$NAME"; git config user.email "$MAIL"
  if git fetch -q --depth 1 origin "$2" 2>/dev/null; then git reset -q --soft FETCH_HEAD; fi
  git add -A; git diff --cached --quiet && { echo "$2: nothing new"; return; }
  git commit -q -m "$MSG" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"; git push -q origin "$2"; echo "$2: $(git rev-parse --short HEAD)"; }
mkdir "$W/main" "$W/page"
rsync -a --exclude node_modules --exclude .cache --exclude dist --exclude output --exclude .git "$HERE/" "$W/main/"; cp -R "$HERE/dist/." "$W/page/"; touch "$W/page/.nojekyll"
(push "$W/main" main); (push "$W/page" gh-pages); rm -rf "$W"
