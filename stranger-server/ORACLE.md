# Stranger overflow backend on Oracle Cloud Always Free — step by step

This server is **optional**. Without it, Stranger runs on Cloudflare only and shows "Stranger is full right now — try
again in a few minutes" when the free daily budget runs out. With it, new sessions move here at 90 %. It speaks the
same protocol (`stranger-worker/PROTOCOL.md`).

Cost: Oracle Always Free (Ampere A1, up to 4 OCPU / 24 GB total per account; this guide uses **2 OCPU / 12 GB**). Oracle
asks for a card at sign-up to verify identity. Always Free resources are not charged, but **only if you keep the
account on the Free Tier and don't upgrade it to Pay As You Go**. If you don't want to give Oracle a card, skip this
backend: Cloudflare alone works.

## 1. Create the VM

1. Sign up at cloud.oracle.com and choose **Home region: Singapore (ap-singapore-1)** or **Mumbai (ap-mumbai-1)**.
   These are the closest to Bangladesh. The home region can't be changed later.
2. Compute → Instances → **Create instance**:
   - Image: **Canonical Ubuntu 24.04** (aarch64). Shape: **Ampere → VM.Standard.A1.Flex, 2 OCPU, 12 GB**.
   - Networking: create a VCN with a public subnet and assign a **public IPv4**.
   - SSH keys: upload your public key (keep the private key on your PC).
   - If it says "Out of host capacity", try another availability domain or retry later. A1 capacity comes and goes.
3. VCN → Security Lists → default list → **Ingress rules**:
   - keep `0.0.0.0/0 TCP 22`;
   - add **TCP 443** from `0.0.0.0/0`. The VM's own firewall (ufw) narrows 443 to Cloudflare's IP ranges only. To
     lock it down at the VCN as well, add one ingress row per range from cloudflare.com/ips-v4.

## 2. DNS and certificate (Cloudflare)

The `parafree.app` zone must be on Cloudflare for this part. If the domain's DNS is elsewhere, use any subdomain you do
control on Cloudflare.

1. Cloudflare → DNS → **Add record**: `A  ws.stranger  <VM public IP>`, **Proxied (orange cloud)**.
2. SSL/TLS → Overview → mode **Full (strict)**.
3. SSL/TLS → Origin Server → **Create Certificate** (RSA, hostnames `ws.stranger.parafree.app`, 15 years) → copy the
   certificate and the private key.
4. Network → **WebSockets: On** (it is on by default).

## 3. Install

```bash
ssh ubuntu@<VM public IP>
curl -fsSLO https://raw.githubusercontent.com/PritomDash/ParaFree/feat/stranger-chat/stranger-server/deploy/setup.sh
sudo BRANCH=feat/stranger-chat bash setup.sh
```

`setup.sh` installs and configures:
- Node 22 and the app (in `/opt/stranger`);
- the `stranger` systemd service;
- **ufw**: SSH, plus 443 from Cloudflare ranges only, refreshed weekly by cron;
- **unattended-upgrades** and **fail2ban** (SSH jail);
- kernel limits for many sockets;
- it also removes Oracle's default iptables rules.

Then put the origin certificate in place and fill in the settings. Use `nano`, and paste the values; nothing is
echoed:

```bash
sudo nano /etc/stranger/origin.pem      # paste the origin certificate
sudo nano /etc/stranger/origin.key      # paste the private key
sudo chown root:stranger /etc/stranger/origin.* && sudo chmod 640 /etc/stranger/origin.*
sudo nano /etc/stranger/stranger.env    # HMAC_SECRET = the SAME value as the worker's; ADMIN_TOKEN; VAPID_PUBLIC_KEY
```

For web push on this server too, run `node scripts/gen-vapid.mjs --server` in `stranger-worker` **on the VM**. That
writes `vapid-private.jwk`; move it to `/etc/stranger/vapid-private.jwk` (chmod 640, group stranger). Or copy the same
VAPID pair the worker uses.

```bash
sudo systemctl restart stranger
curl -sk https://localhost/health                     # {"ok":true,"proto":1,"backend":"oracle",...}
curl -s https://ws.stranger.parafree.app/health       # through Cloudflare
journalctl -u stranger -f                             # logs (no message text is ever logged)
```

## 4. Turn overflow on

Vercel → Project → Settings → Environment Variables → `ORACLE_WS_URL = wss://ws.stranger.parafree.app` (Production) →
redeploy. Remove the variable and redeploy to turn overflow off again.

**Routing rules** (`stranger-core/routing.js`, served by `parafree.app/api/stranger-config`):
- Cloudflare is the default.
- **All new sessions** switch to Oracle when Cloudflare's usage is above 90 % **or** its health check failed twice in
  a row, as long as Oracle is healthy.
- They switch back after Cloudflare's daily reset (00:00 UTC) **and** once it is healthy.
- Running chats stay where they are, and the matchmaking pool is never split. Friend chats stay on Cloudflare (where
  friend lists live) unless it is down.

## 5. Load test (k6)

From another machine (never the VM itself, and never against Cloudflare):

```bash
k6 run -e TARGET=wss://ws.stranger.parafree.app -e VUS=10000 stranger-server/load/k6-connections.js
k6 run -e TARGET=wss://ws.stranger.parafree.app -e VUS=30000 stranger-server/load/k6-connections.js   # split across 2+ load hosts
k6 run -e TARGET=wss://ws.stranger.parafree.app -e VUS=50000 stranger-server/load/k6-connections.js   # split across 3+ load hosts
```

Watch `htop` and `ss -s` on the VM.

These numbers have **not been measured yet**: no VM exists at the time of writing. As a rough guide, uWebSockets.js
holds tens of thousands of idle sockets per core on a few GB of RAM. Chat traffic (filters, JSON) is the real limit.
Write the measured results here after the first run.

## 6. Housekeeping

- Updates: unattended-upgrades handles security patches. To update the app:
  `cd /opt/stranger/ParaFree && sudo -u stranger git pull && sudo systemctl restart stranger`.
- Reports are deleted after 30 days automatically.
- `/var/lib/stranger/stranger.db` holds reports, bans and friend lists, never chat messages. Back it up with
  `sqlite3 stranger.db .backup` if you like.
- Admin: admin.html → Stranger tab → backend "Oracle" uses the same `ADMIN_TOKEN` you put in `stranger.env`.
