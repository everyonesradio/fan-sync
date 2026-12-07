// ** Third-Party Imports
import { z } from "zod";

// ** Custom Components, Hooks, Utils, etc.
import { rateLimit } from "@/server/security/rate-limit";

// ** Local Imports
import { createTRPCRouter, publicProcedure } from "../trpc";

export const waitlistRouter = createTRPCRouter({
  /** Fans join the waitlist; artists and teams ask for a custom FanSync activation. */
  add: publicProcedure
    .input(
      z.object({
        email: z.string().trim().toLowerCase().email(),
        role: z.enum(["fan", "artist"]).default("fan"),
        artistName: z.string().trim().max(80).optional(),
        note: z.string().trim().max(1000).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await rateLimit("waitlist", ctx.ipHash);
      await ctx.prisma.waitlist.create({
        data: { ...input, timestamp: new Date() },
      });

      return {
        message:
          input.role === "artist"
            ? "Thanks. We'll be in touch within a few days."
            : "Added to waitlist!",
      };
    }),
});
