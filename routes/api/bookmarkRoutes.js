import { Router } from 'express';
import Bookmark from '../../models/Bookmark.js';
import { authMiddleware } from '../../utils/auth.js';

const router = Router();

router.use(authMiddleware);

async function findOwnedBookmark(req, res) {
  const bookmark = await Bookmark.findById(req.params.id);

  if (!bookmark) {
    res.status(404).json({ message: 'Bookmark not found' });
    return null;
  }

  if (bookmark.user.toString() !== req.user._id) {
    res.status(403).json({ message: 'You do not have permission to access this bookmark' });
    return null;
  }

  return bookmark;
}

// GET /api/bookmarks
// Returns only the logged-in user's bookmarks
router.get('/', async (req, res) => {
  const bookmarks = await Bookmark.find({ user: req.user._id });
  res.json(bookmarks);
});

// GET /api/bookmarks/:id
router.get('/:id', async (req, res) => {
  const bookmark = await findOwnedBookmark(req, res);

  if (!bookmark) {
    return;
  }

  res.json(bookmark);
});

// POST /api/bookmarks
// Body: { title, url, description }
router.post('/', async (req, res) => {
  const { title, url, description } = req.body ?? {};

  const bookmark = await Bookmark.create({
    title,
    url,
    description,
    user: req.user._id,
  });

  res.status(201).json(bookmark);
});

// PUT /api/bookmarks/:id
// Body: { title, url, description } (send only the fields to change)
router.put('/:id', async (req, res) => {
  const bookmark = await findOwnedBookmark(req, res);

  if (!bookmark) {
    return;
  }

  const { title, url, description } = req.body ?? {};

  if (title !== undefined) bookmark.title = title;
  if (url !== undefined) bookmark.url = url;
  if (description !== undefined) bookmark.description = description;

  await bookmark.save();

  res.json(bookmark);
});

// DELETE /api/bookmarks/:id
router.delete('/:id', async (req, res) => {
  const bookmark = await findOwnedBookmark(req, res);

  if (!bookmark) {
    return;
  }

  await bookmark.deleteOne();

  res.json({ message: 'Bookmark deleted' });
});

export default router;
