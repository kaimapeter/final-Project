const mongoose = require('mongoose');
const argon2 = require('argon2');
const crypto = require('crypto');

const ROLES = ['admin', 'coordinator', 'lecturer'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'lecturer' },
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
    isActive: { type: Boolean, default: true },

    // account lockout
    failedLoginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date },

    // password reset
    resetTokenHash: { type: String, select: false },
    resetTokenExpires: { type: Date, select: false },

    // MFA (optional, admins)
    mfaEnabled: { type: Boolean, default: false },
    mfaSecret: { type: String, select: false },
  },
  { timestamps: true }
);

// virtual lock status
userSchema.virtual('isLocked').get(function () {
  return !!(this.lockUntil && this.lockUntil > Date.now());
});

userSchema.methods.setPassword = async function (plain) {
  this.passwordHash = await argon2.hash(plain, { type: argon2.argon2id });
};

userSchema.methods.verifyPassword = function (plain) {
  return argon2.verify(this.passwordHash, plain);
};

// returns the raw token (emailed); stores only the hash
userSchema.methods.createResetToken = function () {
  const raw = crypto.randomBytes(32).toString('hex');
  this.resetTokenHash = crypto.createHash('sha256').update(raw).digest('hex');
  this.resetTokenExpires = Date.now() + 30 * 60 * 1000; // 30 min
  return raw;
};

userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.passwordHash;
    delete ret.mfaSecret;
    delete ret.resetTokenHash;
    delete ret.resetTokenExpires;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);
module.exports.ROLES = ROLES;
