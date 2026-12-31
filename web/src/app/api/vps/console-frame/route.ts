export const dynamic = "force-dynamic";

const HTML = `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Console</title>
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}#console{width:100%;height:100%}</style>
</head><body><div id="console"></div>
<script src="/api/vps/console-vendor/jquery.min.js"></script>
<script src="/api/vps/console-vendor/jquery-ui.min.js"></script>
<script src="/api/vps/console-vendor/wmks-2.2.1.js"></script>
<script>
(function () {
  var started = false;
  function send(type) { window.parent.postMessage({ source: "keyon-console", type: type }, "*"); }
  if (!window.jQuery || !window.WMKS || !jQuery.fn.wmks) { send("error"); return; }
  var lastActivity = 0;
  function activity() { var now = Date.now(); if (now - lastActivity > 5000) { lastActivity = now; send("activity"); } }
  ["keydown", "mousedown", "mousemove", "touchstart", "wheel"].forEach(function (name) { window.addEventListener(name, activity, true); });
  window.addEventListener("message", function (event) {
    if (event.source !== window.parent || !event.data || event.data.source !== "keyon-portal") return;
    var data = event.data;
    var el = jQuery("#console");
    if (data.type === "connect" && !started) {
      var url;
      try { url = new URL(data.wsUrl); } catch (e) { send("error"); return; }
      var local = url.protocol === "ws:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1");
      if ((!local && url.protocol !== "wss:") || url.host !== location.host || url.pathname !== "/api/vps/console-relay" || typeof data.wsProtocol !== "string") { send("error"); return; }
      started = true;
      var protocol = data.wsProtocol;
      WMKS.WebSocket = function (target) { return new WebSocket(target, ["binary", protocol]); };
      el.wmks({ useVNCHandshake: true, fitToParent: true, allowMobileExtendedKeypad: false, allowMobileTrackpad: false });
      el.bind("wmksconnected", function () { send("connected"); });
      el.bind("wmksdisconnected", function () { send("disconnected"); });
      el.bind("wmksauthenticationfailed", function () { send("expired"); });
      el.bind("wmkserror", function () { send("error"); });
      el.wmks("connect", url.toString());
    } else if (data.type === "cad" && started) {
      el.wmks("sendKeyCodes", [17, 18, 46]);
    } else if (data.type === "close" && started) {
      try { el.wmks("disconnect"); el.wmks("destroy"); } catch (e) {}
      el.empty();
    }
  });
  send("ready");
})();
</script></body></html>`;

export function GET() {
  return new Response(HTML, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
