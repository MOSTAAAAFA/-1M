const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const authMiddleware = require("../middleware/authMiddleware");
const { authLimiter } = require("../middleware/security");
const { cookieOptions, clearCookieOptions } = require("../utils/cookies");
const { isDBConnected } = require("../utils/db");

const router = express.Router();

// 🔒 Validate JWT_SECRET is configured
if (!process.env.JWT_SECRET) {
    throw new Error('FATAL: JWT_SECRET environment variable is not set. Server cannot start.');
}

// Test route
router.get("/test", (req, res) => {
    res.json({ ok: true });
});

// Register (NOW SAVING TO DB)
router.post("/register", authLimiter, async (req, res) => {
    try {
        const { name, email, password, phone } = req.body || {};
        const cleanName = String(name || "").trim();
        const cleanEmail = String(email || "").trim().toLowerCase();
        const cleanPhone = String(phone || "").trim();

        // Validation
        if (!cleanName || !cleanEmail || !password) {
            return res.status(400).json({ message: "All fields are required" });
        }

        // Email format validation
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(cleanEmail)) {
            return res.status(400).json({ message: "Invalid email format" });
        }

        // Email length validation
        if (cleanEmail.length > 254) {
            return res.status(400).json({ message: "Email is too long" });
        }

        // Password strength validation
        if (password.length < 8) {
            return res.status(400).json({ message: "Password must be at least 8 characters long" });
        }

        if (password.length > 128) {
            return res.status(400).json({ message: "Password is too long (max 128 characters)" });
        }

        // Check password complexity: at least one uppercase, one lowercase, one number
        const hasUpperCase = /[A-Z]/.test(password);
        const hasLowerCase = /[a-z]/.test(password);
        const hasNumber = /[0-9]/.test(password);
        const hasSpecialChar = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);

        if (!hasUpperCase || !hasLowerCase || !hasNumber) {
            return res.status(400).json({
                message: "Password must contain at least one uppercase letter, one lowercase letter, and one number"
            });
        }

        // Name validation
        if (cleanName.length < 2 || cleanName.length > 100) {
            return res.status(400).json({ message: "Name must be between 2 and 100 characters" });
        }

        // Phone validation (if provided)
        if (cleanPhone && cleanPhone.length > 20) {
            return res.status(400).json({ message: "Phone number is too long" });
        }

        const existingUser = await User.findOne({ email: cleanEmail });
        if (existingUser) {
            return res.status(400).json({ message: "Email already exists" });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const user = await User.create({
            name: cleanName,
            email: cleanEmail,
            password: hashedPassword,
            phone: cleanPhone
        });

        // Generate token
        const token = jwt.sign(
            { id: user._id, email: user.email, isAdmin: user.isAdmin || false },
            process.env.JWT_SECRET,
            { expiresIn: "7d" }
        );

        // Set httpOnly cookie for secure token storage
        res.cookie('auth_token', token, cookieOptions());

        // Return user without password
        const { password: _, ...safeUser } = user._doc;

        res.status(201).json({
            message: "User registered successfully",
            token,
            user: { ...safeUser, role: user.isAdmin ? 'admin' : 'user' }
        });

    } catch (err) {
        console.error('Registration error:', err.message);
        if (!isDBConnected()) {
            return res.status(503).json({
                success: false,
                code: "DB_UNAVAILABLE",
                message: "Database is temporarily unavailable. Please try again in a moment."
            });
        }
        res.status(500).json({ message: "Registration failed. Please try again." });
    }
});

// Login (NOW CHECKING DB)
router.post("/login", authLimiter, async (req, res) => {
    try {
        const { email, password } = req.body || {};

        if (!email || !password) {
            return res.status(400).json({ message: "Email and password are required" });
        }

        if (!isDBConnected()) {
            return res.status(503).json({
                success: false,
                code: "DB_UNAVAILABLE",
                message: "Database is temporarily unavailable. Please try again in a moment."
            });
        }

        const user = await User.findOne({ email: String(email).trim().toLowerCase() });
        if (!user) {
            return res.status(400).json({ message: "Invalid email or password" });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ message: "Invalid email or password" });
        }

        const token = jwt.sign(
            { id: user._id, email: user.email, isAdmin: user.isAdmin || false },
            process.env.JWT_SECRET,
            { expiresIn: "7d" }
        );

        // Set httpOnly cookie for secure token storage
        res.cookie('auth_token', token, cookieOptions());

        // Return user without password and add role field
        const { password: _, ...safeUser } = user._doc;

        res.json({
            message: "Login successful",
            token,
            user: {
                ...safeUser,
                role: user.isAdmin ? 'admin' : 'user'
            }
        });

    } catch (err) {
        console.error('Login error:', err.message);
        if (!isDBConnected()) {
            return res.status(503).json({
                success: false,
                code: "DB_UNAVAILABLE",
                message: "Database is temporarily unavailable. Please try again in a moment."
            });
        }
        res.status(500).json({ message: "Login failed. Please try again." });
    }
});

// 🔐 PROFILE (PROTECTED ROUTE)
router.get("/profile", authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select("-password");

        res.json({
            message: "Profile data",
            user
        });

    } catch (err) {
        console.error('Profile fetch error:', err);
        res.status(500).json({ message: "Failed to retrieve profile. Please try again." });
    }
});

// Logout - Clear httpOnly cookie
router.post("/logout", (req, res) => {
    res.clearCookie('auth_token', clearCookieOptions());
    res.json({ message: "Logged out successfully" });
});

module.exports = router;