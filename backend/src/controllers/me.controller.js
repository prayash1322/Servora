const { z } = require("zod");
const { clerkClient } = require("@clerk/express");
const User = require("../models/User");
const HttpError = require("../utils/http-error");

const syncSchema = z.object({ name: z.string().trim().min(1).max(120).optional(), phone: z.string().trim().max(30).optional(), role: z.enum(["customer", "provider"]).optional() });

function requireActive(user) {
  if (user.status !== "active") {
    throw new HttpError(403, "USER_SUSPENDED", "This account is suspended");
  }
  return user;
}

async function resolveProfile(clerkUserId, input = {}) {
  const filter = { clerkUserId };
  const existing = await User.findOne(filter);
  if (existing) requireActive(existing);

  // Only the initial application type comes from signup. Approval is checked separately.
  const fields = {};
  if (!existing) {
    const account = await clerkClient.users.getUser(clerkUserId);
    const address = account.primaryEmailAddress;
    if (address?.verification?.status !== "verified") {
      throw new HttpError(422, "VERIFIED_EMAIL_REQUIRED", "Verify your primary email address in Clerk before continuing");
    }
    fields.email = address.emailAddress;
    fields.name = [account.firstName, account.lastName].filter(Boolean).join(" ").slice(0, 120);
    fields.role = account.unsafeMetadata?.signupRole === "provider" ? "provider" : "customer";
    fields.createdAt = new Date(account.createdAt);
  }
  const role = existing ? existing.role : fields.role;
  if (input.role && input.role !== role) {
    throw new HttpError(403, "ROLE_FORBIDDEN", "Account type cannot be changed through profile sync.");
  }
  if (input.name) fields.name = input.name;
  if (input.phone) fields.phone = input.phone;
  if (existing && !Object.keys(fields).length) return { user: existing, created: false };

  const user = existing
    ? await User.findOneAndUpdate({ ...filter, status: "active", role }, { $set: fields },
      { returnDocument: "after", runValidators: true })
    : await User.findOneAndUpdate(filter, { $setOnInsert: fields },
      { returnDocument: "after", upsert: true, runValidators: true });
  if (!user || user.role !== role) throw new HttpError(403, "ROLE_FORBIDDEN", "Account access changed.");
  return { user: requireActive(user), created: !existing };
}

async function syncProfile(req, res, next) {
  try {
    const { user, created } = await resolveProfile(req.clerkUserId, syncSchema.parse(req.body));
    return res.status(created ? 201 : 200).json({ user });
  } catch (error) { return next(error); }
}

async function me(req, res, next) {
  try {
    const user = await User.findOne({ clerkUserId: req.clerkUserId });
    if (!user) throw new HttpError(404, "PROFILE_NOT_FOUND", "Servora profile not found");
    return res.json({ user: requireActive(user) });
  } catch (error) { return next(error); }
}

async function ensureProfile(req, res, next) {
  try {
    const { user } = await resolveProfile(req.clerkUserId);
    return res.json({ user });
  } catch (error) { return next(error); }
}

module.exports = { syncProfile, me, ensureProfile };
