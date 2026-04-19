const db = require("../config/db");

exports.createInvestorProfile = async (
	userId,
	companyName,
	range,
	interests,
	location,
	investorType,
	verificationDocuments,
	extraDetails = {},
) => {
	const {
		preferredStartupStage,
		locationPreference,
		websiteOrLinkedin,
		professionalBio,
		personalVerificationDocuments,
		institutionalVerificationDocuments,
	} = extraDetails;

	const personalDocs = personalVerificationDocuments || [];
	const institutionalDocs = institutionalVerificationDocuments || [];
	const combinedVerificationDocuments = [
		...personalDocs,
		...institutionalDocs,
		...(verificationDocuments || []),
	];

	const result = await db.query(
		`INSERT INTO investor_profiles (
      user_id,
      company_name,
      investment_range,
      interests,
      location,
      investor_type,
      preferred_startup_stage,
      location_preference,
      website_or_linkedin,
      professional_bio,
      verification_documents,
      personal_verification_documents,
      institutional_verification_documents
    )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12::jsonb, $13::jsonb) RETURNING *`,
		[
			userId,
			companyName,
			range,
			interests,
			location,
			investorType,
			preferredStartupStage || "unspecified",
			locationPreference || "unspecified",
			websiteOrLinkedin || null,
			professionalBio || null,
			JSON.stringify(combinedVerificationDocuments),
			JSON.stringify(personalDocs),
			JSON.stringify(institutionalDocs),
		],
	);
	return result.rows[0];
};

exports.getInvestorProfileByUserId = async (userId) => {
	const result = await db.query(
		`SELECT * FROM investor_profiles WHERE user_id = $1 LIMIT 1`,
		[userId],
	);

	return result.rows[0] || null;
};

exports.updateInvestorProfileByUserId = async (
	userId,
	companyName,
	range,
	interests,
	location,
	investorType,
	verificationDocuments,
	extraDetails = {},
) => {
	const {
		preferredStartupStage,
		locationPreference,
		websiteOrLinkedin,
		professionalBio,
		personalVerificationDocuments,
		institutionalVerificationDocuments,
	} = extraDetails;

	const personalDocs = personalVerificationDocuments || [];
	const institutionalDocs = institutionalVerificationDocuments || [];
	const combinedVerificationDocuments = [
		...personalDocs,
		...institutionalDocs,
		...(verificationDocuments || []),
	];

	const result = await db.query(
		`UPDATE investor_profiles
		 SET company_name = $2,
		     investment_range = $3,
		     interests = $4,
		     location = $5,
		     investor_type = $6,
		     preferred_startup_stage = $7,
		     location_preference = $8,
		     website_or_linkedin = $9,
		     professional_bio = $10,
		     verification_documents = $11::jsonb,
		     personal_verification_documents = $12::jsonb,
		     institutional_verification_documents = $13::jsonb,
		     updated_at = NOW()
		 WHERE user_id = $1
		 RETURNING *`,
		[
			userId,
			companyName,
			range,
			interests,
			location,
			investorType,
			preferredStartupStage || "unspecified",
			locationPreference || "unspecified",
			websiteOrLinkedin || null,
			professionalBio || null,
			JSON.stringify(combinedVerificationDocuments),
			JSON.stringify(personalDocs),
			JSON.stringify(institutionalDocs),
		],
	);

	return result.rows[0] || null;
};
