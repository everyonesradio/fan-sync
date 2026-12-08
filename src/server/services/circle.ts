// ** Third-Party Imports
import type { Fan, Perk, PrismaClient, Tier } from "@prisma/client";
import { metric } from "@vercel/functions";

// ** Custom Components, Hooks, Utils, etc.
import { env } from "@/env";
import {
  emptyStats,
  type FanStats,
  perkState,
  progress,
  qualifies,
} from "@/lib/circle";
import { HOUSE_THEME } from "@/lib/color";
import { PerkUnlockedEmail, perkUnlockedSubject } from "@/server/emails/perk";
import { links } from "@/server/links";
import { EmailService } from "@/server/services/email";
import { recordEvent } from "@/server/services/history";

const DAY = 86_400_000;
/** History event type → the metric it counts toward. */
const COUNTS = {
  show: "shows",
  presave: "presaves",
  listen: "listens",
} as const;

type LicensedFan = Pick<Fan, "id" | "timestamp">;

const licenseDays = (fan: LicensedFan, firstEvent: Date | null, now: Date) => {
  const since = fan.timestamp ?? firstEvent;
  return since
    ? Math.max(0, Math.floor((now.getTime() - since.getTime()) / DAY))
    : 0;
};

/** One fan's numbers, from their history with this artist. */
export async function fanStats(
  db: PrismaClient,
  fan: LicensedFan,
  artistId: string,
  now = new Date()
): Promise<FanStats> {
  const events = await db.fanEvent.findMany({
    where: { fanId: fan.id, artistId },
    select: { type: true, createdAt: true },
  });
  const stats = emptyStats();
  let first: Date | null = null;
  for (const e of events) {
    const m = COUNTS[e.type as keyof typeof COUNTS];
    if (m) stats[m]++;
    if (e.type === "license") first = e.createdAt;
  }
  stats.licenseDays = licenseDays(fan, first, now);
  return stats;
}

/** Every fan's numbers for one artist, in two queries. */
export async function artistStats(
  db: PrismaClient,
  artistId: string,
  now = new Date()
) {
  const [fans, counts] = await Promise.all([
    db.fan.findMany({
      where: { artistId, hidden: false },
      select: { id: true, timestamp: true },
    }),
    db.fanEvent.groupBy({
      by: ["fanId", "type"],
      where: { artistId, type: { in: Object.keys(COUNTS) } },
      _count: { _all: true },
    }),
  ]);
  const byFan = new Map<string, FanStats>();
  for (const f of fans) {
    byFan.set(f.id, {
      ...emptyStats(),
      licenseDays: licenseDays(f, null, now),
    });
  }
  for (const c of counts) {
    const s = byFan.get(c.fanId);
    const m = COUNTS[c.type as keyof typeof COUNTS];
    if (s && m) s[m] = c._count._all;
  }
  return byFan;
}

export const memberTierIds = (tiers: Tier[], stats: FanStats) =>
  tiers.filter((t) => qualifies(t, stats)).map((t) => t.id);

const hasTier = (perkTiers: string[], mine: string[]) =>
  perkTiers.some((t) => mine.includes(t));

/**
 * What a fan sees on their manage page: tiers (in or not, with progress)
 * and the perks those tiers open. Codes and links stay hidden until claimed.
 */
export async function membership(
  db: PrismaClient,
  fan: LicensedFan & { artistId: string },
  now = new Date()
) {
  const [tiers, perks, claims, stats] = await Promise.all([
    db.tier.findMany({
      where: { artistId: fan.artistId },
      orderBy: { position: "asc" },
    }),
    db.perk.findMany({
      where: { artistId: fan.artistId },
      orderBy: [{ availableAt: "asc" }, { createdAt: "desc" }],
    }),
    db.perkClaim.findMany({ where: { fanId: fan.id } }),
    fanStats(db, fan, fan.artistId, now),
  ]);
  const mine = memberTierIds(tiers, stats);
  // Joining a tier is a history moment. Idempotent per tier.
  for (const t of tiers.filter((t) => mine.includes(t.id))) {
    await recordEvent(db, {
      fanId: fan.id,
      artistId: fan.artistId,
      type: "tier",
      label: `Joined ${t.name}`,
      refId: t.id,
    });
  }
  return {
    stats,
    tiers: tiers.map((t) => ({
      id: t.id,
      name: t.name,
      description: t.description,
      member: mine.includes(t.id),
      match: t.match,
      progress: progress(t, stats),
    })),
    perks: perks
      .filter((p) => perkState(p, now) !== "ended")
      .map((p) => {
        const claim = claims.find((c) => c.perkId === p.id);
        const unlocked = hasTier(p.tierIds, mine);
        const state = perkState(p, now);
        return {
          id: p.id,
          kind: p.kind,
          title: p.title,
          description: p.description,
          tierNames: tiers
            .filter((t) => p.tierIds.includes(t.id))
            .map((t) => t.name),
          unlocked,
          state,
          availableAt: p.availableAt?.toISOString() ?? null,
          endsAt: p.endsAt?.toISOString() ?? null,
          // Only what they've claimed. The rest stays on the server.
          code: claim ? claim.code : null,
          url: claim && p.kind === "drop" ? p.url : null,
          claimed: !!claim,
        };
      })
      // Ready to open first, then coming soon, then other tiers' perks.
      .sort((a, b) => rank(a) - rank(b)),
  };
}

const rank = (p: { unlocked: boolean; state: string }) =>
  !p.unlocked ? 2 : p.state === "open" ? 0 : 1;

export class PerkUnavailable extends Error {}

/** Opens a perk for a member: gives them the code (shared or their own) or link. */
export async function claimPerk(
  db: PrismaClient,
  perk: Perk,
  fan: LicensedFan & { artistId: string },
  now = new Date()
) {
  const state = perkState(perk, now);
  if (state !== "open") {
    throw new PerkUnavailable(
      state === "upcoming" ? "This one isn't open yet." : "This one has ended."
    );
  }
  const tiers = await db.tier.findMany({ where: { artistId: perk.artistId } });
  const stats = await fanStats(db, fan, perk.artistId, now);
  if (!hasTier(perk.tierIds, memberTierIds(tiers, stats))) {
    throw new PerkUnavailable("This one is for members of another tier.");
  }
  const existing = await db.perkClaim.findUnique({
    where: { perkId_fanId: { perkId: perk.id, fanId: fan.id } },
  });
  if (existing) return existing;

  let code = perk.kind === "presale" ? perk.code : null;
  if (perk.kind === "presale" && !code) {
    code = await takeCode(db, perk.id, fan.id);
    if (!code) throw new PerkUnavailable("Every code has been given out.");
  }
  try {
    const claim = await db.perkClaim.create({
      data: { perkId: perk.id, fanId: fan.id, artistId: perk.artistId, code },
    });
    metric("inner_circle.perk_claimed", 1, { kind: perk.kind });
    return claim;
  } catch {
    // Two tabs at once: the other one won. Hand back its claim.
    return db.perkClaim.findUniqueOrThrow({
      where: { perkId_fanId: { perkId: perk.id, fanId: fan.id } },
    });
  }
}

/** Takes one unused code, atomically. A fan who already holds one keeps it. */
async function takeCode(db: PrismaClient, perkId: string, fanId: string) {
  const held = await db.perkCode.findFirst({ where: { perkId, fanId } });
  if (held) return held.code;
  for (let i = 0; i < 5; i++) {
    const free = await db.perkCode.findFirst({
      where: { perkId, OR: [{ fanId: null }, { fanId: { isSet: false } }] },
    });
    if (!free) return null;
    const took = await db.perkCode.updateMany({
      where: {
        id: free.id,
        OR: [{ fanId: null }, { fanId: { isSet: false } }],
      },
      data: { fanId },
    });
    if (took.count === 1) return free.code;
  }
  return null;
}

/** Perks become emailable once they open; older than this we let pass. */
const CATCH_UP_MS = 3 * DAY;

/**
 * Emails members who opted into artist email when a perk opens. Each perk is
 * claimed for sending first, so overlapping runs can't double-send.
 */
export async function sendPerkUnlockEmails(db: PrismaClient, now = new Date()) {
  const due = await db.perk.findMany({
    where: {
      OR: [{ notifiedAt: null }, { notifiedAt: { isSet: false } }],
      createdAt: { gte: new Date(now.getTime() - 30 * DAY) },
    },
    include: { artist: true },
  });
  let sent = 0;
  let perks = 0;
  for (const perk of due) {
    if (perkState(perk, now) !== "open") continue;
    const opened = perk.availableAt ?? perk.createdAt;
    const stale = now.getTime() - opened.getTime() > CATCH_UP_MS;
    const mine = await db.perk.updateMany({
      where: {
        id: perk.id,
        OR: [{ notifiedAt: null }, { notifiedAt: { isSet: false } }],
      },
      data: { notifiedAt: now },
    });
    if (mine.count !== 1 || stale) continue;
    perks++;
    const tiers = await db.tier.findMany({
      where: { artistId: perk.artistId },
    });
    const stats = await artistStats(db, perk.artistId, now);
    const ids = [...stats]
      .filter(([, s]) => hasTier(perk.tierIds, memberTierIds(tiers, s)))
      .map(([id]) => id);
    if (!ids.length) continue;
    const fans = await db.fan.findMany({
      where: { id: { in: ids }, marketingOptIn: true, hidden: false },
      select: { uuid: true, email: true, username: true },
    });
    const tierName =
      tiers.find((t) => perk.tierIds.includes(t.id))?.name ?? "Inner Circle";
    for (const f of fans) {
      await EmailService.sendElement(
        PerkUnlockedEmail({
          artistName: perk.artist.name,
          tierName,
          title: perk.title,
          kind: perk.kind,
          description: perk.description,
          endsAt: perk.endsAt?.toUTCString().slice(0, 16) ?? null,
          accent: (perk.artist.theme ?? HOUSE_THEME).accent,
          licenseUrl: links.license(f.uuid),
          lostUrl: `${env.NEXT_PUBLIC_BASE_URL.replace(/\/$/, "")}/lost`,
          unsubscribeUrl: links.unsubscribe(f.uuid),
          postalAddress: env.MAIL_POSTAL_ADDRESS,
        }),
        {
          to: f.email,
          subject: perkUnlockedSubject(perk.artist.name, perk.title),
          headers: {
            "List-Unsubscribe": `<${links.unsubscribeOneClick(f.uuid)}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        }
      );
      sent++;
    }
  }
  metric("inner_circle.unlock_emails", sent);
  return { perks, sent };
}
