export default function errorHandler(err, req, res, next) {
  console.error(err);

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Request body is not valid JSON' });
  }

  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((fieldError) => fieldError.message);
    return res.status(400).json({ message: 'Validation failed', errors });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid id' });
  }

  // 11000 is MongoDB's duplicate key error (username or email already taken)
  if (err.code === 11000) {
    return res.status(400).json({ message: 'Username or email already in use' });
  }

  res.status(500).json({ message: 'Something went wrong, please try again later' });
}
