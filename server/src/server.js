import dotenv from 'dotenv';
dotenv.config();

import app from './app.js';

const port = process.env.PORT || 4000;

app.listen(port, () => {
  console.log(`Good America Law Firm API listening on http://localhost:${port}`);
});
