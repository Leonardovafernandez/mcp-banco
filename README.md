# MCP PostgreSQL Server

Servidor MCP (**Model Context Protocol**) desenvolvido em **TypeScript / Node.js** para permitir que assistentes de IA (Antigravity, Cursor, Claude Desktop, etc.) consultem, inspecionem e operem bancos de dados **PostgreSQL** de forma estruturada e segura.

---

## 🚀 Funcionalidades

- **Inspeção de Estrutura:**
  - `postgres_summary`: Resumo da conexão, versão do Postgres, tamanho do banco e status de segurança.
  - `postgres_list_schemas`: Lista os schemas disponíveis no banco (excluindo os schemas de sistema).
  - `postgres_list_tables`: Lista tabelas e views dentro de um schema.
  - `postgres_describe_table`: Detalha colunas, tipos de dados, nulabilidade, chaves primárias e constraints.
  - `postgres_table_sample`: Retorna uma amostra rápida dos primeiros registros de uma tabela.
- **Execução SQL:**
  - `postgres_execute_query`: Executa consultas SQL arbitrárias com controle de paginação/limite (`MAX_ROWS`).
- **Segurança e Proteção:**
  - **Modo Read-Only configurável** via `.env` (`READ_ONLY=true`): bloqueia preventivamente operações de escrita como `INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`, `TRUNCATE`, etc.
  - **Limite Máximo de Linhas** (`MAX_ROWS`): impede que consultas acidentais estourem memória.

---

## 📁 Estrutura do Projeto

```text
mcp-banco/
├── src/
│   ├── config.ts          # Leitura e tipagem das variáveis de ambiente (.env)
│   ├── db.ts              # Pool do PostgreSQL (pg) e validações de segurança
│   ├── index.ts           # Servidor MCP stdio e registro das ferramentas
│   └── tools/
│       └── index.ts       # Implementação das ferramentas MCP
├── dist/                  # Código JavaScript compilado
├── .env.example           # Modelo de variáveis de ambiente
├── .env                   # Suas credenciais locais (ignorado no git)
├── package.json
└── tsconfig.json
```

---

## 🛠️ Configuração e Instalação

### 1. Pré-requisitos
- **Node.js** (v18+)
- **PostgreSQL** em execução (local ou remoto)

### 2. Configurar o `.env`
Renomeie ou edite o arquivo `.env` na raiz da pasta `mcp-banco`:

```env
# Opção A: Conexão via URL completa
# DATABASE_URL=postgresql://usuario:senha@localhost:5432/meubanco?sslmode=disable

# Opção B: Conexão por parâmetros individuais
PGHOST=localhost
PGPORT=5432
PGUSER=postgres
PGPASSWORD=suasenha
PGDATABASE=postgres
PGSSL=false

# Segurança
READ_ONLY=false
MAX_ROWS=1000
CONNECTION_TIMEOUT_MS=10000
```

> 💡 **Dica de Segurança:** Para ambientes de produção ou testes exploratórios, ative `READ_ONLY=true`.

### 3. Compilar o Projeto

```bash
# Compilar TypeScript para JavaScript (gera a pasta dist/)
npm run build

# Ou executar diretamente em modo de desenvolvimento
npm run dev
```

---

## 🔌 Como Conectar no Antigravity / Cursor / Claude Desktop

Adicione as configurações abaixo no arquivo de configuração do seu cliente MCP (por exemplo `mcpServers` no arquivo `mcp.json` ou `claude_desktop_config.json`):

### Configuração com Node.js (Executável compilado)

Substitua o caminho de `<CAMINHO_ABSOLUTO_ATE_MCP_BANCO>` pelo caminho real do diretório na sua máquina (ex: `C:/Users/leonardo.fernandez/Desktop/FERNANDEZ/PROJETOS/mcp-banco`):

```json
{
  "mcpServers": {
    "postgres": {
      "command": "node",
      "args": [
        "C:/Users/leonardo.fernandez/Desktop/FERNANDEZ/PROJETOS/mcp-banco/dist/index.js"
      ],
      "env": {
        "PGHOST": "localhost",
        "PGPORT": "5432",
        "PGUSER": "postgres",
        "PGPASSWORD": "suasenha",
        "PGDATABASE": "postgres",
        "READ_ONLY": "false"
      }
    }
  }
}
```

---

## 🧰 Ferramentas Disponíveis

| Ferramenta | Descrição | Parâmetros |
| :--- | :--- | :--- |
| `postgres_summary` | Resumo geral do banco, conexão e versão | Nenhum |
| `postgres_list_schemas` | Lista schemas existentes | Nenhum |
| `postgres_list_tables` | Lista tabelas de um schema | `schema` (padrão: "public") |
| `postgres_describe_table` | Detalha colunas e constraints | `table` (obrigatório), `schema` |
| `postgres_table_sample` | Retorna até 100 linhas de amostra | `table` (obrigatório), `schema`, `limit` |
| `postgres_execute_query` | Executa query SQL | `sql` (obrigatório) |
