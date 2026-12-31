import { describe, it, expect, vi, afterEach } from "vitest";
import type { LLMClient } from "../ai/client";
import { extractLeadsFromUrl } from "../scraper/extractor";

const json = vi.fn();
const llm = { json } as unknown as LLMClient;
const serve = (pages: Record<string, string>) =>
  vi.stubGlobal("fetch", vi.fn(async (url: string) =>
    url in pages
      ? new Response(`<html><head><title>Acme Dental</title></head><body>${pages[url]}</body></html>`, { headers: { "content-type": "text/html" } })
      : new Response("", { status: 404 })
  ));

describe("extractLeadsFromUrl", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    json.mockReset();
  });

  it("finds an address in the footer", async () => {
    serve({ "https://acme.test/": "<main>Clinic in Austin</main><footer>hello@acme.test</footer>" });
    const result = await extractLeadsFromUrl(llm, "https://acme.test/");
    expect(result?.data.contacts[0].email).toBe("hello@acme.test");
    expect(result?.pageText).toContain("Clinic in Austin");
    expect(json).not.toHaveBeenCalled();
  });

  it("follows the contact link of the same site when the page has no address", async () => {
    serve({
      "https://acme.test/": '<a href="https://other.test/contact">Contact</a><a href="/contact-us">Contact</a><p>Clinic</p>',
      "https://acme.test/contact-us": '<a href="mailto:hello@acme.test?subject=Hi">Write to us</a>',
    });
    const result = await extractLeadsFromUrl(llm, "https://acme.test/");
    expect(result?.url).toBe("https://acme.test/contact-us");
    expect(result?.data.contacts[0].email).toBe("hello@acme.test");
    expect(fetch).not.toHaveBeenCalledWith("https://other.test/contact", expect.anything());
  });

  it("puts the site's own address before others", async () => {
    serve({ "https://acme.test/": "<p>studio@webdesigner.test</p><p>front_desk@acme.test</p>" });
    const result = await extractLeadsFromUrl(llm, "https://acme.test/");
    expect(result?.data.contacts[0].email).toBe("front_desk@acme.test");
  });

  it("asks a model only about addresses that are written out", async () => {
    json.mockResolvedValue({ companyName: "Acme", summary: "", contacts: [] });
    serve({ "https://acme.test/": "<p>Contact: hello [at] acme [dot] test</p>", "https://plain.test/": "<p>Contact us by phone</p>" });
    await extractLeadsFromUrl(llm, "https://plain.test/");
    expect(json).not.toHaveBeenCalled();
    await extractLeadsFromUrl(llm, "https://acme.test/");
    expect(json).toHaveBeenCalledTimes(1);
  });
});
