# Атлас

## Запуск с рабочего стола Windows

Используйте Node.js 24 или новее и Microsoft Edge. Если Edge не установлен, запускатель ищет Google Chrome.

1. При первом развёртывании проекта выполните `npm ci`.
2. В папке MyGameSite выполните `npm run desktop`. Команда собирает приложение и создаёт ярлык «Атлас» на рабочем столе.
3. Откройте ярлык. Приложение работает без интернета. Повторный запуск активирует открытое окно. Локальный сервер останавливается через три секунды после закрытия последнего окна Атласа.

Ярлык запускает сборку из `dist` на `http://127.0.0.1:47831/MyGameSite/`. Сохраните папку проекта и `node_modules`. После изменения сайта выполните `npm run build`. Дождитесь завершения сборки, сохраните правки в открытых формах и нажмите «Перезагрузить приложение» рядом с номером версии. Рабочие вкладки откроются снова. Если удалили ярлык или обновили запускатель, повторите `npm run desktop`.

У локальной версии свой профиль в `%LOCALAPPDATA%\MyGameSite\Atlas\Profile`. Данные сайта и локального приложения хранятся раздельно. Для переноса откройте «Настройки» → «Кабинет» → «Настройки» → «Данные» и выберите «Скачать весь Атлас». В локальном приложении откройте этот же раздел и выберите «Загрузить общую копию». Перед подтверждением проверьте содержимое копии. Восстановление заменит текущие данные.

## React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.

## Версия Атласа Арены

При каждом изменении приложения увеличивайте последнее число версии в package.json и синхронизируйте версию в package-lock.json. Среднее и первое числа меняйте только по указанию владельца проекта.
