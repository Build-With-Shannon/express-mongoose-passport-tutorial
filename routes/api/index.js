import { Router } from 'express';
import userRoutes from './userRoutes.js';
import bookmarkRoutes from './bookmarkRoutes.js';

const router = Router();

// /api/users
router.use('/users', userRoutes);

// /api/bookmarks
router.use('/bookmarks', bookmarkRoutes);

export default router;
