# Express Mongoose Passport Tutorial

A REST API built with Express and Mongoose that adds GitHub login, using Passport, to an API that already has local login (email and password) and user-owned bookmarks. When it is finished, a user can sign in with either method and get the same kind of JWT, and the bookmark routes work the same for both.

This is the third of three tutorials. Each one teaches one concept and starts from the finished code of the one before. This one is also the submission for the course project "Secure Web Portal".

| # | Tutorial | Concept |
| - | -------- | ------- |
| 1 | [express-mongoose-users-tutorial](https://github.com/Build-With-Shannon/express-mongoose-users-tutorial) | Local authentication: hashed passwords, JWTs, protected routes, input validation, error handling and rate limiting |
| 2 | [express-mongoose-users-bookmarks-tutorial](https://github.com/Build-With-Shannon/express-mongoose-users-bookmarks-tutorial) | Connecting two models: a `Bookmark` owned by a `User`, with owner-only access |
| 3 | **express-mongoose-passport-tutorial** (this one) | Logging in with GitHub using Passport |

## Where the current code comes from

The code on `main` is a copy of the finished `main` branch of [express-mongoose-users-bookmarks-tutorial](https://github.com/Build-With-Shannon/express-mongoose-users-bookmarks-tutorial). Only the package name and this README's introduction were changed, and the explanation comments from the bookmarks tutorial were removed. The GitHub login code is added on top of it on the `passport` branch (see "Branches").

That code already includes everything from the first two tutorials:

| Tutorial | What it added |
| -------- | ------------- |
| Users (project 1) | Passwords hashed with bcrypt, JWTs and `authMiddleware`, input validation and `sanitizeFilter`, one error handler, and a limit of 5 failed logins per IP address every 15 minutes |
| Bookmarks (project 2) | The `Bookmark` model, owner-only create, list, get one, update and delete routes, and `CastError` handling for badly formed ids |

The users tutorial's README explains each security fix in detail, and the bookmarks tutorial's README explains the ownership rules. This README covers the code as it is now, including the GitHub login work.

The parts this tutorial builds on most are:

- **`authMiddleware`** in `utils/auth.js`. It checks the token and puts the logged-in user on `req.user`. A GitHub login returns the same kind of token, so every protected route works without changes.
- **`signToken()`** in `utils/auth.js`. Both login methods use it to create the token.
- **The `User` model** in `models/User.js`. It has a `githubId` field, and `password` is no longer required for users who sign in with GitHub.
- **The error handler** in `utils/errorHandler.js`. Errors from the GitHub routes go through it as well.

## Tech stack

- [Node.js](https://nodejs.org/) (ES modules, `"type": "module"`)
- [Express 5](https://expressjs.com/) for the HTTP server and routing
- [Mongoose 9](https://mongoosejs.com/) for the MongoDB schemas and queries
- [dotenv](https://github.com/motdotla/dotenv) for loading environment variables from `.env`
- [bcrypt](https://github.com/kelektiv/node.bcrypt.js) for hashing passwords and checking them at login
- [jsonwebtoken](https://github.com/auth0/node-jsonwebtoken) for signing and checking JWTs
- [validator](https://github.com/validatorjs/validator.js) for checking email addresses with `isEmail()` and bookmark links with `isURL()`
- [express-rate-limit](https://github.com/express-rate-limit/express-rate-limit) for limiting failed login attempts
- [Passport](https://www.passportjs.org/) for handling the login flow
- [passport-github2](https://github.com/cfsghost/passport-github) for the GitHub strategy that Passport uses

## Project structure

```
express-mongoose-passport-tutorial/
├── config/
│   ├── connection.js      # Turns on sanitizeFilter and connects to MongoDB using MONGO_URI
│   └── passport.js        # Registers the GitHub strategy and the verify callback
├── models/
│   ├── Bookmark.js        # Bookmark schema: title, url, description, user (the owner)
│   └── User.js            # User schema: username, email, githubId, password
├── routes/
│   ├── index.js           # Mounts the API routes under /api
│   └── api/
│       ├── index.js       # Mounts the user routes under /users and the bookmark routes under /bookmarks
│       ├── bookmarkRoutes.js  # Create, list, get one, update and delete bookmarks (owner only)
│       └── userRoutes.js  # GET all users, register, login, GitHub login and callback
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

   This installs everything in `package.json`, including the two Passport packages that this project added on top of the bookmarks tutorial. If you are building the project yourself from the bookmarks tutorial's code, install them with:

   ```bash
   npm install passport passport-github2
   ```

   - `passport` is the library that runs the login flow.
   - `passport-github2` is the strategy that knows how to talk to GitHub.

2. Create a GitHub OAuth app. GitHub needs to know about your app before it will let people log in through it.

   1. On GitHub, go to **Settings**, then **Developer settings**, then **OAuth Apps**, then **New OAuth App**. The direct link is https://github.com/settings/developers.
   2. Fill in the form:

      | Field | Value |
      | ----- | ----- |
      | Application name | Any name, for example `Passport tutorial` |
      | Homepage URL | `http://localhost:3000` |
      | Authorization callback URL | `http://localhost:3000/api/users/auth/github/callback` |

   3. Click **Register application**.
   4. Copy the **Client ID**.
   5. Click **Generate a new client secret** and copy the secret straight away. GitHub only shows it once.

   The callback URL must match `GITHUB_CALLBACK_URL` in the next step, character for character. If it does not, GitHub refuses the login.

3. Copy `.env.example` to `.env` and fill in your values:

   ```
   MONGO_URI=your_connection_string
   PORT=3000
   JWT_SECRET=a_long_random_string
   JWT_EXPIRES_IN=1h
   GITHUB_CLIENT_ID=your_github_client_id
   GITHUB_CLIENT_SECRET=your_github_client_secret
   GITHUB_CALLBACK_URL=http://localhost:3000/api/users/auth/github/callback
   ```

   - `MONGO_URI` is your MongoDB connection string. Using a different database name from the earlier tutorials (the part after the last `/`, for example `/passport-tutorial`) keeps the projects' data separate.
   - `PORT` is optional and defaults to `3000`.
   - `JWT_SECRET` is the secret used to sign tokens. It is required. To generate one:

     ```bash
     node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
     ```

   - `JWT_EXPIRES_IN` is how long a token stays valid, for example `15m`, `1h` or `7d`. It is optional and defaults to `1h`.
   - `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` are the two values from the OAuth app. Both are required. The server does not start without them, because `passport-github2` throws an error when the client id is missing.
   - `GITHUB_CALLBACK_URL` is optional and defaults to `http://localhost:3000/api/users/auth/github/callback`. Set it if you change the port or deploy the API, and update the OAuth app's callback URL to match.

   Never commit `.env`. It is already in `.gitignore`.

4. Start the server:

   ```bash
   node server.js
   ```

   You should see `MongoDB Connected` followed by `Server is running at http://localhost:3000`.

## Users API endpoints

All of them are under `http://localhost:3000/api/users`. The first three come from the users tutorial. The two GitHub routes are new in this tutorial.

| Method | Path        | Token needed | What it does                                              |
| ------ | ----------- | ------------ | --------------------------------------------------------- |
| POST   | `/register` | No           | Body `{ username, email, password }`. Creates a user and returns `{ token, user }`. |
| POST   | `/login`    | No           | Body `{ email, password }`. Returns `{ message, token, user }`. |
| GET    | `/`         | Yes          | Returns every user, without passwords.                    |
| GET    | `/auth/github` | No        | Open it in a browser. It redirects to GitHub's login page. |
| GET    | `/auth/github/callback` | No | GitHub sends the browser here after login. Returns `{ token, user }`. |

Send the token from register or login in the `Authorization` header:

```
Authorization: Bearer <token>
```

Main error responses:

| Status | When                                                              |
| ------ | ----------------------------------------------------------------- |
| 400    | Invalid JSON, a missing field, a rule that fails (returns `{ message: 'Validation failed', errors: [...] }`), a username or email that is already in use, or a bookmark id that is not a valid MongoDB id (returns `{ message: 'Invalid id' }`) |
| 401    | A missing, invalid or expired token, a wrong email or password at login (also for an account that only has GitHub login), or a GitHub login that was refused (returns `{ message }`) |
| 403    | The bookmark exists but belongs to another user |
| 404    | No bookmark has that id |
| 429    | 5 failed logins from the same IP address in the last 15 minutes   |
| 500    | A problem on the server. The client gets "Something went wrong, please try again later", and the full error is logged in the terminal. |

The users tutorial's README has the full details for the first three endpoints. The GitHub routes are explained in the next section.

## GitHub login

Users can log in with their GitHub account as well as with an email and password. Both methods end the same way: the API returns a JWT, and that token works on every protected route, including the bookmark routes.

### How the login works

The code is in `config/passport.js` and the two routes in `routes/api/userRoutes.js`.

1. The client opens `GET /api/users/auth/github` in a browser and is redirected to GitHub.
2. The person approves the app on GitHub.
3. GitHub sends the browser to `GET /api/users/auth/github/callback` with a one-time code.
4. Passport swaps the code for an access token, then uses it to fetch the person's GitHub profile (id, username and emails).
5. The verify callback in `config/passport.js` turns that profile into one of this API's users (see the table below).
6. The callback route signs a JWT with `signToken()`, the same function local login uses, and returns `{ token, user }` as JSON.

If the login is refused (for example the person denies access, or the GitHub account has no verified email), the callback route returns a JSON `401` with a message. It does not redirect, because this API has no front end to redirect to.

### What the verify callback does

It checks three cases in order:

| Case | How it is found | Result |
| ---- | --------------- | ------ |
| The GitHub account has logged in before | A user with the same `githubId` | That user is logged in |
| A local account has the same email | A user with the same email | The `githubId` is saved on that user, so they can use either login method from now on |
| Neither | Nothing is found | A new user is created from the GitHub username and email, with no password |

Notes:

- Only a **verified** GitHub email is used. Linking by email would otherwise let someone add another person's email to their GitHub account and take over that person's local account.
- If the GitHub username is already taken by another user, the new username becomes `<username>-<githubId>`.
- There is no `serializeUser` or `deserializeUser`. They are only needed when Passport keeps the user in a session. The GitHub routes use `{ session: false }`, and the JWT identifies the user instead.

### Changes to the User model

`models/User.js` has one new field and one changed field:

```js
githubId: { type: String, unique: true, sparse: true }

password: {
  type: String,
  required: function () { return !this.githubId; },
  // length rules and select: false as before
}
```

- `unique` stops two users sharing one GitHub account.
- `sparse` makes the unique index skip users with no `githubId`. Without it, every local user would count as `githubId: null` and only one could exist.
- `password` is required only when there is no `githubId`. A user who signs in with GitHub has no password.

In `POST /api/users/login`, a user with no password gets the same `401` as a wrong password. Without that check, `bcrypt.compare()` would throw and the client would get a `500`.

### Testing GitHub login

GitHub login has to be tested in a browser, not in Postman, because it involves redirects between your API and GitHub.

1. Start the server.
2. Open `http://localhost:3000/api/users/auth/github` in a browser.
3. Log in to GitHub and approve the app, if asked.
4. The browser shows JSON with a `token` and a `user`.
5. Copy the `token` and use it in Postman as `Authorization: Bearer <token>` to try the bookmark routes.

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
| `main`      | Starting point: a copy of the bookmarks tutorial's finished code, with its explanation comments removed | Completed   |
| `passport`  | Passport and `passport-github2`, the `githubId` field, the two GitHub routes, and the 401 for a GitHub-only account at local login | GitHub login tested in a browser, waiting to be merged |

## Next steps

1. Merge the `passport` branch into `main` with a pull request.
2. Test local login and the bookmark routes with a token from a GitHub login (see "Testing GitHub login").
3. Check the finished project against the course requirements for the Secure Web Portal.
