#!/bin/sh
# Публикация на GitHub Pages: проверка данных → коммит → push в публичный репозиторий csca-app.
# Сборка не нужна: сайт — это сами файлы папки. Запуск из папки csca-app: npm run deploy
set -e
cd "$(dirname "$0")/.."

REPO=csca-app
LOGIN=$(gh api user --jq .login)

node tools/check.mjs
node tools/links.mjs --quiet
node tools/quiz-check.mjs > /dev/null && echo "✅ Тесты по темам в порядке"
node tools/sync-check.mjs

# Новый номер версии при каждой публикации — телефон увидит, что вышло обновление
STAMP="csca-$(date '+%Y%m%d-%H%M')"
sed -i '' "s/^const VERSION = '[^']*'/const VERSION = '$STAMP'/" sw.js
sed -i '' "s/APP_VERSION = '[^']*'/APP_VERSION = '$STAMP'/" js/version.js
echo "Версия: $STAMP"

if [ ! -d .git ]; then
  git init -q -b main
  # Те же имя и e-mail (адрес GitHub без настоящей почты), что в репозитории «Мой день»
  git config user.name "$LOGIN"
  git config user.email "$(git -C "$HOME/Desktop/moy-den" config user.email)"
fi

git add -A
git commit -q -m "Публикация $(date '+%Y-%m-%d %H:%M')" || echo "Нет новых изменений для коммита"

if ! gh repo view "$LOGIN/$REPO" >/dev/null 2>&1; then
  gh repo create "$LOGIN/$REPO" --public --description "Подготовка к экзамену CSCA по математике (PWA)" --source . --remote origin --push
else
  git remote get-url origin >/dev/null 2>&1 || git remote add origin "https://github.com/$LOGIN/$REPO.git"
  git push -q -u origin main
fi

# Включить GitHub Pages из ветки main (если ещё не включены)
gh api "repos/$LOGIN/$REPO/pages" >/dev/null 2>&1 || \
  gh api -X POST "repos/$LOGIN/$REPO/pages" -f "source[branch]=main" -f "source[path]=/" >/dev/null

echo "Готово! Через 1–2 минуты откроется: https://$LOGIN.github.io/$REPO/"
