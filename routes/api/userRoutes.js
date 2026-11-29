import { Router } from 'express';
import bcrypt from 'bcrypt';
import User from '../../models/User.js';
import { signToken, authMiddleware } from '../../utils/auth.js';
import { loginLimiter } from '../../utils/rateLimiter.js';

const router = Router();

// GET /api/users
// Returns every user
router.get('/', authMiddleware, async (req, res) => {
  const users = await User.find();
  res.json(users);
});

// POST /api/users/register
// Body: { username, email, password }
router.post('/register', async (req, res) => {
  const { username, email, password } = req.body;

  const user = await User.create({ username, email, password });

  const token = signToken(user);

  res.status(201).json({ token, user });
});

// POST /api/users/login
// Body: { email, password }
router.post('/login', loginLimiter, async (req, res) => {
  const { email, password } = req.body;

  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  const user = await User.findOne({ email }).select('+password');

  if (!user) {
    return res.status(401).json({ message: 'Incorrect email or password' });
  }

  const isCorrectPassword = await bcrypt.compare(password, user.password);

  if (!isCorrectPassword) {
    return res.status(401).json({ message: 'Incorrect email or password' });
  }

  const token = signToken(user);

  res.json({ message: 'Login successful', token, user });
});

export default router;
