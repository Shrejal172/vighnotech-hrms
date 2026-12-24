const crypto = require('crypto');
const User = require('../models/User');

const SETUP_TOKEN_TTL_MS = 48 * 60 * 60 * 1000; // 48 hours

function generateSetupToken() {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const expiresAt = new Date(Date.now() + SETUP_TOKEN_TTL_MS);
  return { rawToken, tokenHash, expiresAt };
}

function hashSetupToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

function buildSetupUrl(rawToken) {
  const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');
  return `${clientUrl}/setup-account?token=${encodeURIComponent(rawToken)}`;
}

/**
 * Finds an existing User by email or provisions a new pending-setup User account
 * with a cryptographically random password and a single-use account setup link.
 * Never uses a shared hardcoded password.
 */
async function findOrProvisionUser({ fullName, email, role = 'employee' }) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const allowedRole = ['employee', 'hr', 'admin'].includes(role) ? role : 'employee';

  let user = await User.findOne({ email: normalizedEmail });
  if (user) {
    return {
      user,
      isNewlyCreated: false,
      setupUrl: null,
      setupTokenExpires: null
    };
  }

  const randomPassword = crypto.randomBytes(32).toString('base64url');
  const { rawToken, tokenHash, expiresAt } = generateSetupToken();

  user = await User.create({
    fullName: String(fullName).trim(),
    email: normalizedEmail,
    password: randomPassword,
    role: allowedRole,
    accountStatus: 'pending_setup',
    setupTokenHash: tokenHash,
    setupTokenExpires: expiresAt
  });

  return {
    user,
    isNewlyCreated: true,
    setupUrl: buildSetupUrl(rawToken),
    setupTokenExpires: expiresAt
  };
}

/**
 * Issues a fresh setup link for an existing user account.
 */
async function reissueSetupLink(user) {
  const { rawToken, tokenHash, expiresAt } = generateSetupToken();
  user.accountStatus = 'pending_setup';
  user.setupTokenHash = tokenHash;
  user.setupTokenExpires = expiresAt;
  await user.save({ validateBeforeSave: false });
  return {
    setupUrl: buildSetupUrl(rawToken),
    setupTokenExpires: expiresAt
  };
}

module.exports = {
  generateSetupToken,
  hashSetupToken,
  buildSetupUrl,
  findOrProvisionUser,
  reissueSetupLink
};
