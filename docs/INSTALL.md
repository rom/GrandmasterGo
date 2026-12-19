# Grandmaster Go – installation

## Requirements

- Go 1.24 or newer to build (no C toolchain: the binary is static).
- Any modern browser: Chrome/Edge, Firefox, Safari (desktop, iOS, Android),
  TV browsers with WebAssembly. WebGL is used for the 3D board (the 2D
  board is used automatically when it is missing); the AI runs in a Web
  Worker.
- Linux for the sandbox and the hardening files; the server also runs on
  macOS and Windows (without the sandbox).
- Optional: Node 20+ to run the JavaScript tests, `openssl` for
  self-signed certificates, `certbot` or `acme.sh` for Let's Encrypt.

## Build

```bash
make build
```

first compiles the Go engine (rules, scoring and AI) to WebAssembly
(`web/wasm/engine.wasm`) and then produces `bin/grandmastergo`, a single
static binary with the whole web client embedded – no Node, npm or CDN is
involved. `make dist` cross-compiles for Linux (amd64, arm64), macOS and
Windows into `dist/`.

## Run standalone

```bash
./bin/grandmastergo -port 8080 -data-dir ./data
```

That is all a home or LAN setup needs. Started by an ordinary user, the
server confines itself (Landlock, seccomp, no capabilities) after binding
the port. Started as root, it additionally switches to the user
`grandmastergo` (create it first, or pass `-user`/`-group`).

## Install as a hardened systemd service

```bash
make build
```

```bash
sudo scripts/install.sh
```

The installer:

- creates the system user `grandmastergo`;
- installs `/usr/local/bin/grandmastergo` and the docs to
  `/usr/local/share/doc/grandmastergo`;
- writes `/etc/grandmastergo/config.json` (from `configs/grandmastergo.json`,
  data in `/var/lib/grandmastergo`) unless it exists, and validates it as the
  service user;
- installs `grandmastergo.service` and the certificate reload path unit;
- loads the SELinux module (if SELinux is enabled and
  `selinux-policy-devel` is installed) or the AppArmor profile (if AppArmor
  is enabled);
- enables and starts the service.

`sudo scripts/install.sh -p 9090` uses another port (in the new
configuration, the unit's `SocketBindAllow=` and the SELinux port label).
`sudo scripts/install.sh --uninstall` removes everything except the
configuration and the scores.

Then:

```bash
systemctl status grandmastergo
```

```bash
journalctl -u grandmastergo -f
```

```bash
systemd-analyze security grandmastergo.service
```

### Changing the port later

1. Edit `"port"` in `/etc/grandmastergo/config.json`.
2. `systemctl edit grandmastergo` and add `SocketBindAllow=tcp:<port>`.
3. With SELinux: `sudo deploy/selinux/build.sh <port>`.
4. `systemctl restart grandmastergo`.

### Ports 80 and 443

The unit grants no capabilities. To bind privileged ports directly add, via
`systemctl edit grandmastergo`:

```ini
[Service]
CapabilityBoundingSet=CAP_NET_BIND_SERVICE
AmbientCapabilities=CAP_NET_BIND_SERVICE
PrivateUsers=no
```

The server drops the capability again as soon as its sockets are bound.
Alternatively keep 8080 and put a reverse proxy in front (below).

## TLS

### Self-signed (LAN, testing)

```bash
sudo scripts/gen-selfsigned.sh -o /etc/grandmastergo/tls -n go.lan -i 192.168.1.20
```

creates a private CA (`ca.pem`, reused on later runs so browsers keep
trusting it) and a server certificate for the given names and addresses
(default: `localhost`, the host name, `127.0.0.1`, `::1`). Options: `-D days`
(default 397), `-k ec|rsa`. Import `ca.pem` into the browsers' trust store.
Then in `/etc/grandmastergo/config.json`:

```json
"tls": { "enabled": true, "certFile": "/etc/grandmastergo/tls/fullchain.pem",
         "keyFile": "/etc/grandmastergo/tls/privkey.pem" }
```

### Let's Encrypt

With the server already on port 443 and a plain HTTP redirect on 80 serving
the ACME webroot (no downtime on renewals):

```json
"port": 443,
"tls": { "enabled": true, "certFile": "/etc/grandmastergo/tls/fullchain.pem",
         "keyFile": "/etc/grandmastergo/tls/privkey.pem",
         "redirectHttpPort": 80, "acmeWebroot": "/var/lib/grandmastergo/acme",
         "hstsMaxAge": 31536000 }
```

```bash
sudo scripts/letsencrypt.sh -d go.example.com -m admin@example.com -w /var/lib/grandmastergo/acme
```

Without `-w` certbot's standalone mode is used (port 80 must be free at that
moment). `-p dns-<provider> -P credentials.ini` uses a DNS-01 plugin
instead, `-s` the staging environment. The script installs a certbot deploy
hook that copies renewed certificates into `/etc/grandmastergo/tls`
atomically and reloads the server (`SIGHUP`); the path unit
`grandmastergo-certs-reload.path` does the same for any other tool that
replaces `fullchain.pem`. `acme.sh` is used when certbot is missing.

## Behind a reverse proxy

Run on loopback and trust the proxy's `X-Forwarded-For`:

```bash
./bin/grandmastergo -listen 127.0.0.1 -port 8080 -trusted-proxies 127.0.0.1/32,::1/128
```

nginx:

```nginx
location / {
    proxy_pass http://127.0.0.1:8080;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
}
```

The `Host` header must be passed through: score submissions are accepted
only when the browser's `Origin` matches it.

To embed the game in another site's frame, list that origin:
`-frame-ancestors "'self',https://portal.example.com"`.

## In the arcade launcher

See [ARCADE.md](ARCADE.md).

## Upgrading

`make build && sudo scripts/install.sh` replaces the binary atomically and
restarts the service. The configuration and the scores are kept; browsers
keep their settings, campaign progress and the game in progress.
