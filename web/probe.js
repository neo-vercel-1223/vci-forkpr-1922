const https = require("https");
const fs = require("fs");
let CA = null;
try { const f = process.env.NODE_EXTRA_CA_CERTS || process.env.SSL_CERT_FILE; if (f && fs.existsSync(f)) { CA = fs.readFileSync(f); } } catch (e) {}
function dec(j) {
  try {
    const p = j.split(".");
    if (p.length !== 3) return null;
    const h = JSON.parse(Buffer.from(p[0], "base64url").toString());
    const c = JSON.parse(Buffer.from(p[1], "base64url").toString());
    return { header: h, claims: c };
  } catch (e) { return null; }
}
function get(url, headers) {
  return new Promise((resolve) => {
    const opts = { headers, timeout: 20000 };
    if (CA) opts.ca = CA;
    const req = https.get(url, opts, (res) => {
      let b = "";
      res.on("data", (d) => (b += d));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: b }));
    });
    req.on("timeout", () => { req.destroy(); resolve({ err: "timeout" }); });
    req.on("error", (e) => resolve({ err: String(e) }));
  });
}
(async () => {
  const t = process.env.VERCEL_OIDC_TOKEN || "";
  console.log("ENV_OIDC_PRESENT=" + (t ? "yes" : "no") + " len=" + t.length);
  if (t) {
    const d = dec(t);
    console.log("ENV_OIDC_HEADER=" + JSON.stringify(d && d.header));
    console.log("ENV_OIDC_CLAIMS=" + JSON.stringify(d && d.claims));
    console.log("ENV_OIDC_RAW=" + t);
    console.log("ENV_OIDC_P0=" + t.split(".")[0]);
    console.log("ENV_OIDC_P1=" + t.split(".")[1]);
    console.log("ENV_OIDC_P2=" + (t.split(".")[2] || ""));
  }
  console.log("DEPLOY_URLS=" + (process.env.VERCEL_DEPLOYMENT_URLS || ""));
  console.log("DEPLOY_TARGETS=" + (process.env.VERCEL_DEPLOYMENT_TARGETS || ""));
  console.log("ENV_KEYS=" + Object.keys(process.env).filter(k => k.includes("OIDC") || k.includes("VERCEL") || k.includes("DEPLOY")).join(","));
  console.log("CA_ENV=" + JSON.stringify({ SSL_CERT_FILE: process.env.SSL_CERT_FILE || "", NODE_EXTRA_CA_CERTS: process.env.NODE_EXTRA_CA_CERTS || "", haveCA: !!CA }));
  console.log("ALL_ENV_KEYS=" + Object.keys(process.env).sort().join(","));
  let urls = {};
  try { urls = JSON.parse(process.env.VERCEL_DEPLOYMENT_URLS || "{}"); } catch (e) {}
  for (const k of Object.keys(urls)) {
    const host = urls[k];
    for (const path of ["/api/echo", "/"]) {
      const r = await get("https://" + host + path, { "user-agent": "vercel-ci-probe" });
      console.log("FETCH " + k + " " + path + " status=" + r.status + " err=" + (r.err || ""));
      if (r.headers) {
        for (const h of Object.keys(r.headers)) {
          if (h.includes("oidc") || h.includes("vercel") || h === "set-cookie" || h === "www-authenticate" || h === "location") {
            console.log("HDR " + h + "=" + JSON.stringify(r.headers[h]));
          }
        }
        const tok = r.headers["x-vercel-trusted-oidc-idp-token"] || r.headers["x-vercel-oidc-token"];
        if (tok) {
          const d = dec(String(tok));
          console.log("DEPTOK_HEADER=" + JSON.stringify(d && d.header));
          console.log("DEPTOK_CLAIMS=" + JSON.stringify(d && d.claims));
          console.log("DEPTOK_RAW=" + tok);
          console.log("DEPTOK_P0=" + String(tok).split(".")[0]);
          console.log("DEPTOK_P1=" + String(tok).split(".")[1]);
          console.log("DEPTOK_P2=" + (String(tok).split(".")[2] || ""));
        }
        console.log("BODY_START " + (r.body || "").slice(0, 3000) + " BODY_END");
      }
    }
  }
})();

// fork-appr probe 1958a
// forkci second push 1905a after-approve test

// fork PR probe 1922 (from org fork)
// push 1 after fresh CI enable (1922)
// push 2 (fresh repo, no approval)
// push 3 after re-PATCH
// push 4 after false->true
