const { Readable } = require("stream");
const cloudinary = require("../config/cloudinary");
const {
	upsertStartupVerificationDocument,
	getStartupOnboardingStatus,
	markStartupOnboardingReadyForReview,
} = require("../models/startupOnboardingModel");

const REQUIRED_DOCUMENT_TYPES = new Set([
	"founder_identity",
	"business_registration",
	"affiliation_letter",
]);

const INITIAL_ONBOARDING_OPTIONAL_TYPES = new Set([
	"tin_certificate",
	"proof_of_address",
	"startup_logo",
]);

const POST_APPROVAL_DOCUMENT_TYPES = new Set([
	"pitch_deck",
	"business_plan",
	"demo_video",
	"financial_summary",
]);

const ALL_ALLOWED_DOCUMENT_TYPES = new Set([
	...REQUIRED_DOCUMENT_TYPES,
	...INITIAL_ONBOARDING_OPTIONAL_TYPES,
	...POST_APPROVAL_DOCUMENT_TYPES,
]);

const isCloudinaryConfigured = () => {
	return Boolean(
		process.env.CLOUD_NAME &&
		process.env.CLOUD_API_KEY &&
		process.env.CLOUD_API_SECRET,
	);
};

const uploadBufferToCloudinary = (buffer, options) => {
	return new Promise((resolve, reject) => {
		const stream = cloudinary.uploader.upload_stream(
			options,
			(error, result) => {
				if (error) {
					return reject(error);
				}

				resolve(result);
			},
		);

		Readable.from(buffer).pipe(stream);
	});
};

exports.uploadVerificationDocument = async (req, res, next) => {
	try {
		if (!isCloudinaryConfigured()) {
			return res.status(503).json({
				message:
					"File upload is not configured. Set CLOUD_NAME, CLOUD_API_KEY, and CLOUD_API_SECRET.",
			});
		}

		if (!req.file) {
			return res.status(400).json({ message: "Document file is required." });
		}

		const documentType = String(req.body.documentType || "").trim();
		if (!ALL_ALLOWED_DOCUMENT_TYPES.has(documentType)) {
			return res.status(400).json({
				message:
					"Invalid documentType. Use one of: founder_identity, business_registration, affiliation_letter, tin_certificate, proof_of_address, startup_logo, pitch_deck, business_plan, demo_video, financial_summary.",
			});
		}

		if (
			req.user.status === "pending" &&
			POST_APPROVAL_DOCUMENT_TYPES.has(documentType)
		) {
			return res.status(400).json({
				message:
					"This document can be uploaded after admin approval from startup profile/dashboard.",
			});
		}

		const uploadResult = await uploadBufferToCloudinary(req.file.buffer, {
			folder: `startupconnect/verifications/${req.user.id}`,
			resource_type: "auto",
			public_id: `${documentType}-${Date.now()}`,
			overwrite: true,
		});

		const savedDocument = await upsertStartupVerificationDocument(req.user.id, {
			documentType,
			publicId: uploadResult.public_id,
			url: uploadResult.secure_url,
			resourceType: uploadResult.resource_type,
			format: uploadResult.format,
			bytes: uploadResult.bytes,
			originalFilename: req.file.originalname,
			isRequired: REQUIRED_DOCUMENT_TYPES.has(documentType),
		});

		return res.status(201).json({
			message: "Verification document uploaded successfully.",
			document: savedDocument,
		});
	} catch (error) {
		next(error);
	}
};

exports.submitForApproval = async (req, res, next) => {
	try {
		if (req.user.status !== "pending") {
			return res.status(400).json({
				message:
					"Only pending startup accounts can submit onboarding for approval.",
			});
		}

		const acceptTerms = Boolean(req.body?.acknowledgements?.acceptTerms);
		const acceptPrivacy = Boolean(req.body?.acknowledgements?.acceptPrivacy);

		if (!acceptTerms || !acceptPrivacy) {
			return res.status(400).json({
				message:
					"Step 4 requires accepting terms of service and privacy policy before submission.",
			});
		}

		const status = await getStartupOnboardingStatus(req.user.id);
		if (!status.profile) {
			return res.status(404).json({
				message:
					"Startup onboarding profile not found. Complete registration first.",
			});
		}

		const uploadedTypes = new Set(
			status.documents.map((document) => document.document_type),
		);
		const missingRequired = [...REQUIRED_DOCUMENT_TYPES].filter(
			(type) => !uploadedTypes.has(type),
		);

		if (missingRequired.length > 0) {
			return res.status(400).json({
				message: "Upload all required documents before final submission.",
				missingRequired,
			});
		}

		const profile = await markStartupOnboardingReadyForReview(
			req.user.id,
			acceptTerms,
			acceptPrivacy,
		);

		return res.json({
			message: "Startup registration submitted for admin approval.",
			profile,
		});
	} catch (error) {
		next(error);
	}
};

exports.getMyOnboardingStatus = async (req, res, next) => {
	try {
		const status = await getStartupOnboardingStatus(req.user.id);
		return res.json(status);
	} catch (error) {
		next(error);
	}
};
