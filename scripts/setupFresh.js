require("dotenv").config();
const fs = require("fs");
const path = require("path");
const bcrypt = require("bcrypt");
const { Client } = require("pg");

const MIGRATIONS_DIR = path.join(__dirname, "..", "database", "migrations");
const DROP_FILE = "999_drop_all.sql";

const client = new Client({
	host: process.env.DB_HOST,
	port: Number(process.env.DB_PORT || 5432),
	database: process.env.DB_NAME,
	user: process.env.DB_USER,
	password: process.env.DB_PASSWORD,
});

const readSqlFile = (fileName) => {
	const fullPath = path.join(MIGRATIONS_DIR, fileName);
	return fs.readFileSync(fullPath, "utf8");
};

const getMigrationFiles = () => {
	return fs
		.readdirSync(MIGRATIONS_DIR)
		.filter((name) => name.endsWith(".sql") && name !== DROP_FILE)
		.sort();
};

const seedAdmin = async () => {
	const adminEmail = (process.env.ADMIN_EMAIL || "admin@example.com")
		.trim()
		.toLowerCase();
	const adminPassword = process.env.ADMIN_PASSWORD || "Admin@123";
	const adminName = process.env.ADMIN_NAME || "System Admin";

	const passwordHash = await bcrypt.hash(adminPassword, 12);

	await client.query(
		`INSERT INTO users (
			name,
			email,
			phone,
			preferred_language,
			password,
			terms_accepted,
			privacy_accepted,
			role,
			status
		)
		 VALUES ($1, $2, $3, $4, $5, TRUE, TRUE, 'admin', 'approved')
		 ON CONFLICT (email)
		 DO UPDATE SET
			name = EXCLUDED.name,
			phone = EXCLUDED.phone,
			preferred_language = EXCLUDED.preferred_language,
			password = EXCLUDED.password,
			terms_accepted = TRUE,
			privacy_accepted = TRUE,
			role = 'admin',
			status = 'approved',
			updated_at = NOW()`,
		[adminName, adminEmail, "+251000000000", "English", passwordHash],
	);

	console.log(`Admin ensured: ${adminEmail}`);
};

const run = async () => {
	await client.connect();
	console.log("Connected to database.");

	try {
		await client.query("BEGIN");

		console.log("Dropping existing tables...");
		await client.query(readSqlFile(DROP_FILE));

		const migrations = getMigrationFiles();
		for (const file of migrations) {
			console.log(`Running migration: ${file}`);
			await client.query(readSqlFile(file));
		}

		await seedAdmin();

		await client.query("COMMIT");
		console.log("Fresh setup completed successfully.");
	} catch (error) {
		await client.query("ROLLBACK");
		console.error("Fresh setup failed.");
		console.error(error.message);
		process.exitCode = 1;
	} finally {
		await client.end();
	}
};

run();
