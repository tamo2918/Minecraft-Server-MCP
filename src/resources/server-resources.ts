import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { ServerManager } from "../core/ServerManager.js";
import { WorldManager } from "../core/WorldManager.js";

/**
 * Register MCP resources for server state.
 * Resources provide read-only data that the LLM can request.
 */
export function registerResources(
  server: McpServer,
  manager: ServerManager,
  worldManager: WorldManager
): void {
  // --- Server Status Resource ---
  server.resource(
    "server-status",
    "minecraft://server/status",
    {
      description: "Current Minecraft server status (running state, players, uptime)",
      mimeType: "application/json",
    },
    async (uri) => {
      const status = await manager.getStatus();
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(status, null, 2),
          },
        ],
      };
    }
  );

  // --- Server Properties Resource ---
  server.resource(
    "server-properties",
    "minecraft://server/properties",
    {
      description: "Current server.properties configuration",
      mimeType: "application/json",
    },
    async (uri) => {
      const props = manager.properties.readAll();
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(props, null, 2),
          },
        ],
      };
    }
  );

  // --- World List Resource ---
  server.resource(
    "world-list",
    "minecraft://server/worlds",
    {
      description: "List of all worlds with basic info",
      mimeType: "application/json",
    },
    async (uri) => {
      const worlds = worldManager.listWorlds();
      const worldInfos = await Promise.all(
        worlds.map(async (name) => {
          const info = await worldManager.getWorldInfo(name).catch(() => null);
          const size = worldManager.getWorldSize(name);
          return { name, sizeMB: Math.round(size * 100) / 100, info };
        })
      );
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(worldInfos, null, 2),
          },
        ],
      };
    }
  );

  // --- Server Logs Resource ---
  server.resource(
    "server-logs",
    "minecraft://server/logs",
    {
      description: "Recent server console output (last 100 lines)",
      mimeType: "text/plain",
    },
    async (uri) => {
      const lines = manager.getRecentOutput(100);
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "text/plain",
            text: lines.join("\n") || "No output available.",
          },
        ],
      };
    }
  );
}
