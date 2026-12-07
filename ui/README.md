# UI — моделирование движения заряда

## Запуск
1. Открыть папку `charge-ui` в VS Code.
2. Правый клик по `index.html` → «Open with Live Server».
3. Открыть http://localhost:5500.

## Тестовый режим (без бэкенда)
Установить галочку «Использовать тестовый JSON» → «Рассчитать».
Данные берутся из `data/example-response.json`.

## Реальный API
Снять галочку. UI делает POST на `/api/simulation/calculate`.
Требуется, чтобы Controller был доступен на том же origin
или настроен CORS.