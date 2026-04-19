const app = require('./app');
const db = require('./config/db');
const PORT = process.env.PORT || 5000;

// Test DB connection
db.connect()
  .then(() => console.log('PostgreSQL connected'))
  .catch(err => console.error('DB Connection Error:', err));

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
