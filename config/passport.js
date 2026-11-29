import passport from 'passport';
import { Strategy as GitHubStrategy } from 'passport-github2';
import User from '../models/User.js';

// Passport is a library that handles the login flow for many providers. Each
// provider is a "strategy". This file registers the GitHub strategy once, and
// the routes in routes/api/userRoutes.js then call passport.authenticate('github').
//
// This file only needs to be imported (see server.js). It does not export
// anything, because passport.use() stores the strategy inside the passport object.
//
// There is no serializeUser or deserializeUser here. Those two functions are
// only needed when Passport keeps the logged-in user in a session. This API does
// not use sessions: every route is called with { session: false } and the user
// is identified by the JWT instead, the same as local login.

// Picks the email to use from the list GitHub sent back. Returns undefined if
// there is none.
//
// With the 'user:email' scope, passport-github2 asks GitHub for all of the
// user's emails, and each one has a `verified` flag. We skip any email that is
// marked as not verified. This matters because the verify callback below links
// a GitHub login to an existing local account that has the same email. If an
// unverified email were accepted, someone could add another person's email to
// their GitHub account and take over that person's local account.
function pickEmail(profile) {
  const emails = profile.emails ?? [];
  const usable = emails.filter((email) => email.verified !== false);
  const primary = usable.find((email) => email.primary);

  return (primary ?? usable[0])?.value;
}

// The verify callback is the function Passport calls after GitHub has confirmed
// who the person is. Its job is to turn the GitHub profile into one of OUR users.
//
// Order of events for the whole GitHub login:
//   1. The client opens GET /api/users/auth/github and is sent to GitHub.
//   2. The person approves the app on GitHub.
//   3. GitHub sends the browser to our callback URL with a one-time `code`.
//   4. passport-github2 swaps that code for an access token, then uses the token
//      to fetch the profile (id, username and emails).
//   5. This function runs with that profile. Whatever it passes to done() ends
//      up as `user` in the callback route.
//
// done() works like this:
//   done(err)              something broke, the error goes to the error handler
//   done(null, false, info) the login is refused, `info` explains why
//   done(null, user)        success, `user` is passed on to the route
async function verify(accessToken, refreshToken, profile, done) {
  try {
    // profile.id is a number-like value from GitHub. The schema stores it as a
    // string, so it is converted here to make the comparison exact.
    const githubId = String(profile.id);

    // Case 1: this GitHub account has logged in before. The githubId is
    // enough to recognise it, even if the email has changed since.
    let user = await User.findOne({ githubId });

    if (user) {
      return done(null, user);
    }

    // The next two cases both need an email. profile.emails can be missing or
    // empty (for example if the person made every email private and the
    // 'user:email' scope was not granted), so check before using it. The User
    // model requires an email, so there is nothing we can create without one.
    const email = pickEmail(profile);

    if (!email) {
      return done(null, false, { message: 'Your GitHub account has no verified email address' });
    }

    // Case 2: nobody has logged in with this GitHub account yet, but a local
    // account already uses the same email. Link them by saving the githubId on
    // that account, so the next login is found by Case 1. The user's password
    // is not touched, so they can still log in with either method.
    user = await User.findOne({ email: email.toLowerCase() });

    if (user) {
      user.githubId = githubId;
      await user.save();
      return done(null, user);
    }

    // Case 3: a brand new person. GitHub usernames and our usernames share one
    // unique index, so if the GitHub name is already taken by a local account,
    // add the githubId to make it unique instead of failing with a duplicate
    // key error (11000).
    const usernameTaken = await User.exists({ username: profile.username });
    const username = usernameTaken ? `${profile.username}-${githubId}` : profile.username;

    // No password is set. The User model only requires one when there is no
    // githubId, so this account can only log in through GitHub.
    user = await User.create({ username, email, githubId });

    return done(null, user);
  } catch (err) {
    // The verify callback is not an Express route, so Express 5 cannot catch a
    // rejected promise for us here. done(err) is how the error is passed on.
    return done(err);
  }
}

// The three options come from the OAuth app created at
// https://github.com/settings/developers. The callbackURL must match the
// "Authorization callback URL" saved on that GitHub page exactly, or GitHub
// refuses the login.
passport.use(
  new GitHubStrategy(
    {
      clientID: process.env.GITHUB_CLIENT_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET,
      callbackURL: process.env.GITHUB_CALLBACK_URL || 'http://localhost:3000/api/users/auth/github/callback',
      // The scope has to be set here as well as on the /auth/github route.
      // The route's scope only controls what GitHub asks the person to approve.
      // This one tells passport-github2 to also call GitHub's emails endpoint
      // when it builds the profile. Without it, profile.emails is never filled
      // in and every login is refused for having no email.
      scope: ['user:email'],
      // By default the library keeps only the primary email and drops the
      // verified flag. allRawEmails keeps every email with its flags, which
      // pickEmail() needs to skip unverified ones.
      allRawEmails: true,
    },
    verify
  )
);
