const jwt = require("jsonwebtoken");
const { findUserById } = require("../models/userModel");

module.exports = async (req, res, next) => {
	const authHeader = req.headers.authorization;

	if (!authHeader || !authHeader.startsWith("Bearer ")) {
		return res.status(401).json({ message: "No valid bearer token provided" });
	}

	const token = authHeader.slice(7).trim();

	try {
		const decoded = jwt.verify(token, process.env.JWT_SECRET);
		const user = await findUserById(decoded.userId);

		if (!user) {
			return res.status(401).json({ message: "Account no longer exists" });
		}

		if (user.is_blocked) {
			return res.status(403).json({
				message: user.blocked_reason
					? `Account blocked: ${user.blocked_reason}`
					: "Account is blocked by admin",
			});
		}

		const isStartupOnboardingRoute =
			req.baseUrl === "/api/startup-onboarding" ||
			req.originalUrl.startsWith("/api/startup-onboarding");

		const canAccessPendingStartupOnboarding =
			user.role === "startup" &&
			user.status === "pending" &&
			isStartupOnboardingRoute;

		if (user.status !== "approved" && !canAccessPendingStartupOnboarding) {
			return res.status(403).json({ message: "Account is not approved" });
		}

		req.user = {
			id: user.id,
			name: user.name,
			email: user.email,
			role: user.role,
			status: user.status,
			isBlocked: user.is_blocked,
		};

		req.token = token;
		next();
	} catch (err) {
		return res.status(401).json({ message: "Invalid or expired token" });
	}
};
