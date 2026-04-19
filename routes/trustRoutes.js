const express = require("express");
const auth = require("../middleware/authMiddleware");
const { authorize } = require("../middleware/roleMiddleware");
const trustController = require("../controllers/trustController");

const router = express.Router();

router.post(
	"/nda/accept",
	auth,
	authorize("investor", "mentor"),
	trustController.acceptNda,
);

router.post(
	"/access-requests",
	auth,
	authorize("investor", "mentor"),
	trustController.createSensitiveAccessRequest,
);

router.get(
	"/access-requests/me",
	auth,
	authorize("investor", "mentor"),
	trustController.getMySensitiveAccessRequests,
);

router.get(
	"/startup/access-requests",
	auth,
	authorize("startup"),
	trustController.getStartupIncomingAccessRequests,
);

router.put(
	"/startup/access-requests/:requestId",
	auth,
	authorize("startup"),
	trustController.reviewSensitiveAccessRequest,
);

router.post(
	"/access-events",
	auth,
	authorize("investor", "mentor"),
	trustController.logSensitiveAccessEvent,
);

module.exports = router;
