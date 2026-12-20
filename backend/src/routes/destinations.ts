import { Router } from "express";
import { pool } from "../db.js";
import { requireAuth } from "../auth.js";

const router = Router();

router.use(requireAuth);

// Create destination
router.post("/", async (req, res) => {
  const { name, url } = req.body ?? {};
  const userId = res.locals.userId;

  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.trim().length > 100 ||
    typeof url !== "string" ||
    url.length > 2048
  ) {
    res.status(400).json({
      message: "Valid name and URL required"
    });
    return;
  }

  let parsedUrl: URL;

  try {
    parsedUrl = new URL(url);
  } catch {
    res.status(400).json({ message: "Invalid destination URL" });
    return;
  }

  if (
    parsedUrl.protocol !== "https:" ||
    (parsedUrl.port !== "" && parsedUrl.port !== "443") ||
    parsedUrl.username ||
    parsedUrl.password ||
    parsedUrl.hash
  ) {
    res.status(400).json({
      message: "Destination must use HTTPS on port 443 without credentials or fragments"
    });
    return;
  }

  try {
    const result = await pool.query(
      `INSERT INTO destinations (user_id, name, url)
       VALUES ($1, $2, $3)
       RETURNING id, name, url, created_at`,
      [userId, name.trim(), parsedUrl.href]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error("Create destination failed:", error);
    res.status(500).json({
      message: "Failed to create destination"
    });
  }
});

// List destinations
router.get("/", async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, url, created_at
       FROM destinations
       WHERE user_id = $1 AND deleted_at IS NULL
       ORDER BY created_at DESC`,
      [res.locals.userId]
    );

    res.json(result.rows);
  } catch (error) {
    console.error("List destinations failed:", error);
    res.status(500).json({
      message: "Failed to fetch destinations"
    });
  }
});

// Soft delete destination
router.delete("/:id", async (req, res) => {
  const { id } = req.params;

  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
    res.status(400).json({
      message: "Invalid destination ID"
    });
    return;
  }

  try {
    const result = await pool.query(
      `UPDATE destinations
       SET deleted_at = NOW()
       WHERE id = $1
         AND user_id = $2
         AND deleted_at IS NULL
       RETURNING id`,
      [id, res.locals.userId]
    );

    if (result.rowCount === 0) {
      res.status(404).json({
        message: "Destination not found"
      });
      return;
    }

    res.status(204).send();
  } catch (error) {
    console.error("Delete destination failed:", error);
    res.status(500).json({
      message: "Failed to delete destination"
    });
  }
});

export default router;