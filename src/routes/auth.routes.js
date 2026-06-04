import { Router } from 'express'
import {
  register,
  login,
  refresh,
  logout,
  getProfile
} from '../controllers/auth.controller.js'
import {
  registerValidator,
  loginValidator,
  refreshValidator
} from '../validators/auth.validators.js'
import { authenticate } from '../middleware/auth.middleware.js'

const router = Router()

/**
 * @swagger
 * components:
 *   schemas:
 *     User:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *           description: Унікальний ідентифікатор користувача
 *         username:
 *           type: string
 *           description: Унікальний юзернейм користувача
 *         name:
 *           type: string
 *           description: Ім'я користувача
 *         createdAt:
 *           type: string
 *           format: date-time
 *           description: Дата реєстрації користувача
 *     AuthResponse:
 *       type: object
 *       properties:
 *         user:
 *           type: object
 *           properties:
 *             id:
 *               type: integer
 *             username:
 *               type: string
 *             name:
 *               type: string
 *         accessToken:
 *           type: string
 *           description: JWT токен доступу (діє 15 хвилин)
 *         refreshToken:
 *           type: string
 *           description: JWT токен оновлення (діє 7 днів)
 *     TokenResponse:
 *       type: object
 *       properties:
 *         accessToken:
 *           type: string
 *           description: Новий JWT токен доступу
 *         refreshToken:
 *           type: string
 *           description: Новий JWT токен оновлення
 *     ErrorResponse:
 *       type: object
 *       properties:
 *         error:
 *           type: string
 *         message:
 *           type: string
 */

/**
 * @swagger
 * /auth/register:
 *   post:
 *     summary: Реєстрація нового користувача
 *     description: Хешує пароль користувача через bcrypt та повертає пару access і refresh токенів. Також записує refresh token у базу та встановлює HttpOnly cookie.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - username
 *               - password
 *               - name
 *             properties:
 *               username:
 *                 type: string
 *                 minLength: 3
 *                 maxLength: 30
 *                 example: "ivan_petrenko"
 *               password:
 *                 type: string
 *                 minLength: 6
 *                 example: "secret123"
 *               name:
 *                 type: string
 *                 minLength: 2
 *                 example: "Іван"
 *     responses:
 *       201:
 *         description: Користувача успішно створено
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       400:
 *         description: Помилка валідації вхідних даних
 *       409:
 *         description: Користувач з таким username вже існує
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/register', registerValidator, register)

/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: Вхід користувача
 *     description: Перевіряє юзернейм та пароль і повертає пару токенів. Старий refresh token користувача замінюється на новий.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - username
 *               - password
 *             properties:
 *               username:
 *                 type: string
 *                 example: "ivan_petrenko"
 *               password:
 *                 type: string
 *                 example: "secret123"
 *     responses:
 *       200:
 *         description: Успішний вхід
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       400:
 *         description: Помилка валідації вхідних даних
 *       401:
 *         description: Невірний юзернейм або пароль
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/login', loginValidator, login)

/**
 * @swagger
 * /auth/refresh:
 *   post:
 *     summary: Оновлення access токена
 *     description: Приймає refresh token з HttpOnly cookie або з тіла запиту, перевіряє його в базі даних і проводить ротацію (видаляє старий, створює новий). Повертає нову пару токенів.
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               refreshToken:
 *                 type: string
 *                 description: Опціональний refresh token (якщо не передано в cookie)
 *     responses:
 *       200:
 *         description: Токени успішно оновлено
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TokenResponse'
 *       401:
 *         description: Невалідний, прострочений або відсутній refresh token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/refresh', refreshValidator, refresh)

/**
 * @swagger
 * /auth/logout:
 *   post:
 *     summary: Вихід користувача
 *     description: Інвалідує refresh token користувача в базі даних та очищує HttpOnly cookie. Захищений маршрут.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Успішний вихід
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: "Logged out successfully"
 *       401:
 *         description: Відсутній або невалідний access token
 */
router.post('/logout', authenticate, logout)

/**
 * @swagger
 * /auth/me:
 *   get:
 *     summary: Отримання профілю поточного користувача
 *     description: Повертає дані автентифікованого користувача без пароля. Захищений маршрут.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Дані профілю отримано успішно
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 *       401:
 *         description: Відсутній або невалідний access token
 */
router.get('/me', authenticate, getProfile)

export default router
