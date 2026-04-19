require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const morgan = require("morgan");
const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const startupOnboardingRoutes = require("./routes/startupOnboardingRoutes");
const investorOnboardingRoutes = require("./routes/investorOnboardingRoutes");
const trustRoutes = require("./routes/trustRoutes");
const profileRoutes = require("./routes/profileRoutes");
const { errorHandler, notFound } = require("./middleware/errorMiddleware");

const app = express();

app.disable("x-powered-by");

// Security & parsing middleware
app.use(helmet());

const corsOrigins = process.env.CORS_ORIGIN
	? process.env.CORS_ORIGIN.split(",").map((origin) => origin.trim())
	: true;

app.use(cors({ origin: corsOrigins, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(morgan("dev")); // request logging

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/startup-onboarding", startupOnboardingRoutes);
app.use("/api/investor-onboarding", investorOnboardingRoutes);
app.use("/api/trust", trustRoutes);
app.use("/api/profile", profileRoutes);

app.use(notFound);
// Error handling (must be after routes)
app.use(errorHandler);

module.exports = app;
