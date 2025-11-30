const { scryptSync, randomBytes } = require("crypto");

const password = process.argv[2];
if (!password) {
  console.error("Usage: node scripts/gen-hash.js <password>");
  process.exit(1);
}

const salt = randomBytes(16).toString("hex");
const hash = scryptSync(password, salt, 64).toString("hex");
console.log({ hash, salt });
