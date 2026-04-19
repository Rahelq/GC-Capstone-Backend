const multer = require("multer");

const ALLOWED_MIME_TYPES = new Set([
	"application/pdf",
	"image/jpeg",
	"image/png",
	"image/webp",
	"video/mp4",
]);

const upload = multer({
	storage: multer.memoryStorage(),
	limits: {
		fileSize: 10 * 1024 * 1024,
	},
	fileFilter: (req, file, cb) => {
		if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
			return cb(
				new Error("Unsupported file type. Allowed: PDF, JPG, PNG, WEBP, MP4."),
			);
		}

		cb(null, true);
	},
});

module.exports = upload;
