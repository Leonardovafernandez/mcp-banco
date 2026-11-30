import { executeQuery, testConnection } from "../db.js";
import { config } from "../config.js";

/**
 * 1. Resumo do Banco de Dados
 */
export async function getDatabaseSummary() {
  const health = await testConnection();
  if (!health.success) {
    return {
      status: "error",
      message: health.message,
    };
  }

  const queryInfo = `
    SELECT 
      current_database() as database_name,
      current_user as current_user,
      pg_size_pretty(pg_database_size(current_database())) as database_size,
      version() as pg_version
  `;
  const infoRes = await executeQuery(queryInfo);

  const queryCounts = `
    SELECT 
      (SELECT count(*) FROM information_schema.schemata WHERE schema_name NOT IN ('pg_catalog', 'information_schema')) as user_schemas,
      (SELECT count(*) FROM information_schema.tables WHERE table_schema NOT IN ('pg_catalog', 'information_schema')) as user_tables
  `;
  const countsRes = await executeQuery(queryCounts);

  return {
    status: "connected",
    database: infoRes.rows[0]?.database_name,
    user: infoRes.rows[0]?.current_user,
    size: infoRes.rows[0]?.database_size,
    version: infoRes.rows[0]?.pg_version,
    readOnlyMode: config.readOnly,
    maxRowsLimit: config.maxRows,
    stats: countsRes.rows[0] || {},
  };
}

/**
 * 2. Listar Schemas
 */
export async function listSchemas() {
  const sql = `
    SELECT 
      schema_name,
      schema_owner
    FROM information_schema.schemata
    WHERE schema_name NOT IN ('pg_catalog', 'information_schema')
    ORDER BY schema_name ASC;
  `;
  const res = await executeQuery(sql);
  return {
    count: res.rowCount,
    schemas: res.rows,
  };
}

/**
 * 3. Listar Tabelas e Views
 */
export async function listTables(schema: string = "public") {
  const sql = `
    SELECT 
      table_schema,
      table_name,
      table_type
    FROM information_schema.tables
    WHERE table_schema = $1
    ORDER BY table_name ASC;
  `;
  const res = await executeQuery(sql, [schema]);
  return {
    schema,
    count: res.rowCount,
    tables: res.rows,
  };
}

/**
 * 4. Descrever Estrutura de uma Tabela
 */
export async function describeTable(tableName: string, schema: string = "public") {
  // Obter colunas
  const columnsSql = `
    SELECT 
      column_name,
      data_type,
      is_nullable,
      column_default,
      character_maximum_length
    FROM information_schema.columns
    WHERE table_schema = $1 AND table_name = $2
    ORDER BY ordinal_position ASC;
  `;

  // Obter chaves primárias e restrições
  const constraintsSql = `
    SELECT
      tc.constraint_name, 
      tc.constraint_type, 
      kcu.column_name
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu
      ON tc.constraint_name = kcu.constraint_name
      AND tc.table_schema = kcu.table_schema
    WHERE tc.table_schema = $1 AND tc.table_name = $2;
  `;

  const [colsRes, constRes] = await Promise.all([
    executeQuery(columnsSql, [schema, tableName]),
    executeQuery(constraintsSql, [schema, tableName]),
  ]);

  if (colsRes.rows.length === 0) {
    throw new Error(`Tabela '${schema}.${tableName}' não encontrada.`);
  }

  return {
    schema,
    table: tableName,
    columns: colsRes.rows,
    constraints: constRes.rows,
  };
}

/**
 * 5. Obter Amostra de Registros (Head)
 */
export async function tableSample(tableName: string, schema: string = "public", limit: number = 10) {
  const safeLimit = Math.min(Math.max(1, limit), 100);
  // Sanitizar identificadores simples
  if (!/^[a-zA-Z0-9_]+$/.test(tableName) || !/^[a-zA-Z0-9_]+$/.test(schema)) {
    throw new Error("Nome de schema ou tabela inválido.");
  }

  const sql = `SELECT * FROM "${schema}"."${tableName}" LIMIT ${safeLimit};`;
  const res = await executeQuery(sql);

  return {
    schema,
    table: tableName,
    sampleLimit: safeLimit,
    rowCount: res.rowCount,
    rows: res.rows,
  };
}

/**
 * 6. Executar Consulta SQL Arbitrária
 */
export async function runQuery(sql: string) {
  const startTime = Date.now();
  const res = await executeQuery(sql);
  const durationMs = Date.now() - startTime;

  return {
    command: res.command,
    rowCount: res.rowCount,
    durationMs,
    truncated: res.truncated,
    rows: res.rows,
  };
}
