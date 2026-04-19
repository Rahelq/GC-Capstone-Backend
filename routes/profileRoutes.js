const express = require("express");
const auth = require("../middleware/authMiddleware");
const { authorize } = require("../middleware/roleMiddleware");
const profileController = require("../controllers/profileController");

const router = express.Router();

router.get(
	"/me",
	auth,
	authorize("investor", "mentor"),
	profileController.getMyProfile,
);

router.patch(
	"/me",
	auth,
	authorize("investor", "mentor"),
	profileController.updateMyProfile,
);

module.exports = router;
