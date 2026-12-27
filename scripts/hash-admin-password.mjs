import { randomBytes, scryptSync } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

const rl = createInterface({ input: stdin, output: stdout });
try {
  const password = await rl.question("Choose a new NEXORA admin password (12+ characters): ");
  if (password.length < 12) {
    console.error("Password must contain at least 12 characters.");
    process.exitCode = 1;
  } else {
    const salt = randomBytes(16).toString("hex");
    const hash = scryptSync(password, salt, 64).toString("hex");
    console.log("\nSet this value as ADMIN_PASSWORD_HASH in the server's private environment:");
    console.log(`scrypt$${salt}$${hash}`);
    console.log("\nDo not share the password or hash in chat, GitHub issues, or source files.");
  }
} finally {
  rl.close();
}
