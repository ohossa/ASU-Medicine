import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import SupportPage from "./SupportPage";
import { SUPPORT, refundUrl } from "./config";
const fetchRate = vi.fn<typeof fetch>();
beforeEach(() => {
  fetchRate.mockReset().mockResolvedValue(new Response(null, { status: 503 }));
  vi.stubGlobal("fetch", fetchRate);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
describe("Support ASUCodes", () => {
  it("shows real recipient details and exact owner links without inventing totals", () => {
    render(<SupportPage />);
    expect(screen.getAllByText(SUPPORT.recipient)[0]).toBeInTheDocument();
    expect(screen.getByText(SUPPORT.ipa)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open InstaPay/ })).toHaveAttribute(
      "href",
      SUPPORT.instapayUrl,
    );
    expect(
      screen.getByRole("link", { name: /Message on WhatsApp/ }),
    ).toHaveAttribute("href", refundUrl());
    expect(
      screen.getByText(/Estimated monthly running cost/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/raised|zero fees|100% of/i)).toBeNull();
  });
  it("shows the owner-supplied monthly costs and annual domain allocation", () => {
    render(<SupportPage />);
    const table = screen.getByRole("table", { name: "Monthly running costs" });
    expect(table).toHaveTextContent("$50.83");
    expect(table).toHaveTextContent("2,743.98");
    expect(screen.getByText("1 USD ≈ 53.98 EGP")).toBeInTheDocument();
    expect(screen.getByText(/24 December 2026/)).toHaveAttribute("datetime", "2026-12-24");
    expect(table).toHaveTextContent("$5.83");
    expect(screen.getByText(/Domain renewal costs \$70 per year/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "العربية" }));
    const arabicTable = screen.getByRole("table", { name: "تكاليف التشغيل الشهرية" });
    expect(arabicTable).toHaveTextContent("$50.83");
    expect(arabicTable).toHaveTextContent("2,743.98");
    expect(screen.getByText(/24 ديسمبر 2026/)).toBeInTheDocument();
  });
  it("recalculates the EGP rows and total when the dated rate arrives", async () => {
    fetchRate.mockResolvedValueOnce(Response.json({
      base: "USD", quote: "EGP", rate: 54.1234, date: "2026-12-24",
    }));
    render(<SupportPage />);
    expect(await screen.findByText("1 USD ≈ 54.1234 EGP")).toBeInTheDocument();
    expect(fetchRate).toHaveBeenCalledWith("/api/support-exchange-rate", expect.anything());
    expect(screen.getByRole("row", { name: /Hosting/ })).toHaveTextContent("1,082.47");
    expect(screen.getByRole("row", { name: /Monthly total/ })).toHaveTextContent(/\$50\.83.*2,751\.27/);
    expect(screen.getByRole("link", { name: /Frankfurter/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "العربية" }));
    expect(screen.getByRole("row", { name: /الإجمالي الشهري/ })).toHaveTextContent("2,751.27");
    expect(fetchRate).toHaveBeenCalledTimes(1);
  });
  it("retains and labels the dated fallback when the rate cannot be fetched", async () => {
    fetchRate.mockRejectedValueOnce(new TypeError("Offline"));
    render(<SupportPage />);
    expect(await screen.findByText(/Saved estimate/)).toBeInTheDocument();
    expect(screen.getByRole("row", { name: /Monthly total/ })).toHaveTextContent("2,743.98");
  });
  it("leaves the amount to the payment app for every method", () => {
    render(<SupportPage />);
    expect(screen.queryByRole("button", {name:"50 EGP"})).toBeNull();
    expect(screen.getByText("Choose any amount in your payment app. Every contribution helps.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", {name:/Vodafone Cash/}));
    expect(screen.queryByRole("spinbutton")).toBeNull();
    expect(screen.getByText("Choose any amount in your payment app. Every contribution helps.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", {name:/Card & Apple Pay/}));
    expect(screen.queryByRole("spinbutton")).toBeNull();
    expect(screen.queryByText(/Suggested contribution/)).toBeNull();
  });
  it("copies the IPA with accessible feedback and handles denied clipboard access", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    render(<SupportPage />);
    fireEvent.click(
      screen.getByRole("button", { name: "Copy InstaPay address" }),
    );
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(SUPPORT.ipa));
    expect(
      await screen.findByText("Copied InstaPay address"),
    ).toBeInTheDocument();
    writeText.mockRejectedValueOnce(new Error("Denied"));
    fireEvent.click(
      screen.getByRole("button", { name: "Copy InstaPay address" }),
    );
    expect(
      await screen.findByText(/Copy wasn’t available/),
    ).toBeInTheDocument();
  });
  it("switches to the real wallet and cannot open an unconfigured card checkout", () => {
    render(<SupportPage />);
    fireEvent.click(screen.getByRole("button", { name: /Vodafone Cash/ }));
    expect(screen.getAllByText(SUPPORT.phone)).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: /Card & Apple Pay/ }));
    expect(
      screen.getByText("Card checkout is not available yet"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /pay now|checkout/i }),
    ).toBeNull();
  });
  it("supports Arabic with readable LTR payment addresses", () => {
    const { container } = render(<SupportPage />);
    fireEvent.click(screen.getByRole("button", { name: "العربية" }));
    expect(container.querySelector("main")).toHaveAttribute("dir", "rtl");
    expect(screen.getByText(SUPPORT.ipa)).toHaveAttribute("dir", "ltr");
  });
  it("sets the compact browser tab title and updates with language toggle", () => {
    render(<SupportPage />);
    expect(document.title).toBe("Support · A-Plus");
    fireEvent.click(screen.getByRole("button", { name: "العربية" }));
    expect(document.title).toBe("الدعم · A-Plus");
  });
  it("renders the unified PortalFooter with Contact trigger and brand tagline", () => {
    render(<SupportPage />);
    expect(screen.getByRole("button", { name: "Contact" })).toBeInTheDocument();
    expect(screen.getByText(/built by Omar Hossam\. Free to use, always\./)).toBeInTheDocument();
  });
});
