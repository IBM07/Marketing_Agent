import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    // Empty is fine for `prisma generate`; migrations need the real address.
    url: process.env.DATABASE_URL ?? "",
  },
});
