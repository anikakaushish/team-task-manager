require('dotenv').config();
const { migrate, pool } = require('./index');

migrate()
  .then(() => {
    console.log('Database schema is ready.');
  })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
