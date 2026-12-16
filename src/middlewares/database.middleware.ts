import type { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DatabaseUnavailableError,
  SupabaseDatabaseProvider,
} from "../factories/database.factory";
import {
  ApiError,
  handleApiError,
} from "./error.middleware";

type DatabaseHandler = (
  request: NextRequest,
  supabase: SupabaseClient
) => Promise<Response>;

const database = new SupabaseDatabaseProvider();

export function withDatabase(
  handler: DatabaseHandler
): (request: NextRequest) => Promise<Response> {
  return async (request: NextRequest): Promise<Response> => {
    let supabase: SupabaseClient;

    try {
      supabase = await database.connect();
    } catch (error: unknown) {
      if (error instanceof DatabaseUnavailableError) {
        return handleApiError(
          new ApiError(
            "La base de datos no está disponible.",
            503
          )
        );
      }

      return handleApiError(error);
    }

    try {
      return await handler(request, supabase);
    } catch (error: unknown) {
      return handleApiError(error);
    }
  };
}
