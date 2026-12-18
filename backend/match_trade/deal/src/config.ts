import "dotenv/config";

// A copied .env.example has many blank entries (for example "PORT="). A blank
// value means "not set", so it is removed and the normal default applies.
for (const [name, value] of Object.entries(process.env)) {
  if (value !== undefined && value.trim() === "") {
    delete process.env[name];
  }
}

const portValue = process.env.PORT ?? "3000";
const port = Number(portValue);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}

export const config = {
  port,
  databaseUrl: process.env.DATABASE_URL,
};
