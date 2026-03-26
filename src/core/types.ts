export interface ServerConfig {
  /** Path to the Minecraft server directory */
  serverDir: string;
  /** Path to the server JAR file (relative to serverDir or absolute) */
  serverJar: string;
  /** Java executable path */
  javaPath: string;
  /** JVM arguments (e.g., ["-Xmx2G", "-Xms1G"]) */
  jvmArgs: string[];
  /** RCON host (default: localhost) */
  rconHost: string;
  /** RCON port (default: 25575) */
  rconPort: number;
  /** RCON password */
  rconPassword: string;
  /** Backup directory path */
  backupDir: string;
}

export interface ServerStatus {
  running: boolean;
  pid: number | null;
  uptime: number | null;
  players: string[];
  version: string | null;
  motd: string | null;
}

export interface WorldInfo {
  name: string;
  seed: string;
  gameType: number;
  hardcore: boolean;
  difficulty: number;
  spawnX: number;
  spawnY: number;
  spawnZ: number;
  dayTime: number;
  lastPlayed: number;
  sizeOnDisk: number;
  levelName: string;
  version: string | null;
  dataVersion: number | null;
}

export interface BackupInfo {
  name: string;
  worldName: string;
  timestamp: Date;
  sizeMB: number;
  path: string;
}

export interface ServerProperty {
  key: string;
  value: string;
  description?: string;
}

export const DEFAULT_CONFIG: ServerConfig = {
  serverDir: "./minecraft-server",
  serverJar: "server.jar",
  javaPath: "java",
  jvmArgs: ["-Xmx2G", "-Xms1G"],
  rconHost: "localhost",
  rconPort: 25575,
  rconPassword: "",
  backupDir: "./backups",
};

export const SERVER_PROPERTY_DESCRIPTIONS: Record<string, string> = {
  "server-port": "The port the server listens on (default: 25565)",
  "server-ip": "The IP to bind to (blank = all interfaces)",
  "gamemode": "Default game mode: survival, creative, adventure, spectator",
  "difficulty": "Difficulty: peaceful, easy, normal, hard",
  "hardcore": "Enable hardcore mode (true/false)",
  "max-players": "Maximum concurrent players",
  "online-mode": "Authenticate with Mojang (true/false)",
  "level-name": "World folder name",
  "level-seed": "World generation seed",
  "level-type": "World type: minecraft:normal, minecraft:flat, minecraft:large_biomes, minecraft:amplified, minecraft:single_biome_surface",
  "generator-settings": "JSON for customizing world generation (e.g., superflat layers)",
  "generate-structures": "Generate structures like villages (true/false)",
  "motd": "Server message of the day",
  "view-distance": "Visible chunk radius per player",
  "simulation-distance": "Active simulation chunk radius",
  "spawn-protection": "Radius of spawn protection in blocks",
  "max-world-size": "Maximum world border radius",
  "allow-flight": "Allow flight mods in survival (true/false)",
  "pvp": "Enable PvP (true/false)",
  "enable-command-block": "Enable command blocks (true/false)",
  "enable-rcon": "Enable RCON remote console (true/false)",
  "rcon.port": "RCON port (default: 25575)",
  "rcon.password": "RCON authentication password",
  "white-list": "Enable whitelist (true/false)",
  "enforce-whitelist": "Kick non-whitelisted on reload (true/false)",
  "force-gamemode": "Force default gamemode on join (true/false)",
  "player-idle-timeout": "Kick idle players after N minutes (0 = disabled)",
};
