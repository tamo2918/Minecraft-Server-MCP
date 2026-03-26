import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { ServerManager } from "../core/ServerManager.js";

/**
 * Register server lifecycle management tools.
 */
export function registerServerTools(
  server: McpServer,
  manager: ServerManager
): void {
  // --- Start Server ---
  server.tool(
    "start_server",
    "Start the Minecraft Java Edition server. Ensures RCON is enabled and waits for startup completion.",
    {
      accept_eula: z
        .boolean()
        .optional()
        .describe(
          "Set to true to accept the Minecraft EULA (https://aka.ms/MinecraftEULA). Required on first run."
        ),
    },
    async ({ accept_eula }) => {
      if (accept_eula) {
        manager.acceptEula();
      }
      const result = await manager.start();
      return { content: [{ type: "text", text: result }] };
    }
  );

  // --- Stop Server ---
  server.tool(
    "stop_server",
    "Gracefully stop the Minecraft server. Uses RCON 'stop' command, falls back to stdin, then SIGKILL after 30s.",
    {},
    async () => {
      const result = await manager.stop();
      return { content: [{ type: "text", text: result }] };
    }
  );

  // --- Restart Server ---
  server.tool(
    "restart_server",
    "Restart the Minecraft server (stop then start). Useful after configuration changes.",
    {},
    async () => {
      const result = await manager.restart();
      return { content: [{ type: "text", text: result }] };
    }
  );

  // --- Server Status ---
  server.tool(
    "server_status",
    "Get the current server status including running state, uptime, online players, and MOTD.",
    {},
    async () => {
      const status = await manager.getStatus();
      const uptimeStr = status.uptime
        ? formatUptime(status.uptime)
        : "N/A";

      const lines = [
        `Status: ${status.running ? "🟢 Running" : "🔴 Stopped"}`,
        `PID: ${status.pid ?? "N/A"}`,
        `Uptime: ${uptimeStr}`,
        `Players: ${status.players.length > 0 ? status.players.join(", ") : "None"}`,
        `MOTD: ${status.motd ?? "N/A"}`,
      ];
      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );

  // --- Server Logs ---
  server.tool(
    "server_logs",
    "Get recent server console output. Useful for debugging startup issues or monitoring activity.",
    {
      lines: z
        .number()
        .optional()
        .default(50)
        .describe("Number of recent log lines to retrieve (default: 50, max: 500)"),
    },
    async ({ lines }) => {
      const count = Math.min(Math.max(1, lines), 500);
      const output = manager.getRecentOutput(count);
      if (output.length === 0) {
        return {
          content: [
            {
              type: "text",
              text: "No server output available. The server may not have been started.",
            },
          ],
        };
      }
      return { content: [{ type: "text", text: output.join("\n") }] };
    }
  );

  // --- Validate Server Setup ---
  server.tool(
    "validate_server",
    "Check if the server directory, JAR file, and EULA are properly configured.",
    {},
    async () => {
      const { valid, errors } = manager.validate();
      const config = manager.getConfig();
      const lines = [
        `Server Directory: ${manager.getServerDir()}`,
        `Server JAR: ${manager.getServerJarPath()}`,
        `RCON: ${config.rconHost}:${config.rconPort}`,
        `Java: ${config.javaPath}`,
        `JVM Args: ${config.jvmArgs.join(" ")}`,
        ``,
        valid ? "✅ All checks passed." : `❌ Issues found:\n${errors.map((e) => `  - ${e}`).join("\n")}`,
      ];
      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );

  // --- Configure Server ---
  server.tool(
    "configure_mcp",
    "Update the MCP server configuration (server directory, JAR path, RCON settings, Java path, JVM args).",
    {
      server_dir: z.string().optional().describe("Path to the Minecraft server directory"),
      server_jar: z.string().optional().describe("Server JAR filename or path"),
      java_path: z.string().optional().describe("Java executable path"),
      jvm_args: z.array(z.string()).optional().describe("JVM arguments array"),
      rcon_host: z.string().optional().describe("RCON host"),
      rcon_port: z.number().optional().describe("RCON port"),
      rcon_password: z.string().optional().describe("RCON password"),
      backup_dir: z.string().optional().describe("Backup directory path"),
    },
    async (params) => {
      const updates: Record<string, unknown> = {};
      if (params.server_dir) updates.serverDir = params.server_dir;
      if (params.server_jar) updates.serverJar = params.server_jar;
      if (params.java_path) updates.javaPath = params.java_path;
      if (params.jvm_args) updates.jvmArgs = params.jvm_args;
      if (params.rcon_host) updates.rconHost = params.rcon_host;
      if (params.rcon_port) updates.rconPort = params.rcon_port;
      if (params.rcon_password) updates.rconPassword = params.rcon_password;
      if (params.backup_dir) updates.backupDir = params.backup_dir;

      manager.updateConfig(updates);
      const config = manager.getConfig();
      return {
        content: [
          {
            type: "text",
            text: `Configuration updated:\n${JSON.stringify(config, null, 2)}`,
          },
        ],
      };
    }
  );
}

function formatUptime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) return `${days}d ${hours % 24}h ${minutes % 60}m`;
  if (hours > 0) return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
  if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
  return `${seconds}s`;
}
