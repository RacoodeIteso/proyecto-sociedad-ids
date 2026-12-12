import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DatabaseUnavailableError,
  type DatabaseProvider,
  createDatabaseProvider,
} from "../factories/database.factory";
import { Logger } from "../logger/logger";

const Status = Object.freeze({
  DISCONNECTED: "disconnected",
  CONNECTED: "connected",
  ERROR: "error",
});

export { DatabaseUnavailableError };

class Database {
  static instance: Database;

  status: string = Status.DISCONNECTED;
  private readonly provider: DatabaseProvider;

    // biome-ignore lint/correctness/noConstructorReturn: singleton constructor returns the existing instance
    constructor(
    provider: DatabaseProvider = createDatabaseProvider()
  ) {
    this.provider = provider;

    if (Database.instance) {
      // biome-ignore lint/correctness/noConstructorReturn: singleton constructor returns the existing instance
      return Database.instance;
    }

    Database.instance = this;
    this.setupListeners();
  }

  async connect(): Promise<SupabaseClient> {
    try {
      const client = await this.provider.connect();
      this.status = Status.CONNECTED;
      return client;
    } catch (error: unknown) {
      this.status = Status.ERROR;

      Logger.error(
        `Error connecting to database: ${
          error instanceof Error ? error.message : String(error)
        }`
      );

      if (error instanceof DatabaseUnavailableError) {
        throw error;
      }

      throw new DatabaseUnavailableError();
    }
  }

  async checkConnection(
    client: SupabaseClient
  ): Promise<void> {
    try {
      await this.provider.checkConnection(client);
      this.status = Status.CONNECTED;
    } catch (error: unknown) {
      this.status = Status.ERROR;

      Logger.error(
        `Database health check failed: ${
          error instanceof Error ? error.message : String(error)
        }`
      );

      throw new DatabaseUnavailableError();
    }
  }

  setupListeners(): void {
    process.on("SIGINT", () => {
      this.status = Status.DISCONNECTED;
      process.exit(0);
    });

    process.on("SIGTERM", () => {
      this.status = Status.DISCONNECTED;
      process.exit(0);
    });
  }
}

const database = new Database();

export default database;
