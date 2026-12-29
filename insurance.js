/* Investsure insurance line — shared behaviour. No tracking, nothing leaves the page.
   All visible strings come from window.I18N (i18n/en.js, ru.js, uk.js), loaded before this file. */

/* ---- mobile menu ---- */
(function(){
  var btn = document.getElementById("menuBtn"), nav = document.getElementById("mainNav");
  if(!btn || !nav) return;
  function close(){ nav.classList.remove("is-open"); btn.setAttribute("aria-expanded", "false"); }
  btn.addEventListener("click", function(){
    var open = nav.classList.toggle("is-open");
    btn.setAttribute("aria-expanded", open ? "true" : "false");
  });
  nav.addEventListener("click", function(e){ if(e.target.closest && e.target.closest("a")) close(); });
  document.addEventListener("keydown", function(e){ if(e.key === "Escape") close(); });
  window.addEventListener("resize", function(){ if(window.innerWidth >= 900) close(); });
})();

/* ---- which plan fits: three radio questions, nothing leaves the page ---- */
(function(){
  var form = document.getElementById("fitForm"), out = document.getElementById("fitResult");
  var q2 = document.getElementById("q2"), q3 = document.getElementById("q3");
  if(!form || !out || !q2 || !q3) return;
  var T = window.I18N && window.I18N.helper;
  if(!T){ console.error("insurance.js: window.I18N.helper is missing; include i18n/<lang>.js before insurance.js"); return; }

  /* which group and cards each answer points at; titles and texts live in I18N.helper.results */
  /* compare: deep link to the price comparison tab (quotes/index.html#visitors / #travel); label key in I18N.helper */
  var MAP = {
    "visitors-yes": { group:"visitors", cards:["gms-visitors","dest-visitors"], compare:"quotes/index.html#visitors", compareLabel:"compareVisitors" },
    "visitors-no":  { group:"visitors", cards:["gms-visitors","dest-visitors"], compare:"quotes/index.html#visitors", compareLabel:"compareVisitors" },
    "travel-one":   { group:"travel-outside", cards:["gms-travelstar","dest-leisure"], compare:"quotes/index.html#travel", compareLabel:"compareTravel" },
    "travel-many":  { group:"travel-outside", cards:["gms-travelstar","dest-leisure"], compare:"quotes/index.html#travel", compareLabel:"compareTravel" },
    "student":      { group:"students-expats", cards:["dest-student"] },
    "expat":        { group:"students-expats", cards:["dest-expat"] }
  };

  function val(name){
    var el = form.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : "";
  }
  function clearMatch(){
    Array.prototype.forEach.call(document.querySelectorAll(".card.is-match"), function(c){ c.classList.remove("is-match"); });
  }
  function escapeHtml(s){
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function update(){
    var who = val("who");
    q2.hidden = who !== "visitors";
    q3.hidden = who !== "travel";
    clearMatch();
    var key = "";
    if(who === "visitors"){ var sv = val("supervisa"); key = sv ? "visitors-" + sv : ""; }
    else if(who === "travel"){ var fr = val("freq"); key = fr ? "travel-" + fr : ""; }
    else if(who){ key = who; }
    var r = MAP[key], t = T.results[key];
    if(!r || !t){ out.hidden = true; out.innerHTML = ""; return; }
    var items = [];
    r.cards.forEach(function(id){
      var card = document.getElementById(id);
      if(!card) return;
      card.classList.add("is-match");
      var tag = card.querySelector(".tag"), h = card.querySelector("h3");
      items.push('<li><a href="#' + id + '">' + escapeHtml(tag ? tag.textContent : "") + " · " + escapeHtml(h ? h.textContent : id) + "</a></li>");
    });
    var compareLink = r.compare && T[r.compareLabel]
      ? ' <a class="btn btn--line" href="' + r.compare + '">' + escapeHtml(T[r.compareLabel]) + "</a>" : "";
    out.innerHTML = "<b>" + escapeHtml(t.title) + "</b><p>" + escapeHtml(t.text) + "</p><ul>" + items.join("") + "</ul>" +
      '<a class="btn" href="#' + r.group + '">' + escapeHtml(items.length > 1 ? T.showThese : T.showThis) + "</a>" + compareLink;
    out.hidden = false;
  }
  form.addEventListener("change", update);
  form.addEventListener("submit", function(e){ e.preventDefault(); update(); });
  update();
})();
