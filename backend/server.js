require("dotenv").config({ quiet: true });
const { loadEnv } = require("./src/config/env");
const connectDB = require("./src/db/db");
const AdminSession = require("./src/models/AdminSession");

async function start() {
  const env = loadEnv();
  const app = require("./src/app");
  await connectDB(env.MONGO_URI);
  await AdminSession.init();
  app.listen(env.PORT, () => console.log(`Servora API listening on port ${env.PORT}`));
}

start().catch((error) => {
  const message = error.code === "INVALID_ENV"
    ? `Invalid configuration: ${error.issues.map(({ path }) => path.join(".")).join(", ")}`
    : "Servora API could not prepare MongoDB";
  console.error(message);
  process.exit(1);
});
