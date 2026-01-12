const express = require("express");
const router = express.Router();
const {
  registerUserValidator,
  loginUserValidator,
  addUserValidator,
} = require("../middleware/validator.middleware");
const { currentUserValidator } = require("../middleware/auth.middleware");

// Controller functions
const {
  registerUser,
  loginUser,
  currentUser,
  logoutUser,
  getAddresses,
  addAddresses,
  deleteAddress,
} = require("../controllers/auth.controller");

// Routes
router.post("/register", registerUserValidator, registerUser);
router.post("/login", loginUserValidator, loginUser);
router.get("/me", currentUserValidator, currentUser);
router.get("/logout", logoutUser);

router.get("/user/me/addresses", currentUserValidator, getAddresses);
router.post("/users/me/addresses", addUserValidator, addAddresses);
router.delete(
  "/users/me/addresses/:addressId",
  currentUserValidator,
  deleteAddress
);

module.exports = router;
