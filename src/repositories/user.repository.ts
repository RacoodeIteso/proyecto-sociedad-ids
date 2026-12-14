import type { SupabaseClient } from "@supabase/supabase-js";
import type { UserUpdateInput } from "../types/crud.types";

const USER_COLUMNS =
  "id, name, username, email, externalAuthProvider, type, notificationsEnabled, seed";

export class UserRepository {
  static async findById(
    db: SupabaseClient,
    userId: string
  ) {
    return db
      .from("User")
      .select(USER_COLUMNS)
      .eq("id", userId)
      .maybeSingle();
  }

  static async findByIds(
    db: SupabaseClient,
    userIds: string[]
  ) {
    return db
      .from("User")
      .select("id, username, name")
      .in("id", userIds);
  }

  static async update(
    db: SupabaseClient,
    userId: string,
    changes: UserUpdateInput
  ) {
    return db
      .from("User")
      .update(changes)
      .eq("id", userId)
      .select(USER_COLUMNS)
      .single();
  }
}

export interface UserRepositoryPort {
  findById: typeof UserRepository.findById;
  findByIds: typeof UserRepository.findByIds;
  update: typeof UserRepository.update;
}
