const db = require("../config/db");

const ALLOWED_REQUESTER_ROLES = new Set(["investor", "mentor"]);
const ALLOWED_SENSITIVE_DOCUMENT_TYPES = new Set([
	"pitch_deck",
	"business_plan",
	"financial_summary",
	"demo_video",
]);
const ALLOWED_ACCESS_ACTIONS = new Set(["view", "download"]);

const logAudit = async ({
	startupUserId,
	actorUserId,
	actorRole,
	requestId,
	action,
	documentType,
	ipAddress,
	userAgent,
	metadata,
}) => {
	await db.query(
		`INSERT INTO sensitive_access_audit_logs (
			startup_user_id,
			actor_user_id,
			actor_role,
			request_id,
			action,
			document_type,
			ip_address,
			user_agent,
			metadata
		)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)`,
		[
			startupUserId || null,
			actorUserId || null,
			actorRole || null,
			requestId || null,
			action,
			documentType || null,
			ipAddress || null,
			userAgent || null,
			JSON.stringify(metadata || {}),
		],
	);
};

const getVerificationTier = async (userId, role) => {
	if (role === "investor") {
		const result = await db.query(
			"SELECT verification_tier FROM investor_profiles WHERE user_id = $1",
			[userId],
		);
		return result.rows[0]?.verification_tier;
	}

	if (role === "mentor") {
		const result = await db.query(
			"SELECT verification_tier FROM mentor_profiles WHERE user_id = $1",
			[userId],
		);
		return result.rows[0]?.verification_tier;
	}

	return null;
};

// POST /api/trust/nda/accept
exports.acceptNda = async (req, res, next) => {
	try {
		if (!ALLOWED_REQUESTER_ROLES.has(req.user.role)) {
			return res
				.status(403)
				.json({ message: "Only investors and mentors can accept NDA." });
		}

		const startupUserId = Number(req.body.startupUserId);
		const ndaVersion = String(req.body.ndaVersion || "").trim();
		const documentScope = String(
			req.body.documentScope || "sensitive_documents",
		).trim();

		if (!startupUserId || !ndaVersion) {
			return res
				.status(400)
				.json({ message: "startupUserId and ndaVersion are required." });
		}

		const startupUser = await db.query(
			"SELECT id, role, status FROM users WHERE id = $1",
			[startupUserId],
		);

		if (!startupUser.rows[0] || startupUser.rows[0].role !== "startup") {
			return res.status(404).json({ message: "Startup user not found." });
		}

		if (startupUser.rows[0].status !== "approved") {
			return res
				.status(400)
				.json({ message: "NDA can be accepted only for approved startups." });
		}

		const result = await db.query(
			`INSERT INTO nda_acceptances (
				user_id,
				startup_user_id,
				nda_version,
				document_scope,
				accepted_ip,
				accepted_user_agent
			)
			VALUES ($1, $2, $3, $4, $5, $6)
			ON CONFLICT (user_id, startup_user_id, nda_version)
			DO UPDATE SET
				document_scope = EXCLUDED.document_scope,
				accepted_ip = EXCLUDED.accepted_ip,
				accepted_user_agent = EXCLUDED.accepted_user_agent,
				accepted_at = NOW()
			RETURNING *`,
			[
				req.user.id,
				startupUserId,
				ndaVersion,
				documentScope,
				req.ip,
				req.get("user-agent") || null,
			],
		);

		await logAudit({
			startupUserId,
			actorUserId: req.user.id,
			actorRole: req.user.role,
			action: "nda_accepted",
			ipAddress: req.ip,
			userAgent: req.get("user-agent"),
			metadata: { ndaVersion, documentScope },
		});

		return res.status(201).json({
			message: "NDA accepted successfully.",
			ndaAcceptance: result.rows[0],
		});
	} catch (error) {
		next(error);
	}
};

// POST /api/trust/access-requests
exports.createSensitiveAccessRequest = async (req, res, next) => {
	try {
		if (!ALLOWED_REQUESTER_ROLES.has(req.user.role)) {
			return res.status(403).json({
				message: "Only investors and mentors can request sensitive access.",
			});
		}

		const startupUserId = Number(req.body.startupUserId);
		const documentType = String(req.body.documentType || "").trim();
		const purpose = String(req.body.purpose || "").trim();

		if (!startupUserId || !documentType || !purpose) {
			return res.status(400).json({
				message: "startupUserId, documentType, and purpose are required.",
			});
		}

		if (!ALLOWED_SENSITIVE_DOCUMENT_TYPES.has(documentType)) {
			return res.status(400).json({
				message:
					"Invalid documentType. Use one of: pitch_deck, business_plan, financial_summary, demo_video.",
			});
		}

		const tier = await getVerificationTier(req.user.id, req.user.role);
		if (tier !== "full_verified") {
			return res.status(403).json({
				message:
					"Sensitive access requires full verification tier. Contact admin for full_verified status.",
			});
		}

		const ndaResult = await db.query(
			`SELECT id FROM nda_acceptances
			 WHERE user_id = $1 AND startup_user_id = $2
			 ORDER BY accepted_at DESC
			 LIMIT 1`,
			[req.user.id, startupUserId],
		);
		if (!ndaResult.rows[0]) {
			return res.status(403).json({
				message:
					"NDA must be accepted before requesting access to sensitive documents.",
			});
		}

		const startupUser = await db.query(
			"SELECT id, role, status FROM users WHERE id = $1",
			[startupUserId],
		);
		if (!startupUser.rows[0] || startupUser.rows[0].role !== "startup") {
			return res.status(404).json({ message: "Startup user not found." });
		}

		const requestResult = await db.query(
			`INSERT INTO sensitive_access_requests (
				startup_user_id,
				requester_user_id,
				requester_role,
				document_type,
				purpose,
				status
			)
			VALUES ($1, $2, $3, $4, $5, 'pending')
			RETURNING *`,
			[startupUserId, req.user.id, req.user.role, documentType, purpose],
		);

		await logAudit({
			startupUserId,
			actorUserId: req.user.id,
			actorRole: req.user.role,
			requestId: requestResult.rows[0].id,
			action: "access_request_created",
			documentType,
			ipAddress: req.ip,
			userAgent: req.get("user-agent"),
			metadata: { purpose },
		});

		return res.status(201).json({
			message: "Sensitive access request submitted.",
			request: requestResult.rows[0],
		});
	} catch (error) {
		next(error);
	}
};

// GET /api/trust/access-requests/me
exports.getMySensitiveAccessRequests = async (req, res, next) => {
	try {
		const result = await db.query(
			`SELECT *
			 FROM sensitive_access_requests
			 WHERE requester_user_id = $1
			 ORDER BY created_at DESC`,
			[req.user.id],
		);

		return res.json(result.rows);
	} catch (error) {
		next(error);
	}
};

// GET /api/trust/startup/access-requests
exports.getStartupIncomingAccessRequests = async (req, res, next) => {
	try {
		if (req.user.role !== "startup") {
			return res
				.status(403)
				.json({ message: "Only startup users can review incoming requests." });
		}

		const result = await db.query(
			`SELECT
				r.*,
				u.name AS requester_name,
				u.email AS requester_email
			 FROM sensitive_access_requests r
			 JOIN users u ON u.id = r.requester_user_id
			 WHERE r.startup_user_id = $1
			 ORDER BY r.created_at DESC`,
			[req.user.id],
		);

		return res.json(result.rows);
	} catch (error) {
		next(error);
	}
};

// PUT /api/trust/startup/access-requests/:requestId
exports.reviewSensitiveAccessRequest = async (req, res, next) => {
	try {
		if (req.user.role !== "startup") {
			return res
				.status(403)
				.json({ message: "Only startup users can review access requests." });
		}

		const requestId = Number(req.params.requestId);
		const decision = String(req.body.decision || "")
			.trim()
			.toLowerCase();
		const reviewNote = String(req.body.reviewNote || "").trim();

		if (!requestId || !["approve", "reject"].includes(decision)) {
			return res.status(400).json({
				message: "requestId and decision (approve/reject) are required.",
			});
		}

		const existing = await db.query(
			`SELECT * FROM sensitive_access_requests
			 WHERE id = $1 AND startup_user_id = $2`,
			[requestId, req.user.id],
		);

		if (!existing.rows[0]) {
			return res.status(404).json({ message: "Access request not found." });
		}

		if (existing.rows[0].status !== "pending") {
			return res
				.status(400)
				.json({ message: "Only pending requests can be reviewed." });
		}

		const nextStatus = decision === "approve" ? "approved" : "rejected";
		const result = await db.query(
			`UPDATE sensitive_access_requests
			 SET
				status = $2,
				review_note = $3,
				reviewed_by = $4,
				reviewed_at = NOW(),
				updated_at = NOW()
			 WHERE id = $1
			 RETURNING *`,
			[requestId, nextStatus, reviewNote || null, req.user.id],
		);

		await logAudit({
			startupUserId: req.user.id,
			actorUserId: req.user.id,
			actorRole: req.user.role,
			requestId,
			action:
				nextStatus === "approved"
					? "access_request_approved"
					: "access_request_rejected",
			documentType: result.rows[0].document_type,
			ipAddress: req.ip,
			userAgent: req.get("user-agent"),
			metadata: { reviewNote: reviewNote || null },
		});

		return res.json({
			message:
				nextStatus === "approved"
					? "Access request approved."
					: "Access request rejected.",
			request: result.rows[0],
		});
	} catch (error) {
		next(error);
	}
};

// POST /api/trust/access-events
exports.logSensitiveAccessEvent = async (req, res, next) => {
	try {
		if (!ALLOWED_REQUESTER_ROLES.has(req.user.role)) {
			return res
				.status(403)
				.json({ message: "Only investors and mentors can log access events." });
		}

		const requestId = Number(req.body.requestId);
		const action = String(req.body.action || "")
			.trim()
			.toLowerCase();

		if (!requestId || !ALLOWED_ACCESS_ACTIONS.has(action)) {
			return res
				.status(400)
				.json({
					message: "requestId and action (view/download) are required.",
				});
		}

		const requestResult = await db.query(
			`SELECT * FROM sensitive_access_requests
			 WHERE id = $1 AND requester_user_id = $2`,
			[requestId, req.user.id],
		);

		const request = requestResult.rows[0];
		if (!request) {
			return res.status(404).json({ message: "Access request not found." });
		}

		if (request.status !== "approved") {
			return res
				.status(403)
				.json({
					message: "Only approved requests can access sensitive files.",
				});
		}

		await logAudit({
			startupUserId: request.startup_user_id,
			actorUserId: req.user.id,
			actorRole: req.user.role,
			requestId,
			action:
				action === "view" ? "sensitive_doc_view" : "sensitive_doc_download",
			documentType: request.document_type,
			ipAddress: req.ip,
			userAgent: req.get("user-agent"),
			metadata: { requestStatus: request.status },
		});

		return res.json({ message: "Access event logged." });
	} catch (error) {
		next(error);
	}
};
