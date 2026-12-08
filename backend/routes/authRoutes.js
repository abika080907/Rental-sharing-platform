const express = require('express');
const rateLimit = require('express-rate-limit');
const { register, login, requestPasswordReset, resetPassword, me, updateProfile } = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const router = express.Router();
function createPasswordResetLimiter() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    handler(req, res) {
      res.status(429).json({ message: 'Too many password reset attempts. Please try again in 15 minutes.' });
    }
  });
}

const forgotPasswordLimiter = createPasswordResetLimiter();
const resetPasswordLimiter = createPasswordResetLimiter();

router.post('/register', register);
router.post('/login', login);
router.post('/forgot-password', forgotPasswordLimiter, requestPasswordReset);
router.post('/reset-password', resetPasswordLimiter, resetPassword);
router.get('/me', authenticate, me);
router.patch('/me', authenticate, updateProfile);

module.exports = router;
