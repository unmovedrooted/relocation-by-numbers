import { describe, expect, it } from "vitest";
import { buildPdfReport, pdfText } from "./pdfExport";

const sentence = "Each year the offer is worth about $12,687 more than your job now, after taxes, premiums and living costs. In the first year, with the one-time money and moving costs, it comes out $19,000 ahead.";
/** The strings drawn on the pages, as written in the file. */
const drawn = (pdf: string) => [...pdf.matchAll(/\(((?:\\.|[^\\)])*)\) Tj/g)].map((m) => m[1]);

describe("PDF report", () => {
  it("breaks a long summary into lines that fit the page", () => {
    const doc = buildPdfReport({ title: "Job Offer Relocation Comparison", subtitle: sentence, rows: [{ Metric: "A", Value: "1" }] });
    const lines = drawn(doc.output()).filter((t) => sentence.includes(t) && t.length > 20);
    expect(lines.length).toBeGreaterThan(1);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);
    for (const line of lines) expect(doc.getTextWidth(line)).toBeLessThanOrEqual(doc.internal.pageSize.getWidth() - 80);
    expect(lines.join(" ")).toBe(sentence);
  });
  it("spells out signs the built-in font cannot print", () => {
    expect(pdfText("Austin → Denver, −5")).toBe("Austin to Denver, -5");
    const pdf = buildPdfReport({ title: "Austin, TX → Denver, CO", rows: [{ Metric: "Convert → Roth", Value: "≥ 5" }] }).output();
    expect(drawn(pdf)).toContain("Austin, TX to Denver, CO");
    expect(pdf).not.toContain("!'");
  });
  it("moves a closing note to a new page rather than off the foot of one", () => {
    const note = "Planning estimate only. ".repeat(20);
    for (let rows = 15; rows <= 30; rows++) {
      const doc = buildPdfReport({ title: "T", rows: Array.from({ length: rows }, (_, i) => ({ Metric: `Row ${i}`, Value: "1" })), footerNote: note });
      expect(drawn(doc.output()).some((t) => t.startsWith("Planning estimate only."))).toBe(true);
    }
  });
});
