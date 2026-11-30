import pg from "pg";
import { config } from "./config.js";

const { Pool } = pg;

export const pool = config.databaseUrl
  ? new Pool({
      connectionString: config.databaseUrl,
      ssl: config.ssl ? { rejectUnauthorized: false } : undefined,
      connectionTimeoutMillis: config.connectionTimeoutMs,
    })
  : new Pool({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      database: config.database,
      ssl: config.ssl ? { rejectUnauthorized: false } : undefined,
      connectionTimeoutMillis: config.connectionTimeoutMs,
    });

pool.on("error", (err) => {
  console.error("[Postgres Pool Error]:", err.message);
});

export async function testConnection(): Promise<{ success: boolean; message: string; version?: string }> {
  try {
    const client = await pool.connect();
    try {
      const res = await client.query("SELECT version();");
      const version = res.rows[0]?.version || "Unknown";
      return { success: true, message: "Conectado ao PostgreSQL com sucesso!", version };
    } finally {
      client.release();
    }
  } catch (error: any) {
    return {
      success: false,
      message: `Falha na conexão: ${error.message || error}`,
    };
  }
}

/**
 * Valida se uma query é de escrita (DML/DDL que altera dados ou estrutura).
 */
export function isWriteQuery(sql: string): boolean {
  // Remove comentários (-- comentário ou /* comentário */)
  const cleanSql = sql
    .replace(/--.*$/gm, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .trim()
    .toUpperCase();

  const writeKeywords = [
    "INSERT",
    "UPDATE",
    "DELETE",
    "DROP",
    "ALTER",
    "CREATE",
    "TRUNCATE",
    "GRANT",
    "REVOKE",
    "MERGE",
    "REPLACE",
    "COPY",
    "CALL",
  ];

  return writeKeywords.some((keyword) => {
    // Verifica se a palavra-chave inicia a declaração ou vem após ponto e vírgula
    const regex = new RegExp(`(^|[;\\s])${keyword}\\b`, "i");
    return regex.test(cleanSql);
  });
}

export interface QueryResultOutput {
  command: string;
  rowCount: number;
  rows: any[];
  fields: { name: string; dataTypeId: number }[];
  truncated: boolean;
}

export async function executeQuery(sql: string, params: any[] = []): Promise<QueryResultOutput> {
  if (config.readOnly && isWriteQuery(sql)) {
    throw new Error(
      "Modo Somente Leitura (READ_ONLY=true) está ativo. Operações de modificação ou DDL não são permitidas."
    );
  }

  const client = await pool.connect();
  try {
    const result = await client.query(sql, params);
    let rows = result.rows || [];
    let truncated = false;

    if (rows.length > config.maxRows) {
      rows = rows.slice(0, config.maxRows);
      truncated = true;
    }

    return {
      command: result.command,
      rowCount: result.rowCount || rows.length,
      rows,
      fields: (result.fields || []).map((f) => ({ name: f.name, dataTypeId: f.dataTypeID })),
      truncated,
    };
  } finally {
    client.release();
  }
}
