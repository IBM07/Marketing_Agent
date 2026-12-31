import { describe, it, expect, vi, beforeEach } from "vitest";
import { Prisma } from "@prisma/client";

const { user, currentUser } = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), create: vi.fn() },
  currentUser: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ default: { user } }));
vi.mock("@clerk/nextjs/server", () => ({ currentUser }));

import { getOrCreateWorkspace } from "../workspace";

const duplicate = () => new Prisma.PrismaClientKnownRequestError("duplicate", { code: "P2002", clientVersion: "test" });

describe("getOrCreateWorkspace", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    currentUser.mockResolvedValue({ emailAddresses: [{ emailAddress: "a@example.com" }], firstName: "A" });
  });

  it("uses the user another request created a moment earlier", async () => {
    const existing = { id: "u1", workspaces: [{ id: "w1" }] };
    user.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(existing);
    user.create.mockRejectedValue(duplicate());
    expect((await getOrCreateWorkspace("clerk_1")).workspace.id).toBe("w1");
  });

  it("still reports other database errors", async () => {
    user.findUnique.mockResolvedValue(null);
    user.create.mockRejectedValue(new Error("connection lost"));
    await expect(getOrCreateWorkspace("clerk_1")).rejects.toThrow("connection lost");
  });
});
