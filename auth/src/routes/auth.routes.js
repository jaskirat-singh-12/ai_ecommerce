const express = require("express");
const router = express.Router();
const { registerUserValidator, loginUserValidator } = require("../middleware/validator.middleware");
const { currentUserValidator } = require("../middleware/auth.middleware");

// Controller functions
const { registerUser, loginUser, currentUser, logoutUser } = require("../controllers/auth.controller");

// Routes
router.post("/register", registerUserValidator, registerUser);
router.post("/login", loginUserValidator, loginUser);
router.get("/me", currentUserValidator , currentUser)
router.get("/logout", logoutUser);

module.exports = router;
