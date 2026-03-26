import { Rcon } from "rcon-client";

/**
 * Wrapper around RCON client for Minecraft server communication.
 * Handles connection management and command execution.
 */
export class RconClient {
  private host: string;
  private port: number;
  private password: string;
  private rcon: Rcon | null = null;
  private connecting = false;

  constructor(host: string, port: number, password: string) {
    this.host = host;
    this.port = port;
    this.password = password;
  }

  /** Connect to the RCON server */
  async connect(): Promise<void> {
    if (this.rcon || this.connecting) return;
    this.connecting = true;
    try {
      this.rcon = await Rcon.connect({
        host: this.host,
        port: this.port,
        password: this.password,
      });
      this.rcon.on("end", () => {
        this.rcon = null;
      });
      this.rcon.on("error", () => {
        this.rcon = null;
      });
    } finally {
      this.connecting = false;
    }
  }

  /** Disconnect from the RCON server */
  async disconnect(): Promise<void> {
    if (this.rcon) {
      this.rcon.end();
      this.rcon = null;
    }
  }

  /** Check if connected */
  isConnected(): boolean {
    return this.rcon !== null;
  }

  /** Send a command and return the response */
  async send(command: string): Promise<string> {
    if (!this.rcon) {
      await this.connect();
    }
    if (!this.rcon) {
      throw new Error(
        "Failed to connect to RCON. Is the server running with RCON enabled?"
      );
    }
    return this.rcon.send(command);
  }

  /** Send multiple commands sequentially, returning all responses */
  async sendMultiple(commands: string[]): Promise<{ command: string; response: string }[]> {
    const results: { command: string; response: string }[] = [];
    for (const command of commands) {
      const response = await this.send(command);
      results.push({ command, response });
    }
    return results;
  }

  /** Update connection parameters */
  updateConfig(host: string, port: number, password: string): void {
    this.host = host;
    this.port = port;
    this.password = password;
    // Force reconnect on next command
    if (this.rcon) {
      this.rcon.end();
      this.rcon = null;
    }
  }
}
