#!/usr/bin/env bash
# One-time setup on a fresh Oracle Always Free Ampere A1 VM (Ubuntu 24.04 / 22.04, aarch64).
# Run as root:  sudo bash setup.sh
# It installs Node 22, the app, systemd service, firewall (443 from Cloudflare only), unattended-upgrades and fail2ban.
# It never asks for or prints secrets: you write /etc/stranger/stranger.env yourself (template below).
set -euo pipefail

apt-get update
apt-get install -y curl git ufw fail2ban unattended-upgrades ca-certificates
dpkg-reconfigure -f noninteractive unattended-upgrades

# Node.js 22 LTS (NodeSource)
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi

id stranger >/dev/null 2>&1 || useradd --system --home /opt/stranger --shell /usr/sbin/nologin stranger
mkdir -p /opt/stranger /var/lib/stranger /etc/stranger
chown -R stranger:stranger /opt/stranger /var/lib/stranger
chmod 750 /etc/stranger

if [ ! -d /opt/stranger/ParaFree ]; then
  sudo -u stranger git clone --depth 1 --branch "${BRANCH:-feat/stranger-chat}" https://github.com/PritomDash/ParaFree.git /opt/stranger/ParaFree
fi
cd /opt/stranger/ParaFree/stranger-server
sudo -u stranger npm ci --omit=dev || sudo -u stranger npm install --omit=dev

if [ ! -f /etc/stranger/stranger.env ]; then
  cat > /etc/stranger/stranger.env <<'ENV'
# Stranger overflow server — fill in, then: systemctl restart stranger
PORT=443
CERT_FILE=/etc/stranger/origin.pem
KEY_FILE=/etc/stranger/origin.key
DB_FILE=/var/lib/stranger/stranger.db
# MUST be the same value as the Cloudflare worker's HMAC_SECRET (same anonymous keys on both backends)
HMAC_SECRET=
ADMIN_TOKEN=
ALLOWED_ORIGINS=https://stranger.parafree.app,https://guessme.parafree.app,https://parafree.app
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_JWK_FILE=/etc/stranger/vapid-private.jwk
VAPID_SUBJECT=mailto:hello@parafree.app
BLOCKED_TERMS=
ENV
  chmod 640 /etc/stranger/stranger.env
  chown root:stranger /etc/stranger/stranger.env
fi

# Oracle's Ubuntu images ship iptables rules (netfilter-persistent) that REJECT everything but SSH — they would
# override ufw. Remove them; ufw becomes the only firewall on the VM.
if systemctl list-unit-files | grep -q netfilter-persistent; then
  systemctl disable --now netfilter-persistent || true
  apt-get purge -y iptables-persistent netfilter-persistent || true
  iptables -F; iptables -X; ip6tables -F; ip6tables -X
fi
install -m 644 deploy/stranger.service /etc/systemd/system/stranger.service
install -m 755 deploy/cf-firewall.sh /usr/local/sbin/stranger-cf-firewall
install -m 644 deploy/fail2ban-sshd.local /etc/fail2ban/jail.d/stranger-sshd.local
/usr/local/sbin/stranger-cf-firewall
echo '17 4 * * 1 root /usr/local/sbin/stranger-cf-firewall >/var/log/stranger-cf-firewall.log 2>&1' > /etc/cron.d/stranger-cf-firewall

# kernel limits for many sockets
cat > /etc/sysctl.d/90-stranger.conf <<'SYS'
fs.file-max = 500000
net.core.somaxconn = 65535
net.ipv4.ip_local_port_range = 1024 65535
net.ipv4.tcp_fin_timeout = 15
SYS
sysctl --system >/dev/null

systemctl daemon-reload
systemctl enable fail2ban stranger
systemctl restart fail2ban
echo
echo "Next: put the Cloudflare origin certificate in /etc/stranger/origin.pem + origin.key (chmod 640, group stranger),"
echo "fill /etc/stranger/stranger.env, then:  systemctl restart stranger && curl -sk https://localhost/health"
