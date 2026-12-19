#!/bin/bash
# Runs every test against a local copy of the app. Results go to runall.log,
# one line per test: [0] means it passed. Takes about 20 minutes.
#   cd tests && ./runall.sh            (or: ./runall.sh t5r.py t5s.py  to run some)
cd "$(dirname "$0")"
#   ./runall.sh --webkit               the screens you use most, in Safari's engine (WebKit),
#                                      as on iPad and iPhone (needs: python3 -m playwright install webkit
#                                      and install-deps webkit). Tests using Chrome-only tools are left out.
# Left out: t6i (copies pictures through the clipboard, which headless WebKit doesn't allow), t5j and
# others using Chrome-only tools, and phone-size tests that scroll with a mouse wheel.
WEBKIT_SET=("t6t.py ipad" "t6t.py phone" "t6s.py ipad" "t6s.py phone" "t6r.py ipad" "t6g.py ipad" "t6a.py ipad" "t6o.py ipad" "t6j.py ipad" "t6b.py ipad" "t5g.py phone")
if [ "$1" = "--webkit" ]; then
  shift
  export SB_BROWSER=webkit
  [ $# -eq 0 ] && set -- "${WEBKIT_SET[@]}"
fi
# Playwright's own Chromium; set PLAYWRIGHT_BROWSERS_PATH if it lives elsewhere.
# (WebKit is downloaded to Playwright's usual place, so leave the path alone for it.)
[ -z "$PLAYWRIGHT_BROWSERS_PATH" ] && [ -z "$SB_BROWSER" ] && [ -d /opt/pw-browsers ] && export PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers
# Serve the app on 127.0.0.1:8765 unless something already is.
if ! curl -s -o /dev/null http://127.0.0.1:8765/; then
  python3 serve.py .. 8765 > serve.log 2>&1 &
  SERVER=$!
  trap 'kill $SERVER 2>/dev/null' EXIT
  sleep 1
fi
ALL=("test1.py" "test2.py" "test3.py" "t4a.py phone" "t4a.py ipad" "t4b.py" "t4c.py" "t4e.py" "smoke4.py" "t5a.py" "t5b.py" "t5c.py" "t5d.py phone" "t5d.py ipad" "t5d_touch.py" "t5e.py phone" "t5e.py ipad" "t5e_touch.py" "t5f.py" "t5g.py phone" "t5g.py ipad" "t5h.py phone" "t5h.py ipad" "t5i.py phone" "t5i.py ipad" "t5j.py phone" "t5j.py ipad" "t5k.py phone" "t5k.py ipad" "t5l.py phone" "t5l.py ipad" "t5m.py phone" "t5m.py ipad" "t5n.py phone" "t5n.py ipad" "t5o.py phone" "t5o.py ipad" "t5p.py phone" "t5p.py ipad" "t5q.py phone" "t5q.py ipad" "t5r.py phone" "t5r.py ipad" "t5s.py phone" "t5s.py ipad" "t5t.py phone" "t5t.py ipad" "t5u.py phone" "t5u.py ipad" "t5v.py" "t5w.py" "t5x.py phone" "t5x.py ipad" "t5y.py phone" "t5y.py ipad" "t5z.py phone" "t5z.py ipad" "t6a.py phone" "t6a.py ipad" "t6b.py phone" "t6b.py ipad" "t6c.py phone" "t6c.py ipad" "t6d.py phone" "t6d.py ipad" "t6e.py phone" "t6e.py ipad" "t6f.py phone" "t6f.py ipad" "t6g.py phone" "t6g.py ipad" "t6h.py" "t6i.py phone" "t6i.py ipad" "t6j.py phone" "t6j.py ipad" "t6k.py" "t6l.py phone" "t6l.py ipad" "t6m.py" "t6n.py" "t6o.py phone" "t6o.py ipad" "t6p.py" "t6p.py phone" "t6q.py phone" "t6q.py ipad" "t6r.py phone" "t6r.py ipad" "t6s.py phone" "t6s.py ipad" "t6t.py phone" "t6t.py ipad" "t6u.py phone" "t6u.py ipad" "t6v.py" "t6w.py" "t6x.py" "t6y.py phone" "t6y.py ipad" "t6z.py phone" "t6z.py ipad" "t7a.py phone" "t7a.py ipad" "t7b.py phone" "t7b.py ipad" "t7c.py phone" "t7c.py ipad")
if [ $# -gt 0 ]; then LIST=("$@"); else LIST=("${ALL[@]}"); fi
: > runall.log
for t in "${LIST[@]}"; do
  start=$(date +%s)
  out=$(timeout 500 python3 $t 2>&1)
  code=$?
  errs=$(echo "$out" | grep -E "PAGEERROR|CONSOLE error" | grep -v "Service Worker" | head -3)
  last=$(echo "$out" | grep -v "Service Worker\|willReadFrequently" | tail -2 | tr '\n' ' ')
  echo "[$code] $t ($(( $(date +%s) - start ))s) :: $last :: $errs" >> runall.log
done
echo DONE >> runall.log
echo "$(grep -c '^\[0\]' runall.log) passed, $(grep -c '^\[[1-9]' runall.log) failed (see tests/runall.log)"
