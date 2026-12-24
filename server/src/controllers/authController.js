const User = require('../models/User');
const jwt = require('jsonwebtoken');
const { hashSetupToken } = require('../utils/accountProvisioning');

// Generate JWT Token (defaults to 2h from JWT_EXPIRE env)
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '2h'
  });
};

// @desc    Register a new user (always defaults to 'employee' role — prevents privilege escalation)
// @route   POST /api/auth/register
// @access  Public
const register = async (req, res, next) => {
  try {
    const { fullName, email, password, confirmPassword } = req.body;

    if (!fullName || !email || !password || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all required fields'
      });
    }

    const trimmedName = String(fullName).trim();
    const normalizedEmail = String(email).trim().toLowerCase();

    if (trimmedName.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Full name must be at least 2 characters'
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters'
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Passwords do not match'
      });
    }

    const userExists = await User.findOne({ email: normalizedEmail });
    if (userExists) {
      return res.status(400).json({
        success: false,
        message: 'Email is already registered'
      });
    }

    // Explicitly enforce 'employee' role — ignore any role passed in request body
    const user = await User.create({
      fullName: trimmedName,
      email: normalizedEmail,
      password,
      role: 'employee',
      accountStatus: 'active'
    });

    const token = generateToken(user._id);

    res.status(201).json({
      success: true,
      message: 'Registration successful',
      token,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        accountStatus: user.accountStatus
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password'
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    if (user.accountStatus === 'pending_setup') {
      return res.status(403).json({
        success: false,
        message: 'Your account setup is incomplete. Please use the one-time setup link provided by HR/Admin.'
      });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    const token = generateToken(user._id);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        accountStatus: user.accountStatus
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Complete employee account setup using one-time setup token
// @route   POST /api/auth/setup-account
// @access  Public (token protected)
const setupAccount = async (req, res, next) => {
  try {
    const { token, password, confirmPassword } = req.body;

    if (!token || !password || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Token, password, and confirm password are required'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters'
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Passwords do not match'
      });
    }

    const tokenHash = hashSetupToken(token);
    const user = await User.findOne({
      setupTokenHash: tokenHash,
      setupTokenExpires: { $gt: new Date() }
    }).select('+setupTokenHash +setupTokenExpires +password');

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Setup link is invalid or has expired. Please ask HR/Admin for a new link.'
      });
    }

    user.password = password;
    user.accountStatus = 'active';
    user.setupTokenHash = undefined;
    user.setupTokenExpires = undefined;
    await user.save();

    const authToken = generateToken(user._id);

    res.status(200).json({
      success: true,
      message: 'Account setup completed successfully',
      token: authToken,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        accountStatus: user.accountStatus
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify whether a setup token is valid before showing password form
// @route   GET /api/auth/setup-account/verify
// @access  Public
const verifySetupToken = async (req, res, next) => {
  try {
    const { token } = req.query;
    if (!token) {
      return res.status(400).json({
        success: false,
        message: 'Setup token is missing'
      });
    }

    const tokenHash = hashSetupToken(token);
    const user = await User.findOne({
      setupTokenHash: tokenHash,
      setupTokenExpires: { $gt: new Date() }
    }).select('fullName email role');

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Setup link is invalid or has expired. Please ask HR/Admin for a new link.'
      });
    }

    res.status(200).json({
      success: true,
      user: {
        fullName: user.fullName,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get current logged in user
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.status(200).json({
      success: true,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        accountStatus: user.accountStatus,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  register,
  login,
  setupAccount,
  verifySetupToken,
  getMe
};
