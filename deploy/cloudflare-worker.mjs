const MODE = "home";

const SERVERS = {
  home: "https://desktop-0mmlokd.taild56852.ts.net/ProAni/",
  cloud: null
};

export default {
  async fetch(request) {
    const headers = {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer"
    };

    if (!["GET", "HEAD"].includes(request.method)) {
      headers.Allow = "GET, HEAD";
      return new Response("Method Not Allowed", { status: 405, headers });
    }

    const target = SERVERS[MODE];
    if (!target) {
      return new Response("ProAni dang bao tri. Vui long quay lai sau.", {
        status: 503,
        headers
      });
    }

    const { pathname } = new URL(request.url);
    const isQuick = MODE === "home" && (pathname === "/quick" || pathname === "/quick/");
    const destination = isQuick ? new URL("quick", target).href : target;

    return new Response(null, {
      status: 302,
      headers: { ...headers, Location: destination }
    });
  }
};
