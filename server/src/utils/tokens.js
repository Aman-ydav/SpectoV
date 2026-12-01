import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

// Access token: short-lived signed JWT carrying only the user id (subject).
export const signAccessToken = (userId) =>
    jwt.sign({}, env.ACCESS_TOKEN_SECRET, {
        subject: String(userId),
        expiresIn: env.ACCESS_TOKEN_EXPIRY,
        algorithm: "HS256",
        issuer: "dwim",
    });

export const verifyAccessToken = (token) =>
    jwt.verify(token, env.ACCESS_TOKEN_SECRET, { algorithms: ["HS256"], issuer: "dwim" });

// Refresh token: opaque random string (not a JWT). Only its HMAC is stored in the database,
// so a database leak does not reveal usable tokens.
export const newRefreshToken = () => crypto.randomBytes(48).toString("base64url");

export const hashRefreshToken = (token) =>
    crypto.createHmac("sha256", env.REFRESH_TOKEN_SECRET).update(token).digest("hex");
