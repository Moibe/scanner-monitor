#!/bin/bash
# Arma en una máquina limpia (la de GitHub Actions) lo mismo que hay en el servidor: webhook-central con sus hooks, el Gestor en Docker con su
# base, y este panel con su instalador. Solo RAD y el OCR son de mentira (lectores.py). Nada de esto toca el servidor ni el repo del Gestor.
set -euo pipefail
AQUI="$(cd "$(dirname "$0")" && pwd)"
WC="$HOME/webhook-central"
ID="GestorDataAdminCoopel_dev"

echo "── programas"
(sudo apt-get update -qq && sudo apt-get install -y -qq webhook) >/tmp/apt.log 2>&1 &
npm i -g --silent pm2 &
wait
webhook -version && pm2 --version | tail -n 1 && node --version && docker version --format 'docker {{.Server.Version}}' && docker compose version

echo "── código"
git clone -q https://github.com/Moibe/webhook-central.git "$WC"
source "$WC/projects/$ID.conf"
git clone -q -b "$PROJECT_BRANCH" https://github.com/Exodya04/GestorDataAdminCoopel.git "$PROJECT_ROOT"
clave="$(openssl rand -hex 12)"
cat > "$PROJECT_ROOT/.env" <<ENV
APP_NAME=GestorDataAdminCoopel
APP_ENV=dev
APP_KEY=base64:$(openssl rand -base64 32)
APP_DEBUG=false
APP_URL=http://127.0.0.1:$GC_PUERTO
LOG_CHANNEL=stderr
DB_CONNECTION=mysql
DB_HOST=db
DB_PORT=3306
DB_DATABASE=gestor
DB_USERNAME=gestor
DB_PASSWORD=$clave
MYSQL_DATABASE=gestor
MYSQL_USER=gestor
MYSQL_PASSWORD=$clave
MYSQL_RANDOM_ROOT_PASSWORD=yes
SESSION_DRIVER=database
CACHE_STORE=database
QUEUE_CONNECTION=database
OCR_API_URL=http://host.docker.internal:8105
OCR_API_TIMEOUT=120
RAD_API_URL=http://host.docker.internal:8102
RAD_API_KEY=llave-de-prueba
ENV

echo "── lectores y hooks"
nohup python3 "$AQUI/lectores.py" >/tmp/lectores.log 2>&1 &
MOTOR_ESPERA=40 nohup webhook -hooks "$WC/hooks.json" -port 8090 -verbose >/tmp/webhook.log 2>&1 &

echo "── Gestor"
"$WC/scripts/deploy.sh" "$ID" >/tmp/gestor.log 2>&1 || { tail -n 60 /tmp/gestor.log; exit 1; }
# Para escanear se necesita una cuenta; con ella entra switch.mjs
(cd "$PROJECT_ROOT" && docker compose exec -T app php artisan tinker --execute='App\Models\User::forceCreate(["name" => "Prueba", "email" => "prueba@example.com", "password" => "clave-de-prueba"]);')
echo "── Scanner Monitor"
bash "$WC/scripts/crear-scanner-monitor.sh" || { tail -n 40 /tmp/crear-scanner-monitor.log; exit 1; }
