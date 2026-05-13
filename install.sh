#!/bin/bash
set -e

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  NIGHTINGALE EMPIRE — установка"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

echo ""
echo "▶ [1/3] Backend зависимости..."
cd backend && npm install --legacy-peer-deps
cd ..

echo ""
echo "▶ [2/3] Frontend зависимости..."
cd frontend && npm install --legacy-peer-deps
cd ..

echo ""
echo "▶ [3/3] Сборка frontend (dist)..."
cd frontend && npm run build
cd ..

echo ""
echo "✅ Установка завершена!"
echo ""
echo "▶ Запуск: node backend/src/server.js"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
