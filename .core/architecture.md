# Архитектура проекта

## Технический стек

| Слой | Технология | Версия | Зачем |
|------|-----------|--------|-------|
| Фреймворк | **Astro** | ^5.12.9 | SSR-рендеринг, компоненты |
| Адаптер | `@astrojs/node` | ^9.5.5 | Standalone Node.js сервер |
| CSS-препроцессор | **SCSS** (Sass) | ^1.90.0 | Переменные, вложенность |
| CSS-утилиты | **Tailwind** | via `@astrojs/tailwind` | Используется частично (непоследовательно!) |
| База данных | **SQLite** (`better-sqlite3`) | ^12.9.0 | Embedded БД, нет внешних зависимостей |
| Изображения | **sharp** | ^0.34.5 | Оптимизация при загрузке |
| Слайдеры | **Swiper** | ^11.2.10 | Карусели |
| Деплой | Git-based | — | `git push` → автодеплой за 1-2 мин |

## Режим сборки

```js
// astro.config.mjs
output: 'server'           // SSR (не static!)
adapter: node({ mode: 'standalone' })  // Запуск через node dist/server/entry.mjs
```

**Важно:** Это не статический сайт. Каждый запрос обрабатывается Node.js.

## Структура папок

```
rbk-trade/
├── .core/                    # 🧠 Память Antigravity (эта папка)
├── src/
│   ├── pages/
│   │   ├── index.astro         # Главная
│   │   ├── about.astro         # О компании
│   │   ├── cases.astro         # Портфолио (пагинация + фильтры)
│   │   ├── case.astro          # Один кейс (?slug=...)
│   │   ├── showrooms.astro     # Шоурумы
│   │   ├── contacts.astro      # Контакты
│   │   ├── services/
│   │   │   ├── commercial.astro
│   │   │   ├── homes.astro
│   │   │   └── designers.astro
│   │   ├── manager/            # CMS-панель
│   │   │   ├── index.astro     # Дашборд
│   │   │   ├── settings.astro  # Контакты + словари
│   │   │   ├── faq.astro       # FAQ
│   │   │   ├── cases/
│   │   │   │   ├── index.astro # Список кейсов
│   │   │   │   ├── add.astro   # Добавить кейс
│   │   │   │   └── edit.astro  # Редактировать кейс
│   │   │   └── stores/         # Шоурумы (управление)
│   │   └── api/manager/        # REST API endpoints
│   │       ├── cases.js        # CRUD кейсов
│   │       ├── delete-case.js
│   │       ├── faq.js          # CRUD FAQ
│   │       ├── settings.js     # Глобальные настройки
│   │       ├── dictionaries.js # Типы + производители
│   │       ├── save-store.js   # Шоурумы
│   │       └── upload.js       # Загрузка файлов → /public/uploads/
│   ├── components/             # 41 компонент (Astro)
│   ├── layouts/
│   │   ├── Layout.astro        # Публичный layout
│   │   └── ManagerLayout.astro # Layout для /manager
│   ├── lib/
│   │   └── db.js               # Singleton подключение к SQLite
│   ├── middleware.js            # Раздача /uploads/ с кешем
│   ├── content/
│   │   └── privacy-policy.md   # Политика конфиденциальности
│   └── styles/
│       ├── global.scss         # Глобальные стили
│       ├── variables.scss      # SCSS переменные
│       └── _color-generator.scss
├── scripts/                    # Утилиты для БД
│   ├── init-db.js              # Инициализация схемы + seed
│   ├── schema.cjs              # Только схема
│   ├── seed-data.js
│   ├── seed-stores.cjs
│   ├── seed-test-projects.cjs
│   ├── migrate-manufacturers.cjs
│   ├── normalize-faq.cjs
│   └── update-schema.cjs
├── public/
│   └── uploads/                # Загруженные изображения (через /manager)
├── database.sqlite             # ⚠️ БД (не должна быть в git!)
├── astro.config.mjs
├── tailwind.config.js
└── package.json
```

## Схема базы данных

```sql
-- Типы объектов (справочник)
CREATE TABLE types (
  id    INTEGER PRIMARY KEY AUTOINCREMENT,
  name  TEXT NOT NULL UNIQUE,
  sort_order INTEGER DEFAULT 0
);

-- Производители/бренды (справочник)
CREATE TABLE manufacturers (
  id    INTEGER PRIMARY KEY AUTOINCREMENT,
  name  TEXT NOT NULL UNIQUE,
  sort_order INTEGER DEFAULT 0
);

-- Кейсы/проекты (основная таблица)
CREATE TABLE cases (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  slug            TEXT NOT NULL UNIQUE,       -- URL-идентификатор
  title           TEXT NOT NULL,
  subtitle        TEXT,
  main_image      TEXT,                       -- путь к /uploads/...
  type_id         INTEGER → types,
  manufacturer_id INTEGER → manufacturers,   -- основной бренд
  tasks           TEXT,                       -- JSON-массив задач
  result_text     TEXT,
  review_text     TEXT,
  review_author   TEXT,
  created_at      DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Галерея кейса
CREATE TABLE case_images (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  case_id   INTEGER → cases (CASCADE DELETE),
  image_path TEXT NOT NULL
);

-- Кейс ↔ Производители (M:N)
CREATE TABLE case_manufacturers (
  case_id         INTEGER → cases (CASCADE DELETE),
  manufacturer_id INTEGER → manufacturers (CASCADE DELETE),
  PRIMARY KEY (case_id, manufacturer_id)
);

-- FAQ
CREATE TABLE faqs (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  question   TEXT NOT NULL,
  answer     TEXT NOT NULL,
  sort_order INTEGER DEFAULT 0
);

-- Шоурумы
CREATE TABLE stores (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  title      TEXT NOT NULL,
  map_url    TEXT,       -- iframe src для Яндекс/Google Maps
  address    TEXT,
  phone      TEXT,
  email      TEXT,
  work_time  TEXT,
  image_path TEXT
);

-- Глобальные настройки (key-value)
CREATE TABLE settings (
  key   TEXT PRIMARY KEY,
  value TEXT
);
-- Ключи: phone_1, phone_2, telegram, whatsapp, email
```

## Middleware

`src/middleware.js` перехватывает запросы `/uploads/*`:
- Читает файл из `public/uploads/`
- Определяет MIME-тип
- Отдаёт с `Cache-Control: public, max-age=31536000, immutable`
- 404 если не найден

## Подключение к БД (db.js)

```js
// Singleton — одно соединение на весь процесс
const db = new Database(join(process.cwd(), 'database.sqlite'));
// Auto-seed при пустой БД (types + manufacturers)
db.pragma('foreign_keys = ON');
export default db;
```

Используется напрямую в `.astro` файлах — нет ORM, чистый SQL.
