import { Router } from 'express';
import bcrypt from 'bcrypt';
import passport from 'passport';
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

  // A user who signed up with GitHub has no password saved, so user.password is
  // undefined. Without this check, bcrypt.compare() would throw and the client
  // would get a 500. The message is the same as for a wrong password, so the
  // response does not reveal which emails belong to GitHub accounts.
  if (!user || !user.password) {
    return res.status(401).json({ message: 'Incorrect email or password' });
  }

  const isCorrectPassword = await bcrypt.compare(password, user.password);

  if (!isCorrectPassword) {
    return res.status(401).json({ message: 'Incorrect email or password' });
  }

  const token = signToken(user);

  res.json({ message: 'Login successful', token, user });
});

// GET /api/users/auth/github
// Open this in a browser. It redirects to GitHub's login page.
// The 'user:email' scope asks GitHub for the user's email addresses, which the
// verify callback in config/passport.js needs. session: false because the
// API uses JWTs instead of sessions.
router.get(
  '/auth/github',
  passport.authenticate('github', { scope: ['user:email'], session: false })
);

// GET /api/users/auth/github/callback
// GitHub sends the browser back here after the person approves the app.
//
// passport.authenticate() is wrapped in our own function so that we can use
// its custom callback. Without one, Passport would redirect on failure
// (failureRedirect) and set up a session on success. This API has no front end
// to redirect to, so it answers with JSON instead.
//
// Order of events:
//   1. Passport swaps GitHub's code for the profile and runs the verify
//      callback in config/passport.js.
//   2. Passport then calls the function below with what done() received.
//   3. err is set: pass it to the error handler (500).
//   4. user is false: the login was refused, respond 401.
//   5. user is set: sign a JWT with signToken, the same as local login, and
//      return it. Every protected route accepts this token as usual.
//
// The extra (req, res, next) at the end is needed because authenticate()
// returns a middleware function, and we have to call it ourselves.
router.get('/auth/github/callback', (req, res, next) => {
  passport.authenticate('github', { session: false }, (err, user, info) => {
    if (err) {
      return next(err);
    }

    if (!user) {
      return res.status(401).json({ message: info?.message || 'GitHub login failed' });
    }

    const token = signToken(user);

    res.json({ token, user });
  })(req, res, next);
});

export default router;
