#!/usr/bin/env bash
# Installs Grandmaster Go as a hardened systemd service.
#
# Usage: sudo scripts/install.sh [-b BINARY] [-p PORT]
#        sudo scripts/install.sh --uninstall
#   -b BINARY  server binary          (default: ./bin/grandmastergo, see 'make build')
#   -p PORT    port for a new config  (default: 8080)
#
# What it does:
#   * creates the system user "grandmastergo"
#   * installs the binary to /usr/local/bin/grandmastergo (root owned)
#   * creates /etc/grandmastergo/config.json (if absent) with
#     dataDir=/var/lib/grandmastergo
#   * installs deploy/systemd/* (service + certificate reload path unit)
#   * loads the SELinux module (SELinux enabled and devel files present) or
#     the AppArmor profile (AppArmor enabled)
#   * enables and starts grandmastergo.service
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
[ "$(id -u)" -eq 0 ] || { echo "run as root (sudo)" >&2; exit 1; }
units=(grandmastergo.service grandmastergo-certs-reload.path grandmastergo-certs-reload.service)

if [ "${1:-}" = "--uninstall" ]; then
  systemctl disable --now grandmastergo.service grandmastergo-certs-reload.path 2>/dev/null || true
  for u in "${units[@]}"; do rm -f "/etc/systemd/system/$u"; done
  systemctl daemon-reload
  rm -f /usr/local/bin/grandmastergo
  if [ -d /usr/local/share/doc/grandmastergo ]; then rm -r /usr/local/share/doc/grandmastergo; fi
  command -v semodule >/dev/null && semodule -r grandmastergo 2>/dev/null || true
  if [ -f /etc/apparmor.d/usr.local.bin.grandmastergo ]; then
    apparmor_parser -R /etc/apparmor.d/usr.local.bin.grandmastergo 2>/dev/null || true
    rm -f /etc/apparmor.d/usr.local.bin.grandmastergo
  fi
  echo "Uninstalled. Configuration (/etc/grandmastergo) and scores (/var/lib/grandmastergo) were kept."
  exit 0
fi

bin=$root/bin/grandmastergo port=8080
while getopts "b:p:h" o; do
  case "$o" in
    b) bin=$OPTARG ;;
    p) port=$OPTARG ;;
    *) sed -n '2,17p' "$0"; exit 1 ;;
  esac
done
[ -x "$bin" ] || { echo "binary $bin not found; run 'make build' first" >&2; exit 1; }
[[ "$port" =~ ^[0-9]+$ ]] && [ "$port" -ge 1 ] && [ "$port" -le 65535 ] || { echo "invalid port" >&2; exit 1; }

if ! id grandmastergo >/dev/null 2>&1; then
  useradd --system --user-group --no-create-home --home-dir /var/lib/grandmastergo \
    --shell "$(command -v nologin || echo /bin/false)" --comment "Grandmaster Go server" grandmastergo
  echo "created system user grandmastergo"
fi

install -o root -g root -m 0755 "$bin" /usr/local/bin/grandmastergo.new
mv -f /usr/local/bin/grandmastergo.new /usr/local/bin/grandmastergo

install -d -o root -g root -m 0755 /usr/local/share/doc/grandmastergo
install -m 0644 "$root"/docs/*.md /usr/local/share/doc/grandmastergo/

install -d -o root -g grandmastergo -m 0750 /etc/grandmastergo
install -d -o root -g grandmastergo -m 0750 /etc/grandmastergo/tls
install -d -o grandmastergo -g grandmastergo -m 0700 /var/lib/grandmastergo
for f in /etc/grandmastergo/tls/*.pem; do [ -e "$f" ] && chown root:grandmastergo "$f" && chmod 0640 "$f"; done
if [ ! -f /etc/grandmastergo/config.json ]; then
  sed -e 's#"dataDir": "data",#"dataDir": "/var/lib/grandmastergo",#' \
      -e "s#\"port\": 8080,#\"port\": $port,#" \
      "$root/configs/grandmastergo.json" > /etc/grandmastergo/config.json
  chown root:grandmastergo /etc/grandmastergo/config.json
  chmod 0640 /etc/grandmastergo/config.json
  echo "created /etc/grandmastergo/config.json"
fi
setpriv=()
command -v setpriv >/dev/null && setpriv=(setpriv --reuid=grandmastergo --regid=grandmastergo --init-groups --)
"${setpriv[@]}" /usr/local/bin/grandmastergo -config /etc/grandmastergo/config.json -check-config

for u in "${units[@]}"; do install -m 0644 "$root/deploy/systemd/$u" "/etc/systemd/system/$u"; done
if [ "$port" != 8080 ]; then
  sed -i "s/^SocketBindAllow=tcp:8080$/SocketBindAllow=tcp:$port/" /etc/systemd/system/grandmastergo.service
fi

if command -v selinuxenabled >/dev/null && selinuxenabled; then
  if [ -f /usr/share/selinux/devel/Makefile ]; then
    "$root/deploy/selinux/build.sh" "$port"
  else
    echo "SELinux is enabled but selinux-policy-devel is missing; Grandmaster Go runs unconfined by SELinux." >&2
  fi
elif [ -d /sys/kernel/security/apparmor ] && command -v apparmor_parser >/dev/null; then
  install -m 0644 "$root/deploy/apparmor/usr.local.bin.grandmastergo" /etc/apparmor.d/usr.local.bin.grandmastergo
  apparmor_parser -r /etc/apparmor.d/usr.local.bin.grandmastergo
  echo "AppArmor profile loaded (grandmastergo)"
fi

systemctl daemon-reload
systemctl enable grandmastergo.service
systemctl restart grandmastergo.service
[ -f /etc/grandmastergo/tls/fullchain.pem ] && systemctl enable --now grandmastergo-certs-reload.path || true
systemctl --no-pager status grandmastergo.service | head -5 || true
cat <<MSG

Installed. Next steps:
  * edit /etc/grandmastergo/config.json (port, TLS, defaults) and: systemctl restart grandmastergo
  * security exposure report: systemd-analyze security grandmastergo.service
  * logs: journalctl -u grandmastergo -f
MSG
