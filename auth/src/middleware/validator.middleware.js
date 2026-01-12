const {body, validationResult} = require('express-validator');

const validationResultHandler = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    next();
}

const registerUserValidator = [
    body('username')
    .isString()
    .withMessage('Username must be a string')
    .isLength({min: 3})
    .withMessage('Username must be at least 3 characters long'),

    body('email')
    .isEmail()
    .withMessage('Invalid email address'),

    body('password')
    .isLength({min: 6})
    .withMessage('Password must be at least 6 characters long'),

    body('fullName.firstName')
    .isString()
    .withMessage('First name must be a string')
    .notEmpty()
    .withMessage('First name is required'),

    body('fullName.lastName')
    .isString()
    .withMessage('Last name must be a string')
    .notEmpty()
    .withMessage('Last name is required'),

    body('role')
    .isString()
    .withMessage('Role must be a string')
    .isIn(['user', 'seller'])
    .withMessage('Role must be either "user" or "seller"'),


    validationResultHandler
]
const loginUserValidator = [
  
  body('email')
  .optional()
  .isEmail()
  .withMessage('Invalid email address'),
  
  body('username')
  .optional()
  .isString()
  .withMessage('Username must be a string'),

  body('password')
  .notEmpty()
  .withMessage('Password is required'),
  (req,res,next)=>{
    if (!req.body.email && !req.body.username) {
        return res.status(400).json({ message: 'Either email or username is required' });
    }
    next();
  },

  validationResultHandler
]
const addUserValidator = [
  body('street')
  .isString()
  .withMessage('Street must be a string')
  .notEmpty()
  .withMessage('Street is required'),

  body('city')
  .isString()
  .withMessage('City must be a string')
  .notEmpty()
  .withMessage('City is required'),

  body('state')
  .isString()
  .withMessage('State must be a string')
  .notEmpty()
  .withMessage('State is required'),

  body('pinCode')
  .isString()
  .withMessage('Pin code must be a string')
  .notEmpty()
  .withMessage('Pin code is required'),

  body('country')
  .isString()
  .withMessage('Country must be a string')
  .notEmpty()
  .withMessage('Country is required'),

  body('isDefault')
  .isBoolean()
  .withMessage('isDefault must be a boolean'),

  validationResultHandler
]

module.exports = {
    registerUserValidator,
     loginUserValidator,
     addUserValidator
};