require("dotenv").config();
const bcrypt = require("bcrypt");
const request = require("supertest");
const app = require("../app");
const db = require("../config/db");

const password = "Test@1234";
const timestamp = Date.now();
const investorEmail = `copilot.investor.${timestamp}@example.com`;
const mentorEmail = `copilot.mentor.${timestamp}@example.com`;

async function createApprovedUser({ name, email, role }) {
	const passwordHash = await bcrypt.hash(password, 12);
	const userResult = await db.query(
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
		) VALUES ($1, $2, $3, $4, $5, TRUE, TRUE, $6, 'approved') RETURNING *`,
		[name, email, "+251900000000", "English", passwordHash, role],
	);

	return userResult.rows[0];
}

async function main() {
	const createdUserIds = [];

	try {
		const investorUser = await createApprovedUser({
			name: "Copilot Investor",
			email: investorEmail,
			role: "investor",
		});
		createdUserIds.push(investorUser.id);

		await db.query(
			`INSERT INTO investor_profiles (
				user_id,
				company_name,
				investment_range,
				interests,
				location,
				investor_type,
				verification_documents
			) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
			[
				investorUser.id,
				"Copilot Ventures",
				"50,000-250,000 ETB",
				"FinTech, EdTech",
				"Addis Ababa",
				"angel",
				JSON.stringify(["kyc-document"]),
			],
		);

		const investorLogin = await request(app)
			.post("/api/auth/login")
			.send({ email: investorEmail, password });

		if (investorLogin.status !== 200 || !investorLogin.body.token) {
			throw new Error(
				`Investor login failed: ${investorLogin.status} ${JSON.stringify(investorLogin.body)}`,
			);
		}

		const investorToken = investorLogin.body.token;

		const investorGet = await request(app)
			.get("/api/profile/me")
			.set("Authorization", `Bearer ${investorToken}`);

		if (investorGet.status !== 200) {
			throw new Error(
				`Investor GET failed: ${investorGet.status} ${JSON.stringify(investorGet.body)}`,
			);
		}

		const investorPatch = await request(app)
			.patch("/api/profile/me")
			.set("Authorization", `Bearer ${investorToken}`)
			.send({
				companyName: "Copilot Capital",
				investmentRange: "100,000-500,000 ETB",
				interests: ["AgriTech", "HealthTech"],
				location: "Addis Ababa",
				investorType: "vc",
				verificationDocuments: ["kyc-document", "license-document"],
			});

		if (investorPatch.status !== 200) {
			throw new Error(
				`Investor PATCH failed: ${investorPatch.status} ${JSON.stringify(investorPatch.body)}`,
			);
		}

		const investorGetAfter = await request(app)
			.get("/api/profile/me")
			.set("Authorization", `Bearer ${investorToken}`);

		if (investorGetAfter.body.profile.company_name !== "Copilot Capital") {
			throw new Error(
				`Investor update not persisted: ${JSON.stringify(investorGetAfter.body.profile)}`,
			);
		}

		const mentorUser = await createApprovedUser({
			name: "Copilot Mentor",
			email: mentorEmail,
			role: "mentor",
		});
		createdUserIds.push(mentorUser.id);

		await db.query(
			`INSERT INTO mentor_profiles (
				user_id,
				expertise,
				experience_years,
				specialization_tags,
				availability,
				supporting_documents
			) VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
			[
				mentorUser.id,
				"Startup growth and fundraising",
				8,
				"Fundraising, Product Strategy",
				"Weekends and evenings",
				JSON.stringify(["mentor-cv"]),
			],
		);

		const mentorLogin = await request(app)
			.post("/api/auth/login")
			.send({ email: mentorEmail, password });

		if (mentorLogin.status !== 200 || !mentorLogin.body.token) {
			throw new Error(
				`Mentor login failed: ${mentorLogin.status} ${JSON.stringify(mentorLogin.body)}`,
			);
		}

		const mentorToken = mentorLogin.body.token;

		const mentorGet = await request(app)
			.get("/api/profile/me")
			.set("Authorization", `Bearer ${mentorToken}`);

		if (mentorGet.status !== 200) {
			throw new Error(
				`Mentor GET failed: ${mentorGet.status} ${JSON.stringify(mentorGet.body)}`,
			);
		}

		const mentorPatch = await request(app)
			.patch("/api/profile/me")
			.set("Authorization", `Bearer ${mentorToken}`)
			.send({
				expertise: "Startup growth, fundraising, and pitch coaching",
				experienceYears: 10,
				specializationTags: ["Fundraising", "Pitch decks"],
				availability: "Weekdays after 6pm",
				supportingDocuments: ["mentor-cv", "mentor-cert"],
			});

		if (mentorPatch.status !== 200) {
			throw new Error(
				`Mentor PATCH failed: ${mentorPatch.status} ${JSON.stringify(mentorPatch.body)}`,
			);
		}

		const mentorGetAfter = await request(app)
			.get("/api/profile/me")
			.set("Authorization", `Bearer ${mentorToken}`);

		if (
			mentorGetAfter.body.profile.expertise !==
			"Startup growth, fundraising, and pitch coaching"
		) {
			throw new Error(
				`Mentor update not persisted: ${JSON.stringify(mentorGetAfter.body.profile)}`,
			);
		}

		console.log(
			JSON.stringify(
				{
					investor: {
						login: investorLogin.status,
						get: investorGet.status,
						patch: investorPatch.status,
						after: investorGetAfter.status,
					},
					mentor: {
						login: mentorLogin.status,
						get: mentorGet.status,
						patch: mentorPatch.status,
						after: mentorGetAfter.status,
					},
					result: "ok",
				},
				null,
				2,
			),
		);
	} finally {
		if (createdUserIds.length > 0) {
			await db.query("DELETE FROM users WHERE id = ANY($1::int[])", [
				createdUserIds,
			]);
		}
		await db.end();
	}
}

main().catch(async (error) => {
	console.error(error);
	try {
		await db.end();
	} catch (dbError) {
		// ignore cleanup failure
	}
	process.exit(1);
});
