# 📋 Announcement Board API — HW5

REST API для дошки оголошень з JWT-автентифікацією, захистом, логуванням та завантаженням фото.

Побудовано на **Node.js + Express + Prisma ORM + SQLite**.

---

## 📌 Зміст

- [Що нового в HW5](#що-нового-в-hw5)
- [Технологічний стек](#технологічний-стек)
- [Структура проекту](#структура-проекту)
- [Встановлення та запуск](#встановлення-та-запуск)
- [Змінні середовища](#змінні-середовища)
- [Безпека](#безпека)
  - [Helmet](#helmet)
  - [CORS](#cors)
  - [Rate Limiting](#rate-limiting)
- [Логування](#логування)
- [Завантаження фото](#завантаження-фото)
- [API Endpoints](#api-endpoints)
  - [Автентифікація](#автентифікація)
  - [Оголошення](#оголошення)
- [Swagger документація](#swagger-документація)
- [Тестування](#тестування)

---

## Що нового в HW5

У цій версії додано:

- 🛡️ **Helmet** — безпечні HTTP-заголовки
- 🌐 **CORS** — контроль дозволених origins через `ALLOWED_ORIGINS`
- ⏱️ **Rate Limiting** — обмеження 10 запитів за 15 хвилин на `/auth` маршрути
- 📝 **Pino логування** — структуроване логування HTTP-запитів та подій в контролерах
- 📸 **Завантаження фото** — через Multer → Cloudinary, з автоочищенням тимчасових файлів

---

## Технологічний стек

| Технологія | Опис |
|---|---|
| Node.js ≥ 18.x | Середовище виконання |
| Express 5 | Веб-фреймворк |
| Prisma | ORM для роботи з SQLite |
| helmet | Безпечні HTTP-заголовки |
| cors | CORS middleware |
| express-rate-limit | Rate limiting |
| pino + pino-http | Структуроване логування |
| multer | Завантаження файлів (multipart/form-data) |
| cloudinary | Хмарне сховище для зображень |
| jsonwebtoken + bcrypt | JWT автентифікація |
| celebrate + Joi | Валідація запитів |
| swagger-jsdoc + swagger-ui-express | API документація |

---

## Структура проекту

```
hw5/
├── prisma/
│   ├── schema.prisma          # Схема БД (User, RefreshToken, Announcement з imageUrl)
│   ├── client.js              # Singleton Prisma Client
│   └── migrations/
├── src/
│   ├── controllers/
│   │   ├── announcements.controller.js  # + Cloudinary upload, pino logging
│   │   └── auth.controller.js           # + pino logging
│   ├── routes/
│   │   ├── announcements.routes.js      # + multer middleware, multipart Swagger docs
│   │   └── auth.routes.js
│   ├── validators/
│   │   ├── announcements.validators.js
│   │   └── auth.validators.js
│   ├── middleware/
│   │   ├── auth.middleware.js           # JWT перевірка
│   │   └── upload.middleware.js         # Multer конфігурація
│   └── logger.js                        # Pino логер (singleton)
├── uploads/                             # Тимчасове сховище файлів (в .gitignore)
├── app.js                               # Helmet, CORS, rate limiter, pino-http
├── requests.http                        # HTTP-запити для тестування
├── .env.example
└── package.json
```

---

## Встановлення та запуск

### 1. Клонуйте репозиторій

```bash
git clone <repository-url>
cd hw5
```

### 2. Встановіть залежності

```bash
npm install
```

### 3. Налаштуйте змінні середовища

```bash
cp .env.example .env
```

Заповніть `.env` (див. розділ [Змінні середовища](#змінні-середовища)).

### 4. Застосуйте міграції

```bash
npm run prisma:migrate
```

### 5. Запустіть сервер

```bash
npm run dev    # розробка (авто-перезапуск)
npm start      # продакшн
```

Сервер: `http://localhost:3000` | Документація: `http://localhost:3000/api-docs`

---

## Змінні середовища

```env
# База даних
DATABASE_URL="file:./dev.db"

# JWT
JWT_SECRET=your_secret_key_here
JWT_REFRESH_SECRET=your_refresh_secret_key_here

# Cloudinary
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# CORS (через кому)
ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000
```

---

## Безпека

### Helmet

Helmet підключений як перший middleware в `app.js` і автоматично встановлює безпечні HTTP-заголовки:

- `Content-Security-Policy`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: SAMEORIGIN`
- `Strict-Transport-Security`
- та інші

### CORS

CORS дозволяє звернення лише з origins, зазначених у змінній `ALLOWED_ORIGINS`. При зверненні з недозволеного origin сервер повертає `403 Not allowed by CORS`.

```env
ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000
```

### Rate Limiting

Rate limiter застосовується **лише до `/auth` маршрутів**:

- **Ліміт:** 10 запитів з однієї IP за 15 хвилин
- **Відповідь при перевищенні:**

```json
// 429 Too Many Requests
{ "error": "Too many requests, please try again later" }
```

Інші маршрути (`/announcements`, `/api-docs`) не мають обмежень.

---

## Логування

Логування реалізовано через **pino** та **pino-http**:

- **`src/logger.js`** — ініціалізація логера (singleton, імпортується скрізь)
- **pino-http** middleware — автоматичне логування кожного HTTP-запиту
- **Контролери** — логування подій:
  - `auth.controller.js` — реєстрація нового користувача, вхід
  - `announcements.controller.js` — створення оголошення, завантаження фото

Приклад виводу:
```
[13:02:16.263] INFO: New user registered { userId: 1, username: "test_user1" }
[13:02:16.519] INFO: User logged in { userId: 1, username: "test_user1" }
[13:02:16.780] INFO: Announcement created { announcementId: 1, userId: 1 }
[13:02:17.120] INFO: Photo uploaded to Cloudinary { imageUrl: "https://res.cloudinary.com/..." }
```

---

## Завантаження фото

### Як працює

1. Клієнт надсилає запит `multipart/form-data` з полем `image`
2. **Multer** зберігає файл тимчасово у директорію `uploads/`
3. Контролер завантажує файл на **Cloudinary**
4. Cloudinary повертає `secure_url`
5. Тимчасовий файл видаляється з диску через `fs.unlink()`
6. URL зберігається в полі `imageUrl` в базі даних

### Обмеження

- Допустимі формати: `jpeg`, `png`, `gif`, `webp`
- Максимальний розмір: 5 MB
- Поле `imageUrl` **опціональне** — оголошення можна створити без фото

### Приклад відповіді з фото

```json
{
  "id": 1,
  "title": "Продам велосипед",
  "description": "Trek у відмінному стані",
  "price": 8500,
  "category": "sale",
  "contactInfo": "veloman@gmail.com",
  "imageUrl": "https://res.cloudinary.com/demo/image/upload/v1/announcements/abc123.jpg",
  "userId": 1,
  "createdAt": "2025-03-02T10:00:00.000Z",
  "updatedAt": "2025-03-02T10:00:00.000Z"
}
```

---

## API Endpoints

### Автентифікація

| Метод | Endpoint | Захист | Rate Limit | Опис |
|---|---|---|---|---|
| `POST` | `/auth/register` | — | ✅ 10/15хв | Реєстрація |
| `POST` | `/auth/login` | — | ✅ 10/15хв | Вхід |
| `POST` | `/auth/refresh` | — | ✅ 10/15хв | Оновлення токена |
| `POST` | `/auth/logout` | 🔒 JWT | ✅ 10/15хв | Вихід |
| `GET` | `/auth/me` | 🔒 JWT | ✅ 10/15хв | Профіль |

### Оголошення

| Метод | Endpoint | Захист | Формат | Опис |
|---|---|---|---|---|
| `GET` | `/announcements` | — | JSON | Список (пошук, сортування, пагінація) |
| `GET` | `/announcements/:id` | — | JSON | Деталі оголошення |
| `POST` | `/announcements` | 🔒 JWT | multipart/form-data | Створення (з фото) |
| `PATCH` | `/announcements/:id` | 🔒 owner | multipart/form-data | Оновлення (з фото) |
| `DELETE` | `/announcements/:id` | 🔒 owner | — | Видалення |

---

## Схема бази даних

```prisma
model Announcement {
  id          Int      @id @default(autoincrement())
  title       String
  description String
  price       Float
  category    String
  contactInfo String
  imageUrl    String?   // опціональне поле для URL фото з Cloudinary
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  userId      Int
  user        User     @relation(...)
}
```

---

## Swagger документація

Після запуску сервера: **`http://localhost:3000/api-docs`**

Маршрути `POST /announcements` та `PATCH /announcements/:id` задокументовані з `multipart/form-data` та полем `image` (binary).

---

## Тестування

Файл `requests.http` містить готові HTTP-запити для тестування:

- ✅ Реєстрація та вхід
- ✅ Створення оголошення без фото (JSON)
- ✅ Створення оголошення з фото (multipart/form-data)
- ✅ Оновлення оголошення з фото
- ✅ Ownership перевірка (403)
- ✅ 12 запитів до auth для демонстрації rate limiting → 429
- ✅ Публічний доступ до GET /announcements

---

## Доступні скрипти

| Команда | Опис |
|---|---|
| `npm start` | Запуск сервера |
| `npm run dev` | Розробка (авто-перезапуск) |
| `npm run prisma:migrate` | Міграція БД |
| `npm run prisma:generate` | Генерація Prisma Client |
