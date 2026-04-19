require("dotenv").config();
const bcrypt = require("bcrypt");
const request = require("supertest");
const app = require("../app");
const db = require("../config/db");

jest.setTimeout(120000);
     
describe("Profile API integration", () => {
	const password = "Test@1234";
	const timestamp = Date.now();
	const investorEmail = `investor.profile.${timestamp}@example.com`;
	const mentorEmail = `mentor.profile.${timestamp}@example.com`;
	const createdUserIds = [];

	const createApprovedUser = async ({ name, email, role }) => {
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

		createdUserIds.push(userResult.rows[0].id);
		return userResult.rows[0];
	};

	afterAll(async () => {
		if (createdUserIds.length > 0) {
			await db.query("DELETE FROM users WHERE id = ANY($1::int[])", [
				createdUserIds,
			]);
		}
		await db.end();
	});

	test("investor can fetch and update their profile", async () => {
		const investorUser = await createApprovedUser({
			name: "Abyssinia Capital",
			email: investorEmail,
			role: "investor",
		});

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
				"Abyssinia Capital Ventures",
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

		expect(investorLogin.status).toBe(200);
		expect(investorLogin.body.token).toBeTruthy();

		const investorGet = await request(app)
			.get("/api/profile/me")
			.set("Authorization", `Bearer ${investorLogin.body.token}`);

		expect(investorGet.status).toBe(200);
		expect(investorGet.body.role).toBe("investor");
		expect(investorGet.body.profile.company_name).toBe(
			"Abyssinia Capital Ventures",
		);

		const investorPatch = await request(app)
			.patch("/api/profile/me")
			.set("Authorization", `Bearer ${investorLogin.body.token}`)
			.send({
				companyName: "Abyssinia Growth Capital",
				investmentRange: "100,000-500,000 ETB",
				interests: ["AgriTech", "HealthTech"],
				location: "Addis Ababa",
				investorType: "vc",
				verificationDocuments: ["kyc-document", "license-document"],
			});

		expect(investorPatch.status).toBe(200);
		expect(investorPatch.body.profile.company_name).toBe(
			"Abyssinia Growth Capital",
		);

		const investorGetAfter = await request(app)
			.get("/api/profile/me")
			.set("Authorization", `Bearer ${investorLogin.body.token}`);

		expect(investorGetAfter.status).toBe(200);
		expect(investorGetAfter.body.profile.company_name).toBe(
			"Abyssinia Growth Capital",
		);
		expect(investorGetAfter.body.profile.investor_type).toBe("vc");
	});

	test("mentor can fetch and update their profile", async () => {
		const mentorUser = await createApprovedUser({
			name: "Mulugeta Tesfaye",
			email: mentorEmail,
			role: "mentor",
		});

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

		expect(mentorLogin.status).toBe(200);
		expect(mentorLogin.body.token).toBeTruthy();

		const mentorGet = await request(app)
			.get("/api/profile/me")
			.set("Authorization", `Bearer ${mentorLogin.body.token}`);

		expect(mentorGet.status).toBe(200);
		expect(mentorGet.body.role).toBe("mentor");
		expect(mentorGet.body.profile.expertise).toBe(
			"Startup growth and fundraising",
		);

		const mentorPatch = await request(app)
			.patch("/api/profile/me")
			.set("Authorization", `Bearer ${mentorLogin.body.token}`)
			.send({
				expertise: "Startup growth, fundraising, and pitch coaching",
				experienceYears: 10,
				specializationTags: ["Fundraising", "Pitch decks"],
				availability: "Weekdays after 6pm",
				supportingDocuments: ["mentor-cv", "mentor-cert"],
			});

		expect(mentorPatch.status).toBe(200);
		expect(mentorPatch.body.profile.expertise).toBe(
			"Startup growth, fundraising, and pitch coaching",
		);

		const mentorGetAfter = await request(app)
			.get("/api/profile/me")
			.set("Authorization", `Bearer ${mentorLogin.body.token}`);

		expect(mentorGetAfter.status).toBe(200);
		expect(mentorGetAfter.body.profile.expertise).toBe(
			"Startup growth, fundraising, and pitch coaching",
		);
		expect(mentorGetAfter.body.profile.experience_years).toBe(10);
	});
});
