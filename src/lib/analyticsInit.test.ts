import { describe, expect, it } from "vitest";
import { analyticsInitScript } from "./analyticsInit";

const ORIGIN = "https://www.relocationbynumbers.com";
const COLLECT = "https://region1.google-analytics.com/g/collect";
const enc = encodeURIComponent;

type Sent = { address: string; body?: unknown };

/** Runs the real start-up script against a minimal window and records what actually leaves it. */
function run() {
  const sent: Sent[] = [];
  const scripts: { src?: string }[] = [];
  class FakeRequest {
    address = "";
    open(_method: string, address: string) { this.address = address; }
    send(body?: unknown) { sent.push({ address: this.address, body }); }
  }
  const win = {
    location: { hostname: "www.relocationbynumbers.com" },
    navigator: { sendBeacon: (address: string, body?: unknown) => { sent.push({ address, body }); return true; } },
    fetch: (address: string, init?: { body?: unknown; method?: string }) => { sent.push({ address, body: init?.body }); return Promise.resolve(); },
    XMLHttpRequest: FakeRequest,
    document: { createElement: () => ({}) as { src?: string }, head: { appendChild: (s: { src?: string }) => scripts.push(s) } },
    dataLayer: undefined as IArguments[] | undefined,
  };
  new Function("window", analyticsInitScript("G-TEST123"))(win);
  return { win, sent, scripts, queued: () => (win.dataLayer ?? []).map((a) => Array.from(a)) };
}

const page = `${ORIGIN}/job-offer-calculator?c_salary=90000&c_city=chicago-il&utm_source=news#results`;
const referrer = `${ORIGIN}/mortgage-calculator?price=500000`;
const payload = `v=2&tid=G-TEST123&dl=${enc(page)}&dr=${enc(referrer)}&dt=Job%20Offer%20Calculator&en=page_view`;
const cleaned = `v=2&tid=G-TEST123&dl=${enc(`${ORIGIN}/job-offer-calculator?utm_source=news`)}&dr=${enc(`${ORIGIN}/mortgage-calculator`)}&dt=Job%20Offer%20Calculator&en=page_view`;

describe("analytics start-up script", () => {
  it("queues the configuration and loads gtag.js after the cleaning is in place", () => {
    const { queued, scripts } = run();
    expect(queued().at(-1)).toEqual(["config", "G-TEST123"]);
    expect(scripts.map((s) => s.src)).toEqual(["https://www.googletagmanager.com/gtag/js?id=G-TEST123"]);
  });

  it("removes calculator inputs from beacons, in the address and in batched bodies", () => {
    const { win, sent } = run();
    win.navigator.sendBeacon(`${COLLECT}?${payload}`, `en=scroll&ep.link_url=${enc(page)}\r\nen=page_view&dl=${enc(page)}`);
    expect(sent[0].address).toBe(`${COLLECT}?${cleaned}`);
    expect(sent[0].body).toBe(`en=scroll&ep.link_url=${enc(`${ORIGIN}/job-offer-calculator?utm_source=news`)}\r\nen=page_view&dl=${enc(`${ORIGIN}/job-offer-calculator?utm_source=news`)}`);
    expect(JSON.stringify(sent)).not.toMatch(/90000|chicago|500000/);
  });

  it("does the same for fetch and XMLHttpRequest", async () => {
    const { win, sent } = run();
    await win.fetch(`${COLLECT}?${payload}`, { method: "POST", body: payload });
    const x = new win.XMLHttpRequest();
    x.open("POST", `${COLLECT}?${payload}`);
    x.send(payload);
    for (const s of sent) expect(s).toEqual({ address: `${COLLECT}?${cleaned}`, body: cleaned });
  });

  it("recognises this site with or without www or a port", () => {
    const { win, sent } = run();
    for (const address of ["https://relocationbynumbers.com/?salary=90000", "https://www.relocationbynumbers.com:443/?salary=90000"]) win.navigator.sendBeacon(`${COLLECT}?dl=${enc(address)}`);
    const lookalike = `${COLLECT}?dl=${enc("https://www.relocationbynumbers.com.example.org/?a=1")}`;
    win.navigator.sendBeacon(lookalike);
    expect(JSON.stringify(sent.slice(0, 2))).not.toContain("90000");
    expect(sent[2].address).toBe(lookalike);
  });

  it("leaves other requests and other sites' addresses exactly as they were", async () => {
    const { win, sent } = run();
    await win.fetch(`/api/feedback?x=${enc(page)}`, { body: page });
    const external = `${COLLECT}?dr=${enc("https://www.google.com/search?q=moving")}&dt=A+B`;
    win.navigator.sendBeacon(external);
    expect(sent[0]).toEqual({ address: `/api/feedback?x=${enc(page)}`, body: page });
    expect(sent[1].address).toBe(external);
  });

  it("cannot be broken out of by the measurement id", () => {
    expect(analyticsInitScript("G-1');alert(1);//")).toContain("window.gtag('config', 'G-1alert1');");
  });
});
