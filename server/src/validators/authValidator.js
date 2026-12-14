import { body } from 'express-validator';

export const loginValidator = [
  body('identifier')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Username or email must be a string.')
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Username or email must be between 2 and 120 characters.'),
  body('username')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Username must be a string.')
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Username must be between 2 and 120 characters.'),
  body('email')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Email must be a string.')
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email address.'),
  body().custom((value) => {
    const loginId = value?.identifier || value?.username || value?.email;
    if (typeof loginId !== 'string' || !loginId.trim()) {
      throw new Error('Username or email is required.');
    }
    return true;
  }),
  body('password')
    .isString()
    .withMessage('Password must be a string.')
    .notEmpty()
    .withMessage('Password is required.')
    .isLength({ max: 128 })
    .withMessage('Password exceeds maximum allowed length.'),
];
