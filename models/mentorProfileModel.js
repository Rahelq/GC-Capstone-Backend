const db = require("../config/db");

exports.createMentorProfile = async (
	userId,
	expertise,
	years,
	specializationTags,
	availability,
	supportingDocuments,
) => {
	const result = await db.query(
		`INSERT INTO mentor_profiles (
      user_id,
      expertise,
      experience_years,
      specialization_tags,
      availability,
      supporting_documents
    )
     VALUES ($1, $2, $3, $4, $5, $6::jsonb) RETURNING *`,
		[
			userId,
			expertise,
			years,
			specializationTags,
			availability,
			JSON.stringify(supportingDocuments || []),
		],
	);
	return result.rows[0];
};

exports.getMentorProfileByUserId = async (userId) => {
	const result = await db.query(
		`SELECT * FROM mentor_profiles WHERE user_id = $1 LIMIT 1`,
		[userId],
	);

	return result.rows[0] || null;
};

exports.updateMentorProfileByUserId = async (
	userId,
	expertise,
	experienceYears,
	specializationTags,
	availability,
	supportingDocuments,
) => {
	const result = await db.query(
		`UPDATE mentor_profiles
		 SET expertise = $2,
		     experience_years = $3,
		     specialization_tags = $4,
		     availability = $5,
		     supporting_documents = $6::jsonb,
		     updated_at = NOW()
		 WHERE user_id = $1
		 RETURNING *`,
		[
			userId,
			expertise,
			experienceYears,
			specializationTags,
			availability,
			JSON.stringify(supportingDocuments || []),
		],
	);

	return result.rows[0] || null;
};
