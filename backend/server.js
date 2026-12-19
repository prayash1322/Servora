require("dotenv").config({ quiet: true });
const { loadEnv } = require("./src/config/env");
const connectDB = require("./src/db/db");
const AdminSession = require("./src/models/AdminSession");

let phase = "configuration";
async function start() {
  const env = loadEnv();
  phase = "API module loading";
  const app = require("./src/app");
  phase = "MongoDB connection";
  await connectDB(env.MONGO_URI);
  phase = "admin session index setup";
  await AdminSession.init();
  app.listen(env.PORT, () => console.log(`Servora API listening on port ${env.PORT}`));
}

start().catch((error) => {
  const message = error.code === "INVALID_ENV"
    ? `Invalid configuration: ${error.issues.map(({ path }) =>
        ["CLIENT_ORIGIN", "CLERK_AUTHORIZED_PARTIES"].includes(path[0])
          ? path.join(".") + " (use comma-separated HTTPS origins without paths in production)"
          : path.join(".")).join(", ")}`
    : `Servora startup failed during ${phase}`;
  console.error(message);
  process.exit(1);
});
