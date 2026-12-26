import { afterEach, describe, expect, it, vi } from "vitest";
import handler from "../../../api/support-exchange-rate.js";
import { SUPPORT_EXCHANGE_RATE_SOURCE } from "../../../shared/support-exchange-rate";

function mockResponse() {
  const response = {
    setHeader: vi.fn(),
    status: vi.fn(),
    json: vi.fn(),
  };
  response.status.mockReturnValue(response);
  return response;
}

afterEach(() => vi.unstubAllGlobals());

describe("support exchange-rate API", () => {
  it("caches the validated USD/EGP rate with its source date", async () => {
    const rate = { base: "USD", quote: "EGP", rate: 53.9137, date: "2026-12-24" };
    const fetchRate = vi.fn().mockResolvedValue(Response.json(rate));
    vi.stubGlobal("fetch", fetchRate);
    const response = mockResponse();

    await handler({ method: "GET" }, response);

    expect(fetchRate).toHaveBeenCalledWith(SUPPORT_EXCHANGE_RATE_SOURCE, { signal: expect.any(AbortSignal) });
    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith(rate);
    expect(response.setHeader).toHaveBeenLastCalledWith("Cache-Control", expect.stringContaining("s-maxage=3600"));
  });

  it.each([
    null,
    { base: "USD", quote: "EUR", rate: 0.9, date: "2026-12-24" },
    { base: "USD", quote: "EGP", rate: -1, date: "2026-12-24" },
    { base: "USD", quote: "EGP", rate: 53.9, date: "2026-02-30" },
    { base: "USD", quote: "EGP", rate: 53.9, date: "2099-01-01" },
  ])("returns an uncached error for an unavailable or invalid rate (%j)", async (rate) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      rate ? Response.json(rate) : new Response(null, { status: 503 }),
    ));
    const response = mockResponse();

    await handler({ method: "GET" }, response);

    expect(response.status).toHaveBeenCalledWith(503);
    expect(response.setHeader).toHaveBeenLastCalledWith("Cache-Control", "no-store");
  });
});
