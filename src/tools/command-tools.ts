import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { ServerManager } from "../core/ServerManager.js";

/**
 * Register RCON command execution tools.
 */
export function registerCommandTools(
  server: McpServer,
  manager: ServerManager
): void {
  // --- Execute Single Command ---
  server.tool(
    "execute_command",
    "Execute a Minecraft server command via RCON. Send any command without the leading '/'. Examples: 'time set 0', 'weather clear', 'give @a diamond 64', 'tp @a 0 64 0', 'setblock 0 64 0 diamond_block'.",
    {
      command: z
        .string()
        .describe("Minecraft command to execute (without leading '/')"),
    },
    async ({ command }) => {
      try {
        const response = await manager.rcon.send(command);
        return {
          content: [
            {
              type: "text",
              text: response || "(Command executed, no response)",
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Failed to execute command: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  // --- Execute Multiple Commands ---
  server.tool(
    "execute_commands",
    "Execute multiple Minecraft commands sequentially via RCON. Useful for batch operations like building structures or setting up game scenarios.",
    {
      commands: z
        .array(z.string())
        .describe("Array of commands to execute in order (without leading '/')"),
    },
    async ({ commands }) => {
      try {
        const results = await manager.rcon.sendMultiple(commands);
        const lines = results.map(
          (r) => `> ${r.command}\n  ${r.response || "(no response)"}`
        );
        return { content: [{ type: "text", text: lines.join("\n\n") }] };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Failed to execute commands: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  // --- Time Control ---
  server.tool(
    "set_time",
    "Set the world time. Presets: 'day' (1000), 'noon' (6000), 'sunset' (12000), 'night' (13000), 'midnight' (18000), 'sunrise' (23000). Or use a tick value.",
    {
      time: z
        .string()
        .describe("Time value: 'day', 'noon', 'sunset', 'night', 'midnight', 'sunrise', or a tick number (0-24000)"),
    },
    async ({ time }) => {
      const presets: Record<string, string> = {
        day: "1000",
        noon: "6000",
        sunset: "12000",
        night: "13000",
        midnight: "18000",
        sunrise: "23000",
      };
      const value = presets[time.toLowerCase()] ?? time;
      try {
        const response = await manager.rcon.send(`time set ${value}`);
        return { content: [{ type: "text", text: response }] };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Failed: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  // --- Weather Control ---
  server.tool(
    "set_weather",
    "Set the weather. Options: clear, rain, thunder.",
    {
      weather: z.enum(["clear", "rain", "thunder"]).describe("Weather type"),
      duration: z
        .number()
        .optional()
        .describe("Duration in seconds (optional)"),
    },
    async ({ weather, duration }) => {
      const cmd = duration
        ? `weather ${weather} ${duration}`
        : `weather ${weather}`;
      try {
        const response = await manager.rcon.send(cmd);
        return { content: [{ type: "text", text: response }] };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Failed: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  // --- Set Block ---
  server.tool(
    "set_block",
    "Place a block at a specific position. Uses the /setblock command.",
    {
      x: z.number().describe("X coordinate"),
      y: z.number().describe("Y coordinate"),
      z: z.number().describe("Z coordinate"),
      block: z
        .string()
        .describe("Block ID (e.g., 'diamond_block', 'stone', 'oak_planks')"),
      mode: z
        .enum(["destroy", "keep", "replace"])
        .optional()
        .default("replace")
        .describe("Placement mode"),
    },
    async ({ x, y, z: zCoord, block, mode }) => {
      try {
        const response = await manager.rcon.send(
          `setblock ${x} ${y} ${zCoord} ${block} ${mode}`
        );
        return { content: [{ type: "text", text: response }] };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Failed: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  // --- Fill Blocks ---
  server.tool(
    "fill_blocks",
    "Fill a region with blocks. Uses the /fill command. Max 32,768 blocks per operation.",
    {
      x1: z.number().describe("Start X"),
      y1: z.number().describe("Start Y"),
      z1: z.number().describe("Start Z"),
      x2: z.number().describe("End X"),
      y2: z.number().describe("End Y"),
      z2: z.number().describe("End Z"),
      block: z.string().describe("Block ID"),
      mode: z
        .enum(["destroy", "hollow", "keep", "outline", "replace"])
        .optional()
        .default("replace")
        .describe("Fill mode"),
    },
    async ({ x1, y1, z1, x2, y2, z2, block, mode }) => {
      try {
        const response = await manager.rcon.send(
          `fill ${x1} ${y1} ${z1} ${x2} ${y2} ${z2} ${block} ${mode}`
        );
        return { content: [{ type: "text", text: response }] };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Failed: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  // --- Summon Entity ---
  server.tool(
    "summon_entity",
    "Summon an entity at a position. Examples: 'zombie', 'skeleton', 'villager', 'item_frame', 'armor_stand'.",
    {
      entity: z.string().describe("Entity ID (e.g., 'zombie', 'villager')"),
      x: z.number().describe("X coordinate"),
      y: z.number().describe("Y coordinate"),
      z: z.number().describe("Z coordinate"),
      nbt: z
        .string()
        .optional()
        .describe("Optional NBT data as JSON string"),
    },
    async ({ entity, x, y, z: zCoord, nbt }) => {
      const cmd = nbt
        ? `summon ${entity} ${x} ${y} ${zCoord} ${nbt}`
        : `summon ${entity} ${x} ${y} ${zCoord}`;
      try {
        const response = await manager.rcon.send(cmd);
        return { content: [{ type: "text", text: response }] };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Failed: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  // --- Teleport ---
  server.tool(
    "teleport",
    "Teleport a player or entity to coordinates or another entity.",
    {
      target: z
        .string()
        .describe("Target selector (e.g., '@a', '@p', 'PlayerName')"),
      x: z.number().optional().describe("X coordinate"),
      y: z.number().optional().describe("Y coordinate"),
      z: z.number().optional().describe("Z coordinate"),
      destination: z
        .string()
        .optional()
        .describe("Destination entity/player name (alternative to coordinates)"),
    },
    async ({ target, x, y, z: zCoord, destination }) => {
      let cmd: string;
      if (destination) {
        cmd = `tp ${target} ${destination}`;
      } else if (x !== undefined && y !== undefined && zCoord !== undefined) {
        cmd = `tp ${target} ${x} ${y} ${zCoord}`;
      } else {
        return {
          content: [
            {
              type: "text",
              text: "Provide either coordinates (x, y, z) or a destination entity.",
            },
          ],
          isError: true,
        };
      }
      try {
        const response = await manager.rcon.send(cmd);
        return { content: [{ type: "text", text: response }] };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Failed: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  // --- Give Item ---
  server.tool(
    "give_item",
    "Give items to a player. Examples: 'diamond', 'diamond_sword', 'golden_apple'.",
    {
      target: z.string().describe("Player selector (e.g., '@a', '@p', 'PlayerName')"),
      item: z.string().describe("Item ID (e.g., 'diamond', 'netherite_sword')"),
      count: z.number().optional().default(1).describe("Number of items"),
    },
    async ({ target, item, count }) => {
      try {
        const response = await manager.rcon.send(
          `give ${target} ${item} ${count}`
        );
        return { content: [{ type: "text", text: response }] };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Failed: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );
}
