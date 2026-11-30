#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ErrorCode,
  McpError,
} from "@modelcontextprotocol/sdk/types.js";
import { config } from "./config.js";
import {
  getDatabaseSummary,
  listSchemas,
  listTables,
  describeTable,
  tableSample,
  runQuery,
} from "./tools/index.js";

const server = new Server(
  {
    name: "mcp-postgres-server",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// 1. Definição das Ferramentas MCP
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "postgres_summary",
        description:
          "Verifica a conexão com o PostgreSQL e retorna resumo geral: versão do banco, tamanho, schemas, total de tabelas e se o modo Read-Only está ativo.",
        inputSchema: {
          type: "object",
          properties: {},
        },
      },
      {
        name: "postgres_list_schemas",
        description: "Lista todos os schemas do banco de dados (excluindo os do sistema pg_catalog e information_schema).",
        inputSchema: {
          type: "object",
          properties: {},
        },
      },
      {
        name: "postgres_list_tables",
        description: "Lista todas as tabelas e views presentes em um schema específico (padrão: 'public').",
        inputSchema: {
          type: "object",
          properties: {
            schema: {
              type: "string",
              description: "Nome do schema a ser consultado. Padrão: 'public'.",
              default: "public",
            },
          },
        },
      },
      {
        name: "postgres_describe_table",
        description:
          "Descreve detalhadamente as colunas, tipos de dados, nulabilidade, chaves primárias e restrições de uma tabela.",
        inputSchema: {
          type: "object",
          properties: {
            table: {
              type: "string",
              description: "Nome da tabela para inspecionar.",
            },
            schema: {
              type: "string",
              description: "Schema da tabela. Padrão: 'public'.",
              default: "public",
            },
          },
          required: ["table"],
        },
      },
      {
        name: "postgres_table_sample",
        description: "Retorna uma amostra rápida dos primeiros registros de uma tabela (LIMIT N, máximo 100).",
        inputSchema: {
          type: "object",
          properties: {
            table: {
              type: "string",
              description: "Nome da tabela.",
            },
            schema: {
              type: "string",
              description: "Schema da tabela. Padrão: 'public'.",
              default: "public",
            },
            limit: {
              type: "number",
              description: "Quantidade de registros a retornar (1 a 100, padrão: 10).",
              default: 10,
            },
          },
          required: ["table"],
        },
      },
      {
        name: "postgres_execute_query",
        description:
          "Executa uma consulta SQL arbitrária no PostgreSQL. Se READ_ONLY=true estiver ativo, comandos de escrita (INSERT, UPDATE, DELETE, DROP, etc.) serão bloqueados.",
        inputSchema: {
          type: "object",
          properties: {
            sql: {
              type: "string",
              description: "Instrução SQL a ser executada no PostgreSQL.",
            },
          },
          required: ["sql"],
        },
      },
    ],
  };
});

// 2. Execução das Ferramentas MCP
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args = {} } = request.params;

  try {
    let result: any;

    switch (name) {
      case "postgres_summary": {
        result = await getDatabaseSummary();
        break;
      }

      case "postgres_list_schemas": {
        result = await listSchemas();
        break;
      }

      case "postgres_list_tables": {
        const schema = typeof args.schema === "string" ? args.schema : "public";
        result = await listTables(schema);
        break;
      }

      case "postgres_describe_table": {
        if (!args.table || typeof args.table !== "string") {
          throw new McpError(ErrorCode.InvalidParams, "O parâmetro 'table' é obrigatório.");
        }
        const schema = typeof args.schema === "string" ? args.schema : "public";
        result = await describeTable(args.table, schema);
        break;
      }

      case "postgres_table_sample": {
        if (!args.table || typeof args.table !== "string") {
          throw new McpError(ErrorCode.InvalidParams, "O parâmetro 'table' é obrigatório.");
        }
        const schema = typeof args.schema === "string" ? args.schema : "public";
        const limit = typeof args.limit === "number" ? args.limit : 10;
        result = await tableSample(args.table, schema, limit);
        break;
      }

      case "postgres_execute_query": {
        if (!args.sql || typeof args.sql !== "string") {
          throw new McpError(ErrorCode.InvalidParams, "O parâmetro 'sql' é obrigatório.");
        }
        result = await runQuery(args.sql);
        break;
      }

      default:
        throw new McpError(ErrorCode.MethodNotFound, `Ferramenta desconhecida: ${name}`);
    }

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  } catch (error: any) {
    return {
      content: [
        {
          type: "text",
          text: `Erro ao executar ${name}: ${error.message || String(error)}`,
        },
      ],
      isError: true,
    };
  }
});

// 3. Inicialização e Conexão via Stdio
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`[MCP Postgres Server] Servidor iniciado via stdio (Modo Leitura: ${config.readOnly})`);
}

main().catch((error) => {
  console.error("[MCP Postgres Server] Erro fatal:", error);
  process.exit(1);
});
