import { describe, expect, it } from "vitest";

import { dbName, prodDbProblem } from "@/lib/db-guard";

const prod = "mongodb+srv://u:p@cluster.example.net/FanSync?retryWrites=true";
const staging =
  "mongodb+srv://u:p@cluster.example.net/FanSync_staging?w=majority";

describe("dbName", () => {
  it("reads the path segment", () => {
    expect(dbName(prod)).toBe("FanSync");
    expect(dbName(staging)).toBe("FanSync_staging");
    expect(dbName("mongodb://localhost:27017/x")).toBe("x");
  });
  it("is null without one", () => {
    expect(dbName("mongodb+srv://u:p@cluster.example.net/?w=1")).toBeNull();
    expect(dbName(undefined)).toBeNull();
  });
});

describe("prodDbProblem", () => {
  it("allows prod in production", () => {
    expect(
      prodDbProblem({ DATABASE_URL: prod, VERCEL_ENV: "production" })
    ).toBeNull();
  });
  it("blocks prod locally and in previews", () => {
    expect(
      prodDbProblem({ DATABASE_URL: prod, NODE_ENV: "development" })
    ).toMatch(/production database/);
    expect(
      prodDbProblem({ DATABASE_URL: prod, VERCEL_ENV: "preview" })
    ).toMatch(/FanSync_staging/);
  });
  it("lets staging through anywhere", () => {
    expect(
      prodDbProblem({ DATABASE_URL: staging, VERCEL_ENV: "preview" })
    ).toBeNull();
  });
  it("has an explicit escape hatch", () => {
    expect(
      prodDbProblem({ DATABASE_URL: prod, ALLOW_PROD_DB: "true" })
    ).toBeNull();
  });
});
