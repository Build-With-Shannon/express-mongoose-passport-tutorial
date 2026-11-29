import { Schema, model } from 'mongoose';
import validator from 'validator';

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
