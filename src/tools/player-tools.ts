import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import fs from "node:fs";
import path from "node:path";
import { ServerManager } from "../core/ServerManager.js";

/**
 * Register player management tools.
 */
export function registerPlayerTools(
  server: McpServer,
  manager: ServerManager
): void {
  // --- List Players ---
  server.tool(
    "list_players",
    "List all online players and the server's max player count.",
    {},
    async () => {
      try {
        const response = await manager.rcon.send("list");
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

  // --- Op Player ---
  server.tool(
    "op_player",
    "Grant operator status to a player.",
    {
      player: z.string().describe("Player name"),
    },
    async ({ player }) => {
      try {
        const response = await manager.rcon.send(`op ${player}`);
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

  // --- Deop Player ---
  server.tool(
    "deop_player",
    "Revoke operator status from a player.",
    {
      player: z.string().describe("Player name"),
    },
    async ({ player }) => {
      try {
        const response = await manager.rcon.send(`deop ${player}`);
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

  // --- Kick Player ---
  server.tool(
    "kick_player",
    "Kick a player from the server with an optional reason.",
    {
      player: z.string().describe("Player name"),
      reason: z.string().optional().describe("Kick reason message"),
    },
    async ({ player, reason }) => {
      const cmd = reason ? `kick ${player} ${reason}` : `kick ${player}`;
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

  // --- Ban Player ---
  server.tool(
    "ban_player",
    "Ban a player from the server.",
    {
      player: z.string().describe("Player name"),
      reason: z.string().optional().describe("Ban reason"),
    },
    async ({ player, reason }) => {
      const cmd = reason ? `ban ${player} ${reason}` : `ban ${player}`;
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

  // --- Unban Player ---
  server.tool(
    "pardon_player",
    "Remove a ban from a player.",
    {
      player: z.string().describe("Player name"),
    },
    async ({ player }) => {
      try {
        const response = await manager.rcon.send(`pardon ${player}`);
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

  // --- Whitelist Management ---
  server.tool(
    "whitelist_manage",
    "Manage the server whitelist.",
    {
      action: z
        .enum(["add", "remove", "list", "on", "off", "reload"])
        .describe("Whitelist action"),
      player: z
        .string()
        .optional()
        .describe("Player name (required for add/remove)"),
    },
    async ({ action, player }) => {
      let cmd: string;
      if (action === "add" || action === "remove") {
        if (!player) {
          return {
            content: [
              {
                type: "text",
                text: `Player name is required for whitelist ${action}.`,
              },
            ],
            isError: true,
          };
        }
        cmd = `whitelist ${action} ${player}`;
      } else {
        cmd = `whitelist ${action}`;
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

  // --- Set Gamemode ---
  server.tool(
    "set_gamemode",
    "Change a player's game mode.",
    {
      target: z.string().describe("Player selector (e.g., '@a', 'PlayerName')"),
      gamemode: z
        .enum(["survival", "creative", "adventure", "spectator"])
        .describe("Game mode"),
    },
    async ({ target, gamemode }) => {
      try {
        const response = await manager.rcon.send(
          `gamemode ${gamemode} ${target}`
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

  // --- Apply Effect ---
  server.tool(
    "apply_effect",
    "Apply a status effect to a player. Examples: speed, strength, regeneration, night_vision, invisibility, resistance.",
    {
      target: z.string().describe("Player selector"),
      effect: z.string().describe("Effect ID (e.g., 'speed', 'night_vision')"),
      duration: z.number().optional().default(30).describe("Duration in seconds"),
      amplifier: z.number().optional().default(0).describe("Amplifier level (0 = level I)"),
    },
    async ({ target, effect, duration, amplifier }) => {
      try {
        const response = await manager.rcon.send(
          `effect give ${target} ${effect} ${duration} ${amplifier}`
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

  // --- List Ops ---
  server.tool(
    "list_ops",
    "List all server operators from ops.json.",
    {},
    async () => {
      const opsPath = path.join(manager.getServerDir(), "ops.json");
      if (!fs.existsSync(opsPath)) {
        return {
          content: [{ type: "text", text: "ops.json not found." }],
        };
      }
      const ops = JSON.parse(fs.readFileSync(opsPath, "utf-8"));
      if (!Array.isArray(ops) || ops.length === 0) {
        return { content: [{ type: "text", text: "No operators configured." }] };
      }
      const lines = ops.map(
        (op: { name: string; uuid: string; level: number }) =>
          `${op.name} (UUID: ${op.uuid}, Level: ${op.level})`
      );
      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );
}
