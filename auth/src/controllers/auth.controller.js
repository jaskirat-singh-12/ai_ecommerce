const userModel = require("../models/user.model");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const redis = require("../db/redis");

const registerUser = async (req, res) => {
  try {
    const {
      username,
      email,
      password,
      fullName: { firstName, lastName },
      role
    } = req.body;

    const isUserExist = await userModel.findOne({
      $or: [{ email }, { username }],
    });

    if (isUserExist)
      return res
        .status(400)
        .json({ message: "User with given email or username already exists" });

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await userModel.create({
      username,
      email,
      password: hashedPassword,
      fullName: {
        firstName,
        lastName,
      },
      role
    });

    const token = jwt.sign(
      {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
      },
      process.env.JWT_SECRET || "dev-secret",
      { expiresIn: "1h" }
    );

    // use secure:false for tests/local environments
    res.cookie("token", token, {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      maxAge: 24 * 60 * 60 * 1000, // 1 day
    });

    return res.status(201).json({
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        fullName: user.fullName,
        addresses: user.addresses,
      },
    });
  } catch (error) {
    console.error("Error registering user:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};
const loginUser = async (req, res) => {
  try {
    const { username, password, email } = req.body;

    const user = await userModel
      .findOne({ $or: [{ username }, { email }] })
      .select("+password");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = jwt.sign(
      {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
      },
      process.env.JWT_SECRET || "dev-secret",
      { expiresIn: "1h" }
    );

    res.cookie("token", token, {
      httpOnly: true,
      secure: true,
      maxAge: 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        fullName: user.fullName,
      },
    });
  } catch (error) {
    console.error("Error in loginUser:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};
const currentUser = async (req, res) => {
  return res.status(200).json({
    message: "Authenticated user retrieved successfully",
    user: req.user,
  });
};

async function logoutUser(req, res) {
  const token = req.cookies.token;

  if (token) {
    redis.set(`blacklist:${token}`, "true", "EX", 24 * 60 * 60); // expire in 1 day
    res.clearCookie("token", {
      httpOnly: true,
      secure: true,
      sameSite: "none",
    });
    return res.status(200).json({ message: "User logged out successfully" });
  }
}

async function getAddresses(req, res) {
  const id = req.user.id;
  const user = await userModel.findById(id).select("addresses");

  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }
  return res.status(200).json({ addresses: user.addresses });
}
async function addAddresses(req, res) {
  const id = req.user.id;
  const { street, city, state, pinCode, country, isDefault } = req.body;
  const user = await userModel
    .findOneAndUpdate(
      { _id: id },
      {
        $push: {
          addresses: {
            street,
            city,
            state,
            pinCode,
            country,
            isDefault,
          },
        },
      },
      { new: true }
    )
    .select("addresses");

  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }
  return res.status(201).json({ addresses: user.addresses });
}

async function deleteAddress(req, res) {
  const id = req.user.id;
  const addressId = req.params.addressId;

  const isAddressExist = await userModel.findOne({
    _id: id,
    "addresses._id": addressId,
  });

  if(!isAddressExist){
    return res.status(404).json({ message: "Address not found" });
  }

  const user = await userModel
    .findOneAndUpdate(
      { _id: id },
      {
        $pull: {
          addresses: { _id: addressId },
        },
      },
      { new: true }
    )
    .select("addresses");

  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }
  return res.status(200).json({
    message: "Address deleted successfully",
    addresses: user.addresses,
  });
}

module.exports = {
  registerUser,
  loginUser,
  currentUser,
  logoutUser,
  getAddresses,
  addAddresses,
  deleteAddress,
};
