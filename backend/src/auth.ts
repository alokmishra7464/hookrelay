import "dotenv/config";
import jwt from "jsonwebtoken";
import type { Request, Response, NextFunction } from "express";

const secret = process.env.JWT_SECRET;

if (!secret) {
  throw new Error("JWT_SECRET is required");
}

export function createToken(userId: string) {
  return jwt.sign({}, secret!, {
    subject: userId,
    algorithm: "HS256",
    expiresIn: "1h"
  });
}

export function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const header = req.headers.authorization;

  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }

  try {
    const payload = jwt.verify(header.slice(7), secret!, {
      algorithms: ["HS256"]
    });

    if (typeof payload === "string" || typeof payload.sub !== "string") {
      throw new Error("Invalid token");
    }

    res.locals.userId = payload.sub;
    next();
  } catch {
    res.status(401).json({ message: "Invalid or expired token" });
  }
}