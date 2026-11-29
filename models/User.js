import { Schema, model } from 'mongoose';
import bcrypt from 'bcrypt';
import validator from 'validator';

const SALT_ROUNDS = 10;

const userSchema = new Schema(
  {
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      validate: {
        validator: (value) => validator.isEmail(value),
        message: 'Must use a valid email address',
      },
    },
    // The GitHub account id. It is only set for users who have logged in with
    // GitHub. unique stops two users sharing one GitHub account. sparse makes
    // the unique index ignore users that have no githubId. Without sparse, every
    // local user would count as githubId: null, and the second one would fail.
    githubId: {
      type: String,
      unique: true,
      sparse: true,
    },
    password: {
      type: String,
      // required can be a function. It runs when the user is validated, and
      // `this` is the user. A password is only required when there is no
      // githubId, because a GitHub-only user never chooses one. The length rules
      // below still apply whenever a password is given.
      required: function () {
        return !this.githubId;
      },
      minlength: [8, 'Password must be at least 8 characters long'],
      maxlength: [72, 'Password must be 72 characters or fewer'],
      select: false,
    },
  },
  {//automatically creates createdAt and updatedAt timestamps.
    timestamps: true,
  }
);

userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.password;
    return ret;
  },
});

userSchema.pre('save', async function () {
  if (!this.isModified('password')) {
    return;
  }

  this.password = await bcrypt.hash(this.password, SALT_ROUNDS);
});

const User = model('User', userSchema);

export default User;
