#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import path from "node:path";

import { ServerConfig, DEFAULT_CONFIG } from "./core/types.js";
import { ServerManager } from "./core/ServerManager.js";
import { WorldManager } from "./core/WorldManager.js";
import { BackupManager } from "./core/BackupManager.js";

import { registerServerTools } from "./tools/server-tools.js";
import { registerConfigTools } from "./tools/config-tools.js";
import { registerWorldTools } from "./tools/world-tools.js";
import { registerCommandTools } from "./tools/command-tools.js";
import { registerPlayerTools } from "./tools/player-tools.js";
import { registerBackupTools } from "./tools/backup-tools.js";
import { registerResources } from "./resources/server-resources.js";

/**
 * Parse command-line arguments to build the server configuration.
 */
function parseConfig(): ServerConfig {
  const config = { ...DEFAULT_CONFIG };
  const args = process.argv.slice(2);

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    const next = args[i + 1];

    switch (arg) {
      case "--server-dir":
        config.serverDir = next;
        i++;
        break;
      case "--server-jar":
        config.serverJar = next;
        i++;
        break;
      case "--java-path":
        config.javaPath = next;
        i++;
        break;
      case "--jvm-args":
        config.jvmArgs = next.split(" ");
        i++;
        break;
      case "--rcon-host":
        config.rconHost = next;
        i++;
        break;
      case "--rcon-port":
        config.rconPort = parseInt(next, 10);
        i++;
        break;
      case "--rcon-password":
        config.rconPassword = next;
        i++;
        break;
      case "--backup-dir":
        config.backupDir = next;
        i++;
        break;
      case "--help":
        printHelp();
        process.exit(0);
    }
  }

  // Also read from environment variables
  if (process.env.MC_SERVER_DIR) config.serverDir = process.env.MC_SERVER_DIR;
  if (process.env.MC_SERVER_JAR) config.serverJar = process.env.MC_SERVER_JAR;
  if (process.env.MC_JAVA_PATH) config.javaPath = process.env.MC_JAVA_PATH;
  if (process.env.MC_JVM_ARGS) config.jvmArgs = process.env.MC_JVM_ARGS.split(" ");
  if (process.env.MC_RCON_HOST) config.rconHost = process.env.MC_RCON_HOST;
  if (process.env.MC_RCON_PORT) config.rconPort = parseInt(process.env.MC_RCON_PORT, 10);
  if (process.env.MC_RCON_PASSWORD) config.rconPassword = process.env.MC_RCON_PASSWORD;
  if (process.env.MC_BACKUP_DIR) config.backupDir = process.env.MC_BACKUP_DIR;

  // Resolve relative paths
  config.serverDir = path.resolve(config.serverDir);
  config.backupDir = path.resolve(config.backupDir);

  return config;
}

function printHelp(): void {
  const help = `
Minecraft Server MCP - AI-powered Minecraft server administration

Usage: minecraft-server-mcp [options]

Options:
  --server-dir <path>      Path to Minecraft server directory (default: ./minecraft-server)
  --server-jar <filename>  Server JAR filename (default: server.jar)
  --java-path <path>       Java executable path (default: java)
  --jvm-args <args>        JVM arguments as space-separated string (default: "-Xmx2G -Xms1G")
  --rcon-host <host>       RCON host (default: localhost)
  --rcon-port <port>       RCON port (default: 25575)
  --rcon-password <pass>   RCON password
  --backup-dir <path>      Backup directory (default: ./backups)
  --help                   Show this help

Environment variables (override CLI args):
  MC_SERVER_DIR, MC_SERVER_JAR, MC_JAVA_PATH, MC_JVM_ARGS,
  MC_RCON_HOST, MC_RCON_PORT, MC_RCON_PASSWORD, MC_BACKUP_DIR

Example Claude Desktop config (claude_desktop_config.json):
  {
    "mcpServers": {
      "minecraft": {
        "command": "node",
        "args": [
          "/path/to/minecraft-server-mcp/dist/index.js",
          "--server-dir", "/path/to/minecraft-server",
          "--rcon-password", "your_rcon_password"
        ]
      }
    }
  }
`;
  // Write to stderr since stdout is used for MCP protocol
  process.stderr.write(help);
}

async function main(): Promise<void> {
  const config = parseConfig();

  // Log config to stderr (stdout is for MCP protocol)
  process.stderr.write(
    `[minecraft-mcp] Starting with server dir: ${config.serverDir}\n`
  );

  // Initialize managers
  const serverManager = new ServerManager(config);
  const worldManager = new WorldManager(config.serverDir);
  const backupManager = new BackupManager(config.serverDir, config.backupDir);

  // Create MCP server
  const mcpServer = new McpServer({
    name: "minecraft-server-mcp",
    version: "1.0.0",
  });

  // Register all tools
  registerServerTools(mcpServer, serverManager);
  registerConfigTools(mcpServer, serverManager);
  registerWorldTools(mcpServer, serverManager, worldManager);
  registerCommandTools(mcpServer, serverManager);
  registerPlayerTools(mcpServer, serverManager);
  registerBackupTools(mcpServer, serverManager, backupManager);

  // Register resources
  registerResources(mcpServer, serverManager, worldManager);

  // Connect via stdio transport
  const transport = new StdioServerTransport();
  await mcpServer.connect(transport);

  process.stderr.write("[minecraft-mcp] Server started, awaiting MCP messages on stdio\n");

  // Graceful shutdown
  const cleanup = async () => {
    process.stderr.write("[minecraft-mcp] Shutting down...\n");
    await serverManager.rcon.disconnect().catch(() => {});
    process.exit(0);
  };

  process.on("SIGINT", cleanup);
  process.on("SIGTERM", cleanup);
}

main().catch((error) => {
  process.stderr.write(`[minecraft-mcp] Fatal error: ${error}\n`);
  process.exit(1);
});
