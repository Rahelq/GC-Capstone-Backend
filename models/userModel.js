const db = require("../config/db");

const normalizeEmail = (email) => email.trim().toLowerCase();

// Create a new user
exports.createUser = async (
	name,
	email,
	password,
	role,
	phone,
	preferredLanguage,
	termsAccepted,
	privacyAccepted,
) => {
	const result = await db.query(
		`INSERT INTO users (
			name,
			email,
			phone,
			preferred_language,
			password,
			terms_accepted,
			privacy_accepted,
			role
		)
	    VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
		[
			name.trim(),
			normalizeEmail(email),
			phone.trim(),
			preferredLanguage.trim(),
			password,
			Boolean(termsAccepted),
			Boolean(privacyAccepted),
			role,
		],
	);
	return result.rows[0];
};

// Find user by email
exports.findUserByEmail = async (email) => {
	const result = await db.query(
		`SELECT * FROM users WHERE LOWER(email) = LOWER($1)`,
		[normalizeEmail(email)],
	);
	return result.rows[0];
};

// Find user by id
exports.findUserById = async (userId) => {
	const result = await db.query(
		`SELECT id, name, email, role, status, is_blocked, blocked_reason FROM users WHERE id = $1`,
		[userId],
	);
	return result.rows[0];
};

// Update user status (pending/approved/rejected)
exports.updateUserStatus = async (userId, status) => {
	const result = await db.query(
		`UPDATE users SET status=$1 WHERE id=$2 RETURNING id, name, email, role, status`,
		[status, userId],
	);
	return result.rows[0];
};

// "email": "admin@example.com",
// "password": "Admin@123"
