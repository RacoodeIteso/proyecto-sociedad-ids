import {
  createClient,
  type SupabaseClient,
} from "@supabase/supabase-js";
import configService from "../utils/config.service";

export class DatabaseUnavailableError extends Error {
  constructor(
    message = "La base de datos no está disponible."
  ) {
    super(message);
    this.name = "DatabaseUnavailableError";
  }
}

export class SupabaseDatabaseProvider {
  private client: SupabaseClient | null = null;

  async connect(): Promise<SupabaseClient> {
    if (this.client) {
      return this.client;
    }

    const { SUPABASE_URL, SUPABASE_KEY } = configService;

    if (!SUPABASE_URL || !SUPABASE_KEY) {
      throw new DatabaseUnavailableError(
        "Faltan las variables de configuración de Supabase."
      );
    }

    this.client = createClient(
      SUPABASE_URL,
      SUPABASE_KEY,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    return this.client;
  }
}
