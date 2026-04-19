const { updateUserStatus } = require("../models/userModel");
const db = require("../config/db");

// GET /api/admin/pending
exports.getPendingUsers = async (req, res, next) => {
	try {
		const result = await db.query(
			"SELECT id, name, email, role FROM users WHERE status = 'pending'",
		);
		res.json(result.rows);
	} catch (error) {
		next(error);
	}
};

// GET /api/admin/pending/:userId
exports.getPendingUserDetails = async (req, res, next) => {
	try {
		const { userId } = req.params;

		const userResult = await db.query(
			`SELECT
				id,
				name,
				email,
				phone,
				preferred_language,
				role,
				status,
				terms_accepted,
				privacy_accepted,
				created_at,
				updated_at
			 FROM users
			 WHERE id = $1 AND status = 'pending'`,
			[userId],
		);

		const user = userResult.rows[0];
		if (!user) {
			return res.status(404).json({ message: "Pending user not found" });
		}

		let roleProfile = null;
		let startupOnboarding = null;
		let startupDocuments = [];

		if (user.role === "startup") {
			const startupProfileResult = await db.query(
				`SELECT id, user_id, startup_name, description, category, funding_goal, created_at, updated_at
				 FROM startup_profiles
				 WHERE user_id = $1`,
				[userId],
			);

			const onboardingResult = await db.query(
				`SELECT
					id,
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
					verification_status,
					terms_accepted,
					privacy_accepted,
					created_at,
					updated_at
				 FROM startup_onboarding_profiles
				 WHERE user_id = $1`,
				[userId],
			);

			const documentsResult = await db.query(
				`SELECT
					id,
					user_id,
					document_type,
					url,
					resource_type,
					file_format,
					bytes,
					original_filename,
					is_required,
					created_at,
					updated_at
				 FROM startup_verification_documents
				 WHERE user_id = $1
				 ORDER BY created_at DESC`,
				[userId],
			);

			roleProfile = startupProfileResult.rows[0] || null;
			startupOnboarding = onboardingResult.rows[0] || null;
			startupDocuments = documentsResult.rows;
		} else if (user.role === "investor") {
			const investorResult = await db.query(
				`SELECT
					id,
					user_id,
					company_name,
					investment_range,
					interests,
					preferred_startup_stage,
					location,
					location_preference,
					website_or_linkedin,
					professional_bio,
					investor_type,
					verification_tier,
					verification_documents,
					personal_verification_documents,
					institutional_verification_documents,
					created_at,
					updated_at
				 FROM investor_profiles
				 WHERE user_id = $1`,
				[userId],
			);

			roleProfile = investorResult.rows[0] || null;
		} else if (user.role === "mentor") {
			const mentorResult = await db.query(
				`SELECT
					id,
					user_id,
					expertise,
					experience_years,
					specialization_tags,
					availability,
					verification_tier,
					supporting_documents,
					created_at,
					updated_at
				 FROM mentor_profiles
				 WHERE user_id = $1`,
				[userId],
			);

			roleProfile = mentorResult.rows[0] || null;
		}

		return res.json({
			user,
			roleProfile,
			startupOnboarding,
			startupDocuments,
		});
	} catch (error) {
		next(error);
	}
};

// PUT /api/admin/approve/:userId
exports.approveUser = async (req, res, next) => {
	try {
		const { userId } = req.params;

		const existing = await db.query(
			"SELECT status, role FROM users WHERE id = $1",
			[userId],
		);

		if (!existing.rows[0]) {
			return res.status(404).json({ message: "User not found" });
		}

		if (existing.rows[0].status !== "pending") {
			return res
				.status(400)
				.json({ message: "Only pending users can be approved" });
		}

		if (existing.rows[0].role === "startup") {
			const onboarding = await db.query(
				`SELECT verification_status, terms_accepted, privacy_accepted
         FROM startup_onboarding_profiles
         WHERE user_id = $1`,
				[userId],
			);

			if (!onboarding.rows[0]) {
				return res.status(400).json({
					message:
						"Startup onboarding not found. Complete registration and documents first",
				});
			}

			const profile = onboarding.rows[0];
			if (profile.verification_status !== "ready_for_review") {
				return res.status(400).json({
					message:
						"Startup must submit step 4 (review and submit) before approval",
				});
			}

			if (!profile.terms_accepted || !profile.privacy_accepted) {
				return res.status(400).json({
					message: "Startup must accept terms and privacy before approval",
				});
			}

			const requiredDocs = await db.query(
				`SELECT COUNT(*)::int AS count
         FROM startup_verification_documents
         WHERE user_id = $1
           AND document_type = ANY($2::text[])`,
				[
					userId,
					["founder_identity", "business_registration", "affiliation_letter"],
				],
			);

			if (requiredDocs.rows[0].count < 3) {
				return res.status(400).json({
					message: "Startup must upload all required documents before approval",
				});
			}
		}

		const user = await updateUserStatus(userId, "approved");
		res.json({ message: "User approved", user });
	} catch (error) {
		next(error);
	}
};

// PUT /api/admin/reject/:userId
exports.rejectUser = async (req, res, next) => {
	try {
		const { userId } = req.params;

		const existing = await db.query("SELECT status FROM users WHERE id = $1", [
			userId,
		]);

		if (!existing.rows[0]) {
			return res.status(404).json({ message: "User not found" });
		}

		if (existing.rows[0].status !== "pending") {
			return res
				.status(400)
				.json({ message: "Only pending users can be rejected" });
		}

		const user = await updateUserStatus(userId, "rejected");
		res.json({ message: "User rejected", user });
	} catch (error) {
		next(error);
	}
};

// PUT /api/admin/verification-tier/:userId
exports.updateVerificationTier = async (req, res, next) => {
	try {
		const { userId } = req.params;
		const tier = String(req.body?.tier || "").trim();

		if (!["basic_verified", "full_verified"].includes(tier)) {
			return res.status(400).json({
				message: "tier must be either basic_verified or full_verified",
			});
		}

		const userResult = await db.query(
			"SELECT id, role FROM users WHERE id = $1",
			[userId],
		);

		const user = userResult.rows[0];
		if (!user) {
			return res.status(404).json({ message: "User not found" });
		}

		if (user.role !== "investor" && user.role !== "mentor") {
			return res.status(400).json({
				message:
					"Verification tier is supported only for investor and mentor users.",
			});
		}

		const tableName =
			user.role === "investor" ? "investor_profiles" : "mentor_profiles";
		const result = await db.query(
			`UPDATE ${tableName}
			 SET verification_tier = $2, updated_at = NOW()
			 WHERE user_id = $1
			 RETURNING user_id, verification_tier, updated_at`,
			[userId, tier],
		);

		if (!result.rows[0]) {
			return res.status(404).json({
				message: `${user.role} profile not found for this user`,
			});
		}

		return res.json({
			message: "Verification tier updated",
			profile: result.rows[0],
		});
	} catch (error) {
		next(error);
	}
};

// GET /api/admin/audit/access
exports.getAccessAuditLogs = async (req, res, next) => {
	try {
		const startupUserId = Number(req.query.startupUserId) || null;
		const actorUserId = Number(req.query.actorUserId) || null;
		const action = String(req.query.action || "").trim() || null;
		const limit = Math.min(Number(req.query.limit) || 100, 500);

		const result = await db.query(
			`SELECT
				id,
				startup_user_id,
				actor_user_id,
				actor_role,
				request_id,
				action,
				document_type,
				ip_address,
				user_agent,
				metadata,
				created_at
			 FROM sensitive_access_audit_logs
			 WHERE ($1::int IS NULL OR startup_user_id = $1)
			   AND ($2::int IS NULL OR actor_user_id = $2)
			   AND ($3::text IS NULL OR action = $3)
			 ORDER BY created_at DESC
			 LIMIT $4`,
			[startupUserId, actorUserId, action, limit],
		);

		return res.json(result.rows);
	} catch (error) {
		next(error);
	}
};

// POST /api/admin/enforcement/warn/:userId
exports.warnUser = async (req, res, next) => {
	try {
		const { userId } = req.params;
		const reason = String(req.body?.reason || "").trim();
		const channel = String(req.body?.channel || "in_app").trim();

		if (!reason) {
			return res.status(400).json({ message: "reason is required" });
		}

		if (!["in_app", "email", "both"].includes(channel)) {
			return res
				.status(400)
				.json({ message: "channel must be in_app, email, or both" });
		}

		const target = await db.query("SELECT id FROM users WHERE id = $1", [
			userId,
		]);
		if (!target.rows[0]) {
			return res.status(404).json({ message: "User not found" });
		}

		const result = await db.query(
			`INSERT INTO admin_user_enforcement_actions (
				target_user_id,
				admin_user_id,
				action_type,
				channel,
				reason
			)
			VALUES ($1, $2, 'warning', $3, $4)
			RETURNING *`,
			[userId, req.user.id, channel, reason],
		);

		return res.status(201).json({
			message: "Warning recorded for user",
			action: result.rows[0],
		});
	} catch (error) {
		next(error);
	}
};

// PUT /api/admin/enforcement/block/:userId
exports.blockUser = async (req, res, next) => {
	try {
		const { userId } = req.params;
		const reason = String(req.body?.reason || "Policy violation").trim();

		const targetResult = await db.query(
			"SELECT id, is_blocked FROM users WHERE id = $1",
			[userId],
		);
		const target = targetResult.rows[0];
		if (!target) {
			return res.status(404).json({ message: "User not found" });
		}

		if (target.is_blocked) {
			return res.status(400).json({ message: "User is already blocked" });
		}

		const userUpdate = await db.query(
			`UPDATE users
			 SET is_blocked = TRUE,
				 blocked_reason = $2,
				 blocked_at = NOW(),
				 updated_at = NOW()
			 WHERE id = $1
			 RETURNING id, name, email, role, status, is_blocked, blocked_reason, blocked_at`,
			[userId, reason],
		);

		await db.query(
			`INSERT INTO admin_user_enforcement_actions (
				target_user_id,
				admin_user_id,
				action_type,
				channel,
				reason
			)
			VALUES ($1, $2, 'block', 'in_app', $3)`,
			[userId, req.user.id, reason],
		);

		return res.json({
			message: "User blocked",
			user: userUpdate.rows[0],
		});
	} catch (error) {
		next(error);
	}
};

// PUT /api/admin/enforcement/unblock/:userId
exports.unblockUser = async (req, res, next) => {
	try {
		const { userId } = req.params;
		const reason = String(req.body?.reason || "Reviewed and restored").trim();

		const targetResult = await db.query(
			"SELECT id, is_blocked FROM users WHERE id = $1",
			[userId],
		);
		const target = targetResult.rows[0];
		if (!target) {
			return res.status(404).json({ message: "User not found" });
		}

		if (!target.is_blocked) {
			return res.status(400).json({ message: "User is not blocked" });
		}

		const userUpdate = await db.query(
			`UPDATE users
			 SET is_blocked = FALSE,
				 blocked_reason = NULL,
				 blocked_at = NULL,
				 updated_at = NOW()
			 WHERE id = $1
			 RETURNING id, name, email, role, status, is_blocked, blocked_reason, blocked_at`,
			[userId],
		);

		await db.query(
			`INSERT INTO admin_user_enforcement_actions (
				target_user_id,
				admin_user_id,
				action_type,
				channel,
				reason
			)
			VALUES ($1, $2, 'unblock', 'in_app', $3)`,
			[userId, req.user.id, reason],
		);

		return res.json({
			message: "User unblocked",
			user: userUpdate.rows[0],
		});
	} catch (error) {
		next(error);
	}
};

// GET /api/admin/enforcement/actions
exports.getEnforcementActions = async (req, res, next) => {
	try {
		const targetUserId = Number(req.query.targetUserId) || null;
		const actionType = String(req.query.actionType || "").trim() || null;
		const limit = Math.min(Number(req.query.limit) || 100, 500);

		const result = await db.query(
			`SELECT
				a.id,
				a.target_user_id,
				target.email AS target_email,
				a.admin_user_id,
				admin.email AS admin_email,
				a.action_type,
				a.channel,
				a.reason,
				a.created_at
			 FROM admin_user_enforcement_actions a
			 JOIN users target ON target.id = a.target_user_id
			 JOIN users admin ON admin.id = a.admin_user_id
			 WHERE ($1::int IS NULL OR a.target_user_id = $1)
			   AND ($2::text IS NULL OR a.action_type = $2)
			 ORDER BY a.created_at DESC
			 LIMIT $3`,
			[targetUserId, actionType, limit],
		);

		return res.json(result.rows);
	} catch (error) {
		next(error);
	}
};

// POST /api/admin/enforcement/content-remove/:userId
exports.recordContentRemoval = async (req, res, next) => {
	try {
		const { userId } = req.params;
		const reason = String(
			req.body?.reason || "Content policy violation",
		).trim();
		const contentType = String(req.body?.contentType || "unspecified").trim();
		const contentId = String(req.body?.contentId || "unknown").trim();

		const target = await db.query("SELECT id FROM users WHERE id = $1", [
			userId,
		]);
		if (!target.rows[0]) {
			return res.status(404).json({ message: "User not found" });
		}

		const result = await db.query(
			`INSERT INTO admin_user_enforcement_actions (
				target_user_id,
				admin_user_id,
				action_type,
				channel,
				reason
			)
			VALUES ($1, $2, 'content_remove', 'in_app', $3)
			RETURNING *`,
			[
				userId,
				req.user.id,
				`${reason} | contentType=${contentType} | contentId=${contentId}`,
			],
		);

		return res.status(201).json({
			message:
				"Content removal action recorded. Hook this to your content service deletion logic when content modules are added.",
			action: result.rows[0],
		});
	} catch (error) {
		next(error);
	}
};
