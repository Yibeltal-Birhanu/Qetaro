import { loadEnvConfig } from "@next/env";
import { vi } from "vitest";

loadEnvConfig(process.cwd());
const database = new URL(process.env.TEST_DATABASE_URL ?? "");
if (!["localhost", "127.0.0.1"].includes(database.hostname) || database.pathname !== "/qetaro_test") {
  throw new Error("Integration tests require the local qetaro_test database.");
}
process.env.DATABASE_URL = database.href;
vi.mock("server-only", () => ({}));
