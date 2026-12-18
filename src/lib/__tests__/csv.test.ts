import { describe, it, expect } from "vitest";
import { toCsv } from "@/lib/csv";

describe("toCsv", () => {
  it("quotes commas, quotes and newlines", () => {
    expect(toCsv(["a", "b"], [['x,y', 'say "hi"\nnow']])).toBe('a,b\r\n"x,y","say ""hi""\nnow"');
  });

  it("neutralises spreadsheet formulas from scraped text", () => {
    expect(toCsv(["a"], [["=1+1"], ["@cmd"], ["-2+3*cmd"]])).toBe("a\r\n'=1+1\r\n'@cmd\r\n'-2+3*cmd");
  });

  it("leaves phone numbers and empty values alone", () => {
    expect(toCsv(["a", "b"], [["+1 (512) 555-0100", null]])).toBe("a,b\r\n+1 (512) 555-0100,");
  });
});
