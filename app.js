import express from 'express'
import cookieParser from 'cookie-parser'
import helmet from 'helmet'
import cors from 'cors'
import { rateLimit } from 'express-rate-limit'
import pinoHttp from 'pino-http'
import swaggerUi from 'swagger-ui-express'
import swaggerJsdoc from 'swagger-jsdoc'
import { errors as celebrateErrors } from 'celebrate'
import { mkdirSync } from 'fs'
import logger from './src/logger.js'
import announcementsRouter from './src/routes/announcements.routes.js'
import authRouter from './src/routes/auth.routes.js'

const app = express()

// Ensure uploads directory exists
mkdirSync('uploads', { recursive: true })

// --- Security middleware ---

// Helmet — sets secure HTTP headers
app.use(helmet())

// CORS — allow only origins from ALLOWED_ORIGINS env variable
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim())
  : []

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (e.g. curl, Postman, server-to-server)
    if (!origin) return callback(null, true)
    if (allowedOrigins.includes(origin)) {
      return callback(null, true)
    }
    return callback(new Error('Not allowed by CORS'))
  },
  credentials: true
}))

// --- Logging middleware ---
app.use(pinoHttp({ logger }))

// --- Body parsing ---
app.use(express.json())
app.use(cookieParser())

// --- Swagger configuration ---
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Announcement Board API',
      version: '2.0.0',
      description: 'REST API з JWT автентифікацією, завантаженням фото та захистом',
    },
    servers: [
      {
        url: 'http://localhost:3000',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
  },
  apis: ['./src/routes/*.js'],
}

const swaggerSpec = swaggerJsdoc(swaggerOptions)
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec))

// --- Rate limiter for auth routes ---
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 requests per window per IP
  message: { error: 'Too many requests, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
})

// --- Routes ---
app.use('/auth', authLimiter, authRouter)
app.use('/announcements', announcementsRouter)

// --- Celebrate validation error handler ---
app.use(celebrateErrors())

// 404 Not Found handler - must be after all routes
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' })
})

// Error handling middleware
app.use((err, req, res, next) => {
  logger.error(err)

  // CORS errors
  if (err.message === 'Not allowed by CORS') {
    return res.status(403).json({ error: 'Not allowed by CORS' })
  }

  // Multer errors (file too large, wrong type, etc.)
  if (err.name === 'MulterError') {
    return res.status(400).json({ error: err.message })
  }
  if (err.message && err.message.includes('Only image files')) {
    return res.status(400).json({ error: err.message })
  }

  // JSON parsing errors (invalid JSON format)
  if (err.type === 'entity.parse.failed' && err.status === 400) {
    return res.status(400).json({
      statusCode: 400,
      error: 'Bad Request',
      message: 'Invalid JSON',
      validation: {
        body: {
          source: 'body',
          keys: [],
          message: 'Invalid JSON format in request body',
        },
      },
    })
  }

  // Handle http-errors (e.g. from auth middleware)
  if (err.status) {
    return res.status(err.status).json({
      error: err.message,
      message: err.message
    })
  }

  if (err.code === 'P2025') {
    return res.status(404).json({ error: 'Resource not found' })
  }

  if (err.code === 'P2002') {
    return res.status(409).json({ error: 'Unique constraint violation' })
  }

  if (err.code === 'P2003') {
    return res.status(400).json({ error: 'Foreign key constraint failed' })
  }

  res.status(500).json({ error: 'Internal server error' })
})

const PORT = process.env.PORT || 3000

app.listen(PORT, () => {
  logger.info(`Server is running on port ${PORT}`)
  logger.info(`API docs: http://localhost:${PORT}/api-docs`)
})
