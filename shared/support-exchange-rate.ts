import { z } from "zod";

export const SUPPORT_EXCHANGE_RATE_SOURCE = "https://api.frankfurter.dev/v2/providers/cbe/rate/usd/egp";

export const supportExchangeRateSchema = z.object({
  base: z.literal("USD"),
  quote: z.literal("EGP"),
  rate: z.number().positive().finite(),
  date: z.iso.date(),
});

export type SupportExchangeRate = z.infer<typeof supportExchangeRateSchema>;
