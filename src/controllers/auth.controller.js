import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { randomUUID } from 'crypto'
import prisma from '../../prisma/client.js'
import logger from '../logger.js'

// POST /auth/register
export const register = async (req, res) => {
  const { username, password, name } = req.body

  // Check if username already exists
  const existingUser = await prisma.user.findUnique({
    where: { username }
  })

  if (existingUser) {
    return res.status(409).json({
      error: 'User with this username already exists',
      message: 'User with this username already exists'
    })
  }

  // Hash password
  const passwordHash = await bcrypt.hash(password, 10)

  // Create user
  const user = await prisma.user.create({
    data: {
      username,
      password: passwordHash,
      name
    }
  })

  logger.info({ userId: user.id, username: user.username }, 'New user registered')

  // Generate tokens
  const accessToken = jwt.sign(
    { id: user.id, username: user.username },
    process.env.JWT_SECRET,
    { expiresIn: '15m' }
  )
  const refreshToken = jwt.sign(
    { id: user.id, username: user.username, jti: randomUUID() },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: '7d' }
  )

  // Save refresh token
  await prisma.refreshToken.create({
    data: {
      token: refreshToken,
      userId: user.id
    }
  })

  // Set HttpOnly cookie for refresh token
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  })

  // Return response
  res.status(201).json({
    user: {
      id: user.id,
      username: user.username,
      name: user.name
    },
    accessToken,
    refreshToken
  })
}

// POST /auth/login
export const login = async (req, res) => {
  const { username, password } = req.body

  // Find user
  const user = await prisma.user.findUnique({
    where: { username }
  })

  if (!user) {
    return res.status(401).json({
      error: 'Invalid credentials',
      message: 'Invalid credentials'
    })
  }

  // Compare passwords
  const isPasswordValid = await bcrypt.compare(password, user.password)
  if (!isPasswordValid) {
    return res.status(401).json({
      error: 'Invalid credentials',
      message: 'Invalid credentials'
    })
  }

  logger.info({ userId: user.id, username: user.username }, 'User logged in')

  // Generate tokens
  const accessToken = jwt.sign(
    { id: user.id, username: user.username },
    process.env.JWT_SECRET,
    { expiresIn: '15m' }
  )
  const refreshToken = jwt.sign(
    { id: user.id, username: user.username, jti: randomUUID() },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: '7d' }
  )

  // Replace refresh tokens (delete old user tokens and add new one)
  await prisma.refreshToken.deleteMany({
    where: { userId: user.id }
  })
  await prisma.refreshToken.create({
    data: {
      token: refreshToken,
      userId: user.id
    }
  })

  // Set HttpOnly cookie for refresh token
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  })

  res.json({
    user: {
      id: user.id,
      username: user.username,
      name: user.name
    },
    accessToken,
    refreshToken
  })
}

// POST /auth/refresh
export const refresh = async (req, res) => {
  const oldRefreshToken = req.cookies?.refreshToken || req.body?.refreshToken

  if (!oldRefreshToken) {
    return res.status(401).json({
      error: 'Invalid credentials',
      message: 'Invalid credentials'
    })
  }

  try {
    // Verify signature
    const decoded = jwt.verify(oldRefreshToken, process.env.JWT_REFRESH_SECRET)

    // Check if token exists in DB
    const dbToken = await prisma.refreshToken.findUnique({
      where: { token: oldRefreshToken }
    })

    if (!dbToken) {
      return res.status(401).json({
        error: 'Invalid credentials',
        message: 'Invalid credentials'
      })
    }

    // Generate new pair
    const accessToken = jwt.sign(
      { id: decoded.id, username: decoded.username },
      process.env.JWT_SECRET,
      { expiresIn: '15m' }
    )
    const newRefreshToken = jwt.sign(
      { id: decoded.id, username: decoded.username, jti: randomUUID() },
      process.env.JWT_REFRESH_SECRET,
      { expiresIn: '7d' }
    )

    // Token rotation: delete old and create new
    await prisma.refreshToken.delete({
      where: { token: oldRefreshToken }
    })
    await prisma.refreshToken.create({
      data: {
        token: newRefreshToken,
        userId: decoded.id
      }
    })

    // Set HttpOnly cookie for new refresh token
    res.cookie('refreshToken', newRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000
    })

    res.json({
      accessToken,
      refreshToken: newRefreshToken
    })
  } catch (err) {
    return res.status(401).json({
      error: 'Invalid credentials',
      message: 'Invalid credentials'
    })
  }
}

// POST /auth/logout
export const logout = async (req, res) => {
  const userId = req.user.id

  // Delete all refresh tokens of the user from database
  await prisma.refreshToken.deleteMany({
    where: { userId }
  })

  // Clear cookie
  res.clearCookie('refreshToken')

  res.json({
    message: 'Logged out successfully'
  })
}

// GET /auth/me
export const getProfile = async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: {
      id: true,
      username: true,
      name: true,
      createdAt: true
    }
  })

  if (!user) {
    return res.status(404).json({
      error: 'User not found'
    })
  }

  res.json(user)
}
