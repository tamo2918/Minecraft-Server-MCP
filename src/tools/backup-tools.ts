import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { ServerManager } from "../core/ServerManager.js";
import { BackupManager } from "../core/BackupManager.js";

/**
 * Register backup and restore tools.
 */
export function registerBackupTools(
  server: McpServer,
  manager: ServerManager,
  backupManager: BackupManager
): void {
  // --- Create Backup ---
  server.tool(
    "create_backup",
    "Create a compressed backup (tar.gz) of a world. Safe to use while the server is running (uses save-off/save-on).",
    {
      world_name: z
        .string()
        .describe("World folder name to backup (e.g., 'world')"),
    },
    async ({ world_name }) => {
      try {
        const backup = await backupManager.createBackup(
          world_name,
          manager.rcon,
          manager.isRunning()
        );
        return {
          content: [
            {
              type: "text",
              text: [
                `Backup created successfully:`,
                `  Name: ${backup.name}`,
                `  Size: ${backup.sizeMB} MB`,
                `  Path: ${backup.path}`,
                `  Time: ${backup.timestamp.toISOString()}`,
              ].join("\n"),
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Backup failed: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  // --- List Backups ---
  server.tool(
    "list_backups",
    "List all available world backups, optionally filtered by world name.",
    {
      world_name: z
        .string()
        .optional()
        .describe("Filter by world name (optional)"),
    },
    async ({ world_name }) => {
      const backups = backupManager.listBackups(world_name);
      if (backups.length === 0) {
        return {
          content: [
            {
              type: "text",
              text: world_name
                ? `No backups found for world "${world_name}".`
                : "No backups found.",
            },
          ],
        };
      }

      const lines = backups.map(
        (b) =>
          `📦 ${b.name} | ${b.sizeMB} MB | ${b.timestamp.toISOString()}`
      );
      return {
        content: [
          {
            type: "text",
            text: `Found ${backups.length} backup(s):\n${lines.join("\n")}`,
          },
        ],
      };
    }
  );

  // --- Restore Backup ---
  server.tool(
    "restore_backup",
    "Restore a world from a backup. Creates a safety backup of the current world before overwriting. The server MUST be stopped first.",
    {
      backup_name: z
        .string()
        .describe("Backup name (with or without .tar.gz extension)"),
      confirm: z.boolean().describe("Must be true to confirm restoration"),
    },
    async ({ backup_name, confirm }) => {
      if (!confirm) {
        return {
          content: [
            {
              type: "text",
              text: "Restore cancelled. Set confirm=true to proceed.",
            },
          ],
        };
      }

      if (manager.isRunning()) {
        return {
          content: [
            {
              type: "text",
              text: "Cannot restore while the server is running. Stop the server first.",
            },
          ],
          isError: true,
        };
      }

      try {
        const result = backupManager.restoreBackup(backup_name);
        return { content: [{ type: "text", text: result }] };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Restore failed: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  // --- Delete Backup ---
  server.tool(
    "delete_backup",
    "Delete a backup file.",
    {
      backup_name: z.string().describe("Backup name to delete"),
      confirm: z.boolean().describe("Must be true to confirm deletion"),
    },
    async ({ backup_name, confirm }) => {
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

      const deleted = backupManager.deleteBackup(backup_name);
      if (deleted) {
        return {
          content: [
            { type: "text", text: `Backup "${backup_name}" deleted.` },
          ],
        };
      }
      return {
        content: [
          { type: "text", text: `Backup "${backup_name}" not found.` },
        ],
        isError: true,
      };
    }
  );
}
