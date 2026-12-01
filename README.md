# Mercado Solidário (`mercado.tymbre.ai`)

Monolito Full-Stack mobile-first em **Next.js + SQLite nativo (Node 24) + Tailwind CSS**, pronto para rodar em subdomínio dedicado (ex.: `mercado.tymbre.ai`) na sua VPS da Hostinger sem conflitar com sua aplicação atual nem com o futuro `agenda.tymbre.ai`.

## Como rodar localmente

```bash
npm run dev
```

Acesse: [http://localhost:3001](http://localhost:3001)

- **Login inicial cadastrado:** `Daniel` / `(48) 99800-3796` (novos usuários podem ser cadastrados na aba **Usuários**).
- O banco SQLite fica salvo em `./data/mercado-solidario.db`.

## Como subir na VPS da Hostinger em subdomínio (`mercado.tymbre.ai`)

### 1. Aponte o DNS
No painel DNS do domínio `tymbre.ai`, crie um registro tipo **A**:
- **Nome:** `mercado`
- **Valor:** IP da sua VPS da Hostinger

### 2. Suba o container na porta `3001`

```bash
git clone https://github.com/odanielbarbosa/mercado-solidario.git
cd mercado-solidario
docker compose up -d --build
```

### 3. Configure o Nginx para o subdomínio

Crie `/etc/nginx/sites-available/mercado.tymbre.ai`:

```nginx
server {
    listen 80;
    server_name mercado.tymbre.ai;

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Ative o site e gere o certificado HTTPS (SSL) gratuito com Certbot:

```bash
sudo ln -s /etc/nginx/sites-available/mercado.tymbre.ai /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d mercado.tymbre.ai
```

> Depois, para subir o `agenda.tymbre.ai`, basta repetir o mesmo processo em outra porta (ex.: `3002`).

### Backup do banco de dados
Todo o histórico fica salvo no arquivo `./data/mercado-solidario.db`. Para fazer backup, basta copiar a pasta `./data`.
