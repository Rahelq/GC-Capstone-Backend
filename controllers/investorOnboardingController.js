const { Readable } = require("stream");
const cloudinary = require("../config/cloudinary");

const PERSONAL_DOCUMENT_TYPES = new Set(["personal_identity", "passport"]);

const INSTITUTIONAL_DOCUMENT_TYPES = new Set([
	"business_registration",
	"trade_license",
	"tin_certificate",
	"authorization_letter",
	"proof_of_address",
]);

const ALL_ALLOWED_DOCUMENT_TYPES = new Set([
	...PERSONAL_DOCUMENT_TYPES,
	...INSTITUTIONAL_DOCUMENT_TYPES,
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

const getDocumentGroup = (documentType) => {
	if (PERSONAL_DOCUMENT_TYPES.has(documentType)) {
		return "personal";
	}

	return "institutional";
};

exports.uploadInvestorDocument = async (req, res, next) => {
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
					"Invalid documentType. Use one of: personal_identity, passport, business_registration, trade_license, tin_certificate, authorization_letter, proof_of_address.",
			});
		}

		const uploadResult = await uploadBufferToCloudinary(req.file.buffer, {
			folder: "startupconnect/investor-documents",
			resource_type: "auto",
			public_id: `${documentType}-${Date.now()}`,
			overwrite: true,
		});

		return res.status(201).json({
			message: "Investor document uploaded successfully.",
			document: {
				documentType,
				documentGroup: getDocumentGroup(documentType),
				reference: uploadResult.secure_url,
				publicId: uploadResult.public_id,
				resourceType: uploadResult.resource_type,
				format: uploadResult.format,
				bytes: uploadResult.bytes,
				originalFilename: req.file.originalname,
			},
		});
	} catch (error) {
		next(error);
	}
};
