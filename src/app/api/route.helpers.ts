import type { NextRequest, NextResponse } from "next/server";
import {
  authenticateRequest,
  requireAdministrator,
  type AuthenticatedUser,
} from "../../middlewares/auth.middleware";
import type { SupabaseClient } from "@supabase/supabase-js";

type DatabaseRoute = (
  request: NextRequest,
  db: SupabaseClient
) => Promise<NextResponse>;

type AuthenticatedDatabaseRoute = (
  request: NextRequest,
  db: SupabaseClient,
  user: AuthenticatedUser
) => Promise<NextResponse>;

export function withAuthenticatedUser(
  handler: AuthenticatedDatabaseRoute
): DatabaseRoute {
  return async (request, db) => {
    const result = authenticateRequest(request);

    if (!result.authenticated) {
      return result.response;
    }

    return handler(request, db, result.user);
  };
}

export function withAdministrator(
  handler: DatabaseRoute
): DatabaseRoute {
  return async (request, db) => {
    const result = requireAdministrator(request);

    if (!result.authenticated) {
      return result.response;
    }

    return handler(request, db);
  };
}
