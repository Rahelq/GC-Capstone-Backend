const express = require("express");
const upload = require("../middleware/uploadMiddleware");
const investorOnboardingController = require("../controllers/investorOnboardingController");

const router = express.Router();

router.post(
	"/documents",
	upload.single("file"),
	investorOnboardingController.uploadInvestorDocument,
);

module.exports = router;
