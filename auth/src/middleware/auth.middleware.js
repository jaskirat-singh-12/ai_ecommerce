const userModel = require("../models/user.model");
const jwt = require("jsonwebtoken");

// async function currentUserValidator(req, res, next) {
//   const token = req.cookies.token;
//   if (!token) {
//     return res.status(401).json({ message: 'Authentication token missing' });
//   }
//   try {
//     const decoded = jwt.verify(token, process.env.JWT_SECRET);

//     if (!decoded?.id) {
//       return res.status(401).json({ message: "Invalid authentication token" });
//     }
//     const user = await userModel.findById(decoded.id);

//     if (!user) {
//       return res.status(404).json({ message: "User not found" });
//     }

//     req.user = decoded;
//     next();

//   } catch (err) {
//     if (err.name === "TokenExpiredError") {
//       return res.status(401).json({ message: "Authentication token expired" });
//     }
//     return res.status(401).json({ message: 'Invalid authentication token' });
//   }
// };
async function currentUserValidator(req, res, next) {
  
  let token = req.cookies?.token;

  if (!token && req.headers.authorization) {
    const parts = req.headers.authorization.split(" ");

    if (parts.length === 2 && parts[0] === "Bearer") {
      token = parts[1];
    }
  }

  // No token at all
  if (!token) {
    return res.status(401).json({ message: "Authentication token missing" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // ensure user still exists
    const user = await userModel.findById(decoded.id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    req.user = decoded;
    next();
  } catch (err) {

    if (err.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Authentication token expired" });
    }

    return res.status(401).json({ message: "Invalid authentication token" });
  }
};


module.exports = {
  currentUserValidator
};