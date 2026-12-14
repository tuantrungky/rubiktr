#!/usr/bin/env bash
# scripts/gen-cert.sh
#
# Tạo chứng chỉ HTTPS self-signed cho môi trường nội bộ (KHÔNG dùng cho production public).
# SAN mặc định: localhost, rubik-trainer.local, 127.0.0.1, ::1.
# Thêm IP LAN:  LAN_IP=192.168.1.50 bash scripts/gen-cert.sh
# Hoặc tự dò khi chạy LAN:  HOST=0.0.0.0 bash scripts/gen-cert.sh
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CERT_DIR="${CERT_DIR:-$ROOT_DIR/server/certs}"
KEY_FILE="${KEY_FILE:-$CERT_DIR/dev.key}"
CERT_FILE="${CERT_FILE:-$CERT_DIR/dev.crt}"
DAYS="${DAYS:-825}"
LAN_IP="${LAN_IP:-}"

if ! command -v openssl >/dev/null 2>&1; then
  echo "Lỗi: chưa cài openssl. Cài bằng: sudo apt install openssl" >&2
  exit 1
fi

mkdir -p "$CERT_DIR"

# HOST=0.0.0.0 mà chưa chỉ định LAN_IP -> tự lấy IPv4 LAN đầu tiên.
if [[ -z "$LAN_IP" && "${HOST:-}" == "0.0.0.0" ]]; then
  LAN_IP="$(hostname -I 2>/dev/null | awk '{print $1}')"
fi

SAN="DNS:localhost,DNS:rubik-trainer.local,IP:127.0.0.1,IP:::1"
if [[ -n "$LAN_IP" ]]; then
  SAN+=",IP:$LAN_IP"
fi

echo "==> Đang tạo chứng chỉ self-signed (hạn ${DAYS} ngày)..."
openssl req -x509 -newkey rsa:2048 -nodes -sha256 -days "$DAYS" \
  -keyout "$KEY_FILE" \
  -out "$CERT_FILE" \
  -subj "/C=VN/O=Rubik Trainer/CN=rubik-trainer (local)" \
  -addext "subjectAltName=$SAN" \
  -addext "basicConstraints=critical,CA:TRUE" \
  -addext "keyUsage=critical,digitalSignature,keyEncipherment,keyCertSign" \
  -addext "extendedKeyUsage=serverAuth" >/dev/null 2>&1

chmod 600 "$KEY_FILE"
chmod 644 "$CERT_FILE"

echo "==> Xong:"
openssl x509 -in "$CERT_FILE" -noout -subject -dates -ext subjectAltName
echo ""
echo "Key : $KEY_FILE"
echo "Cert: $CERT_FILE"
echo "Khởi động server: npm start"
echo "Kiểm tra: curl -k https://127.0.0.1:8443/api/health"

if [[ -n "$LAN_IP" ]]; then
  echo "Thiết bị cùng Wi-Fi mở: https://$LAN_IP:8443 (chấp nhận cảnh báo chứng chỉ tự ký)."
fi
