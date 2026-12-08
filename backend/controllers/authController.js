const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { isSmtpConfigured, sendPasswordResetEmail } = require('../config/email');

const PASSWORD_RESET_MESSAGE = 'If an account exists for that email, password reset instructions will be sent shortly.';

function createToken(user) {
  return jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
}

async function register(req, res, next) {
  try {
    const { fullName, email, phone, password } = req.body;
    if (!fullName || !email || !phone || !password) {
      return res.status(400).json({ message: 'Please complete every required field.' });
    }
    if (String(password).length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters.' });
    }

    const user = await User.create({
      fullName,
      email: String(email).toLowerCase().trim(),
      phone,
      password
    });
    res.status(201).json({ token: createToken(user), user: user.toSafeObject() });
  } catch (error) {
    next(error);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required.' });

    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password');
    if (!user || !user.isActive || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Email or password is incorrect.' });
    }
    res.json({ token: createToken(user), user: user.toSafeObject() });
  } catch (error) {
    next(error);
  }
}

async function requestPasswordReset(req, res, next) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: 'Enter a valid email address.' });
    }
    if (!isSmtpConfigured()) {
      return res.status(503).json({ message: 'Password reset email is not configured. Please contact support.' });
    }

    const user = await User.findOne({ email, isActive: true }).select('+passwordResetToken +passwordResetExpires');
    if (user) {
      const token = crypto.randomBytes(32).toString('hex');
      user.passwordResetToken = crypto.createHash('sha256').update(token).digest('hex');
      user.passwordResetExpires = new Date(Date.now() + 15 * 60 * 1000);
      await user.save();

      const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
      const resetUrl = new URL('/reset-password.html', frontendUrl);
      resetUrl.searchParams.set('token', token);
      try {
        await sendPasswordResetEmail(user, resetUrl.toString());
      } catch (error) {
        user.passwordResetToken = undefined;
        user.passwordResetExpires = undefined;
        await user.save();
        console.error('Password reset email could not be delivered:', error.message);
      }
    }

    res.status(200).json({ message: PASSWORD_RESET_MESSAGE });
  } catch (error) {
    next(error);
  }
}

async function resetPassword(req, res, next) {
  try {
    const { token, newPassword, confirmPassword } = req.body;
    if (!token || !/^[a-f\d]{64}$/i.test(token)) {
      return res.status(400).json({ message: 'This password reset link is invalid or has expired.' });
    }
    if (!newPassword || !confirmPassword) {
      return res.status(400).json({ message: 'Enter and confirm your new password.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ message: 'Your passwords do not match.' });
    }
    if (String(newPassword).length < 8) {
      return res.status(400).json({ message: 'Your password must be at least 8 characters.' });
    }

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: new Date() },
      isActive: true
    }).select('+password +passwordResetToken +passwordResetExpires');
    if (!user) {
      return res.status(400).json({ message: 'This password reset link is invalid or has expired.' });
    }

    user.password = newPassword;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save();
    res.json({ message: 'Your password has been reset. You can now log in with your new password.' });
  } catch (error) {
    next(error);
  }
}

async function me(req, res) {
  res.json({ user: req.user.toSafeObject() });
}

async function updateProfile(req, res, next) {
  try {
    const { fullName, email, phone, currentPassword, newPassword } = req.body;
    if (email && String(email).toLowerCase().trim() !== req.user.email) {
      const existing = await User.exists({ email: String(email).toLowerCase().trim(), _id: { $ne: req.user.id } });
      if (existing) return res.status(409).json({ message: 'That email is already in use.' });
      req.user.email = String(email).toLowerCase().trim();
    }
    if (fullName !== undefined) req.user.fullName = fullName;
    if (phone !== undefined) req.user.phone = phone;

    if (newPassword) {
      if (!currentPassword || !(await req.user.comparePassword(currentPassword))) {
        return res.status(400).json({ message: 'Your current password is incorrect.' });
      }
      if (String(newPassword).length < 8) {
        return res.status(400).json({ message: 'New password must be at least 8 characters.' });
      }
      req.user.password = newPassword;
      req.user.passwordResetToken = undefined;
      req.user.passwordResetExpires = undefined;
    }

    await req.user.save();
    res.json({ user: req.user.toSafeObject() });
  } catch (error) {
    next(error);
  }
}

module.exports = { register, login, requestPasswordReset, resetPassword, me, updateProfile };
