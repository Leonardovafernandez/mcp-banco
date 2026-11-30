import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, "../.env");

dotenv.config({ path: envPath });
dotenv.config();

export interface ServerConfig {
  databaseUrl?: string;
  host: string;
  port: number;
  user: string;
  password?: string;
  database: string;
  ssl: boolean;
  readOnly: boolean;
  maxRows: number;
  connectionTimeoutMs: number;
}

export const config: ServerConfig = {
  databaseUrl: process.env.DATABASE_URL,
  host: process.env.PGHOST || "localhost",
  port: parseInt(process.env.PGPORT || "5432", 10),
  user: process.env.PGUSER || "postgres",
  password: process.env.PGPASSWORD || "",
  database: process.env.PGDATABASE || "postgres",
  ssl: process.env.PGSSL === "true" || process.env.PGSSL === "1",
  readOnly: process.env.READ_ONLY === "true" || process.env.READ_ONLY === "1",
  maxRows: parseInt(process.env.MAX_ROWS || "1000", 10),
  connectionTimeoutMs: parseInt(process.env.CONNECTION_TIMEOUT_MS || "10000", 10),
};
