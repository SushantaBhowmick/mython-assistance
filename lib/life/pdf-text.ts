import "server-only";

/** Extract plain text from a PDF buffer (server-side only). */
export async function extractPdfText(buffer: Buffer): Promise<string> {
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data: new Uint8Array(buffer) });
  try {
    const result = await parser.getText();
    const trimmed = result.text.trim();
    if (!trimmed) {
      throw new Error("PDF has no readable text. Try .docx or paste the content.");
    }
    return trimmed;
  } finally {
    await parser.destroy();
  }
}