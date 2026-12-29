/* Investsure insurance line — shared behaviour. No tracking, nothing leaves the page. */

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

  var MAP = {
    "visitors-yes": { group:"visitors", cards:["gms-visitors","dest-visitors"], title:"Super Visa",
      text:"The application needs medical coverage of at least $100,000, valid for one year from the day they arrive, from a Canadian insurer or a foreign insurer approved by the Minister. Both plans below are sold by Canadian insurers." },
    "visitors-no": { group:"visitors", cards:["gms-visitors","dest-visitors"], title:"Visitor to Canada",
      text:"Both plans are for a visitor who is not covered by a provincial health plan. Buy before they arrive; the insurer's site quotes the price for the dates of the visit before you pay." },
    "travel-one": { group:"travel-outside", cards:["gms-travelstar","dest-leisure"], title:"One trip",
      text:"A single-trip plan covers the dates of one trip. Buy it before you leave Canada, because once you are abroad it is too late." },
    "travel-many": { group:"travel-outside", cards:["gms-travelstar","dest-leisure"], title:"Several trips a year",
      text:"An annual multi-trip plan covers every trip up to a set number of days each time. For two or three trips a year it usually costs less than buying coverage each time." },
    "student": { group:"students-expats", cards:["dest-student"], title:"International student",
      text:"A student plan covers medical costs while a provincial health plan does not apply to you. Check on the insurer's site whether your school and your permit qualify." },
    "expat": { group:"students-expats", cards:["dest-expat"], title:"Living abroad",
      text:"An expat plan is for someone living outside their home country for a longer period, not for a holiday. The insurer's site shows who is eligible before you pay." },
    "health": { group:"health", cards:["gms-health"], title:"Health costs at home",
      text:"Individual health plans add coverage for costs the provincial plan leaves out, such as dental and prescription drugs. This is not travel insurance." }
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
    var r = MAP[key];
    if(!r){ out.hidden = true; out.innerHTML = ""; return; }
    var items = [];
    r.cards.forEach(function(id){
      var card = document.getElementById(id);
      if(!card) return;
      card.classList.add("is-match");
      var tag = card.querySelector(".tag"), h = card.querySelector("h3");
      items.push('<li><a href="#' + id + '">' + escapeHtml(tag ? tag.textContent : "") + " · " + escapeHtml(h ? h.textContent : id) + "</a></li>");
    });
    out.innerHTML = "<b>" + escapeHtml(r.title) + "</b><p>" + escapeHtml(r.text) + "</p><ul>" + items.join("") + "</ul>" +
      '<a class="btn" href="#' + r.group + '">Show ' + (items.length > 1 ? "these plans" : "this plan") + "</a>";
    out.hidden = false;
  }
  form.addEventListener("change", update);
  form.addEventListener("submit", function(e){ e.preventDefault(); update(); });
  update();
})();
