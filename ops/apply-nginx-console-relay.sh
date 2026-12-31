#!/usr/bin/env bash
# Forward the customer console websocket on KEYON hosts. Safe to re-run.
set -euo pipefail

python3 - <<'PY'
from pathlib import Path
import re

BLOCK = '''    location = /api/vps/console-relay {
        # KEYON_CONSOLE_RELAY
        proxy_pass https://sportal.cloudnest.vn/api/console/ws;
        proxy_http_version 1.1;
        proxy_ssl_server_name on;
        proxy_ssl_name sportal.cloudnest.vn;
        proxy_set_header Host sportal.cloudnest.vn;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Origin "";
        proxy_hide_header Via;
        proxy_hide_header CF-RAY;
        proxy_hide_header Report-To;
        proxy_hide_header NEL;
        proxy_hide_header Alt-Svc;
        proxy_hide_header Access-Control-Allow-Headers;
        proxy_hide_header Access-Control-Allow-Methods;
        proxy_read_timeout 3600s;
        proxy_send_timeout 3600s;
        proxy_buffering off;
    }

'''

for site in ("/etc/nginx/sites-enabled/vps.keyon.vn", "/etc/nginx/sites-enabled/keyon.vn"):
    path = Path(site)
    if not path.exists():
        raise SystemExit(f"missing site config: {site}")
    text = path.read_text(encoding="utf-8")
    text = re.sub(r"\n    location = /api/vps/console-relay \{.*?\n    \}\n", "\n", text, flags=re.S)
    needle = "    location / {"
    if text.count(needle) != 1:
        raise SystemExit(f"unexpected location count in {site}: {text.count(needle)}")
    path.write_text(text.replace(needle, BLOCK + needle, 1), encoding="utf-8")
    print(f"relay inserted: {site}")
PY

nginx -t
systemctl reload nginx
echo CONSOLE_RELAY_READY
