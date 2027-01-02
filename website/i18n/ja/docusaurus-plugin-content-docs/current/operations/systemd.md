# ベアメタル / systemd

```bash
git clone https://github.com/crestai-labs/bochord.git
cd bochord
make build              # bin/bochord-server と bin/bochord ができる

# バイナリを置き、env ファイルを作る
sudo install -m 0755 bin/bochord-server /usr/local/bin/bochord-server
sudo install -m 0640 -o root -g root /dev/stdin /etc/bochord/env <<'EOF'
# nosemgrep: generic_postgres_string
DATABASE_URL=postgres://bochord:pass@localhost:5432/bochord?sslmode=disable
BLOB_BUCKET=bochord-prod
BLOB_REGION=us-east-1
BLOB_ACCESS_KEY_ID=AKIA...
BLOB_SECRET_ACCESS_KEY=...
BOCHORD_APP_ORIGIN=https://bochord.example.com
BOCHORD_RENDER_ORIGIN=https://render.bochord.example.com
GOOGLE_OAUTH_CLIENT_ID=...
GOOGLE_OAUTH_CLIENT_SECRET=...
SESSION_SECRET=...
EOF

sudo tee /etc/systemd/system/bochord.service > /dev/null <<'EOF'
[Unit]
Description=bochord
After=network.target

[Service]
EnvironmentFile=/etc/bochord/env
ExecStart=/usr/local/bin/bochord-server
Restart=on-failure
DynamicUser=true

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now bochord
```

TLS は、nginx、Caddy など、好みの reverse proxy で終端します。
