import { afterEach, describe, expect, it, vi } from "vitest";

/** The production Content-Security-Policy, as a map from directive to its sources. */
async function productionCsp() {
    vi.stubEnv("NODE_ENV", "production");
    vi.resetModules();
    const { default: config } = await import("./next.config");

    const rules = (await config.headers!()).flatMap((rule) => rule.headers);
    const csp = rules.find((header) => header.key === "Content-Security-Policy")!.value;
    return Object.fromEntries(
        csp.split(";").map((directive) => {
            const [name, ...sources] = directive.trim().split(/\s+/);
            return [name, sources];
        })
    );
}

afterEach(() => {
    vi.unstubAllEnvs();
});

// Imported code must never leave the browser, and this policy is what makes sure of it. If
// one of these tests fails because a site was added, discuss that in an issue first: see
// "Privacy" in CONTRIBUTING.md.
describe("Content-Security-Policy", () => {
    it("lets the page connect only to this site, the editor's CDN and GitHub", async () => {
        expect((await productionCsp())["connect-src"]).toEqual([
            "'self'",
            "https://cdn.jsdelivr.net",
            "https://api.github.com",
            "https://raw.githubusercontent.com"
        ]);
    });

    it("runs scripts only from this site and the editor's CDN, without eval", async () => {
        expect((await productionCsp())["script-src"]).toEqual([
            "'self'",
            "'unsafe-inline'",
            "https://cdn.jsdelivr.net"
        ]);
    });

    it("falls back to this site alone, and loads images only from it or the page itself", async () => {
        const csp = await productionCsp();
        expect(csp["default-src"]).toEqual(["'self'"]);
        expect(csp["img-src"]).toEqual(["'self'", "data:", "blob:"]);
        expect(csp["form-action"]).toEqual(["'self'"]);
        expect(csp["object-src"]).toEqual(["'none'"]);
        expect(csp["frame-ancestors"]).toEqual(["'none'"]);
    });
});
