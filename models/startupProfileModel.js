const db = require('../config/db');
exports.createStartupProfile = async (userId, name, desc, category, goal) => {
  const res = await db.query(
    `INSERT INTO startup_profiles (user_id, startup_name, description, category, funding_goal)
     VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [userId, name, desc, category, goal]
  );
  return res.rows[0];
};
