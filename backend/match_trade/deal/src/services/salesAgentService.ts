import { maskPersonalData } from "./chatService";

export interface SellerFaqEntry {
  id?: string;
  question: string;
  answer: string;
  language: string;
}

export interface SalesOrderDetails {
  item: string | null;
  quantity: string | null;
  date: string | null;
  notes: string | null;
}

export interface SalesAgentInput {
  message: string;
  sellerFaq: SellerFaqEntry[];
  orderSoFar: Partial<SalesOrderDetails>;
  language: string;
}

export interface SalesAgentOutput {
  reply: string;
  orderDetails: SalesOrderDetails;
  handOver: boolean;
  reason: string;
}

function words(value: string): Set<string> {
  return new Set(
    value.toLowerCase().match(/[a-z0-9\u0900-\u097f]+/g)?.filter((word) => word.length > 2) ?? [],
  );
}

function findFaq(message: string, faq: SellerFaqEntry[], language: string) {
  const messageWords = words(message);
  let best: SellerFaqEntry | undefined;
  let bestScore = 0;
  for (const entry of faq) {
    if (entry.language.toLowerCase() !== language.toLowerCase()) continue;
    const score = [...words(entry.question)].filter((word) => messageWords.has(word)).length;
    if (score > bestScore) {
      best = entry;
      bestScore = score;
    }
  }
  return bestScore > 0 ? best : undefined;
}

function extractOrder(message: string, current: Partial<SalesOrderDetails>): SalesOrderDetails {
  const safeMessage = maskPersonalData(message);
  const safeCurrent = {
    item: current.item ? maskPersonalData(current.item) : undefined,
    quantity: current.quantity ? maskPersonalData(current.quantity) : undefined,
    date: current.date ? maskPersonalData(current.date) : undefined,
    notes: current.notes ? maskPersonalData(current.notes) : undefined,
  };
  const quantityMatch = safeMessage.match(/\b(\d+)\s*(?:items?|pieces?|pcs|units?|boxes?|sets?)?\b/i);
  const itemMatch = safeMessage.match(
    /\b(?:need|want|looking for|order|buy|mujhe chahiye)\s+(?:\d+\s+)?(.+?)(?=\s+\b(?:by|on|before|quantity|qty|notes?)\b|[,;.!?]|$)/i,
  );
  const dateMatch = safeMessage.match(/\b(?:by|on|before|needed by)\s+([a-z0-9 -]{2,30})(?=[,;.!?]|$)/i);
  const notesMatch = safeMessage.match(/\bnotes?\s*[:=-]?\s*(.+?)(?=[.!?]|$)/i);
  const extractedItem = itemMatch?.[1]?.trim().replace(/\s+/g, " ");
  const extractedDate = dateMatch?.[1]?.trim().replace(/\s+/g, " ");
  const extractedNotes = notesMatch?.[1]?.trim();
  return {
    item: extractedItem || safeCurrent.item || null,
    quantity: quantityMatch?.[1] || safeCurrent.quantity || null,
    date: extractedDate || safeCurrent.date || null,
    notes: extractedNotes || safeCurrent.notes || null,
  };
}

function orderReply(orderDetails: SalesOrderDetails, language: string): string {
  const missing = (Object.keys(orderDetails) as Array<keyof SalesOrderDetails>)
    .filter((key) => orderDetails[key] === null)
    .map((key) => ({ item: "item", quantity: "quantity", date: "needed-by date", notes: "notes" })[key]);
  if (missing.length > 0) {
    return language.toLowerCase().startsWith("hi")
      ? `Kripya ${missing.join(", ")} share karein.`
      : `Please share the ${missing.join(", ")}.`;
  }
  return `Thanks, I noted ${orderDetails.quantity} ${orderDetails.item}, needed by ${orderDetails.date}, with notes: ${orderDetails.notes}.`;
}

export function salesAgentReply(input: SalesAgentInput): SalesAgentOutput {
  const orderDetails = extractOrder(input.message, input.orderSoFar);
  const hasOrderDetails = Object.values(orderDetails).some((value) => value !== null);
  const unusual = /\b(?:refund|payment|custom(?:ize|isation|ization)|complaint|urgent|guarantee|phone|call me)\b/i.test(
    input.message,
  );
  if (unusual) {
    return {
      reply: "I'll pass this request to the seller in the app.",
      orderDetails,
      handOver: true,
      reason: "unclear_or_unusual",
    };
  }

  const matchingFaq = findFaq(input.message, input.sellerFaq, input.language);
  if (matchingFaq) {
    const faqReply = maskPersonalData(matchingFaq.answer);
    return {
      reply: hasOrderDetails ? `${faqReply} ${orderReply(orderDetails, input.language)}` : faqReply,
      orderDetails,
      handOver: false,
      reason: "faq_match",
    };
  }

  if (hasOrderDetails) {
    return {
      reply: orderReply(orderDetails, input.language),
      orderDetails,
      handOver: false,
      reason: "collecting_order_details",
    };
  }

  return {
    reply: "I'm not sure about that. I'll pass this question to the seller in the app.",
    orderDetails,
    handOver: true,
    reason: "unclear_or_unusual",
  };
}
