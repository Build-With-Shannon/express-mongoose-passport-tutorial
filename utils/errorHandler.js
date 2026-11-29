export default function errorHandler(err, req, res, next) {
  console.error(err);

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Request body is not valid JSON' });
  }

  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((fieldError) => fieldError.message);
    return res.status(400).json({ message: 'Validation failed', errors });
  }

  // A CastError means Mongoose could not convert a value to the type the schema
  // expects. In the bookmark routes this happens when :id in the URL is not a
  // valid MongoDB id, for example GET /api/bookmarks/abc. Mongoose throws the
  // error inside Bookmark.findById(), the async route handler rejects, Express 5
  // passes the error to this handler, and the client gets a 400 instead of a
  // 500, because a badly formed id is the client's mistake, not the server's.
  // Without this check, it would fall through to the generic 500 below.
  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid id' });
  }

  // 11000 is MongoDB's duplicate key error (username or email already taken)
  if (err.code === 11000) {
    return res.status(400).json({ message: 'Username or email already in use' });
  }

  res.status(500).json({ message: 'Something went wrong, please try again later' });
}
