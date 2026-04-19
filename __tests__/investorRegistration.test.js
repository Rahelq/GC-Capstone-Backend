require("dotenv").config();
const db = require("../config/db");
const app = require("../app");
const request = require("supertest");

jest.setTimeout(120000);

describe("Investor registration flow", () => {
	const timestamp = Date.now();
	const email = `investor.registration.${timestamp}@example.com`;
	const password = "StrongPass@123";
	let createdUserId = null;

	afterAll(async () => {
		if (createdUserId) {
			await db.query("DELETE FROM users WHERE id = $1", [createdUserId]);
		}
		await db.end();
	});

	test("registers an investor with the multi-step payload and leaves the account pending", async () => {
		const response = await request(app)
			.post("/api/auth/register")
			.send({
				role: "investor",
				profile: {
					account: {
						fullName: "Blue Nile Capital Representative",
						workEmail: email,
						phone: "+251911555777",
						preferredLanguage: "English",
						password,
						confirmPassword: password,
					},
					company: {
						companyName: "Blue Nile Capital",
						investmentRange: "100000-500000 USD",
						interests: ["FinTech", "Agriculture", "HealthTech"],
						preferredStartupStage: "Seed",
						location: "Addis Ababa",
						locationPreference: "Addis Ababa and nearby regions",
						websiteOrLinkedin: "https://linkedin.com/in/bluenilecapital",
						professionalBio:
							"We back high-potential Ethiopian startups with long-term capital and advisory support.",
						investorType: "venture capital firm",
					},
					documents: {
						personalVerificationDocuments: ["passport-ref-001"],
						institutionalVerificationDocuments: [
							"business-registration-ref-001",
							"trade-license-ref-001",
							"tin-certificate-ref-001",
						],
					},
					acknowledgements: {
						acceptTerms: true,
						acceptPrivacy: true,
					},
				},
			});

		expect(response.status).toBe(201);
		expect(response.body.user.status).toBe("pending");
		expect(response.body.nextStep).toBe("pending_review");
		expect(response.body.summary.role).toBe("investor");
		expect(response.body.summary.company.companyName).toBe("Blue Nile Capital");
		expect(response.body.summary.company.preferredStartupStage).toBe("Seed");
		expect(response.body.summary.company.websiteOrLinkedin).toBe(
			"https://linkedin.com/in/bluenilecapital",
		);

		createdUserId = response.body.user.id;

		const loginResponse = await request(app)
			.post("/api/auth/login")
			.send({ email, password });

		expect(loginResponse.status).toBe(403);
		expect(loginResponse.body.message).toBe("Awaiting admin approval");
	});
});
