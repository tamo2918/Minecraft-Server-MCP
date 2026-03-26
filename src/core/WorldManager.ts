import fs from "node:fs";
import path from "node:path";
import * as nbt from "prismarine-nbt";
import { WorldInfo } from "./types.js";

/**
 * Manages Minecraft world files - reading/writing level.dat,
 * listing worlds, and creating new world configurations.
 */
export class WorldManager {
  private serverDir: string;

  constructor(serverDir: string) {
    this.serverDir = path.resolve(serverDir);
  }

  /** List all available worlds in the server directory */
  listWorlds(): string[] {
    if (!fs.existsSync(this.serverDir)) return [];
    const entries = fs.readdirSync(this.serverDir, { withFileTypes: true });
    return entries
      .filter((e) => {
        if (!e.isDirectory()) return false;
        // A Minecraft world has a level.dat file
        return fs.existsSync(path.join(this.serverDir, e.name, "level.dat"));
      })
      .map((e) => e.name);
  }

  /** Get the full path to a world directory */
  getWorldPath(worldName: string): string {
    return path.join(this.serverDir, worldName);
  }

  /** Check if a world exists */
  worldExists(worldName: string): boolean {
    return fs.existsSync(
      path.join(this.getWorldPath(worldName), "level.dat")
    );
  }

  /** Read level.dat and return parsed world info */
  async getWorldInfo(worldName: string): Promise<WorldInfo | null> {
    const levelDatPath = path.join(this.getWorldPath(worldName), "level.dat");
    if (!fs.existsSync(levelDatPath)) return null;

    const buffer = fs.readFileSync(levelDatPath);
    const { parsed } = await nbt.parse(buffer);
    const data = nbt.simplify(parsed);

    // level.dat has a root "Data" compound
    const d = data["Data"] || data;

    return {
      name: worldName,
      seed: String(d["WorldGenSettings"]?.["seed"] ?? d["RandomSeed"] ?? "unknown"),
      gameType: d["GameType"] ?? 0,
      hardcore: d["hardcore"] ?? false,
      difficulty: d["Difficulty"] ?? 2,
      spawnX: d["SpawnX"] ?? 0,
      spawnY: d["SpawnY"] ?? 64,
      spawnZ: d["SpawnZ"] ?? 0,
      dayTime: d["DayTime"] ?? 0,
      lastPlayed: d["LastPlayed"] ?? 0,
      sizeOnDisk: d["SizeOnDisk"] ?? 0,
      levelName: d["LevelName"] ?? worldName,
      version: d["Version"]?.["Name"] ?? null,
      dataVersion: d["DataVersion"] ?? null,
    };
  }

  /** Modify level.dat fields */
  async modifyLevelDat(
    worldName: string,
    modifications: Record<string, unknown>
  ): Promise<void> {
    const levelDatPath = path.join(this.getWorldPath(worldName), "level.dat");
    if (!fs.existsSync(levelDatPath)) {
      throw new Error(`World "${worldName}" does not exist.`);
    }

    const buffer = fs.readFileSync(levelDatPath);
    const { parsed, type } = await nbt.parse(buffer);

    // Navigate to the Data compound
    const dataCompound =
      parsed.value["Data"] ?? parsed.value["data"] ?? parsed.value;
    const dataValue =
      "value" in (dataCompound as Record<string, unknown>)
        ? (dataCompound as { value: Record<string, unknown> }).value
        : dataCompound;

    // Apply modifications
    for (const [key, value] of Object.entries(modifications)) {
      if (key in (dataValue as Record<string, unknown>)) {
        const existing = (dataValue as Record<string, unknown>)[key] as {
          type: string;
          value: unknown;
        };
        if (existing && typeof existing === "object" && "type" in existing) {
          existing.value = value;
        }
      }
    }

    const output = nbt.writeUncompressed(parsed, type as "big" | "little" | "littleVarint");

    // Gzip compress (level.dat is gzipped)
    const zlib = await import("node:zlib");
    const compressed = zlib.gzipSync(output);
    fs.writeFileSync(levelDatPath, compressed);
  }

  /** Delete a world directory (with confirmation-safe name validation) */
  deleteWorld(worldName: string): boolean {
    // Safety: prevent path traversal
    if (worldName.includes("..") || worldName.includes("/") || worldName.includes("\\")) {
      throw new Error("Invalid world name.");
    }

    const worldPath = this.getWorldPath(worldName);
    if (!fs.existsSync(worldPath)) return false;

    // Verify it's actually a Minecraft world
    if (!fs.existsSync(path.join(worldPath, "level.dat"))) {
      throw new Error(
        `"${worldName}" does not appear to be a Minecraft world (no level.dat).`
      );
    }

    fs.rmSync(worldPath, { recursive: true, force: true });
    return true;
  }

  /** Get the disk size of a world in MB */
  getWorldSize(worldName: string): number {
    const worldPath = this.getWorldPath(worldName);
    if (!fs.existsSync(worldPath)) return 0;
    return this.getDirectorySize(worldPath) / (1024 * 1024);
  }

  private getDirectorySize(dirPath: string): number {
    let size = 0;
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        size += this.getDirectorySize(fullPath);
      } else {
        size += fs.statSync(fullPath).size;
      }
    }
    return size;
  }

  /** List data packs in a world */
  listDataPacks(worldName: string): string[] {
    const dpPath = path.join(this.getWorldPath(worldName), "datapacks");
    if (!fs.existsSync(dpPath)) return [];
    return fs.readdirSync(dpPath);
  }

  /** Get world folder structure summary */
  getWorldStructure(worldName: string): Record<string, boolean> {
    const wp = this.getWorldPath(worldName);
    return {
      "level.dat": fs.existsSync(path.join(wp, "level.dat")),
      "region/": fs.existsSync(path.join(wp, "region")),
      "playerdata/": fs.existsSync(path.join(wp, "playerdata")),
      "datapacks/": fs.existsSync(path.join(wp, "datapacks")),
      "data/": fs.existsSync(path.join(wp, "data")),
      "entities/": fs.existsSync(path.join(wp, "entities")),
      "poi/": fs.existsSync(path.join(wp, "poi")),
      "DIM-1/": fs.existsSync(path.join(wp, "DIM-1")),
      "DIM1/": fs.existsSync(path.join(wp, "DIM1")),
    };
  }
}
