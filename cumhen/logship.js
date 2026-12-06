(function () {
  // Mirror the visible terminal text to the host so a PS4 that cannot
  // download blobs still leaves a readable log on disk.
  var last = "";
  var sent = 0;

  function current() {
    var o = document.getElementById("out");
    var s = document.getElementById("state");
    var r = document.getElementById("ramBox");
    var m = document.getElementById("msg");
    return [
      "[state] " + (s ? s.textContent : ""),
      "[ram] " + (r ? r.textContent : ""),
      "[msg] " + (m ? m.textContent : ""),
      "[out]",
      o ? o.textContent : "",
    ].join("\n");
  }

  function post(text) {
    try {
      fetch("/log", {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: text,
        keepalive: true,
      }).catch(function () {});
    } catch (e) {}
  }

  setInterval(function () {
    var t = current();
    if (t === last) return;
    last = t;
    sent++;
    post(t);
  }, 1500);

  // also flush the final state when the page is hidden/closed
  window.addEventListener("pagehide", function () {
    post(current());
  });
})();
