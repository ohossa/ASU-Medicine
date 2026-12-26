import { SUPPORT_EXCHANGE_RATE_SOURCE, supportExchangeRateSchema } from "../shared/support-exchange-rate.js";

interface Response {
  setHeader(name: string, value: string): void;
  status(code: number): Response;
  json(value: unknown): unknown;
}

export default async function handler(req: { method?: string }, res: Response) {
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed." });
  }

  try {
    const upstream = await fetch(SUPPORT_EXCHANGE_RATE_SOURCE, { signal: AbortSignal.timeout(4000) });
    if (!upstream.ok) throw new Error("Exchange-rate provider unavailable.");

    const rate = supportExchangeRateSchema.parse(await upstream.json());
    if (rate.date > new Date().toISOString().slice(0, 10)) throw new Error("Future rate date.");

    res.setHeader("Cache-Control", "public, max-age=900, s-maxage=3600, stale-while-revalidate=86400");
    return res.status(200).json(rate);
  } catch {
    return res.status(503).json({ error: "Exchange rate unavailable." });
  }
}
