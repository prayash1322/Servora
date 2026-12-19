require("dotenv").config();
const qrcode = require("qrcode");
const { generateSecret, generateURI } = require("otplib");

async function main() {
  const email = process.env.SUPER_ADMIN_EMAIL || "admin@servora.local";
  const secret = generateSecret();
  const uri = generateURI({ issuer: "Servora", label: email, secret });
  console.log(`SUPER_ADMIN_TOTP_SECRET=${secret}`);
  console.log(`\nScan this QR code with your authenticator app:\n`);
  console.log(await qrcode.toString(uri, { type: "terminal", small: true }));
  console.log("Copy the secret into .env, restart the backend, then verify with your first six-digit code.");
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
