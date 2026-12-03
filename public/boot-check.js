/**
 * First-load screen and boot watchdog.
 *
 * #boot-screen (in index.html) covers the page while it loads and counts up to 100%. The count follows real
 * steps, not a timer:
 *   - the page's HTML is read                                   15%
 *   - the app has started and drawn something                   45%
 *   - the browser reports the page's files loaded               65%
 *   - the first page's own code has arrived (no loader showing) 70%
 *   - each picture in view has finished loading                 70% to 95%
 *   - fonts ready and everything stayed settled for 300ms       100%
 * Between steps the number creeps forward slowly so it never looks stuck. At 100% the screen fades out and the
 * page underneath is already complete.
 *
 * Safety nets: after 15 seconds the screen leaves anyway if the app has started (a slow picture must not hold
 * the site hostage). If the app has still not started after 20 seconds (the code failed to download, say), the
 * screen shows a readable message with a reload button instead of spinning forever.
 *
 * Lives in its own file rather than inline in index.html so the page can run under a Content-Security-Policy
 * without `script-src 'unsafe-inline'`.
 */
(function () {
  var screen = document.getElementById("boot-screen");
  if (!screen) return;

  var root = document.getElementById("root");
  var fill = document.getElementById("boot-bar-fill");
  var percent = document.getElementById("boot-percent");

  var GIVE_UP_WAITING_MS = 15000;
  var FAILED_TO_START_MS = 20000;

  var startedAt = Date.now();
  var shown = 0; // the number on screen
  var reached = 5; // what real progress has earned
  var creepTo = 15; // how far the number may creep while the next step is pending
  var finished = false;
  var settledSince = 0;
  var lastShown = -1;

  function reach(value, nextStep) {
    if (value > reached) reached = value;
    if (nextStep > creepTo) creepTo = nextStep;
  }

  function appStarted() {
    return !!root && root.childElementCount > 0;
  }

  /** A LogoLoader inside the app means a page's code or data is still on its way. */
  function appShowingLoader() {
    return !!root.querySelector(".logo-loader");
  }

  /** Pictures that are on screen right now: [loaded, total]. */
  function picturesInView() {
    var images = root.getElementsByTagName("img");
    var height = window.innerHeight || document.documentElement.clientHeight;
    var loaded = 0;
    var total = 0;
    for (var i = 0; i < images.length; i++) {
      var box = images[i].getBoundingClientRect();
      if (box.width === 0 || box.height === 0 || box.bottom <= 0 || box.top >= height) continue;
      total++;
      if (images[i].complete) loaded++;
    }
    return [loaded, total];
  }

  var fontsReady = !document.fonts;
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      fontsReady = true;
    });
  }

  var pageLoaded = document.readyState === "complete";
  window.addEventListener("load", function () {
    pageLoaded = true;
  });

  if (document.readyState !== "loading") reach(15, 40);
  else document.addEventListener("DOMContentLoaded", function () { reach(15, 40); });

  /** Checks the real steps. Runs every 100ms until the screen leaves. */
  function check() {
    if (finished) return;
    var waited = Date.now() - startedAt;

    if (!appStarted()) {
      if (waited >= FAILED_TO_START_MS) return showFailure();
      setTimeout(check, 100);
      return;
    }
    reach(45, 62);
    if (pageLoaded) reach(65, 70);

    var settled = false;
    if (pageLoaded && !appShowingLoader()) {
      reach(70, 72);
      var pictures = picturesInView();
      if (pictures[1] > 0) reach(70 + Math.floor((25 * pictures[0]) / pictures[1]), 96);
      settled = fontsReady && pictures[0] === pictures[1];
    }

    // Wait until things have stayed settled for 300ms: a lazily loaded page can swap in its loader a moment
    // after the first frame, and the screen should not leave in that gap.
    if (settled) {
      if (!settledSince) settledSince = Date.now();
    } else {
      settledSince = 0;
    }

    if ((settledSince && Date.now() - settledSince >= 300) || waited >= GIVE_UP_WAITING_MS) {
      finished = true;
      reached = 100;
      return;
    }
    setTimeout(check, 100);
  }

  function draw(value) {
    var whole = Math.floor(value);
    if (whole === lastShown) return;
    lastShown = whole;
    if (fill) fill.style.width = whole + "%";
    if (percent) percent.textContent = whole + "%";
    screen.setAttribute("aria-valuenow", String(whole));
  }

  /** Moves the number smoothly towards what has been earned, creeping slowly while a step is pending. */
  function animate() {
    if (shown < reached) {
      shown += Math.max(0.6, (reached - shown) * 0.18);
    } else if (shown < creepTo - 1) {
      shown += 0.12;
    }
    shown = Math.min(shown, finished ? 100 : 99);
    draw(shown);

    if (finished && shown >= 100) {
      // Hold 100% for a beat so it can be read, then fade away and leave the page.
      setTimeout(leave, 150);
      return;
    }
    if (!screen.classList.contains("boot-screen--failed")) window.requestAnimationFrame(animate);
  }

  function leave() {
    screen.classList.add("boot-screen--done");
    setTimeout(function () {
      if (screen.parentNode) screen.parentNode.removeChild(screen);
    }, 400);
  }

  function showFailure() {
    screen.classList.add("boot-screen--failed");
    var logo = document.getElementById("boot-logo");
    var progress = document.getElementById("boot-progress");
    if (logo) logo.style.display = "none";
    if (progress) progress.style.display = "none";
    screen.removeAttribute("role");
    screen.removeAttribute("aria-label");
    screen.removeAttribute("aria-valuenow");

    var message = document.getElementById("boot-message");
    if (!message) return;
    message.textContent = "";
    message.setAttribute("role", "alert");

    var heading = document.createElement("div");
    heading.style.cssText = "color:#0f172a;font-size:18px;font-weight:600;margin-bottom:10px";
    heading.textContent = "We could not load the page";

    var detail = document.createElement("div");
    detail.style.cssText = "color:#475569;font-size:14px;line-height:1.6;margin-bottom:18px";
    detail.textContent = "This is usually a connection problem. Please check your internet and reload.";

    var button = document.createElement("button");
    button.type = "button";
    button.style.cssText =
      "border:0;border-radius:999px;background:#0f172a;color:#fff;padding:10px 22px;font-size:14px;cursor:pointer";
    button.textContent = "Reload page";
    button.addEventListener("click", function () {
      window.location.reload();
    });

    message.appendChild(heading);
    message.appendChild(detail);
    message.appendChild(button);
  }

  check();
  window.requestAnimationFrame(animate);
})();
