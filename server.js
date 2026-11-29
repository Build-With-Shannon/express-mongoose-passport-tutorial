import 'dotenv/config';
import express from 'express';
import connectToDB from './config/connection.js';
import routes from './routes/index.js';
import errorHandler from './utils/errorHandler.js';
import passport from 'passport';
import './config/passport.js';


const app = express();
const port = process.env.PORT || 3000

// Parse JSON request bodies so req.body is available in the routes
app.use(express.json());

// Sets Passport up for each request. No session middleware is added because the
// GitHub routes use { session: false }.
app.use(passport.initialize());

app.get('/', (req, res) => {
  res.send('Hello, World!');
});

app.use(routes);

app.use(errorHandler);

await connectToDB();

app.listen(port, () => {
  console.log(`Server is running at http://localhost:${port}`);
});
