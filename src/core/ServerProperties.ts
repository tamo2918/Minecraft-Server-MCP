import fs from "node:fs";
import path from "node:path";

/**
 * Parser and writer for Minecraft server.properties files.
 */
export class ServerProperties {
  private filePath: string;

  constructor(serverDir: string) {
    this.filePath = path.join(serverDir, "server.properties");
  }

  /** Check if server.properties exists */
  exists(): boolean {
    return fs.existsSync(this.filePath);
  }

  /** Read all properties as key-value pairs */
  readAll(): Record<string, string> {
    if (!this.exists()) {
      return {};
    }
    const content = fs.readFileSync(this.filePath, "utf-8");
    const props: Record<string, string> = {};
    for (const line of content.split("\n")) {
      const trimmed = line.trim();
      if (trimmed.startsWith("#") || !trimmed.includes("=")) continue;
      const eqIndex = trimmed.indexOf("=");
      const key = trimmed.substring(0, eqIndex).trim();
      const value = trimmed.substring(eqIndex + 1).trim();
      if (key) {
        props[key] = value;
      }
    }
    return props;
  }

  /** Read a single property value */
  get(key: string): string | undefined {
    const props = this.readAll();
    return props[key];
  }

  /** Set a single property, preserving existing properties and comments */
  set(key: string, value: string): void {
    if (!this.exists()) {
      // Create with just this property
      const content = `#Minecraft server properties\n#${new Date().toISOString()}\n${key}=${value}\n`;
      fs.writeFileSync(this.filePath, content, "utf-8");
      return;
    }

    const content = fs.readFileSync(this.filePath, "utf-8");
    const lines = content.split("\n");
    let found = false;

    const newLines = lines.map((line) => {
      const trimmed = line.trim();
      if (trimmed.startsWith("#") || !trimmed.includes("=")) return line;
      const eqIndex = trimmed.indexOf("=");
      const lineKey = trimmed.substring(0, eqIndex).trim();
      if (lineKey === key) {
        found = true;
        return `${key}=${value}`;
      }
      return line;
    });

    if (!found) {
      newLines.push(`${key}=${value}`);
    }

    fs.writeFileSync(this.filePath, newLines.join("\n"), "utf-8");
  }

  /** Set multiple properties at once */
  setMultiple(properties: Record<string, string>): void {
    for (const [key, value] of Object.entries(properties)) {
      this.set(key, value);
    }
  }

  /** Create a default server.properties file with RCON enabled */
  createDefault(rconPort: number, rconPassword: string): void {
    const defaults: Record<string, string> = {
      "enable-rcon": "true",
      "rcon.port": String(rconPort),
      "rcon.password": rconPassword,
      "server-port": "25565",
      gamemode: "survival",
      difficulty: "easy",
      "max-players": "20",
      "online-mode": "true",
      "level-name": "world",
      "level-seed": "",
      "level-type": "minecraft\\:normal",
      "generate-structures": "true",
      motd: "A Minecraft Server managed by MCP",
      "view-distance": "10",
      "simulation-distance": "10",
      "spawn-protection": "16",
      "allow-flight": "false",
      pvp: "true",
      "enable-command-block": "true",
      "white-list": "false",
      "enforce-whitelist": "false",
    };

    const lines = [
      "#Minecraft server properties",
      `#${new Date().toISOString()}`,
    ];
    for (const [key, value] of Object.entries(defaults)) {
      lines.push(`${key}=${value}`);
    }
    fs.writeFileSync(this.filePath, lines.join("\n") + "\n", "utf-8");
  }

  getFilePath(): string {
    return this.filePath;
  }
}
