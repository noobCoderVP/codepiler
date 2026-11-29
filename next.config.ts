import type { NextConfig } from "next";

const dev = process.env.NODE_ENV !== "production";

// The editor (Monaco) loads its code, styles and fonts from jsDelivr. Network requests can
// only go to this site, jsDelivr and GitHub (for importing a public repository), so imported
// code has nowhere else it could be sent.
const csp = [
    "default-src 'self'",
    // Next.js inlines its bootstrap scripts; development also needs eval for fast refresh
    `script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
    "font-src 'self' data: https://cdn.jsdelivr.net",
    "img-src 'self' data: blob:",
    `connect-src 'self' https://cdn.jsdelivr.net https://api.github.com https://raw.githubusercontent.com${dev ? " ws:" : ""}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'"
].join("; ");

const nextConfig: NextConfig = {
    async headers() {
        return [
            {
                source: "/:path*",
                headers: [
                    { key: "Content-Security-Policy", value: csp },
                    { key: "X-Content-Type-Options", value: "nosniff" },
                    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
                    {
                        key: "Permissions-Policy",
                        value: "camera=(), microphone=(), geolocation=()"
                    }
                ]
            }
        ];
    }
};

export default nextConfig;
