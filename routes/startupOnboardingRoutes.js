const express = require("express");
const auth = require("../middleware/authMiddleware");
const { authorize } = require("../middleware/roleMiddleware");
const upload = require("../middleware/uploadMiddleware");
const startupOnboardingController = require("../controllers/startupOnboardingController");

const router = express.Router();

router.get(
	"/me",
	auth,
	authorize("startup"),
	startupOnboardingController.getMyOnboardingStatus,
);

router.post(
	"/documents",
	auth,
	authorize("startup"),
	upload.single("file"),
	startupOnboardingController.uploadVerificationDocument,
);

router.post(
	"/submit",
	auth,
	authorize("startup"),
	startupOnboardingController.submitForApproval,
);

module.exports = router;
