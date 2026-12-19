const { z } = require("zod");

const origin = z.string().refine((value) => {
  const url = URL.parse(value);
  return url && ["http:", "https:"].includes(url.protocol) && url.origin === value;
}, "Use an HTTP(S) origin without a path or trailing slash");
const originList = z.string().transform((value) => value.split(",").map((item) => item.trim())).pipe(z.array(origin).min(1));
const originsSchema = originList.prefault("http://localhost:5173");

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGO_URI: z.string().regex(/^mongodb(?:\+srv)?:\/\/\S+$/).default("mongodb://127.0.0.1:27017/servora"),
  SUPER_ADMIN_EMAIL: z.string().email(),
  SUPER_ADMIN_PASSWORD_HASH: z.string().min(20),
  SUPER_ADMIN_TOTP_SECRET: z.string().min(16),
  ADMIN_SESSION_TTL_MINUTES: z.coerce.number().int().min(5).max(60).default(15),
  CLIENT_ORIGIN: originsSchema,
  CLERK_AUTHORIZED_PARTIES: originList.optional(),
  CLERK_SECRET_KEY: z.string().optional(),
  BOOKING_OTP_SECRET: z.string().optional(),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  IMAGEKIT_PUBLIC_KEY: z.string().optional(),
  IMAGEKIT_PRIVATE_KEY: z.string().optional(),
  IMAGEKIT_URL_ENDPOINT: z.string().url().optional(),
}).superRefine((env, context) => {
  if (env.NODE_ENV !== "production") return;
  if ((env.BOOKING_OTP_SECRET?.trim().length ?? 0) < 32 || env.BOOKING_OTP_SECRET === env.CLERK_SECRET_KEY) {
    context.addIssue({ code: "custom", path: ["BOOKING_OTP_SECRET"], message: "Use a dedicated random booking secret of at least 32 characters" });
  }
  if (!env.CLERK_SECRET_KEY?.trim()) context.addIssue({ code: "custom", path: ["CLERK_SECRET_KEY"], message: "A Clerk backend key is required in production" });
  const browserOrigins = env.CLERK_AUTHORIZED_PARTIES ?? env.CLIENT_ORIGIN;
  if (![...browserOrigins, ...env.CLIENT_ORIGIN].every((value) => value.startsWith("https://"))) {
    context.addIssue({ code: "custom", path: ["CLIENT_ORIGIN"], message: "Configure HTTPS origins for the production apps" });
  }
});

function loadEnv(source = process.env) {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const error = new Error("Invalid environment configuration");
    error.code = "INVALID_ENV";
    error.issues = parsed.error.issues.map(({ path, message }) => ({ path, message }));
    throw error;
  }
  return parsed.data;
}

module.exports = { loadEnv, originsSchema };
