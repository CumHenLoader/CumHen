(function () {
  "use strict";

  var ua = navigator.userAgent || "";
  var m = /playstation\s*4[\/ ](\d+)\.(\d+)/i.exec(ua);
  var fw = m ? (+m[1]) * 100 + (+m[2]) : 0;
  var label = m ? m[1] + "." + m[2] : "unknown";

  var deviceEl = document.getElementById("device");
  var fwEl = document.getElementById("fw");
  var hostEl = document.getElementById("host");
  var kernelEl = document.getElementById("kernel");
  var hintEl = document.getElementById("hint");
  var beginEl = document.getElementById("begin");
  var altEl = document.getElementById("alt");
  var probeEl = document.getElementById("probe14");
  var stagePill = document.getElementById("cfgpill");
  var liveEl = document.getElementById("live");
  var meterEl = document.getElementById("meterfill");

  function setLive(cls, text) {
    if (!liveEl) return;
    liveEl.className = "chip live " + cls;
    liveEl.innerHTML = "<i></i> " + text;
  }

  function armMeter(on) {
    if (!meterEl) return;
    meterEl.className = on ? "ready" : "";
  }

  if (deviceEl) {
    deviceEl.textContent = /playstation/i.test(ua)
      ? "PlayStation 4"
      : "Unknown browser";
  }
  if (hostEl) hostEl.textContent = location.host || "local file";

  if (fwEl) {
    fwEl.textContent = label;
    fwEl.className = "pill " + (fw === 1404 ? "ok" : "bad");
  }

  if (fw === 1404) {
    if (kernelEl) kernelEl.textContent = "14.04 / afterglow 1404";
    if (stagePill) stagePill.textContent = "afterglow 14.04";
    if (hintEl) {
      hintEl.textContent =
        "14.04 detected. Initiate runs the afterglow chain: verified 14.04 " +
        "offsets, patch-set preflight, then the HEN payload. The kernel stage " +
        "can panic \u2014 full power off if it hangs.";
    }
    if (beginEl) beginEl.disabled = false;
    armMeter(true);
    setLive("armed", "ready");
    if (altEl) {
      altEl.hidden = false;
      altEl.textContent = "LAPSE lane (AIO race)";
    }
    if (probeEl) {
      probeEl.hidden = false;
      probeEl.textContent = "Afterglow preflight (read-only)";
    }
  } else if (fw) {
    if (kernelEl) kernelEl.textContent = label + " / unsupported";
    if (stagePill) stagePill.textContent = "no chain";
    if (hintEl) {
      hintEl.textContent =
        "This build is " + label + ". CumHen currently ships a 14.04 chain only.";
    }
    if (beginEl) beginEl.disabled = true;
    setLive("", "idle");
  } else {
    if (kernelEl) kernelEl.textContent = "not a console";
    if (stagePill) stagePill.textContent = "read-only";
    if (hintEl) {
      hintEl.textContent =
        "Open this page in the PS4 browser. Desktop browsers are read-only.";
    }
    if (beginEl) beginEl.disabled = true;
    setLive("", "preview");
  }

  if (beginEl) {
    beginEl.addEventListener("click", function () {
      beginEl.disabled = true;
      beginEl.className = "begin running";
      var lab = beginEl.querySelector(".begin-label");
      if (lab) lab.textContent = "Starting\u2026";
      if (meterEl) meterEl.className = "ready running";
      setLive("running", "starting");
      if (hintEl) {
        hintEl.textContent =
          "Handing over to the kernel stage. Do not close the tab.";
      }
      setTimeout(function () {
        location.href =
          "../chain/1404/aio/jb.html?afterglow=run&log=1&mode=kpstep" +
          "&g=drain:16&g=drainsz:0x4000&_t=" + Date.now();
      }, 650);
    });
  }

  if (altEl) {
    altEl.addEventListener("click", function (e) {
      e.preventDefault();
      location.href = "lapse/index.html?auto=1&_t=" + Date.now();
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
