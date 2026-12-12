import type { SupabaseClient } from "@supabase/supabase-js";
import type { NotificationInput } from "../types/crud.types";
import { NotificationRepository } from "../repositories/notification.repository";

export class NotificationService {
  static async notify(
    db: SupabaseClient,
    input: NotificationInput
  ) {
    if (
      !input.title.trim() ||
      !input.content.trim() ||
      !input.recipientId
    ) {
      throw new Error(
        "Title, content and recipientId are required."
      );
    }

    return NotificationRepository.create(db, {
      id: input.id ?? crypto.randomUUID(),
      title: input.title.trim(),
      content: input.content.trim(),
      recipientId: input.recipientId,
      notificationType:
        input.notificationType || "SYSTEM",
      isRead: input.isRead ?? false,
    });
  }

  static async notifyNewPublication(
    db: SupabaseClient,
    publication: {
      title: string;
      content: string;
      administratorId?: string | null;
    }
  ) {
    const recipients =
      await NotificationRepository.findEnabledRecipients(
        db,
        publication.administratorId ?? undefined
      );

    if (recipients.error || !recipients.data?.length) {
      return {
        data: null,
        error: recipients.error,
      };
    }

    return NotificationRepository.createMany(
      db,
      recipients.data.map((recipient) => ({
        id: crypto.randomUUID(),
        title: "Nueva publicación",
        content: publication.title,
        recipientId: recipient.id,
        notificationType: "NEW_PUBLICATION",
        isRead: false,
      }))
    );
  }

  static async displayInSystem(
    db: SupabaseClient,
    recipientId: string
  ) {
    return NotificationRepository.findUnreadByRecipient(
      db,
      recipientId
    );
  }

  static async markAsRead(
    db: SupabaseClient,
    notificationId: string
  ) {
    return NotificationRepository.markAsRead(
      db,
      notificationId
    );
  }
}