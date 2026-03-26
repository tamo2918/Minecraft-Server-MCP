import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { ServerManager } from "../core/ServerManager.js";
import { WorldManager } from "../core/WorldManager.js";

/**
 * Register world management tools.
 */
export function registerWorldTools(
  server: McpServer,
  manager: ServerManager,
  worldManager: WorldManager
): void {
  // --- List Worlds ---
  server.tool(
    "list_worlds",
    "List all Minecraft worlds in the server directory with their sizes.",
    {},
    async () => {
      const worlds = worldManager.listWorlds();
      if (worlds.length === 0) {
        return {
          content: [
            {
              type: "text",
              text: "No worlds found. Start the server to generate one, or use setup_world to configure generation settings.",
            },
          ],
        };
      }

      const lines: string[] = [];
      for (const name of worlds) {
        const size = worldManager.getWorldSize(name);
        const info = await worldManager.getWorldInfo(name).catch(() => null);
        const details = info
          ? ` | Seed: ${info.seed} | GameType: ${["Survival", "Creative", "Adventure", "Spectator"][info.gameType] ?? info.gameType} | Spawn: ${info.spawnX},${info.spawnY},${info.spawnZ}`
          : "";
        lines.push(`📁 ${name} (${size.toFixed(1)} MB)${details}`);
      }
      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );

  // --- Get World Info ---
  server.tool(
    "get_world_info",
    "Get detailed information about a world from its level.dat file, including seed, spawn point, game type, and version.",
    {
      world_name: z.string().describe("World folder name (e.g., 'world')"),
    },
    async ({ world_name }) => {
      const info = await worldManager.getWorldInfo(world_name);
      if (!info) {
        return {
          content: [
            { type: "text", text: `World "${world_name}" not found.` },
          ],
          isError: true,
        };
      }

      const structure = worldManager.getWorldStructure(world_name);
      const size = worldManager.getWorldSize(world_name);
      const datapacks = worldManager.listDataPacks(world_name);

      const gameTypes = ["Survival", "Creative", "Adventure", "Spectator"];
      const difficulties = ["Peaceful", "Easy", "Normal", "Hard"];

      const lines = [
        `World: ${info.levelName} (${world_name})`,
        `Version: ${info.version ?? "Unknown"}`,
        `Data Version: ${info.dataVersion ?? "Unknown"}`,
        `Size: ${size.toFixed(1)} MB`,
        ``,
        `--- Generation ---`,
        `Seed: ${info.seed}`,
        `Game Type: ${gameTypes[info.gameType] ?? info.gameType}`,
        `Difficulty: ${difficulties[info.difficulty] ?? info.difficulty}`,
        `Hardcore: ${info.hardcore}`,
        ``,
        `--- Spawn Point ---`,
        `X: ${info.spawnX}, Y: ${info.spawnY}, Z: ${info.spawnZ}`,
        ``,
        `--- Time ---`,
        `Day Time: ${info.dayTime} ticks (Day ${Math.floor(info.dayTime / 24000)})`,
        `Last Played: ${info.lastPlayed > 0 ? new Date(Number(info.lastPlayed)).toISOString() : "Unknown"}`,
        ``,
        `--- Structure ---`,
        ...Object.entries(structure).map(
          ([name, exists]) => `  ${exists ? "✅" : "❌"} ${name}`
        ),
        ``,
        `--- Data Packs ---`,
        datapacks.length > 0 ? datapacks.join(", ") : "None",
      ];
      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );

  // --- Delete World ---
  server.tool(
    "delete_world",
    "Delete a world folder. WARNING: This is irreversible! Consider creating a backup first. The server must be stopped.",
    {
      world_name: z.string().describe("World folder name to delete"),
      confirm: z
        .boolean()
        .describe("Must be true to confirm deletion"),
    },
    async ({ world_name, confirm }) => {
      if (!confirm) {
        return {
          content: [
            {
              type: "text",
              text: "Deletion cancelled. Set confirm=true to proceed.",
            },
          ],
        };
      }

      if (manager.isRunning()) {
        return {
          content: [
            {
              type: "text",
              text: "Cannot delete a world while the server is running. Stop the server first.",
            },
          ],
          isError: true,
        };
      }

      try {
        const deleted = worldManager.deleteWorld(world_name);
        if (deleted) {
          return {
            content: [
              {
                type: "text",
                text: `World "${world_name}" has been deleted.`,
              },
            ],
          };
        }
        return {
          content: [
            { type: "text", text: `World "${world_name}" not found.` },
          ],
          isError: true,
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  // --- Modify World Spawn ---
  server.tool(
    "set_world_spawn",
    "Set the world spawn point by modifying level.dat. The server must be stopped.",
    {
      world_name: z.string().describe("World folder name"),
      x: z.number().describe("X coordinate"),
      y: z.number().describe("Y coordinate"),
      z: z.number().describe("Z coordinate"),
    },
    async ({ world_name, x, y, z: zCoord }) => {
      if (manager.isRunning()) {
        return {
          content: [
            {
              type: "text",
              text: "Cannot modify level.dat while the server is running. Use the /setworldspawn command via execute_command instead, or stop the server first.",
            },
          ],
          isError: true,
        };
      }

      try {
        await worldManager.modifyLevelDat(world_name, {
          SpawnX: x,
          SpawnY: y,
          SpawnZ: zCoord,
        });
        return {
          content: [
            {
              type: "text",
              text: `World spawn for "${world_name}" set to X:${x} Y:${y} Z:${zCoord}.`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );
}
