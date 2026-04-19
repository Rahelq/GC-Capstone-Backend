const express = require("express");
const { authorize } = require("../middleware/roleMiddleware");
const auth = require("../middleware/authMiddleware");
const adminController = require("../controllers/adminController");
const router = express.Router();

router.get(
	"/pending",
	auth,
	authorize("admin"),
	adminController.getPendingUsers,
);
router.get(
	"/pending/:userId",
	auth,
	authorize("admin"),
	adminController.getPendingUserDetails,
);
router.put(
	"/approve/:userId",
	auth,
	authorize("admin"),
	adminController.approveUser,
);
router.put(
	"/reject/:userId",
	auth,
	authorize("admin"),
	adminController.rejectUser,
);
router.put(
	"/verification-tier/:userId",
	auth,
	authorize("admin"),
	adminController.updateVerificationTier,
);
router.get(
	"/audit/access",
	auth,
	authorize("admin"),
	adminController.getAccessAuditLogs,
);
router.post(
	"/enforcement/warn/:userId",
	auth,
	authorize("admin"),
	adminController.warnUser,
);
router.put(
	"/enforcement/block/:userId",
	auth,
	authorize("admin"),
	adminController.blockUser,
);
router.put(
	"/enforcement/unblock/:userId",
	auth,
	authorize("admin"),
	adminController.unblockUser,
);
router.get(
	"/enforcement/actions",
	auth,
	authorize("admin"),
	adminController.getEnforcementActions,
);
router.post(
	"/enforcement/content-remove/:userId",
	auth,
	authorize("admin"),
	adminController.recordContentRemoval,
);

module.exports = router;
