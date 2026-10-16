import "dotenv/config";

const requireEnv = (name: string): string => {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
};

const accessSecret = requireEnv("JWT_ACCESS_SECRET");
const refreshSecret = requireEnv("JWT_REFRESH_SECRET");

if (accessSecret.length < 32) {
  throw new Error("JWT_ACCESS_SECRET must be at least 32 characters long.");
}

if (refreshSecret.length < 32) {
  throw new Error("JWT_REFRESH_SECRET must be at least 32 characters long.");
}

export const authConfig = {
  accessTokenSecret: accessSecret,
  refreshTokenSecret: refreshSecret,
  accessTokenAlgorithm: "HS256" as const,
  accessTokenTtl: process.env.JWT_ACCESS_TOKEN_TTL ?? "15m",
  refreshTokenTtl: process.env.JWT_REFRESH_TOKEN_TTL ?? "7d",
};
