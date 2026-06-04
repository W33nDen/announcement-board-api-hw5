import jwt from 'jsonwebtoken'
import createError from 'http-errors'

export const authenticate = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw createError(401, 'Invalid or expired token')
    }

    const token = authHeader.split(' ')[1]
    const decoded = jwt.verify(token, process.env.JWT_SECRET)

    // Assign decoded user info (like id, username) to req.user
    req.user = decoded
    next()
  } catch (err) {
    next(createError(401, 'Invalid or expired token'))
  }
}
