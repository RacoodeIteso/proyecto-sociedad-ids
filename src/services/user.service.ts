import type { SupabaseClient } from "@supabase/supabase-js";
import type { UserUpdateInput } from "../types/crud.types";
import {
  UserRepository,
  type UserRepositoryPort,
} from "../repositories/user.repository";

export class UserService {
  static repository: UserRepositoryPort = UserRepository;

  static async findById(
    db: SupabaseClient,
    userId: string
  ) {
    return UserService.repository.findById(db, userId);
  }

  static async update(
    db: SupabaseClient,
    userId: string,
    changes: UserUpdateInput
  ) {
    if (
      changes.username !== undefined &&
      !changes.username.trim()
    ) {
      throw new Error("Username cannot be empty.");
    }

    return UserService.repository.update(db, userId, {
      ...changes,
      username: changes.username?.trim(),
    });
  }
}
