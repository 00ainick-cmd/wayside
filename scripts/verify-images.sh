#!/usr/bin/env bash
# Re-verify every source image URL in web/credits.json: expect HTTP 200 and
# an image/* content type (the handoff's shipping gate for photographs).
# Run where outbound network is open.
set -u
fails=0
total=0
while IFS= read -r url; do
  total=$((total+1))
  out=$(curl -sIL --max-time 30 "$url" | tr -d '\r')
  code=$(printf '%s' "$out" | awk 'toupper($1) ~ /^HTTP/ {c=$2} END {print c}')
  type=$(printf '%s' "$out" | awk -F': ' 'tolower($1)=="content-type" {t=$2} END {print t}')
  if [ "$code" = "200" ] && printf '%s' "$type" | grep -qi '^image/'; then
    echo "ok   $code $type  $url"
  else
    echo "FAIL $code $type  $url"
    fails=$((fails+1))
  fi
done < <(python3 -c "import json;[print(v['url']) for v in json.load(open('web/credits.json')).values()]")
echo "verified $((total-fails))/$total"
exit $([ "$fails" -eq 0 ] && echo 0 || echo 1)
