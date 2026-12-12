import { Router } from "express";
import bcrypt from "bcrypt";
import { pool } from "../db.js";
import { createToken, requireAuth } from "../auth.js";

const router = Router();

// user register
router.post("/register", async (req, res) => {
  const { email, password } = req.body ?? {};

  if (
    typeof email !== "string" ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || // validating email and password
    typeof password !== "string" ||
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    res.status(400).json({
      message: "Valid email and password of at least 8 characters and at most 72 bytes required"
    });
    return;
  }

  try {
    const hash = await bcrypt.hash(password, 12);

    const result = await pool.query(
      `INSERT INTO users (email, password_hash)
       VALUES ($1, $2)
       RETURNING id, email, created_at`,
      [email.trim().toLowerCase(), hash]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    if ((error as { code?: string }).code === "23505") {
      res.status(409).json({ message: "Email already registered" });
      return;
    }

    console.error("Registration failed:", error);
    res.status(500).json({ message: "Registration failed" });
  }
});

// user login
router.post("/login", async (req, res) => {
  const { email, password } = req.body ?? {};

  if ( // credentital validation 
    typeof email !== "string" ||
    email.length > 254 ||
    typeof password !== "string" ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    res.status(400).json({ message: "Invalid input" });
    return;
  }

  try {
    const result = await pool.query(
      "SELECT id, email, password_hash FROM users WHERE email = $1",
      [email.trim().toLowerCase()]
    );

    const user = result.rows[0];

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      res.status(401).json({ message: "Invalid credentials" });
      return;
    }

    res.json({
      token: createToken(user.id),
      user: {
        id: user.id,
        email: user.email
      }
    });
  } catch (error) {
    console.error("Login failed:", error);
    res.status(500).json({ message: "Login failed" });
  }
});

// authentication
router.get("/me", requireAuth, async (_req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, email, created_at FROM users WHERE id = $1",
      [res.locals.userId]
    );

    if (!result.rows[0]) {
      res.status(404).json({ message: "User not found" });
      return;
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("Profile lookup failed:", error);
    res.status(500).json({ message: "Request failed" });
  }
});

export default router;