const User = require('../models/User');
const { logAction, clientIp } = require('../services/audit');

// GET /api/users
async function listUsers(req, res, next) {
  try {
    const { role, active } = req.query;
    const filter = {};
    if (role) filter.role = role;
    if (active !== undefined) filter.isActive = active === 'true';
    const users = await User.find(filter).populate('department', 'name code').sort({ name: 1 });
    res.json({ users });
  } catch (err) { next(err); }
}

// GET /api/users/:id
async function getUser(req, res, next) {
  try {
    const user = await User.findById(req.params.id).populate('department', 'name code');
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ user });
  } catch (err) { next(err); }
}

// POST /api/users  (admin creates an account)
async function createUser(req, res, next) {
  try {
    const { name, email, password, role, department } = req.body;
    const exists = await User.findOne({ email });
    if (exists) return res.status(409).json({ error: 'Email already registered' });

    const user = new User({ name, email, role, department });
    await user.setPassword(password);
    await user.save();

    await logAction({ user: req.user._id, action: 'USER_CREATE', detail: email, ip: clientIp(req) });
    res.status(201).json({ user });
  } catch (err) { next(err); }
}

// PATCH /api/users/:id
async function updateUser(req, res, next) {
  try {
    const allowed = ['name', 'role', 'department', 'isActive'];
    const updates = {};
    allowed.forEach(k => { if (req.body[k] !== undefined) updates[k] = req.body[k]; });

    const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    if (!user) return res.status(404).json({ error: 'User not found' });

    await logAction({ user: req.user._id, action: 'USER_UPDATE', detail: user.email, ip: clientIp(req) });
    res.json({ user });
  } catch (err) { next(err); }
}

// DELETE /api/users/:id
async function deleteUser(req, res, next) {
  try {
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({ error: 'Cannot delete your own account' });
    }
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    await logAction({ user: req.user._id, action: 'USER_DELETE', detail: user.email, ip: clientIp(req) });
    res.json({ message: 'User deleted' });
  } catch (err) { next(err); }
}

// PATCH /api/users/:id/deactivate
async function deactivateUser(req, res, next) {
  try {
    const user = await User.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
    if (!user) return res.status(404).json({ error: 'User not found' });
    await logAction({ user: req.user._id, action: 'USER_DEACTIVATE', detail: user.email, ip: clientIp(req) });
    res.json({ user });
  } catch (err) { next(err); }
}

module.exports = { listUsers, getUser, createUser, updateUser, deleteUser, deactivateUser };
