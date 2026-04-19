const bcrypt = require("bcrypt");
const { createUser, findUserByEmail } = require("../models/userModel");
const { createStartupProfile } = require("../models/startupProfileModel");
const { createInvestorProfile } = require("../models/investorProfileModel");
const { createMentorProfile } = require("../models/mentorProfileModel");
const {
	upsertStartupOnboardingProfile,
} = require("../models/startupOnboardingModel");
const { generateToken } = require("../utils/generateToken");

const SUPPORTED_ROLES = new Set(["startup", "investor", "mentor"]);
const MIN_PASSWORD_LENGTH = 8;

const getValue = (source, paths) => {
	for (const path of paths) {
		const value = path.split(".").reduce((current, key) => {
			if (current && Object.prototype.hasOwnProperty.call(current, key)) {
				return current[key];
			}
			return undefined;
		}, source);

		if (value !== undefined && value !== null && value !== "") {
			return value;
		}
	}

	return undefined;
};

const normalizeText = (value) => {
	if (typeof value !== "string") {
		return "";
	}

	return value.trim();
};

const normalizeList = (value) => {
	if (Array.isArray(value)) {
		return value
			.map((item) => normalizeText(String(item)))
			.filter(Boolean)
			.join(", ");
	}

	return normalizeText(value);
};

const normalizeStringArray = (value) => {
	if (Array.isArray(value)) {
		return value.map((item) => normalizeText(String(item))).filter(Boolean);
	}

	const single = normalizeText(value);
	return single ? [single] : [];
};

const normalizeEmail = (value) => normalizeText(value).toLowerCase();

const toInteger = (value) => {
	if (value === undefined || value === null || value === "") {
		return undefined;
	}

	const parsed = Number(value);
	if (!Number.isFinite(parsed)) {
		return undefined;
	}

	return parsed;
};

const toBoolean = (value) => {
	if (typeof value === "boolean") {
		return value;
	}

	if (typeof value === "string") {
		return ["true", "1", "yes", "on"].includes(value.toLowerCase());
	}

	return value === 1;
};

const validatePasswordStrength = (password) => {
	if (typeof password !== "string") {
		return "Password is required.";
	}

	if (password.length < MIN_PASSWORD_LENGTH) {
		return `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
	}

	if (
		!/[a-z]/.test(password) ||
		!/[A-Z]/.test(password) ||
		!/\d/.test(password) ||
		!/[^A-Za-z0-9]/.test(password)
	) {
		return "Password must include uppercase, lowercase, number, and special character.";
	}

	return null;
};

const buildPublicUser = (user) => ({
	id: user.id,
	name: user.name,
	email: user.email,
	role: user.role,
	status: user.status,
});

const getRegistrationContext = (body) => {
	const profileRoot =
		body && typeof body.profile === "object" && body.profile !== null
			? body.profile
			: body;
	const accountRoot =
		profileRoot &&
		typeof profileRoot.account === "object" &&
		profileRoot.account !== null
			? profileRoot.account
			: body;
	const companyRoot =
		profileRoot &&
		typeof profileRoot.company === "object" &&
		profileRoot.company !== null
			? profileRoot.company
			: profileRoot;
	const documentsRoot =
		profileRoot &&
		typeof profileRoot.documents === "object" &&
		profileRoot.documents !== null
			? profileRoot.documents
			: profileRoot;
	const acknowledgementRoot =
		profileRoot &&
		typeof profileRoot.acknowledgements === "object" &&
		profileRoot.acknowledgements !== null
			? profileRoot.acknowledgements
			: profileRoot;

	const role = getValue(body, ["role", "account.role"]);

	return {
		role,
		account: {
			name: normalizeText(
				getValue(accountRoot, [
					"fullName",
					"name",
					"representativeName",
					"representative_name",
				]) || "",
			),
			email: normalizeEmail(
				getValue(accountRoot, ["workEmail", "email", "work_email"]) || "",
			),
			phone: normalizeText(
				getValue(accountRoot, ["phone", "phoneNumber", "phone_number"]) || "",
			),
			preferredLanguage: normalizeText(
				getValue(accountRoot, ["preferredLanguage", "preferred_language"]) ||
					"",
			),
			password: getValue(accountRoot, ["password"]),
			confirmPassword: getValue(accountRoot, [
				"confirmPassword",
				"passwordConfirmation",
				"confirm_password",
			]),
		},
		company: {
			startupName: normalizeText(
				getValue(companyRoot, [
					"startupName",
					"startup_name",
					"companyName",
					"company_name",
				]) || "",
			),
			companyName: normalizeText(
				getValue(companyRoot, ["companyName", "company_name"]) || "",
			),
			sector: normalizeText(
				getValue(companyRoot, ["sector", "industry", "category"]) || "",
			),
			tagline: normalizeText(
				getValue(companyRoot, [
					"tagline",
					"startupTagline",
					"startup_tagline",
				]) || "",
			),
			stage: normalizeText(
				getValue(companyRoot, ["startupStage", "startup_stage", "stage"]) || "",
			),
			type: normalizeText(
				getValue(companyRoot, ["startupType", "startup_type", "type"]) || "",
			),
			yearFounded: toInteger(
				getValue(companyRoot, ["yearFounded", "year_founded"]),
			),
			region: normalizeText(getValue(companyRoot, ["region"]) || ""),
			city: normalizeText(getValue(companyRoot, ["city"]) || ""),
			teamMembers: toInteger(
				getValue(companyRoot, ["teamMembers", "team_members"]),
			),
			founderRole: normalizeText(
				getValue(companyRoot, ["founderRole", "founder_role"]) || "",
			),
			website: normalizeText(
				getValue(companyRoot, ["website", "websiteUrl", "website_url"]) || "",
			),
			socialLinks: normalizeList(
				getValue(companyRoot, ["socialLinks", "social_links"]) || "",
			),
			description: normalizeText(
				getValue(companyRoot, [
					"shortDescription",
					"short_description",
					"description",
				]) || "",
			),
			fundingGoal: toInteger(
				getValue(companyRoot, ["fundingGoal", "funding_goal"]),
			),
			investmentRange: normalizeText(
				getValue(companyRoot, ["investmentRange", "investment_range"]) || "",
			),
			interests: normalizeList(
				getValue(companyRoot, [
					"interests",
					"investmentPreferences",
					"preferredSectors",
					"sectorPreferences",
				]) || "",
			),
			preferredStartupStage: normalizeText(
				getValue(companyRoot, [
					"preferredStartupStage",
					"startupStage",
					"startup_stage",
				]) || "",
			),
			location: normalizeText(getValue(companyRoot, ["location"]) || ""),
			locationPreference: normalizeText(
				getValue(companyRoot, [
					"locationPreference",
					"location_preference",
					"preferredLocation",
				]) || "",
			),
			websiteOrLinkedin: normalizeText(
				getValue(companyRoot, [
					"websiteOrLinkedin",
					"linkedinOrWebsite",
					"linkedinUrl",
					"website",
				]) || "",
			),
			professionalBio: normalizeText(
				getValue(companyRoot, [
					"professionalBio",
					"bio",
					"shortBio",
					"description",
				]) || "",
			),
			investorType: normalizeText(
				getValue(companyRoot, ["investorType", "investor_type"]) || "",
			),
			expertise: normalizeText(getValue(companyRoot, ["expertise"]) || ""),
			experienceYears: toInteger(
				getValue(companyRoot, ["experienceYears", "experience_years"]),
			),
			specializationTags: normalizeList(
				getValue(companyRoot, ["specializationTags", "specialization_tags"]) ||
					"",
			),
			availability: normalizeText(
				getValue(companyRoot, ["availability", "availabilitySchedule"]) || "",
			),
		},
		documents: {
			identityProof: getValue(documentsRoot, [
				"identityProof",
				"founderId",
				"founder_id",
			]),
			businessRegistrationProof: getValue(documentsRoot, [
				"businessRegistrationProof",
				"business_registration_proof",
			]),
			affiliationLetter: getValue(documentsRoot, [
				"affiliationLetter",
				"supportLetter",
				"supportingLetter",
			]),
			tinCertificate: getValue(documentsRoot, [
				"tinCertificate",
				"tin_certificate",
			]),
			proofOfAddress: getValue(documentsRoot, [
				"proofOfAddress",
				"proof_of_address",
			]),
			pitchDeck: getValue(documentsRoot, ["pitchDeck", "pitch_deck"]),
			businessPlan: getValue(documentsRoot, ["businessPlan", "business_plan"]),
			demoVideo: getValue(documentsRoot, ["demoVideo", "demo_video"]),
			financialSummary: getValue(documentsRoot, [
				"financialSummary",
				"financial_summary",
			]),
			logo: getValue(documentsRoot, ["logo", "startupLogo", "startup_logo"]),
			personalVerificationDocuments: normalizeStringArray(
				getValue(documentsRoot, [
					"personalVerificationDocuments",
					"personalDocuments",
					"identityDocuments",
					"identityProofs",
				]) || [],
			),
			institutionalVerificationDocuments: normalizeStringArray(
				getValue(documentsRoot, [
					"institutionalVerificationDocuments",
					"institutionalDocuments",
					"companyDocuments",
					"verificationDocuments",
				]) || [],
			),
			investorComplianceDocuments: normalizeStringArray(
				getValue(documentsRoot, [
					"investorComplianceDocuments",
					"complianceDocuments",
					"compliance_documents",
				]),
			),
			mentorSupportingDocuments: [
				...normalizeStringArray(
					getValue(documentsRoot, ["mentorCv", "cv", "curriculumVitae"]),
				),
				...normalizeStringArray(
					getValue(documentsRoot, ["mentorCertificate", "certificate"]),
				),
				...normalizeStringArray(
					getValue(documentsRoot, ["mentorPortfolio", "portfolio"]),
				),
				...normalizeStringArray(
					getValue(documentsRoot, [
						"mentorSupportingDocuments",
						"supportingDocuments",
						"supporting_documents",
					]),
				),
			],
		},
		acknowledgements: {
			acceptTerms: toBoolean(
				getValue(acknowledgementRoot, [
					"acceptTerms",
					"termsAccepted",
					"agreeTerms",
				]),
			),
			acceptPrivacy: toBoolean(
				getValue(acknowledgementRoot, [
					"acceptPrivacy",
					"privacyAccepted",
					"agreePrivacy",
				]),
			),
		},
	};
};

// POST /api/auth/register
exports.register = async (req, res, next) => {
	try {
		const input = getRegistrationContext(req.body);
		const { role, account, company, documents, acknowledgements } = input;

		if (!SUPPORTED_ROLES.has(role)) {
			return res
				.status(400)
				.json({ message: "Role must be startup, investor, or mentor." });
		}

		if (
			!account.name ||
			!account.email ||
			!account.phone ||
			!account.preferredLanguage ||
			!account.password ||
			!account.confirmPassword
		) {
			return res.status(400).json({
				message:
					"Account information is incomplete. Full name, email, phone, preferred language, password, and confirm password are required.",
			});
		}

		if (!acknowledgements.acceptTerms || !acknowledgements.acceptPrivacy) {
			return res.status(400).json({
				message: "Terms of service and privacy policy must be accepted.",
			});
		}

		if (account.password !== account.confirmPassword) {
			return res.status(400).json({ message: "Passwords do not match." });
		}

		const passwordError = validatePasswordStrength(account.password);
		if (passwordError) {
			return res.status(400).json({ message: passwordError });
		}

		if (role === "startup") {
			if (
				!company.startupName ||
				!company.sector ||
				!company.stage ||
				!company.region ||
				!company.city ||
				company.yearFounded === undefined ||
				company.teamMembers === undefined ||
				!company.founderRole ||
				!company.website ||
				!company.description ||
				company.fundingGoal === undefined
			) {
				return res.status(400).json({
					message:
						"Startup registration requires startup name, sector, stage, region, city, year founded, team members, founder role, website, short description, and funding goal.",
				});
			}

			if (company.yearFounded < 1900 || company.teamMembers < 1) {
				return res.status(400).json({
					message:
						"Startup year founded must be valid and team members must be at least 1.",
				});
			}
		} else if (role === "investor") {
			if (
				!company.companyName ||
				!company.investmentRange ||
				!company.interests ||
				!company.preferredStartupStage ||
				!company.location ||
				!company.locationPreference ||
				!company.websiteOrLinkedin ||
				!company.professionalBio ||
				!company.investorType
			) {
				return res.status(400).json({
					message:
						"Investor registration requires company name, investment range, interests, preferred startup stage, location, location preference, website or LinkedIn, professional bio, and investor type.",
				});
			}

			if (documents.personalVerificationDocuments.length === 0) {
				return res.status(400).json({
					message:
						"Investor registration requires at least one personal verification document reference.",
				});
			}

			if (
				documents.institutionalVerificationDocuments.length === 0 &&
				documents.investorComplianceDocuments.length === 0
			) {
				return res.status(400).json({
					message:
						"Investor registration requires at least one institutional verification or compliance document reference.",
				});
			}
		} else if (role === "mentor") {
			if (
				!company.expertise ||
				company.experienceYears === undefined ||
				!company.specializationTags ||
				!company.availability
			) {
				return res.status(400).json({
					message:
						"Mentor registration requires expertise, years of experience, specialization tags, and availability.",
				});
			}

			if (company.experienceYears < 1) {
				return res
					.status(400)
					.json({ message: "Mentor experience years must be at least 1." });
			}

			if (documents.mentorSupportingDocuments.length === 0) {
				return res.status(400).json({
					message:
						"Mentor registration requires at least one supporting proof reference (CV, certificate, or portfolio).",
				});
			}
		}

		const existingUser = await findUserByEmail(account.email);
		if (existingUser) {
			return res.status(400).json({
				message:
					"This email is already registered. Please login or use a different email.",
			});
		}

		const hashedPassword = await bcrypt.hash(account.password, 12);
		const user = await createUser(
			account.name,
			account.email,
			hashedPassword,
			role,
			account.phone,
			account.preferredLanguage,
			acknowledgements.acceptTerms,
			acknowledgements.acceptPrivacy,
		);

		if (role === "startup") {
			await createStartupProfile(
				user.id,
				company.startupName,
				company.description || company.tagline,
				company.sector,
				company.fundingGoal,
			);

			await upsertStartupOnboardingProfile(user.id, {
				representativeName: account.name,
				workEmail: account.email,
				phone: account.phone,
				preferredLanguage: account.preferredLanguage,
				startupName: company.startupName,
				sector: company.sector,
				tagline: company.tagline,
				startupStage: company.stage,
				startupType: company.type,
				yearFounded: company.yearFounded,
				region: company.region,
				city: company.city,
				teamMembers: company.teamMembers,
				founderRole: company.founderRole,
				website: company.website,
				socialLinks: company.socialLinks,
				shortDescription: company.description,
				termsAccepted: acknowledgements.acceptTerms,
				privacyAccepted: acknowledgements.acceptPrivacy,
			});
		} else if (role === "investor") {
			await createInvestorProfile(
				user.id,
				company.companyName,
				company.investmentRange,
				company.interests,
				company.location,
				company.investorType,
				[
					...documents.personalVerificationDocuments,
					...documents.institutionalVerificationDocuments,
					...documents.investorComplianceDocuments,
				],
				{
					preferredStartupStage: company.preferredStartupStage,
					locationPreference: company.locationPreference,
					websiteOrLinkedin: company.websiteOrLinkedin,
					professionalBio: company.professionalBio,
					personalVerificationDocuments:
						documents.personalVerificationDocuments,
					institutionalVerificationDocuments:
						documents.institutionalVerificationDocuments,
				},
			);
		} else if (role === "mentor") {
			await createMentorProfile(
				user.id,
				company.expertise,
				company.experienceYears,
				company.specializationTags,
				company.availability,
				documents.mentorSupportingDocuments,
			);
		}

		return res.status(201).json({
			message:
				role === "startup"
					? "Registration step 1/2 completed. Upload required documents and submit step 4 for admin review."
					: "Registration submitted successfully. Await admin verification.",
			user: buildPublicUser(user),
			nextStep:
				role === "startup" ? "upload_required_documents" : "pending_review",
			summary: {
				role,
				account: {
					name: account.name,
					email: account.email,
					phone: account.phone,
					preferredLanguage: account.preferredLanguage,
				},
				company,
				documents: {
					identityProofProvided: Boolean(documents.identityProof),
					businessRegistrationProofProvided: Boolean(
						documents.businessRegistrationProof,
					),
					affiliationLetterProvided: Boolean(documents.affiliationLetter),
					additionalDocumentsProvided: Boolean(
						documents.tinCertificate ||
						documents.proofOfAddress ||
						documents.pitchDeck ||
						documents.businessPlan ||
						documents.demoVideo ||
						documents.financialSummary ||
						documents.logo,
					),
				},
			},
		});
	} catch (error) {
		if (error.code === "23505" && error.constraint === "users_email_key") {
			return res.status(400).json({ message: "Email already registered" });
		}
		next(error);
	}
};

// POST /api/auth/login
exports.login = async (req, res, next) => {
	try {
		const { email, password } = req.body;
		const normalizedEmail = normalizeEmail(email || "");

		if (!normalizedEmail || !password) {
			return res
				.status(400)
				.json({ message: "Email and password are required." });
		}

		const user = await findUserByEmail(normalizedEmail);
		if (!user) {
			return res.status(401).json({ message: "Invalid credentials" });
		}

		const isMatch = await bcrypt.compare(password, user.password);
		if (!isMatch) {
			return res.status(401).json({ message: "Invalid credentials" });
		}

		if (user.status === "pending") {
			if (user.role === "startup") {
				const token = generateToken(user);
				return res.status(200).json({
					token,
					user: buildPublicUser(user),
					onboardingOnly: true,
					message:
						"Startup account is pending approval. You can upload required documents before admin review.",
				});
			}

			return res.status(403).json({ message: "Awaiting admin approval" });
		}

		if (user.status === "rejected") {
			return res.status(403).json({ message: "Account rejected" });
		}

		if (user.status !== "approved") {
			return res.status(403).json({ message: "Account is not active" });
		}

		const token = generateToken(user);

		return res.json({
			token,
			user: buildPublicUser(user),
		});
	} catch (error) {
		next(error);
	}
};

// GET /api/auth/me
exports.me = async (req, res) => {
	res.json({ user: req.user });
};
