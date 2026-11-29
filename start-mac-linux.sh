#!/bin/sh
# Serves JobFit at http://localhost:8000/ so everything (including the bundled PDF reader) works offline.
cd "$(dirname "$0")"
URL=http://localhost:8000/
( sleep 1; (command -v open >/dev/null && open "$URL") || (command -v xdg-open >/dev/null && xdg-open "$URL") ) &
exec python3 -m http.server 8000
