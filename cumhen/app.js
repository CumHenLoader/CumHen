(function () {
  var ua = navigator.userAgent || "";
  var m = /playstation\s*4[\/ ](\d+)\.(\d+)/i.exec(ua);
  var fw = m ? (+m[1]) * 100 + (+m[2]) : 0;
  var label = m ? m[1] + "." + m[2] : "unknown";

  var deviceEl = document.getElementById("device");
  var fwEl = document.getElementById("fw");
  var hostEl = document.getElementById("host");
  var hintEl = document.getElementById("hint");
  var beginEl = document.getElementById("begin");
  var altEl = document.getElementById("alt");
  var probeEl = document.getElementById("probe14");
  var stagePill = document.getElementById("cfgpill");

  deviceEl.textContent = /playstation/i.test(ua)
    ? "PlayStation 4"
    : "Unknown browser";
  hostEl.textContent = location.host || "local file";

  fwEl.textContent = label;
  fwEl.className = "pill " + (fw === 1404 ? "ok" : "bad");

  if (fw === 1404) {
    hintEl.textContent =
      "14.04 detected. /dev/dce opens; filter ids -16,-17,-19,-20,-21,-22,-23 " +
      "are accepted (-18 is EINVAL). Primary lane plants each of those on a " +
      "256-socket RTHDR spray to find the dce filter.";
    beginEl.disabled = false;
    if (altEl) {
      altEl.hidden = false;
      altEl.textContent = "Run the LAPSE lane instead (AIO race, still losing)";
    }
    if (probeEl) {
      probeEl.hidden = false;
      probeEl.textContent = "retry sweep with more rounds";
    }
  } else if (fw) {
    hintEl.textContent =
      "This build is " + label + ". CumHen currently ships a 14.04 chain only.";
    beginEl.disabled = true;
  } else {
    hintEl.textContent =
      "Open this page in the PS4 browser. Desktop browsers are read-only.";
    beginEl.disabled = true;
  }

  if (beginEl) {
    beginEl.addEventListener("click", function () {
      beginEl.disabled = true;
      beginEl.textContent = "Starting";
      location.href =
        "../chain/1404/glycerin/jb.html?afterglow=kv14&sweep=1&log=1&_t=" +
        Date.now();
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
        "../chain/1404/glycerin/jb.html?afterglow=kv14&sweep=1&tries=20&attempts=3&log=1&_t=" +
        Date.now();
    });
  }
})();
