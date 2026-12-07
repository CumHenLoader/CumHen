(function () {
  "use strict";

  var ua = navigator.userAgent || "";
  var m = /playstation\s*4[\/ ](\d+)\.(\d+)/i.exec(ua);
  var fw = m ? (+m[1]) * 100 + (+m[2]) : 0;
  var label = m ? m[1] + "." + m[2] : "unknown";

  var deviceEl = document.getElementById("device");
  var fwEl = document.getElementById("fw");
  var hostEl = document.getElementById("host");
  var chainEl = document.getElementById("chain");
  var hintEl = document.getElementById("hint");
  var beginEl = document.getElementById("begin");
  var altEl = document.getElementById("alt");
  var probeEl = document.getElementById("probe14");

  function status(text, cls) {
    if (!hintEl) return;
    hintEl.textContent = text;
    hintEl.className = "status" + (cls ? " " + cls : "");
  }

  if (deviceEl) {
    deviceEl.textContent = /playstation/i.test(ua) ? "PlayStation 4" : "Unknown browser";
  }
  if (hostEl) hostEl.textContent = location.host || "local file";

  if (fwEl) {
    fwEl.textContent = label;
    fwEl.className = fw === 1404 ? "ok" : "bad";
  }

  if (fw === 1404) {
    if (chainEl) chainEl.textContent = "LAPSE (AIO race)";
    status("Ready. This runs the 14.04 chain.", "ok");
    if (beginEl) beginEl.disabled = false;
    if (altEl) {
      altEl.hidden = false;
      altEl.textContent = "Afterglow (14.02)";
    }
    if (probeEl) {
      probeEl.hidden = false;
      probeEl.textContent = "Afterglow probe";
    }
  } else if (fw) {
    if (chainEl) chainEl.textContent = "none for this build";
    status("This build is " + label + ". CumHen only ships a 14.04 chain.", "bad");
  } else {
    if (chainEl) chainEl.textContent = "read-only";
    status("Open this page in the PS4 browser. Desktop browsers cannot run the chain.");
  }

  if (beginEl) {
    beginEl.addEventListener("click", function () {
      beginEl.disabled = true;
      beginEl.className = "begin running";
      beginEl.textContent = "Starting\u2026";
      status("Handing over to the kernel stage. Do not close the tab.");
      setTimeout(function () {
        location.href = "lapse/index.html?auto=1&retry=0&_t=" + Date.now();
      }, 650);
    });
  }

  if (altEl) {
    altEl.addEventListener("click", function (e) {
      e.preventDefault();
      location.href =
        "../chain/1404/aio/jb.html?afterglow=run&log=1&from=landing&_t=" + Date.now();
    });
  }

  if (probeEl) {
    probeEl.addEventListener("click", function (e) {
      e.preventDefault();
      location.href =
        "../chain/1404/aio/jb.html?afterglow=probe&log=1&_t=" + Date.now();
    });
  }
})();
