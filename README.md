# Express Mongoose Users and Bookmarks Tutorial

A REST API built with Express and Mongoose that connects two models: users and bookmarks. Each bookmark belongs to the user who created it, and a user can only see, change or delete their own bookmarks.

This is the second of three tutorials. Each one teaches one concept and starts from the finished code of the one before:

| # | Tutorial | Concept |
| - | -------- | ------- |
| 1 | [express-mongoose-users-tutorial](https://github.com/Build-With-Shannon/express-mongoose-users-tutorial) | Local authentication: hashed passwords, JWTs, protected routes, input validation, error handling and rate limiting |
| 2 | **express-mongoose-users-bookmarks-tutorial** (this one) | Connecting two models: a `Bookmark` owned by a `User`, with owner-only access |
| 3 | express-mongoose-passport-tutorial (not started) | Logging in with GitHub using Passport |

## Where the current code comes from

The code on `main` is a copy of the finished `main` branch of [express-mongoose-users-tutorial](https://github.com/Build-With-Shannon/express-mongoose-users-tutorial). Only the package name was changed. The bookmark code is added on top of it on the `bookmarks` branch.

That tutorial started as a simple users API with 12 security flaws and fixed them on separate branches. This project starts with every fix in place:

| Branch in the users tutorial | What it added                                                        |
| ---------------------------- | -------------------------------------------------------------------- |
| `hashed-passwords`           | Passwords hashed with bcrypt, checked with `bcrypt.compare()`, and hidden from queries and responses by default |
| `jwt-auth`                   | A JSON Web Token (JWT) returned on register and login, and `authMiddleware` to protect routes with it |
| `input-validation`           | Only allowed fields read from the request body, login input checked, stronger password rules, a stricter email check, and `sanitizeFilter` against NoSQL injection |
| `error-handling`             | One error handler that logs errors and sends safe messages, and 401 for a failed login |
| `rate-limiting`              | A limit of 5 failed logins per IP address every 15 minutes           |

The users tutorial's README explains each fix in detail. This README covers the code as it is now, and the bookmark work added on top of it.

The parts this tutorial builds on most are:

- **`authMiddleware`** in `utils/auth.js`. It checks the token and puts the logged-in user on `req.user`, including their `_id`. Every bookmark route uses it, and `req.user._id` is how a bookmark is linked to its owner.
- **The allowlist pattern** from the register route. A bookmark's owner is set from `req.user._id` on the server, never from the request body.
- **The error handler** in `utils/errorHandler.js`. It now also handles a badly formed bookmark id (a `CastError`) with a 400.

## Tech stack

- [Node.js](https://nodejs.org/) (ES modules, `"type": "module"`)
- [Express 5](https://expressjs.com/) for the HTTP server and routing
- [Mongoose 9](https://mongoosejs.com/) for the MongoDB schemas and queries
- [dotenv](https://github.com/motdotla/dotenv) for loading environment variables from `.env`
- [bcrypt](https://github.com/kelektiv/node.bcrypt.js) for hashing passwords and checking them at login
- [jsonwebtoken](https://github.com/auth0/node-jsonwebtoken) for signing and checking JWTs
- [validator](https://github.com/validatorjs/validator.js) for checking email addresses with `isEmail()` and bookmark links with `isURL()`
- [express-rate-limit](https://github.com/express-rate-limit/express-rate-limit) for limiting failed login attempts

## Project structure

```
express-mongoose-users-bookmarks-tutorial/
├── config/
│   └── connection.js      # Turns on sanitizeFilter and connects to MongoDB using MONGO_URI
├── models/
│   ├── Bookmark.js        # Bookmark schema: title, url, description, user (the owner)
│   └── User.js            # User schema: username, email, password
├── routes/
│   ├── index.js           # Mounts the API routes under /api
│   └── api/
│       ├── index.js       # Mounts the user routes under /users and the bookmark routes under /bookmarks
│       ├── bookmarkRoutes.js  # Create, list, get one, update and delete bookmarks (owner only)
│       └── userRoutes.js  # GET all users, register, login
├── utils/
│   ├── auth.js            # signToken() creates a JWT, authMiddleware checks it
│   ├── errorHandler.js    # Logs every error and sends the client a safe message
│   └── rateLimiter.js     # loginLimiter: 5 failed logins per IP address every 15 minutes
├── .env.example           # Template for the environment variables
├── package.json
└── server.js              # Creates the Express app and starts the server
```

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in your values:

   ```
   MONGO_URI=your_connection_string
   PORT=3000
   JWT_SECRET=a_long_random_string
   JWT_EXPIRES_IN=1h
   ```

   - `MONGO_URI` is your MongoDB connection string. Using a different database name from the users tutorial (the part after the last `/`, for example `/bookmarks-tutorial`) keeps the two projects' data separate.
   - `PORT` is optional and defaults to `3000`.
   - `JWT_SECRET` is the secret used to sign tokens. It is required. To generate one:

     ```bash
     node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
     ```

   - `JWT_EXPIRES_IN` is how long a token stays valid, for example `15m`, `1h` or `7d`. It is optional and defaults to `1h`.

3. Start the server:

   ```bash
   node server.js
   ```

   You should see `MongoDB Connected` followed by `Server is running at http://localhost:3000`.

## Users API endpoints

These come from the users tutorial. All of them are under `http://localhost:3000/api/users`.

| Method | Path        | Token needed | What it does                                              |
| ------ | ----------- | ------------ | --------------------------------------------------------- |
| POST   | `/register` | No           | Body `{ username, email, password }`. Creates a user and returns `{ token, user }`. |
| POST   | `/login`    | No           | Body `{ email, password }`. Returns `{ message, token, user }`. |
| GET    | `/`         | Yes          | Returns every user, without passwords.                    |

Send the token from register or login in the `Authorization` header:

```
Authorization: Bearer <token>
```

Main error responses:

| Status | When                                                              |
| ------ | ----------------------------------------------------------------- |
| 400    | Invalid JSON, a missing field, a rule that fails (returns `{ message: 'Validation failed', errors: [...] }`), a username or email that is already in use, or a bookmark id that is not a valid MongoDB id (returns `{ message: 'Invalid id' }`) |
| 401    | A missing, invalid or expired token, or a wrong email or password at login |
| 403    | The bookmark exists but belongs to another user |
| 404    | No bookmark has that id |
| 429    | 5 failed logins from the same IP address in the last 15 minutes   |
| 500    | A problem on the server. The client gets "Something went wrong, please try again later", and the full error is logged in the terminal. |

The users tutorial's README has the full details for each endpoint.

## Bookmarks

Full CRUD for bookmarks, where every endpoint needs a logged-in user, and users can only view, update or delete their own bookmarks.

### Bookmark model

`models/Bookmark.js`. The owner field is what connects the two models:

```js
user: { type: Schema.Types.ObjectId, ref: 'User', required: true }
```

- `Schema.Types.ObjectId` stores the owner's `_id`.
- `ref: 'User'` tells Mongoose which model that id belongs to, so the owner's details can be loaded with `.populate('user')` when needed.

The other fields are `title`, `url` and `description`. See "Bookmark fields" below for their rules.

### Bookmark routes

`routes/api/bookmarkRoutes.js`, mounted at `/api/bookmarks`. Every route uses `authMiddleware`.

| Method | Path                 | What it does                                    |
| ------ | -------------------- | ----------------------------------------------- |
| POST   | `/api/bookmarks`     | Create a bookmark owned by the logged-in user   |
| GET    | `/api/bookmarks`     | List only the logged-in user's bookmarks        |
| GET    | `/api/bookmarks/:id` | Get one bookmark, if the user owns it           |
| PUT    | `/api/bookmarks/:id` | Update a bookmark, if the user owns it          |
| DELETE | `/api/bookmarks/:id` | Delete a bookmark, if the user owns it          |

### Request examples

Every bookmark route needs the token from register or login in the `Authorization` header. Without it the response is 401. Routes that send a body also need `Content-Type: application/json`. In the examples below, `<token>` is that token and `<id>` is the `_id` of a bookmark returned by create or list.

**Bookmark fields**

| Field         | Required | Rules                                                   |
| ------------- | -------- | ------------------------------------------------------- |
| `title`       | Yes      | Text, up to 100 characters                              |
| `url`         | Yes      | Must be a valid link starting with `http://` or `https://` |
| `description` | No       | Text, up to 500 characters                              |

The `user` field is never sent. The server fills it in from the token.

**1. Create a bookmark**

```
POST /api/bookmarks
Authorization: Bearer <token>
Content-Type: application/json

{
  "title": "Express docs",
  "url": "https://expressjs.com",
  "description": "Routing and middleware reference"
}
```

- Needs: a token, `title` and `url` in the body. `description` is optional.
- Returns `201` with the new bookmark, including its `_id` and the `user` that owns it.
- A `user` value in the body is ignored.
- `400` with `{ message: 'Validation failed', errors: [...] }` if `title` or `url` is missing or invalid.

**2. List your bookmarks**

```
GET /api/bookmarks
Authorization: Bearer <token>
```

- Needs: a token only. No body.
- Returns `200` with an array of the logged-in user's bookmarks. The array is empty if they have none.

**3. Get one bookmark**

```
GET /api/bookmarks/<id>
Authorization: Bearer <token>
```

- Needs: a token and the bookmark's id in the URL. No body.
- Returns `200` with the bookmark.
- `400` if the id is not a valid MongoDB id, `404` if no bookmark has that id, `403` if it belongs to another user.

**4. Update a bookmark**

```
PUT /api/bookmarks/<id>
Authorization: Bearer <token>
Content-Type: application/json

{
  "title": "Express documentation"
}
```

- Needs: a token, the bookmark's id in the URL, and a body with the fields to change (`title`, `url`, `description`). Fields that are not sent stay as they are.
- Returns `200` with the updated bookmark.
- A `user` value in the body is ignored, so a bookmark cannot be moved to another owner.
- `400` if a changed value breaks a rule or the id is not a valid MongoDB id, `404` if no bookmark has that id, `403` if it belongs to another user.

**5. Delete a bookmark**

```
DELETE /api/bookmarks/<id>
Authorization: Bearer <token>
```

- Needs: a token and the bookmark's id in the URL. No body.
- Returns `200` with `{ message: 'Bookmark deleted' }`.
- `400` if the id is not a valid MongoDB id, `404` if no bookmark has that id, `403` if it belongs to another user.

### Ownership rules

The routes follow these rules:

1. **Create:** the bookmark's `user` is set to `req.user._id` on the server. A `user` value in the request body is ignored, so nobody can create a bookmark for someone else.
2. **List:** the query is `Bookmark.find({ user: req.user._id })`, so it only returns the logged-in user's bookmarks.
3. **Get one, update and delete:** the bookmark is looked up first, then its owner is compared with the logged-in user: `bookmark.user.toString() === req.user._id`. `bookmark.user` is an ObjectId and `req.user._id` is a string (from the token), so the ObjectId is converted to a string before comparing.
4. **Status codes:**
   - 404 if no bookmark has that id
   - 403 if the bookmark exists but belongs to someone else
   - 400 if the id is not a valid MongoDB id (handled in the error handler)

## Branches

| Branch      | What it covers                                                  | Status      |
| ----------- | --------------------------------------------------------------- | ----------- |
| `main`      | Starting point: a copy of the users tutorial's finished code    | Completed   |
| `bookmarks` | The Bookmark model, the bookmark routes, the ownership rules and `CastError` handling | Code finished, waiting to be merged |

## Next steps

1. Merge the `bookmarks` branch into `main` with a pull request.
2. Start the third tutorial, express-mongoose-passport-tutorial, from the finished `main` of this one.
