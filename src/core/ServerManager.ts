import { spawn, ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { ServerConfig, ServerStatus } from "./types.js";
import { RconClient } from "./RconClient.js";
import { ServerProperties } from "./ServerProperties.js";

/**
 * Manages the Minecraft server process lifecycle.
 */
export class ServerManager {
  private config: ServerConfig;
  private process: ChildProcess | null = null;
  private startTime: number | null = null;
  private outputBuffer: string[] = [];
  private maxBufferLines = 500;
  readonly rcon: RconClient;
  readonly properties: ServerProperties;

  constructor(config: ServerConfig) {
    this.config = config;
    this.rcon = new RconClient(
      config.rconHost,
      config.rconPort,
      config.rconPassword
    );
    this.properties = new ServerProperties(config.serverDir);
  }

  /** Get the full server directory path */
  getServerDir(): string {
    return path.resolve(this.config.serverDir);
  }

  /** Get the full path to the server JAR */
  getServerJarPath(): string {
    if (path.isAbsolute(this.config.serverJar)) {
      return this.config.serverJar;
    }
    return path.join(this.getServerDir(), this.config.serverJar);
  }

  /** Check if the server directory and JAR exist */
  validate(): { valid: boolean; errors: string[] } {
    const errors: string[] = [];
    const serverDir = this.getServerDir();

    if (!fs.existsSync(serverDir)) {
      errors.push(`Server directory does not exist: ${serverDir}`);
    }

    const jarPath = this.getServerJarPath();
    if (!fs.existsSync(jarPath)) {
      errors.push(`Server JAR not found: ${jarPath}`);
    }

    // Check eula.txt
    const eulaPath = path.join(serverDir, "eula.txt");
    if (fs.existsSync(eulaPath)) {
      const content = fs.readFileSync(eulaPath, "utf-8");
      if (!content.includes("eula=true")) {
        errors.push(
          "EULA not accepted. Set eula=true in eula.txt to proceed."
        );
      }
    }

    return { valid: errors.length === 0, errors };
  }

  /** Accept the Minecraft EULA */
  acceptEula(): void {
    const eulaPath = path.join(this.getServerDir(), "eula.txt");
    fs.writeFileSync(
      eulaPath,
      `#By changing the setting below to TRUE you are indicating your agreement to our EULA (https://aka.ms/MinecraftEULA).\n#${new Date().toISOString()}\neula=true\n`,
      "utf-8"
    );
  }

  /** Start the Minecraft server */
  async start(): Promise<string> {
    if (this.isRunning()) {
      return "Server is already running.";
    }

    const serverDir = this.getServerDir();
    const jarPath = this.getServerJarPath();

    // Ensure the directory exists
    if (!fs.existsSync(serverDir)) {
      fs.mkdirSync(serverDir, { recursive: true });
    }

    if (!fs.existsSync(jarPath)) {
      return `Server JAR not found at ${jarPath}. Please download the Minecraft server JAR first.`;
    }

    // Ensure RCON is enabled in server.properties
    if (this.properties.exists()) {
      const rconEnabled = this.properties.get("enable-rcon");
      if (rconEnabled !== "true") {
        this.properties.set("enable-rcon", "true");
        this.properties.set("rcon.port", String(this.config.rconPort));
        this.properties.set("rcon.password", this.config.rconPassword);
      }
    } else {
      this.properties.createDefault(
        this.config.rconPort,
        this.config.rconPassword
      );
    }

    this.outputBuffer = [];
    this.process = spawn(
      this.config.javaPath,
      [...this.config.jvmArgs, "-jar", jarPath, "nogui"],
      {
        cwd: serverDir,
        stdio: ["pipe", "pipe", "pipe"],
      }
    );

    this.startTime = Date.now();

    this.process.stdout?.on("data", (data: Buffer) => {
      const lines = data.toString().split("\n").filter(Boolean);
      for (const line of lines) {
        this.outputBuffer.push(line);
        if (this.outputBuffer.length > this.maxBufferLines) {
          this.outputBuffer.shift();
        }
      }
    });

    this.process.stderr?.on("data", (data: Buffer) => {
      const lines = data.toString().split("\n").filter(Boolean);
      for (const line of lines) {
        this.outputBuffer.push(`[STDERR] ${line}`);
        if (this.outputBuffer.length > this.maxBufferLines) {
          this.outputBuffer.shift();
        }
      }
    });

    this.process.on("exit", (code) => {
      this.outputBuffer.push(`Server process exited with code ${code}`);
      this.process = null;
      this.startTime = null;
      this.rcon.disconnect().catch(() => {});
    });

    this.process.on("error", (err) => {
      this.outputBuffer.push(`Server process error: ${err.message}`);
      this.process = null;
      this.startTime = null;
    });

    // Wait for the server to start (check for "Done" message)
    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        resolve(
          "Server process started, but startup confirmation timed out (90s). Check server logs."
        );
      }, 90000);

      const checkInterval = setInterval(() => {
        const recentOutput = this.outputBuffer.slice(-20).join("\n");
        if (recentOutput.includes("Done (")) {
          clearInterval(checkInterval);
          clearTimeout(timeout);
          resolve("Server started successfully.");
        }
        if (
          recentOutput.includes("Failed to start") ||
          recentOutput.includes("FAILED TO BIND") ||
          this.process === null
        ) {
          clearInterval(checkInterval);
          clearTimeout(timeout);
          const lastLines = this.outputBuffer.slice(-10).join("\n");
          resolve(`Server failed to start:\n${lastLines}`);
        }
      }, 1000);
    });
  }

  /** Stop the server gracefully */
  async stop(): Promise<string> {
    if (!this.isRunning()) {
      return "Server is not running.";
    }

    try {
      // Try RCON stop first (graceful)
      await this.rcon.send("stop");
      await this.rcon.disconnect();
    } catch {
      // If RCON fails, send stop to stdin
      if (this.process?.stdin?.writable) {
        this.process.stdin.write("stop\n");
      }
    }

    // Wait for the process to exit
    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        // Force kill if still running after 30s
        if (this.process) {
          this.process.kill("SIGKILL");
          this.process = null;
          this.startTime = null;
        }
        resolve("Server was force-killed after timeout.");
      }, 30000);

      if (this.process) {
        this.process.on("exit", () => {
          clearTimeout(timeout);
          this.process = null;
          this.startTime = null;
          resolve("Server stopped successfully.");
        });
      } else {
        clearTimeout(timeout);
        resolve("Server stopped.");
      }
    });
  }

  /** Restart the server */
  async restart(): Promise<string> {
    const stopResult = await this.stop();
    // Wait a moment for cleanup
    await new Promise((r) => setTimeout(r, 2000));
    const startResult = await this.start();
    return `Stop: ${stopResult}\nStart: ${startResult}`;
  }

  /** Send a command to the server console via stdin */
  sendConsoleCommand(command: string): boolean {
    if (!this.process?.stdin?.writable) return false;
    this.process.stdin.write(command + "\n");
    return true;
  }

  /** Check if the server process is running */
  isRunning(): boolean {
    return this.process !== null && this.process.exitCode === null;
  }

  /** Get server status */
  async getStatus(): Promise<ServerStatus> {
    const status: ServerStatus = {
      running: this.isRunning(),
      pid: this.process?.pid ?? null,
      uptime: this.startTime ? Date.now() - this.startTime : null,
      players: [],
      version: null,
      motd: this.properties.exists() ? this.properties.get("motd") ?? null : null,
    };

    if (status.running) {
      try {
        const listResponse = await this.rcon.send("list");
        // Parse "There are X of a max of Y players online: player1, player2"
        const match = listResponse.match(/players online:\s*(.*)/);
        if (match && match[1]) {
          status.players = match[1]
            .split(",")
            .map((p) => p.trim())
            .filter(Boolean);
        }
      } catch {
        // RCON not available yet
      }
    }

    return status;
  }

  /** Get recent console output */
  getRecentOutput(lines = 50): string[] {
    return this.outputBuffer.slice(-lines);
  }

  /** Get the full config */
  getConfig(): ServerConfig {
    return { ...this.config };
  }

  /** Update config */
  updateConfig(partial: Partial<ServerConfig>): void {
    Object.assign(this.config, partial);
    if (partial.rconHost || partial.rconPort || partial.rconPassword) {
      this.rcon.updateConfig(
        this.config.rconHost,
        this.config.rconPort,
        this.config.rconPassword
      );
    }
  }
}
