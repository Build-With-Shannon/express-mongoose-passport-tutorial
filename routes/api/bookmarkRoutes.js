import { Router } from 'express';
import Bookmark from '../../models/Bookmark.js';
import { authMiddleware } from '../../utils/auth.js';

const router = Router();

// Every bookmark route needs a logged-in user. router.use() runs authMiddleware
// before every route below, so each handler can rely on req.user being set
// (it holds the { _id, username, email } stored in the token). If the token is
// missing or invalid, authMiddleware sends 401 and none of the handlers run.
router.use(authMiddleware);

// Finds the bookmark named in the URL and checks that the logged-in user owns it.
// Used by the get one, update and delete routes, so the ownership rule is
// written once. Returns the bookmark, or null after sending the error response.
//
// The order matters:
//   1. Look the bookmark up by id. If it does not exist, respond 404.
//   2. Compare its owner to the logged-in user. If they differ, respond 403.
// So 404 means "no such bookmark" and 403 means "it exists but is not yours".
async function findOwnedBookmark(req, res) {
  const bookmark = await Bookmark.findById(req.params.id);

  if (!bookmark) {
    res.status(404).json({ message: 'Bookmark not found' });
    return null;
  }

  // bookmark.user is an ObjectId and req.user._id is a string (signToken
  // converts it), so the ObjectId is converted with toString() before comparing.
  // Comparing an ObjectId to a string with !== would always be unequal.
  if (bookmark.user.toString() !== req.user._id) {
    res.status(403).json({ message: 'You do not have permission to access this bookmark' });
    return null;
  }

  return bookmark;
}

// GET /api/bookmarks
// Returns only the logged-in user's bookmarks
router.get('/', async (req, res) => {
  // The filter { user: req.user._id } is the whole ownership rule for lists:
  // MongoDB only returns documents whose user field matches the logged-in user.
  const bookmarks = await Bookmark.find({ user: req.user._id });
  res.json(bookmarks);
});

// GET /api/bookmarks/:id
router.get('/:id', async (req, res) => {
  const bookmark = await findOwnedBookmark(req, res);

  // null means the helper already sent a 404 or 403, so stop here
  if (!bookmark) {
    return;
  }

  res.json(bookmark);
});

// POST /api/bookmarks
// Body: { title, url, description }
router.post('/', async (req, res) => {
  const { title, url, description } = req.body ?? {};

  // The owner comes from the token, never from the request body. Any `user`
  // value a client sends in the body is ignored because it is not picked above.
  // Mongoose validates the fields when it saves. If they are invalid it throws
  // a ValidationError, which Express 5 passes to utils/errorHandler.js.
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

  // Only these three fields can be changed. `user` is not in the list, so a
  // bookmark can never be handed to a different owner. Fields that were not
  // sent are undefined and are left as they are.
  if (title !== undefined) bookmark.title = title;
  if (url !== undefined) bookmark.url = url;
  if (description !== undefined) bookmark.description = description;

  // save() runs the schema validation again on the changed fields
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
