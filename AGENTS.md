# Календарь звонков

- Версия Node.js в .node-version. Установка через npm ci.
- npm run build собирает web/ в dist/. npm start запускает сервер из src/ на 127.0.0.1:3000. Порт задаёт PORT.
- npm test запускает tests/, npm run lint проверяет стиль. Перед отправкой выполняй npm run check, как в CI.
- Коммиты по Conventional Commits, например feat: list upcoming calls. Одна завершённая задача на коммит.
- Сохраняй изменения других участников. Не меняй служебный workflow hexlet-check.yml.

- В каждом коммите реализации указывай номер тикета, например feat: list upcoming calls (#9).
- Источник API — api/main.tsp. Команда npm run generate обновляет api/openapi.json и web/sdk/. Не редактируй эти два результата вручную.

## Agent skills

Восстановление локальных навыков из skills-lock.json через npx skills install. Рабочий цикл — wayfinder, to-spec, to-tickets, implement-spec.

### Issue tracker

GitHub Issues текущего репозитория. См. docs/agents/issue-tracker.md.

### Triage labels

Стандартные метки описаны в docs/agents/triage-labels.md.

### Domain docs

Один контекст, GLOSSARY.md и docs/adr/. См. docs/agents/domain.md.
