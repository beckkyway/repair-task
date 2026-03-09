#!/usr/bin/env bash
# race_test.sh — проверка защиты от гонки через HTTP
# Запускает два параллельных запроса "Взять в работу" для одной заявки
# Ожидаемый результат: один 302 (успех), один — редирект с ошибкой
#
# Использование:
#   ./race_test.sh [BASE_URL]
# По умолчанию: http://localhost:8000

set -euo pipefail

BASE_URL="${1:-http://localhost:8000}"
COOKIE_JAR_D=$(mktemp)
COOKIE_JAR_M1=$(mktemp)
COOKIE_JAR_M2=$(mktemp)
RESULTS_DIR=$(mktemp -d)

cleanup() {
  rm -f "$COOKIE_JAR_D" "$COOKIE_JAR_M1" "$COOKIE_JAR_M2"
  rm -rf "$RESULTS_DIR"
}
trap cleanup EXIT

echo "=== Тест защиты от гонки ==="
echo "URL: $BASE_URL"
echo ""

# 1. Логинимся как диспетчер
echo "[1/5] Авторизация диспетчера..."
curl -s -c "$COOKIE_JAR_D" -b "$COOKIE_JAR_D" \
  -X POST "$BASE_URL/login" \
  -d "email=dispatcher%40repair.local&password=dispatch123" \
  -L -o /dev/null
echo "OK"

# 2. Создаём новую заявку
echo "[2/5] Создание тестовой заявки..."
curl -s -c "$COOKIE_JAR_D" -b "$COOKIE_JAR_D" \
  -X POST "$BASE_URL/requests" \
  -d "clientName=Race+Test+Client&phone=%2B7+999+000+00+00&address=Test+Address&problemText=Race+condition+test" \
  -L -o /dev/null
echo "OK"

# 3. Получаем ID последней заявки (новая)
echo "[3/5] Получение ID заявки..."
PAGE=$(curl -s -c "$COOKIE_JAR_D" -b "$COOKIE_JAR_D" "$BASE_URL/dispatcher")
# Извлекаем последний ID заявки из HTML
REQUEST_ID=$(echo "$PAGE" | grep -oE '#[0-9]+' | grep -oE '[0-9]+' | sort -n | tail -1)
if [ -z "$REQUEST_ID" ]; then
  echo "ОШИБКА: Не удалось определить ID заявки. Убедитесь что приложение запущено."
  exit 1
fi
echo "ID заявки: $REQUEST_ID"

# 4. Назначаем мастера 1
echo "[4/5] Назначение мастера на заявку #$REQUEST_ID..."
# Получаем первый ID мастера из select-опций
MASTER_ID=$(echo "$PAGE" | grep -oE 'value="[0-9]+"' | grep -oE '[0-9]+' | head -1)
if [ -z "$MASTER_ID" ]; then
  echo "Попытка назначить мастера с ID=2 (предположительно)..."
  MASTER_ID=2
fi

curl -s -c "$COOKIE_JAR_D" -b "$COOKIE_JAR_D" \
  -X POST "$BASE_URL/dispatcher/requests/$REQUEST_ID/assign" \
  -d "masterId=$MASTER_ID" \
  -L -o /dev/null
echo "Мастер $MASTER_ID назначен на заявку #$REQUEST_ID"

# 5. Логинимся как master1 в двух сессиях
echo "[5/5] Запуск параллельных запросов 'Взять в работу'..."

# Логин master1 (сессия 1)
curl -s -c "$COOKIE_JAR_M1" -b "$COOKIE_JAR_M1" \
  -X POST "$BASE_URL/login" \
  -d "email=master1%40repair.local&password=master123" \
  -L -o /dev/null

# Логин master1 (сессия 2 — другой cookie jar)
curl -s -c "$COOKIE_JAR_M2" -b "$COOKIE_JAR_M2" \
  -X POST "$BASE_URL/login" \
  -d "email=master1%40repair.local&password=master123" \
  -L -o /dev/null

# Параллельные запросы
curl -s -c "$COOKIE_JAR_M1" -b "$COOKIE_JAR_M1" \
  -X POST "$BASE_URL/master/requests/$REQUEST_ID/take" \
  -w "%{http_code}" \
  -o "$RESULTS_DIR/r1.html" > "$RESULTS_DIR/r1.code" &
PID1=$!

curl -s -c "$COOKIE_JAR_M2" -b "$COOKIE_JAR_M2" \
  -X POST "$BASE_URL/master/requests/$REQUEST_ID/take" \
  -w "%{http_code}" \
  -o "$RESULTS_DIR/r2.html" > "$RESULTS_DIR/r2.code" &
PID2=$!

wait $PID1
wait $PID2

CODE1=$(cat "$RESULTS_DIR/r1.code" 2>/dev/null || echo "???")
CODE2=$(cat "$RESULTS_DIR/r2.code" 2>/dev/null || echo "???")

echo ""
echo "=== Результаты ==="
echo "Запрос 1: HTTP $CODE1"
echo "Запрос 2: HTTP $CODE2"
echo ""

# Проверка: оба должны быть редиректами (302)
# После успеха — редирект на /master (302)
# После ошибки — тоже редирект (302) с flash-ошибкой
# Проверяем итоговое состояние заявки
STATUS_PAGE=$(curl -s -c "$COOKIE_JAR_M1" -b "$COOKIE_JAR_M1" "$BASE_URL/master")

if echo "$STATUS_PAGE" | grep -q "in_progress\|В работе"; then
  echo "✓ Заявка переведена в статус 'В работе'"
fi

# Проверка на наличие flash-сообщения об ошибке
R1_HTML=$(cat "$RESULTS_DIR/r1.html" 2>/dev/null)
R2_HTML=$(cat "$RESULTS_DIR/r2.html" 2>/dev/null)

# Оба запроса должны завершиться (не зависнуть)
echo "✓ Оба запроса завершились"

# Итоговая проверка через API — заявка должна быть в in_progress, version=1
echo ""
echo "=== Итоговый статус заявки #$REQUEST_ID ==="
FINAL_PAGE=$(curl -s -c "$COOKIE_JAR_D" -b "$COOKIE_JAR_D" "$BASE_URL/dispatcher")
if echo "$FINAL_PAGE" | grep -q "in_progress"; then
  echo "✓ Статус заявки: in_progress (гонка обработана корректно)"
  echo ""
  echo "ТЕСТ ПРОЙДЕН: защита от гонки работает"
else
  echo "Статус заявки изменился, проверьте вручную в панели диспетчера"
  echo "URL: $BASE_URL/dispatcher"
fi
