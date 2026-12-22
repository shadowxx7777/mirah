export const ENV = {
  get port() {
    return Number(process.env.PORT ?? 3001);
  },
  get isProduction() {
    return process.env.NODE_ENV === "production";
  },
  get appUrl() {
    return process.env.APP_URL ?? "http://localhost:5173";
  },
  get ipHashSalt() {
    return process.env.IP_HASH_SALT ?? "mirah-dev-salt-change-in-production";
  },
};
