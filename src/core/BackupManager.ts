import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { BackupInfo } from "./types.js";
import { RconClient } from "./RconClient.js";

/**
 * Manages world backups - create, list, restore.
 */
export class BackupManager {
  private backupDir: string;
  private serverDir: string;

  constructor(serverDir: string, backupDir: string) {
    this.serverDir = path.resolve(serverDir);
    this.backupDir = path.resolve(backupDir);
  }

  /** Ensure the backup directory exists */
  private ensureBackupDir(): void {
    if (!fs.existsSync(this.backupDir)) {
      fs.mkdirSync(this.backupDir, { recursive: true });
    }
  }

  /**
   * Create a backup of a world.
   * If the server is running, uses save-off/save-all via RCON for consistency.
   */
  async createBackup(
    worldName: string,
    rcon?: RconClient,
    serverRunning = false
  ): Promise<BackupInfo> {
    this.ensureBackupDir();

    const worldPath = path.join(this.serverDir, worldName);
    if (!fs.existsSync(worldPath)) {
      throw new Error(`World "${worldName}" not found at ${worldPath}`);
    }

    // If server is running, disable saving for consistent backup
    if (serverRunning && rcon) {
      try {
        await rcon.send("save-off");
        await rcon.send("save-all flush");
        // Wait briefly for save to complete
        await new Promise((r) => setTimeout(r, 2000));
      } catch {
        // Continue with backup anyway
      }
    }

    const timestamp = new Date()
      .toISOString()
      .replace(/[:.]/g, "-")
      .replace("T", "_")
      .split("Z")[0];
    const backupName = `${worldName}_${timestamp}`;
    const backupPath = path.join(this.backupDir, backupName);

    try {
      // Use tar for compression (available on macOS and Linux)
      const tarPath = `${backupPath}.tar.gz`;
      execSync(
        `tar -czf "${tarPath}" -C "${this.serverDir}" "${worldName}"`,
        { timeout: 300000 } // 5 min timeout
      );

      const stats = fs.statSync(tarPath);

      return {
        name: backupName,
        worldName,
        timestamp: new Date(),
        sizeMB: Math.round((stats.size / (1024 * 1024)) * 100) / 100,
        path: tarPath,
      };
    } finally {
      // Re-enable saving
      if (serverRunning && rcon) {
        try {
          await rcon.send("save-on");
        } catch {
          // Server may have stopped
        }
      }
    }
  }

  /** List all backups */
  listBackups(worldName?: string): BackupInfo[] {
    this.ensureBackupDir();

    const files = fs.readdirSync(this.backupDir);
    const backups: BackupInfo[] = [];

    for (const file of files) {
      if (!file.endsWith(".tar.gz")) continue;

      const fullPath = path.join(this.backupDir, file);
      const stats = fs.statSync(fullPath);
      const baseName = file.replace(".tar.gz", "");

      // Parse world name from backup name (worldName_YYYY-MM-DD_HH-MM-SS)
      const underscoreIdx = baseName.indexOf("_");
      const parsedWorldName =
        underscoreIdx > 0 ? baseName.substring(0, underscoreIdx) : baseName;

      if (worldName && parsedWorldName !== worldName) continue;

      backups.push({
        name: baseName,
        worldName: parsedWorldName,
        timestamp: stats.mtime,
        sizeMB: Math.round((stats.size / (1024 * 1024)) * 100) / 100,
        path: fullPath,
      });
    }

    return backups.sort(
      (a, b) => b.timestamp.getTime() - a.timestamp.getTime()
    );
  }

  /** Restore a world from backup */
  restoreBackup(backupName: string): string {
    const tarName = backupName.endsWith(".tar.gz")
      ? backupName
      : `${backupName}.tar.gz`;
    const backupPath = path.join(this.backupDir, tarName);

    if (!fs.existsSync(backupPath)) {
      throw new Error(`Backup not found: ${backupPath}`);
    }

    // Extract the world name
    const baseName = tarName.replace(".tar.gz", "");
    const underscoreIdx = baseName.indexOf("_");
    const worldName =
      underscoreIdx > 0 ? baseName.substring(0, underscoreIdx) : baseName;
    const worldPath = path.join(this.serverDir, worldName);

    // Remove existing world if present
    if (fs.existsSync(worldPath)) {
      // Create a safety backup before overwriting
      const safetyName = `${worldName}_pre-restore_${Date.now()}`;
      const safetyPath = path.join(this.backupDir, `${safetyName}.tar.gz`);
      execSync(
        `tar -czf "${safetyPath}" -C "${this.serverDir}" "${worldName}"`,
        { timeout: 300000 }
      );
      fs.rmSync(worldPath, { recursive: true, force: true });
    }

    // Extract backup
    execSync(`tar -xzf "${backupPath}" -C "${this.serverDir}"`, {
      timeout: 300000,
    });

    return `World "${worldName}" restored from backup "${backupName}". The server must be restarted if it was running.`;
  }

  /** Delete a backup */
  deleteBackup(backupName: string): boolean {
    const tarName = backupName.endsWith(".tar.gz")
      ? backupName
      : `${backupName}.tar.gz`;
    const backupPath = path.join(this.backupDir, tarName);

    if (!fs.existsSync(backupPath)) return false;
    fs.unlinkSync(backupPath);
    return true;
  }
}
