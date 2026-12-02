import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

// DATABASE_URL is provisioned by the Vercel Neon integration.
// During `next build` in CI (or local builds without env configured), API route evaluation
// can happen at build-time; avoid crashing the build if the DB isn't configured.
const url = process.env.DATABASE_URL;

export const db = url ? drizzle(neon(url), { schema }) : (null as unknown as ReturnType<typeof drizzle>);
