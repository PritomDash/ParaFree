#!/usr/bin/env bash
# Port 443 open to Cloudflare's IP ranges ONLY (plus SSH from anywhere; fail2ban guards it).
# Re-run weekly (cron, see setup.sh): Cloudflare publishes its ranges at cloudflare.com/ips-v4 and /ips-v6.
set -euo pipefail
V4=$(curl -fsS https://www.cloudflare.com/ips-v4)
V6=$(curl -fsS https://www.cloudflare.com/ips-v6)
[ -n "$V4" ] || { echo "could not fetch Cloudflare ranges — firewall left unchanged"; exit 1; }

ufw --force reset >/dev/null
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp comment 'ssh'
for r in $V4 $V6; do ufw allow proto tcp from "$r" to any port 443 comment 'cloudflare'; done
ufw --force enable
echo "443 open to $(echo $V4 $V6 | wc -w) Cloudflare ranges only."
