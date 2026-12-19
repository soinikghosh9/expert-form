/* An empty form. The questions come from a private store after a valid personal link, and answers stay on the phone until Submit. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); }, view = $("view"), nav = $("nav");
  var API, M, sheets, R = "", S, canSave = true;
  var NEGATIVE = ["Needs change", "Wrong", "Not safe", "Safe with changes", "Reject", "Different", "Replace", "Remove", "Use with new caption", "Other (write the name)", "Other (write it)", "Yes (write which)"];

  function esc(s) { return String(s === null || s === undefined ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function json(f) { return fetch(f).then(function (r) { if (!r.ok) throw new Error(f); return r.json(); }); }
  // text/plain keeps this a simple request, which is what the store accepts.
  function call(d) { d.code = R; return fetch(API, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(d) }).then(function (r) { return r.json(); }); }
  function step() { return S.closed1 ? "expert_review" : "photo_test"; }
  function store() { return "study:" + R; }
  function keep(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); canSave = true; } catch (e) { canSave = false; } }
  function kept(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function save() { keep(store(), S); }
  // The questions are kept too, so that the form opens without signal.
  function use(form) {
    M = form; sheets = form.sheets; S.closed1 = form.closed1;
    keep(store() + ":form", form); save();
    $("draft").hidden = !form.draft;
  }
  function fresh() { return { agreed: "", closed1: false, about: { photo_test: {}, expert_review: {} }, ans: { photo_test: {}, expert_review: {} } }; }
  function answers(s, no) { var a = S.ans[step()]; a = a[s.name] || (a[s.name] = {}); return a[no] || (a[no] = {}); }
  function link(x) { return "#" + R + (x ? "/" + x : ""); }

  // ---------- counting ----------
  function asked(s, row, j) { return s.cols[j].must && row[j] !== "-"; }
  function rowDone(s, row) { var a = answers(s, row[0]); return s.cols.every(function (c, j) { return !asked(s, row, j) || a[c.h]; }); }
  function count(s) { return s.rows.filter(function (r) { return rowDone(s, r); }).length; }
  // Statements about one pest share a screen. Photos and questions come one at a time.
  function screens(s) {
    var p = -1, out = [];
    s.cols.forEach(function (c, j) { if (c.h === "Pest or disease") p = j; });
    
    s.rows.forEach(function (r) {
      var last = out[out.length - 1];
      if (s.group && last && last.pest === r[p]) last.rows.push(r); else out.push({ pest: p > 0 ? r[p] : "", rows: [r] });
    });
    return out;
  }

  // ---------- drawing ----------
  function show(title, html, buttons, part) {
    $("title").textContent = title;
    $("home").hidden = !part; $("home").href = link("");
    view.innerHTML = html;
    nav.hidden = !buttons; nav.firstElementChild.innerHTML = buttons || "";
    document.querySelector("#bar i").style.width = (part ? 100 * part : 0) + "%";
    window.scrollTo(0, 0); view.focus({ preventScroll: true });
  }
  function home() {
    var one = !S.closed1, total = 0, done = 0, h = "<h1>" + (one ? "Step 1 of 2: photo test" : "Step 2 of 2: check the app") + "</h1><p>" +
      (one ? "Say what you see. Please do not look anything up." : "Say what is right and what is not. Use 'Cannot judge' outside your field.") + "</p>";
    if (!canSave) h += '<p class="warn">This browser cannot save your answers. Please finish in one go, or open the link in Chrome or Safari.</p>';
    var f = M.fields[step()], n = f.filter(function (x) { return S.about[step()][x.h]; }).length;
    h += '<a class="row' + (n ? " ok" : "") + '" href="' + link("about") + '"><span><b>About you</b></span><em>' + (n ? "Done" : "Start here") + "</em></a>";
    sheets.forEach(function (s, i) {
      var k = count(s);
      if (!s.optional) { total += s.rows.length; done += k; }
      h += '<a class="row' + (k === s.rows.length ? " ok" : "") + '" href="' + link("s/" + i) + '"><span><b>' + esc(s.title) + "</b><small>" + (s.optional ? "Only if you have time" : "") + "</small></span><em>" + (k === s.rows.length ? "Done" : k + " of " + s.rows.length) + "</em></a>";
    });
    h += '<a class="btn" href="' + link("send") + '">' + (one ? "Submit step 1" : "Submit step 2") + '</a><p class="soft">' + (S.sent2 ? "Submitted. " : "") + 'Your answers are kept in this browser on this phone. Please always open the link in the same one.</p><button type="button" class="btn plain" id="copy">Save a copy of my answers</button>' +
      '<a class="btn plain" href="' + link("info") + '">About the study</a><label class="btn plain" for="open">Continue from a saved copy</label><input id="open" type="file" accept=".txt,.json,text/plain" style="position:absolute;opacity:0;width:1px;height:1px;min-height:0;padding:0">';
    if (one) h += '<p class="soft">The photos belong to their authors. Full credits are in step 2, because they could give answers away here.</p>';
    else h += '<details><summary>Photo credits</summary><p class="soft">The photos were made smaller, and some were mirrored. The full list with links is given after the study.</p>' + M.credits.map(function (c) { return '<p class="soft">' + esc(c[0]) + ", " + esc(c[1]) + "</p>"; }).join("") + "</details>";
    show("Expert study", h);
    document.querySelector("#bar i").style.width = (total ? 100 * done / total : 0) + "%";
    $("copy").onclick = download;
    $("open").onchange = function () { if (this.files[0]) reopen(this.files[0]); };
  }
  function infoHtml() {
    return M.info.map(function (x) { return "<h2>" + esc(x[0]) + "</h2>" + x[1].map(function (p) { return "<p>" + esc(p) + "</p>"; }).join(""); }).join("") + '<p class="soft">' + esc(M.version) + "</p>";
  }
  function consent() {
    show("Please read first", "<h1>Checking a tea pest app</h1>" + infoHtml() + '<div class="card"><h2>Your agreement</h2>' + M.consent.map(function (t, i) {
      return '<label class="check"><input type="checkbox" id="c' + i + '"><span>' + esc(t) + "</span></label>";
    }).join("") + '</div><button class="btn" id="go" type="button" disabled>I agree and start</button><p class="soft">If you do not want to take part, simply close this page.</p>');
    var boxes = view.querySelectorAll(".check input");
    view.onchange = function () { $("go").disabled = ![].every.call(boxes, function (b) { return b.checked; }); };
    $("go").onclick = function () { view.onchange = null; S.agreed = new Date().toISOString(); save(); route(); };
  }
  function about() {
    var a = S.about[step()];
    show("About you", '<div class="card">' + M.fields[step()].map(function (f, i) { return question({ h: f.h, o: f.o, k: f.o.length ? "pick" : "box" }, a[f.h], i); }).join("") + "</div>", '<a class="btn" href="' + link("") + '">Done</a>', 0.001);
    bind(function (i) { return { col: M.fields[step()][i].h, a: a }; });
  }
  function question(c, value, key) {
    var id = "q" + key, o = c.o || [];
    if (c.k === "box") return '<fieldset><label class="q" for="' + id + '">' + esc(c.h) + '</label><textarea id="' + id + '" data-q="' + key + '" rows="1" maxlength="1500">' + esc(value) + "</textarea></fieldset>";
    if (o.length > 8) {
      var group = function (name, list) { return list.length ? '<optgroup label="' + name + '">' + list.map(function (x) { return "<option" + (x === value ? " selected" : "") + ">" + esc(x) + "</option>"; }).join("") + "</optgroup>" : ""; };
      var help = o.filter(function (x) { return /^Helper/.test(x); }), rest = o.filter(function (x) { return /^(Other|Nothing|Cannot|None)/.test(x); });
      return '<fieldset><label class="q" for="' + id + '">' + esc(c.h) + '</label><select id="' + id + '" data-q="' + key + '" class="' + (value ? "set" : "") + '"><option value="">Choose</option>' +
        group("Not sure, or not listed", rest) + group(help.length || rest.length ? "Pests and diseases" : "Options", o.filter(function (x) { return help.indexOf(x) < 0 && rest.indexOf(x) < 0; })) + group("Helpful insects and spiders", help) + "</select></fieldset>";
    }
    return "<fieldset><legend>" + esc(c.h) + '</legend><div class="opts">' + o.map(function (x) { return '<button type="button" data-q="' + key + '" aria-pressed="' + (x === value) + '">' + esc(x) + "</button>"; }).join("") + "</div></fieldset>";
  }
  function card(s, row, pest, r) {
    var a = answers(s, row[0]), top = "", ask = "", more = "", extra = "", open = false;
    s.cols.forEach(function (c, j) {
      var v = row[j], key = r + "." + j;
      if (j === 0 || c.h === "Type" || (c.h === "Pest or disease" && pest)) return;
      if (c.k === "photo") top += '<button type="button" class="zoom" aria-label="Show this photo larger"><img class="photo" src="photos/' + esc(v.id) + '.jpg" alt="Photo ' + row[0] + '"></button>';
      else if (c.k === "pick" || c.k === "box") {
        if (v === "-") return;
        var q = question({ h: c.h, k: c.k, o: v && v.o ? v.o : c.o }, a[c.h], key);
        if (c.must || c.show) ask += q; else { extra += q; open = open || !!a[c.h]; }
        if (NEGATIVE.indexOf(a[c.h]) >= 0) open = true;
      } else if (!v) return;
      else if (c.k === "bold") top += '<p class="big">' + esc(v) + "</p>";
      else if (c.k === "small") more += "<details><summary>" + esc(c.h) + '</summary><p class="text soft">' + esc(v) + "</p></details>";
      else top += '<p class="text">' + (/^(Full text|Question|Topic)$/.test(c.h) ? "" : '<span class="soft">' + esc(c.h) + ": </span>") + esc(v) + "</p>";
    });
    return '<div class="card' + (rowDone(s, row) ? " full" : "") + '" data-r="' + r + '"><span class="soft">No. ' + row[0] + "</span>" + top + ask + '<p class="warn pair" hidden>This approval counts only with \'Same\' above.</p>' +
      (extra ? '<details class="note"' + (open ? " open" : "") + "><summary>Add a note</summary>" + extra + "</details>" : "") + more + "</div>";
  }
  function part(i, n) {
    var s = sheets[i];
    if (!s) return home();
    var all = screens(s), todo;
    if (n === undefined) { // open at the first screen that still needs something
      n = 0;
      all.some(function (x, k) { todo = x.rows.some(function (r) { return !rowDone(s, r); }); if (todo) n = k; return todo; });
      history.replaceState(null, "", link("s/" + i + "/" + n));
    }
    n = Math.max(0, Math.min(all.length - 1, n));
    var x = all[n], skip = s.cols.some(function (c) { return c.must && c.o.indexOf("Cannot judge") >= 0; }) && x.rows.length > 1;
    var h = (n === 0 ? s.notes.map(function (t) { return "<p>" + esc(t) + "</p>"; }).join("") : "") + (s.warn ? '<p class="warn">' + esc(s.warn) + "</p>" : "") + (x.pest ? "<h1>" + esc(x.pest) + "</h1>" : "") + '<div id="cards">' + x.rows.map(function (r, k) { return card(s, r, x.pest, k); }).join("") + "</div>" +
      (skip ? '<button type="button" class="btn plain" id="skip">I cannot judge the rest of this page</button>' : "") + '<p class="soft">Page ' + (n + 1) + " of " + all.length + "</p>";
    show(s.title, h, (n ? '<a class="btn plain" href="' + link("s/" + i + "/" + (n - 1)) + '">Back</a>' : "") + '<a class="btn" href="' + (n + 1 < all.length ? link("s/" + i + "/" + (n + 1)) : link("")) + '">' + (n + 1 < all.length ? "Next" : "Finish this part") + "</a>", (n + 1) / all.length);
    var pair = function (el, a) { var w = el.querySelector(".pair"); w.hidden = !(a["Your decision"] === "Approve" && a["Same as the Code?"] !== "Same"); };
    bind(function (key) { var k = String(key).split("."); return { col: s.cols[k[1]].h, a: answers(s, x.rows[k[0]][0]) }; }, function (el, value, a) {
      var box = el.closest(".card");
      box.classList.toggle("full", rowDone(s, x.rows[box.dataset.r]));
      if (NEGATIVE.indexOf(value) >= 0 && box.querySelector(".note")) box.querySelector(".note").open = true;
      pair(box, a);
    });
    [].forEach.call(view.querySelectorAll(".card"), function (el) { pair(el, answers(s, x.rows[el.dataset.r][0])); });
    [].forEach.call(view.querySelectorAll(".zoom"), function (b) { b.onclick = function () { zoom(b); }; });
    if (skip) $("skip").onclick = function () {
      x.rows.forEach(function (r) {
        var a = answers(s, r[0]);
        s.cols.forEach(function (c, j) { if (asked(s, r, j) && !a[c.h]) { var w = c.o.indexOf("Cannot judge") >= 0 ? "Cannot judge" : c.o.indexOf("Not checked") >= 0 ? "Not checked" : ""; if (w) a[c.h] = w; } });
      });
      save(); part(i, n);
    };
    var next = all[n + 1]; // fetch the next photo early
    if (next) next.rows[0].forEach(function (v) { if (v && v.id) new Image().src = "photos/" + v.id + ".jpg"; });
  }
  function zoom(b) {
    var d = document.createElement("div");
    d.id = "full";
    d.innerHTML = '<img src="' + b.querySelector("img").getAttribute("src") + '" alt=""><button type="button" class="btn plain" style="width:auto">Close</button>';
    document.body.appendChild(d);
    var close = function () { d.remove(); document.removeEventListener("keydown", key); b.focus(); }, key = function (e) { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", key);
    d.lastChild.onclick = close; d.lastChild.focus();
  }
  // One handler for every kind of answer. Tapping a chosen button again clears it.
  function bind(find, after) {
    var put = function (el, v) { var t = find(el.dataset.q); if (v) t.a[t.col] = v; else delete t.a[t.col]; save(); if (after) after(el, v, t.a); };
    [].forEach.call(view.querySelectorAll("button[data-q]"), function (b) {
      b.onclick = function () {
        var on = b.getAttribute("aria-pressed") !== "true";
        [].forEach.call(b.parentNode.children, function (x) { x.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", String(on)); put(b, on ? b.textContent : "");
      };
    });
    [].forEach.call(view.querySelectorAll("select[data-q]"), function (s) { s.onchange = function () { s.className = s.value ? "set" : ""; put(s, s.value); }; });
    [].forEach.call(view.querySelectorAll("textarea[data-q]"), function (t) { t.oninput = function () { put(t, t.value.trim()); }; });
  }

  // ---------- sending ----------
  function pack() {
    var a = S.ans[step()], out = {};
    Object.keys(a).forEach(function (n) { Object.keys(a[n]).forEach(function (no) { if (Object.keys(a[n][no]).length) (out[n] = out[n] || {})[no] = a[n][no]; }); });
    return { app: "tea-pest-study", version: 1, kind: step(), reader: M.reader, content: M.content, draft: M.draft, agreed: S.agreed, when: new Date().toISOString(), about: S.about[step()], answers: out };
  }
  function fileName() { return "tea-study-" + M.reader + "-step" + (S.closed1 ? 2 : 1) + ".txt"; }
  function makeFile() { return new File([JSON.stringify(pack())], fileName(), { type: "text/plain" }); }
  function download() {
    var u = URL.createObjectURL(makeFile()), l = document.createElement("a");
    l.href = u; l.download = fileName(); document.body.appendChild(l); l.click(); l.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 20000);
  }
  function send() {
    var left = 0, one = !S.closed1, busy = false;
    sheets.forEach(function (s) { if (!s.optional) left += s.rows.length - count(s); });
    var name = fileName();
    show(one ? "Submit step 1" : "Submit step 2", "<h1>" + (left ? left + " still open" : "All answered") + "</h1>" + (left ? "<p>You can go back and finish, or submit as it is.</p>" : "") +
      (one ? '<p class="warn">After you submit, step 2 opens and shows our answers. Step 1 cannot be changed then.</p>' : "<p>You can submit again later if you change something. The last one counts.</p>") +
      '<button type="button" class="btn" id="submit">' + (one ? "Submit step 1" : "Submit step 2") + '</button><p id="said" role="status"></p>' +
      '<details id="other"><summary>Send it another way</summary><p>This makes a file. Send it to the person who gave you this link.</p><button type="button" class="btn plain" id="share">Send a file by mail or chat</button><button type="button" class="btn plain" id="down">Save the file on this phone</button>' + (one ? "<p>Step 2 opens only after Submit has worked.</p>" : "") + "</details>",
      '<a class="btn plain" href="' + link("") + '">Back to the list</a>', 0.001);
    var say = function (t) { $("said").textContent = t; };
    var finish = function (t) {
      if (!one) S.sent2 = new Date().toISOString();
      save();
      show("Thank you", "<h1>" + t + "</h1><p>" + (one ? "Step 2 is open now. Take a break if you like." : "Thank you for your time. You can close this page.") + "</p>", '<a class="btn" href="' + link("") + '" id="on">' + (one ? "Go to step 2" : "Back to the list") + "</a>", 1);
      $("on").onclick = function (e) { e.preventDefault(); if (location.hash === link("")) route(); else location.hash = link(""); };
    };
    var down = function () {
      download();
      say("Saved as " + name + ". Now attach it to a message.");
    };
    $("submit").onclick = function () {
      if (busy) return;
      busy = true; this.disabled = true; say("Sending…");
      var d = pack(); d.op = "submit";
      call(d).then(function (r) {
        // "closed": an earlier try did arrive, only its reply got lost. Then just fetch step 2.
        if (!r.ok && r.why === "closed") return call({ op: "open" });
        return r;
      }).then(function (r) {
        if (!r.ok) throw new Error(r.why);
        if (one) use(r);
        finish("Received");
      }).catch(function () { busy = false; $("submit").disabled = false; $("other").open = true; say("It did not go through. Your answers are safe here. Please try again."); });
    };
    $("down").onclick = down;
    $("share").onclick = function () {
      var d = { files: [makeFile()], title: name };
      if (!navigator.canShare || !navigator.canShare(d)) return down();
      navigator.share(d).then(function () { say("Please check that the message was sent."); }, function (e) { if (e.name !== "AbortError") down(); });
    };
  }
  function reopen(f) {
    var r = new FileReader();
    r.onload = function () {
      var d, ok;
      try { d = JSON.parse(r.result); ok = d.app === "tea-pest-study" && d.reader === M.reader && d.content === M.content && d.answers && d.kind === step(); } catch (e) { ok = false; }
      if (!ok) { alert("This file does not fit here. It must come from your own link and from the step you are in."); return; }
      if (!confirm("Replace the answers on this phone with the ones in the file?")) return;
      S.ans[d.kind] = d.answers; S.about[d.kind] = d.about || {};
      save(); route();
    };
    r.readAsText(f);
  }

  // ---------- start ----------
  function route() {
    var p = location.hash.slice(1).split("/");
    view.onchange = null;
    if (!/^[a-z0-9]{12}$/.test(p[0])) { R = ""; return show("Expert study", '<h1>Expert study</h1><p id="sum"></p><p>Invited experts: please open your personal link exactly as you got it.</p>'), $("sum").textContent = summary; }
    if (p[0] !== R) {
      R = p[0]; M = null; S = kept(store()) || fresh();
      var old = kept(store() + ":form"), mine = R;
      if (old) use(old); else show("Expert study", "<p>Loading…</p>");
      call({ op: "open" }).then(function (r) {
        if (mine !== R) return;
        if (!r.ok) { if (r.why === "code") { M = null; show("Expert study", "<h1>This link does not work</h1><p>Please check that it is complete, or ask for a new one.</p>"); } else if (!old) offline(); return; }
        var changed = !old || old.closed1 !== r.closed1 || old.content !== r.content;
        use(r);
        if (changed) draw(location.hash.slice(1).split("/"));
      }, function () { if (!old && mine === R) offline(); });
    }
    if (M) draw(p);
  }
  function draw(p) {
    if (!S.agreed) consent();
    else if (p[1] === "s") part(+p[2], p[3] === undefined ? undefined : +p[3]);
    else if (p[1] === "about") about();
    else if (p[1] === "send") send();
    else if (p[1] === "info") show("About the study", infoHtml(), '<a class="btn plain" href="' + link("") + '">Back to the list</a>', 0.001);
    else home();
  }
  function offline() { show("No connection", "<h1>Cannot load the form</h1><p>Please check the internet and try again. Your answers are safe on this phone.</p><button type=\"button\" class=\"btn\" onclick=\"location.reload()\">Try again</button>"); }
  var summary = "";
  json("meta.json").then(function (m) {
    API = m.api; summary = m.summary;
    window.addEventListener("hashchange", route);
    route();
  }).catch(offline);
  if ("serviceWorker" in navigator && window.isSecureContext) navigator.serviceWorker.register("sw.js").catch(function () {});
})();
