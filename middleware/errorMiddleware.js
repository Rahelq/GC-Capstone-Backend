const winston = require("winston");

// Configure Winston logger (console + file)
const logger = winston.createLogger({
	level: "info",
	transports: [
		new winston.transports.Console(),
		new winston.transports.File({ filename: "logs/app.log" }),
	],
});

// 404 handler - catches undefined routes
const notFound = (req, res, next) => {
	res.status(404).json({
		message: `Route ${req.method} ${req.url} not found`,
	});
};

// General error handler
const errorHandler = (err, req, res, next) => {
	logger.error(err.stack);
	if (err.message && err.message.includes("Unsupported file type")) {
		return res.status(400).json({ message: err.message });
	}

	const status = err.status || 500;
	const message =
		status >= 500
			? "Something went wrong. Please try again later."
			: err.message || "An error occurred.";
	res.status(status).json({ message });
};

module.exports = { errorHandler, notFound };
