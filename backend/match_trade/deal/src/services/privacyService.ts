const emailPattern = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const phonePattern = /(?<!\d)(?:\+?91[\s-]?)?[6-9](?:[\s-]?\d){9}(?!\d)/g;
const labeledAddressPattern = /\b(?:address|addr)\s*[:=-]\s*[^;\n]+/gi;
const streetAddressPattern =
  /\b\d{1,5}\s+(?:[A-Z0-9.'/-]+\s+){0,5}(?:road|rd|street|st|lane|ln|nagar|colony|layout|cross|main|market|extension|extn)\b[^;\n]*/gi;

export function maskPersonalData(text: string): string {
  return text
    .replace(emailPattern, "[email hidden]")
    .replace(phonePattern, "[phone hidden]")
    .replace(labeledAddressPattern, "[address hidden]")
    .replace(streetAddressPattern, "[address hidden]");
}
