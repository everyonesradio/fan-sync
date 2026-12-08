import { PrismaClient } from "@prisma/client";

import { prodDbProblem } from "@/lib/db-guard";

// PrismaClient is attached to the `global` object in development to prevent
// exhausting your database connection limit.

// Learn more: https://pris.ly/d/help/next-js-best-practices

declare global {
  // eslint-disable-next-line no-var
  var prisma: PrismaClient | undefined;
}

const problem = prodDbProblem(process.env);
if (problem) throw new Error(problem);

let prisma: PrismaClient;

if (process.env.NODE_ENV === "production") {
  prisma = new PrismaClient();
} else {
  if (!global.prisma) {
    global.prisma = new PrismaClient();
  }
  prisma = global.prisma;
}

export default prisma;
