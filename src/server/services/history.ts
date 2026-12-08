// ** Third-Party Imports
import type { PrismaClient } from "@prisma/client";

export const EVENT_TYPES = {
  license: "Got their license",
  presave: "Signed up for a release",
  show: "Went to a show",
  listen: "Heard a private listen early",
  tier: "Joined a tier",
} as const;

export type EventType = keyof typeof EVENT_TYPES;

type Db = Pick<PrismaClient, "fanEvent">;

/**
 * Adds a line to a fan's history. Idempotent per (fan, type, ref): claiming the
 * same show twice is still one show. Never throws: history must not break the
 * action that caused it.
 */
export async function recordEvent(
  db: Db,
  e: {
    fanId: string;
    artistId: string;
    type: EventType;
    label: string;
    refId?: string | null;
    at?: Date;
  }
) {
  try {
    const existing = await db.fanEvent.findFirst({
      where: { fanId: e.fanId, type: e.type, refId: e.refId ?? null },
      select: { id: true },
    });
    if (existing) return;
    await db.fanEvent.create({
      data: {
        fanId: e.fanId,
        artistId: e.artistId,
        type: e.type,
        label: e.label,
        refId: e.refId ?? null,
        ...(e.at ? { createdAt: e.at } : {}),
      },
    });
  } catch (error) {
    console.error("history event failed", e.type, error);
  }
}

export const publicEvent = (e: {
  type: string;
  label: string;
  refId: string | null;
  createdAt: Date;
}) => ({
  type: e.type,
  label: e.label,
  refId: e.refId,
  at: e.createdAt.toISOString(),
});
