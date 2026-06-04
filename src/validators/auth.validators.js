import { celebrate, Joi, Segments } from 'celebrate'

// POST /auth/register
export const registerValidator = celebrate({
  [Segments.BODY]: Joi.object().keys({
    username: Joi.string().min(3).max(30).required(),
    password: Joi.string().min(6).required(),
    name: Joi.string().min(2).required()
  })
})

// POST /auth/login
export const loginValidator = celebrate({
  [Segments.BODY]: Joi.object().keys({
    username: Joi.string().required(),
    password: Joi.string().required()
  })
})

// POST /auth/refresh
export const refreshValidator = celebrate({
  [Segments.BODY]: Joi.object().keys({
    refreshToken: Joi.string().optional()
  })
})
