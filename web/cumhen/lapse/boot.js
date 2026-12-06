/* CumHen LAPSE 14.04 loader.
 *
 * This is the 14.04 LAPSE chain: WebKit R/W, then the AIO submit/delete
 * race, the evf leak, pktopts corruption and the pipe KARW.  It is the
 * upstream 14.04 port with the host's logger wrapped around it.
 *
 * A kernel race can panic the console.  That is not a page bug; the
 * console restarts and the page can be opened again.
 */
(function () {
  "use strict";

  var SESSION = "lapse-" + new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  var LOG = [];
  var started = false;
  var shipped = "";
  var shipTimer = null;

  var logEl = null;
  var stageEl = null;

  function line(text) {
    var stamp = new Date().toTimeString().slice(0, 8);
    return stamp + "  " + text;
  }

  function paint() {
    if (logEl) {
      logEl.textContent = LOG.join("\n");
      logEl.scrollTop = logEl.scrollHeight;
    }
  }

  function ship() {
    var text = LOG.join("\n");
    if (text === shipped) return;
    shipped = text;
    try {
      fetch("/log?session=" + encodeURIComponent(SESSION), {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: text,
        keepalive: true,
      }).catch(function () {});
    } catch (e) {}
  }

  // Fire-and-forget copy of the transcript. The beacon is handed to the UI
  // process, so it still reaches the host when the WebProcess is killed right
  // after the line is written (which is exactly what the race can do).
  function urgentShip() {
    var text = LOG.join("\n");
    shipped = text;
    try {
      if (navigator.sendBeacon) {
        if (navigator.sendBeacon("/log?session=" + encodeURIComponent(SESSION),
          new Blob([text], { type: "text/plain" }))) {
          return;
        }
      }
    } catch (e) {}
    shipped = "";
    ship();
  }

  // Synchronous copy of the transcript. Unlike the beacon this only returns
  // once the host has stored the log, so the last stored line is exactly the
  // step the renderer was in when the console died.
  function syncShip() {
    var text = LOG.join("\n");
    shipped = text;
    try {
      var xhr = new XMLHttpRequest();
      xhr.open("POST", "/log?session=" + encodeURIComponent(SESSION) + "&sync=1", false);
      xhr.setRequestHeader("Content-Type", "text/plain");
      xhr.send(text);
    } catch (e) {}
  }

  function scheduleShip() {
    if (shipTimer) return;
    shipTimer = setTimeout(function () {
      shipTimer = null;
      ship();
    }, 200);
  }

  // Lines that mark a step which can wedge the main thread (blocking socket
  // or thread syscalls) are pushed immediately, so a stuck run still leaves
  // the exact last step on the host instead of losing up to a second of log.
  var URGENT = /Attempt AIO|send queue filled|connected_sock|client_sock|race worker tid|worker handoff|settle:|suspend worker|poll: enter|poll_err|main delete|resume:|race status|pre-delete|race delete|server_sock|bind port/;

  var logger = {
    verbose: true,
    init: function () {
      logEl = document.getElementById("log");
      stageEl = document.getElementById("stage");
    },
    info: function (msg) { this.log("[+]", msg); },
    error: function (msg) { this.log("[-]", msg); },
    debug: function (msg) { if (this.verbose) this.log("[*]", msg); },
    // Blocking flush: returns only after the host has saved this line.
    sync: function (msg) { this.log("[>]", msg); syncShip(); },
    log: function (prefix, msg) {
      var text = prefix + " " + String(msg).replace(/\s+$/, "");
      LOG.push(line(text));
      if (stageEl) stageEl.textContent = text;
      paint();
      scheduleShip();
      if (URGENT.test(text)) urgentShip();
    },
  };

  // The exploit files use this global.
  window.logger = logger;

  window.onerror = function (message, source, lineno, column, error) {
    var text = message;
    if (error && error.stack) text += "\n" + error.stack;
    else text += "\n@" + source + ":" + lineno + ":" + column;
    logger.error(text);
    return true;
  };

  window.onunhandledrejection = function (event) {
    var err = event.reason;
    var text = err && err.message ? err.message : String(err);
    if (err && err.stack) text += "\n" + err.stack;
    logger.error(text);
  };

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      // The console browser caches aggressively; version every module so a
      // reload always picks up the current exploit build.
      s.src = src + (src.indexOf("?") === -1 ? "?" : "&") + "v=" + Date.now();
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error("failed to load " + src)); };
      document.head.appendChild(s);
    });
  }

  // The exploit files expect load_file() and load_script(), which upstream
  // main.js normally defines.  CumHen replaces main.js with this loader, so
  // provide both here.
  async function load_file(src) {
    var res = await fetch(src, { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status + ": " + src);
    var buf = await res.arrayBuffer();
    return new Uint8Array(buf);
  }
  window.load_file = load_file;
  window.load_script = loadScript;

  async function boot() {
    logger.init();
    logger.info("CumHen LAPSE 14.04");
    logger.info("agent " + (navigator.userAgent || "unknown"));

    await loadScript("src/misc.js");
    version.init();
    logger.info("firmware " + version);

    if (version.console !== 4) {
      throw new Error("PS4 only; detected PlayStation " + version.console);
    }
    if (!(version.major === 14 && version.minor === 4)) {
      throw new Error("this chain is 14.04 only; detected " + version);
    }

    await loadScript("src/ps4/impl.js");
    await loadScript("src/userland.js");
    await userland_main();

    await loadScript("src/kernel.js");
    await kernel_main();
  }

  function retry_after_failure() {
    var q = new URLSearchParams(location.search);
    if (q.get("auto") === "0" || q.get("retry") === "0") return;

    var n = 0;
    try {
      n = parseInt(sessionStorage.getItem("cumhen.lapse.retry") || "0", 10) || 0;
    } catch (e) {}

    if (n >= 2) {
      try {
        sessionStorage.removeItem("cumhen.lapse.retry");
      } catch (e) {}
      return;
    }

    try {
      sessionStorage.setItem("cumhen.lapse.retry", String(n + 1));
    } catch (e) {}

    setTimeout(function () {
      location.reload();
    }, 6000);
  }

  // If the renderer is killed mid-run, WebKit restores and reloads the page on
  // its own, which used to re-enter the exploit and crash again in a loop. Keep
  // a persisted start counter so the auto-start can stop after two crashes.
  function startsInLastTwoMinutes() {
    try {
      var raw = localStorage.getItem("cumhen.lapse.starts") || "";
      var parts = raw.split(":");
      var n = parseInt(parts[0] || "0", 10) || 0;
      var t = parseInt(parts[1] || "0", 10) || 0;
      if (Date.now() - t > 120000) return 0;
      return n;
    } catch (e) {
      return 0;
    }
  }

  function bumpStarts() {
    try {
      var n = startsInLastTwoMinutes();
      localStorage.setItem("cumhen.lapse.starts", (n + 1) + ":" + Date.now());
    } catch (e) {}
  }

  function clearStarts() {
    try {
      localStorage.removeItem("cumhen.lapse.starts");
    } catch (e) {}
  }

  // One-tab lease. Overlapping tabs run two chains on the same socket/AIO
  // state, which breaks the race timing and can panic the console. A lease is
  // renewed every 4 s and expires after 12 s, so a crashed tab unblocks the
  // next attempt without a manual reset. ?force=1 bypasses it.
  var LEASE_KEY = "cumhen.lapse.lease";
  var LEASE_MS = 12000;
  var leaseTimer = null;

  function leaseId() {
    try {
      var raw = localStorage.getItem(LEASE_KEY) || "";
      return raw.split(":").slice(1).join(":");
    } catch (e) {
      return "";
    }
  }

  function leaseOwner() {
    try {
      var raw = localStorage.getItem(LEASE_KEY);
      if (!raw) return null;
      var parts = raw.split(":");
      var t = parseInt(parts[0], 10) || 0;
      var id = parts.slice(1).join(":");
      if (!id || id === SESSION) return null;
      if (Date.now() - t > LEASE_MS) return null;
      return id;
    } catch (e) {
      return null;
    }
  }

  function claimLease() {
    if (new URLSearchParams(location.search).get("force") === "1") return true;
    if (leaseOwner()) return false;
    try {
      localStorage.setItem(LEASE_KEY, Date.now() + ":" + SESSION);
      if (leaseTimer) clearInterval(leaseTimer);
      leaseTimer = setInterval(function () {
        if (leaseId() === SESSION) {
          try {
            localStorage.setItem(LEASE_KEY, Date.now() + ":" + SESSION);
          } catch (e) {}
        }
      }, 4000);
      return true;
    } catch (e) {
      return true;
    }
  }

  function releaseLease() {
    if (leaseId() === SESSION) {
      try {
        localStorage.removeItem(LEASE_KEY);
      } catch (e) {}
    }
    if (leaseTimer) {
      clearInterval(leaseTimer);
      leaseTimer = null;
    }
  }

  async function run() {
    if (started) return;

    if (!claimLease()) {
      logger.error("another CumHen tab is already running — close it and reload (or add ?force=1)");
      return;
    }

    started = true;

    bumpStarts();

    var btn = document.getElementById("start");
    if (btn) {
      btn.disabled = true;
      btn.textContent = "running";
    }

    var t0 = Date.now();
    var failed = false;
    try {
      await boot();
      logger.info("run finished in " + ((Date.now() - t0) / 1000).toFixed(1) + "s");
    } catch (e) {
      failed = true;
      logger.error("run failed: " + (e && e.message ? e.message : String(e)));
      var stage = document.getElementById("stage");
      if (stage) stage.textContent = "failed — see log";
    }

    if (!failed) {
      try {
        sessionStorage.removeItem("cumhen.lapse.retry");
      } catch (e) {}

      clearStarts();
    }

    logger.info("Made by Whitelist and Plide");
    ship();
    releaseLease();

    if (failed) retry_after_failure();
  }

  window.cumhenStart = run;

  document.addEventListener("DOMContentLoaded", function () {
    logger.init();

    var q = new URLSearchParams(location.search);
    var auto = q.get("auto") !== "0";
    var stage = document.getElementById("stage");

    if (auto && startsInLastTwoMinutes() >= 2) {
      if (stage) stage.textContent = "previous runs crashed — press Start once";
      auto = false;
    }

    if (auto && leaseOwner()) {
      if (stage) stage.textContent = "another CumHen tab is running — reload in 15s (or ?force=1)";
      auto = false;
    }

    if (auto) {
      var n = 5;
      var tick = setInterval(function () {
        if (started) { clearInterval(tick); return; }
        if (n <= 0) {
          clearInterval(tick);
          run();
          return;
        }
        if (stage) stage.textContent = "starting in " + n + "…";
        n--;
      }, 1000);
    }

    var btn = document.getElementById("start");
    if (btn) btn.addEventListener("click", run);
  });

  window.addEventListener("pagehide", function () {
    releaseLease();
    var text = LOG.join("\n");
    try {
      navigator.sendBeacon(
        "/log?session=" + encodeURIComponent(SESSION),
        new Blob([text], { type: "text/plain" })
      );
    } catch (e) {
      ship();
    }
  });
})();
