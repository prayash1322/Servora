const { z } = require("zod");
const { clerkClient } = require("@clerk/express");
const User = require("../models/User");
const HttpError = require("../utils/http-error");

const syncSchema = z.object({ name: z.string().trim().min(1).max(120).optional(), phone: z.string().trim().max(30).optional(), role: z.enum(["customer", "provider"]).optional() });

async function syncProfile(req, res, next) {
  try {
    const input = syncSchema.parse(req.body);
    const current = await User.findOne({ clerkUserId: req.clerkUserId });
    const requestedRole = input.role || current?.role || "customer";
    if (requestedRole === "admin") throw new HttpError(403, "ROLE_ESCALATION", "Admin role cannot be selected");
    let email = req.clerkClaims.email || current?.email;
    if (!email) {
      const account = await clerkClient.users.getUser(req.clerkUserId);
      const address = account.primaryEmailAddress;
      if (address?.verification?.status !== "verified") {
        throw new HttpError(422, "VERIFIED_EMAIL_REQUIRED", "Verify your primary email address in Clerk before continuing");
      }
      email = address.emailAddress;
    }
    const user = await User.findOneAndUpdate({ clerkUserId: req.clerkUserId }, { $set: { clerkUserId: req.clerkUserId, email, name: input.name || current?.name, phone: input.phone || current?.phone, role: requestedRole } }, { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }).lean();
    return res.status(current ? 200 : 201).json({ user });
  } catch (error) { return next(error); }
}

async function me(req, res, next) { try { const user = await User.findOne({ clerkUserId: req.clerkUserId }).lean(); if (!user) throw new HttpError(404, "PROFILE_NOT_FOUND", "Servora profile not found"); return res.json({ user }); } catch (error) { return next(error); } }

module.exports = { syncProfile, me };
