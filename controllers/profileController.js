const {
	getInvestorProfileByUserId,
	updateInvestorProfileByUserId,
} = require("../models/investorProfileModel");
const {
	getMentorProfileByUserId,
	updateMentorProfileByUserId,
} = require("../models/mentorProfileModel");

const normalizeText = (value) => {
	if (typeof value !== "string") {
		return "";
	}

	return value.trim();
};

const normalizeListText = (value) => {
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

const toInteger = (value) => {
	if (value === undefined || value === null || value === "") {
		return undefined;
	}

	const parsed = Number(value);
	if (!Number.isInteger(parsed) || parsed < 0) {
		return undefined;
	}

	return parsed;
};

exports.getMyProfile = async (req, res, next) => {
	try {
		if (req.user.role === "investor") {
			const profile = await getInvestorProfileByUserId(req.user.id);
			if (!profile) {
				return res.status(404).json({ message: "Investor profile not found." });
			}

			return res.json({ role: "investor", profile });
		}

		if (req.user.role === "mentor") {
			const profile = await getMentorProfileByUserId(req.user.id);
			if (!profile) {
				return res.status(404).json({ message: "Mentor profile not found." });
			}

			return res.json({ role: "mentor", profile });
		}

		return res
			.status(403)
			.json({ message: "Unsupported role for this endpoint." });
	} catch (error) {
		next(error);
	}
};

exports.updateMyProfile = async (req, res, next) => {
	try {
		if (req.user.role === "investor") {
			const existing = await getInvestorProfileByUserId(req.user.id);
			if (!existing) {
				return res.status(404).json({ message: "Investor profile not found." });
			}

			const companyName =
				normalizeText(req.body.companyName) || existing.company_name;
			const range =
				normalizeText(req.body.investmentRange) || existing.investment_range;
			const interests =
				normalizeListText(req.body.interests) || existing.interests;
			const preferredStartupStage =
				normalizeText(req.body.preferredStartupStage) ||
				existing.preferred_startup_stage;
			const location = normalizeText(req.body.location) || existing.location;
			const locationPreference =
				normalizeText(req.body.locationPreference) ||
				existing.location_preference;
			const websiteOrLinkedin =
				normalizeText(req.body.websiteOrLinkedin) ||
				existing.website_or_linkedin;
			const professionalBio =
				normalizeText(req.body.professionalBio) || existing.professional_bio;
			const investorType =
				normalizeText(req.body.investorType) || existing.investor_type;
			const personalVerificationDocuments =
				req.body.personalVerificationDocuments !== undefined
					? normalizeStringArray(req.body.personalVerificationDocuments)
					: existing.personal_verification_documents || [];
			const institutionalVerificationDocuments =
				req.body.institutionalVerificationDocuments !== undefined
					? normalizeStringArray(req.body.institutionalVerificationDocuments)
					: existing.institutional_verification_documents || [];
			const verificationDocuments =
				req.body.verificationDocuments !== undefined
					? normalizeStringArray(req.body.verificationDocuments)
					: existing.verification_documents || [];

			if (!companyName || !range || !interests || !location || !investorType) {
				return res.status(400).json({
					message:
						"companyName, investmentRange, interests, location, and investorType are required.",
				});
			}

			const profile = await updateInvestorProfileByUserId(
				req.user.id,
				companyName,
				range,
				interests,
				location,
				investorType,
				verificationDocuments,
				{
					preferredStartupStage,
					locationPreference,
					websiteOrLinkedin,
					professionalBio,
					personalVerificationDocuments,
					institutionalVerificationDocuments,
				},
			);

			return res.json({ message: "Investor profile updated.", profile });
		}

		if (req.user.role === "mentor") {
			const existing = await getMentorProfileByUserId(req.user.id);
			if (!existing) {
				return res.status(404).json({ message: "Mentor profile not found." });
			}

			const expertise = normalizeText(req.body.expertise) || existing.expertise;
			const experienceYears =
				toInteger(req.body.experienceYears) ?? existing.experience_years;
			const specializationTags =
				normalizeListText(req.body.specializationTags) ||
				existing.specialization_tags;
			const availability =
				normalizeText(req.body.availability) || existing.availability;
			const supportingDocuments =
				req.body.supportingDocuments !== undefined
					? normalizeStringArray(req.body.supportingDocuments)
					: existing.supporting_documents || [];

			if (
				!expertise ||
				experienceYears < 0 ||
				!specializationTags ||
				!availability
			) {
				return res.status(400).json({
					message:
						"expertise, experienceYears, specializationTags, and availability are required.",
				});
			}

			const profile = await updateMentorProfileByUserId(
				req.user.id,
				expertise,
				experienceYears,
				specializationTags,
				availability,
				supportingDocuments,
			);

			return res.json({ message: "Mentor profile updated.", profile });
		}

		return res
			.status(403)
			.json({ message: "Unsupported role for this endpoint." });
	} catch (error) {
		next(error);
	}
};
