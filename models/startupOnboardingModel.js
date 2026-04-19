const db = require("../config/db");

exports.upsertStartupOnboardingProfile = async (userId, profile) => {
	const result = await db.query(
		`INSERT INTO startup_onboarding_profiles (
			user_id,
			representative_name,
			work_email,
			phone,
			preferred_language,
			startup_name,
			sector,
			tagline,
			startup_stage,
			startup_type,
			year_founded,
			region,
			city,
			team_members,
			founder_role,
			website,
			social_links,
			short_description,
			terms_accepted,
			privacy_accepted,
			verification_status
		)
		VALUES (
			$1, $2, $3, $4, $5,
			$6, $7, $8, $9, $10,
			$11, $12, $13, $14, $15,
			$16, $17, $18, $19, $20,
			'pending'
		)
		ON CONFLICT (user_id)
		DO UPDATE SET
			representative_name = EXCLUDED.representative_name,
			work_email = EXCLUDED.work_email,
			phone = EXCLUDED.phone,
			preferred_language = EXCLUDED.preferred_language,
			startup_name = EXCLUDED.startup_name,
			sector = EXCLUDED.sector,
			tagline = EXCLUDED.tagline,
			startup_stage = EXCLUDED.startup_stage,
			startup_type = EXCLUDED.startup_type,
			year_founded = EXCLUDED.year_founded,
			region = EXCLUDED.region,
			city = EXCLUDED.city,
			team_members = EXCLUDED.team_members,
			founder_role = EXCLUDED.founder_role,
			website = EXCLUDED.website,
			social_links = EXCLUDED.social_links,
			short_description = EXCLUDED.short_description,
			terms_accepted = EXCLUDED.terms_accepted,
			privacy_accepted = EXCLUDED.privacy_accepted,
			updated_at = NOW()
		RETURNING *`,
		[
			userId,
			profile.representativeName,
			profile.workEmail,
			profile.phone,
			profile.preferredLanguage,
			profile.startupName,
			profile.sector,
			profile.tagline,
			profile.startupStage,
			profile.startupType,
			profile.yearFounded,
			profile.region,
			profile.city,
			profile.teamMembers,
			profile.founderRole,
			profile.website,
			profile.socialLinks,
			profile.shortDescription,
			profile.termsAccepted,
			profile.privacyAccepted,
		],
	);

	return result.rows[0];
};

exports.upsertStartupVerificationDocument = async (userId, document) => {
	const result = await db.query(
		`INSERT INTO startup_verification_documents (
			user_id,
			document_type,
			public_id,
			url,
			resource_type,
			file_format,
			bytes,
			original_filename,
			is_required
		)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
		ON CONFLICT (user_id, document_type)
		DO UPDATE SET
			public_id = EXCLUDED.public_id,
			url = EXCLUDED.url,
			resource_type = EXCLUDED.resource_type,
			file_format = EXCLUDED.file_format,
			bytes = EXCLUDED.bytes,
			original_filename = EXCLUDED.original_filename,
			is_required = EXCLUDED.is_required,
			updated_at = NOW()
		RETURNING *`,
		[
			userId,
			document.documentType,
			document.publicId,
			document.url,
			document.resourceType,
			document.format,
			document.bytes,
			document.originalFilename,
			document.isRequired,
		],
	);

	return result.rows[0];
};

exports.getStartupOnboardingStatus = async (userId) => {
	const profileResult = await db.query(
		`SELECT user_id, startup_name, verification_status, terms_accepted, privacy_accepted, created_at, updated_at
		 FROM startup_onboarding_profiles
		 WHERE user_id = $1`,
		[userId],
	);

	const docsResult = await db.query(
		`SELECT document_type, url, is_required, created_at, updated_at
		 FROM startup_verification_documents
		 WHERE user_id = $1
		 ORDER BY created_at DESC`,
		[userId],
	);

	return {
		profile: profileResult.rows[0] || null,
		documents: docsResult.rows,
	};
};

exports.markStartupOnboardingReadyForReview = async (
	userId,
	acceptTerms,
	acceptPrivacy,
) => {
	const result = await db.query(
		`UPDATE startup_onboarding_profiles
		 SET
			terms_accepted = $2,
			privacy_accepted = $3,
			verification_status = 'ready_for_review',
			updated_at = NOW()
		 WHERE user_id = $1
		 RETURNING user_id, startup_name, verification_status, terms_accepted, privacy_accepted, updated_at`,
		[userId, acceptTerms, acceptPrivacy],
	);

	return result.rows[0] || null;
};
