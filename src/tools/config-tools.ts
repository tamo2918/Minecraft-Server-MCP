import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { ServerManager } from "../core/ServerManager.js";
import { SERVER_PROPERTY_DESCRIPTIONS } from "../core/types.js";

/**
 * Register server configuration and game rule tools.
 */
export function registerConfigTools(
  server: McpServer,
  manager: ServerManager
): void {
  // --- Get Server Properties ---
  server.tool(
    "get_server_properties",
    "Read all server.properties settings. Returns key-value pairs with descriptions for known settings.",
    {},
    async () => {
      const props = manager.properties.readAll();
      if (Object.keys(props).length === 0) {
        return {
          content: [
            {
              type: "text",
              text: "server.properties not found. Start the server once or use set_server_property to create it.",
            },
          ],
        };
      }

      const lines = Object.entries(props).map(([key, value]) => {
        const desc = SERVER_PROPERTY_DESCRIPTIONS[key];
        return desc ? `${key}=${value}  # ${desc}` : `${key}=${value}`;
      });
      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );

  // --- Set Server Property ---
  server.tool(
    "set_server_property",
    "Set a server.properties value. The server must be restarted for changes to take effect. Common properties: gamemode, difficulty, level-seed, level-type, max-players, view-distance, motd, online-mode, pvp, spawn-protection.",
    {
      key: z.string().describe("Property key (e.g., 'level-seed', 'gamemode', 'difficulty')"),
      value: z.string().describe("Property value"),
    },
    async ({ key, value }) => {
      manager.properties.set(key, value);
      const desc = SERVER_PROPERTY_DESCRIPTIONS[key];
      let msg = `Set ${key}=${value}`;
      if (desc) msg += `\n(${desc})`;
      msg += "\n\n⚠️ Restart the server for this change to take effect.";
      return { content: [{ type: "text", text: msg }] };
    }
  );

  // --- Set Multiple Server Properties ---
  server.tool(
    "set_server_properties_bulk",
    "Set multiple server.properties values at once. Useful for configuring a new server or changing world generation settings.",
    {
      properties: z
        .record(z.string(), z.string())
        .describe("Object of key-value pairs to set (e.g., { 'gamemode': 'creative', 'difficulty': 'hard' })"),
    },
    async ({ properties }) => {
      manager.properties.setMultiple(properties);
      const lines = Object.entries(properties).map(
        ([k, v]) => `  ${k}=${v}`
      );
      return {
        content: [
          {
            type: "text",
            text: `Set ${lines.length} properties:\n${lines.join("\n")}\n\n⚠️ Restart the server for changes to take effect.`,
          },
        ],
      };
    }
  );

  // --- Get Game Rules ---
  server.tool(
    "get_game_rules",
    "Get all game rules for the current world via RCON. Server must be running.",
    {},
    async () => {
      try {
        const response = await manager.rcon.send("gamerule");
        return { content: [{ type: "text", text: response }] };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Failed to get game rules: ${error instanceof Error ? error.message : String(error)}\nIs the server running with RCON enabled?`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  // --- Set Game Rule ---
  server.tool(
    "set_game_rule",
    "Set a game rule value via RCON. Common rules: doDaylightCycle, doWeatherCycle, doMobSpawning, keepInventory, mobGriefing, doFireTick, randomTickSpeed, playersSleepingPercentage.",
    {
      rule: z.string().describe("Game rule name (e.g., 'keepInventory', 'doDaylightCycle')"),
      value: z.string().describe("Game rule value (e.g., 'true', 'false', '3')"),
    },
    async ({ rule, value }) => {
      try {
        const response = await manager.rcon.send(`gamerule ${rule} ${value}`);
        return { content: [{ type: "text", text: response }] };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Failed to set game rule: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  // --- Setup New World ---
  server.tool(
    "setup_world",
    "Configure server.properties for generating a new world. Sets the level name, seed, world type, and other generation options. The server must be restarted (with the old world deleted or renamed) to generate the new world.",
    {
      level_name: z.string().describe("World folder name (e.g., 'world', 'creative_world')"),
      seed: z.string().optional().describe("World seed (blank for random)"),
      world_type: z
        .enum([
          "minecraft:normal",
          "minecraft:flat",
          "minecraft:large_biomes",
          "minecraft:amplified",
          "minecraft:single_biome_surface",
        ])
        .optional()
        .default("minecraft:normal")
        .describe("World generation type"),
      gamemode: z
        .enum(["survival", "creative", "adventure", "spectator"])
        .optional()
        .default("survival")
        .describe("Default game mode"),
      difficulty: z
        .enum(["peaceful", "easy", "normal", "hard"])
        .optional()
        .default("easy")
        .describe("Difficulty level"),
      hardcore: z.boolean().optional().default(false).describe("Enable hardcore mode"),
      generate_structures: z
        .boolean()
        .optional()
        .default(true)
        .describe("Generate villages, temples, etc."),
      generator_settings: z
        .string()
        .optional()
        .describe("JSON string for superflat/custom world generation settings"),
      spawn_protection: z
        .number()
        .optional()
        .default(16)
        .describe("Spawn protection radius in blocks"),
    },
    async (params) => {
      const properties: Record<string, string> = {
        "level-name": params.level_name,
        "level-type": params.world_type.replace(":", "\\:"),
        gamemode: params.gamemode,
        difficulty: params.difficulty,
        hardcore: String(params.hardcore),
        "generate-structures": String(params.generate_structures),
        "spawn-protection": String(params.spawn_protection),
      };

      if (params.seed !== undefined) {
        properties["level-seed"] = params.seed;
      }
      if (params.generator_settings !== undefined) {
        properties["generator-settings"] = params.generator_settings;
      }

      manager.properties.setMultiple(properties);

      const lines = [
        `World configuration set:`,
        `  Name: ${params.level_name}`,
        `  Seed: ${params.seed || "(random)"}`,
        `  Type: ${params.world_type}`,
        `  Gamemode: ${params.gamemode}`,
        `  Difficulty: ${params.difficulty}`,
        `  Hardcore: ${params.hardcore}`,
        `  Structures: ${params.generate_structures}`,
        ``,
        `To generate this world:`,
        `1. Stop the server if running`,
        `2. Delete or rename the existing world folder ("${params.level_name}") if it exists`,
        `3. Start the server - it will generate a new world with these settings`,
      ];
      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );
}
