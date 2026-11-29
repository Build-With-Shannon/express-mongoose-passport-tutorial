import { Schema, model } from 'mongoose';
import validator from 'validator';

// A bookmark is a saved link that belongs to exactly one user.
//
// The `user` field is what connects the two models. It stores the _id of a
// document in the users collection, not the whole user. MongoDB keeps only that
// id, and `ref: 'User'` tells Mongoose which model the id points to, so the
// owner can be loaded later with .populate('user') if it is ever needed.
//
// Order of events when a bookmark is created (the route is added in the next step):
//   1. authMiddleware verifies the token and sets req.user.
//   2. The route sets `user` from req.user._id, never from the request body, so
//      a client cannot create a bookmark that belongs to someone else.
//   3. Mongoose validates every field below, then saves the document.
const bookmarkSchema = new Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [100, 'Title must be 100 characters or fewer'],
    },
    url: {
      type: String,
      required: [true, 'URL is required'],
      trim: true,
      // require_protocol rejects values like "example.com" and only allows
      // links that start with http:// or https://. The protocols list also
      // blocks schemes such as javascript: that could be dangerous if a
      // front end ever turned the saved value into a clickable link.
      validate: {
        validator: (value) =>
          validator.isURL(value, {
            protocols: ['http', 'https'],
            require_protocol: true,
          }),
        message: 'Must use a valid http or https URL',
      },
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description must be 500 characters or fewer'],
    },
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {//automatically creates createdAt and updatedAt timestamps.
    timestamps: true,
  }
);

const Bookmark = model('Bookmark', bookmarkSchema);

export default Bookmark;
