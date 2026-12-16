#!/bin/sh
# Counts the values the UI uses for each kind of thing, most used first, so
# the rare ones at the end of each list stand out. Run from the repository
# root.
#   sh .agents/skills/ui-consistency/ui-values.sh [path...]
# An id selector (#fade {) and a link to an id (href="#cafe") are not colours.
list=$(mktemp)
trap 'rm -f "$list"' EXIT
git ls-files -- "$@" | grep -E '\.(css|scss|sass|less|styl|vue|svelte|astro|html|jsx|tsx|js|ts)$' |
  tr '\n' '\0' >"$list"
[ -s "$list" ] || { echo "No style or component files." >&2; exit 1; }

count() {
  echo "== $1"
  xargs -0 grep -ohiE -- "$2" <"$list" | grep -viE -- "${4:-^\$}" | sed -E "s/$3//" | tr -s ' ' | sort | uniq -c | sort -rn
}
count "font sizes" 'font-size:[^;}"]+' '^font-size: *'
count "font weights" 'font-weight:[^;}"]+' '^font-weight: *'
count "corner radii" 'border-radius:[^;}"]+' '^border-radius: *'
count "shadows" 'box-shadow:[^;}"]+' '^box-shadow: *'
count "transitions" '(transition|animation)(-duration)?:[^;}"]+' '^(transition|animation)(-duration)?: *'
count "gaps" '(gap|padding|margin)(-[a-z]+)?:[^;}"]+' '^'
count "widths and heights, icon sizes among them" '(^|[^-a-z])(width|height|size)(:|=)[^;}" ]+' '^[^a-z]*'
count "colours written out" '(href=)?(^|[^.A-Za-z0-9_$#])#[0-9a-fA-F]{3,8}\b( *\{)?|(rgb|hsl)a?\([^)]*\)' '^[^#rh]*' '^href=|\{$'
