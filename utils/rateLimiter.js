import { rateLimit } from 'express-rate-limit';

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  message: { message: 'Too many failed login attempts, please try again in 15 minutes' },
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});
