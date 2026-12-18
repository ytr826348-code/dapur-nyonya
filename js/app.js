/* Dapur Nyonya: event wiring, cart drawer, modal, mobile nav and startup. Loads last. */
(function () {
  var DN = window.DN;

  function closeNav() {
    var nav = document.querySelector(".main-nav"), b = document.querySelector("[data-burger]");
    if (nav) nav.classList.remove("open");
    if (b) b.setAttribute("aria-expanded", "false");
  }
  function canAddOne(productId) {
    var p = DN.product(productId);
    var r = p ? DN.remaining(p) : null;
    var inCart = DN.cart.items().reduce(function (a, l) { return l.productId === productId ? a + l.qty : a; }, 0);
    if (r != null && inCart + 1 > r) { DN.toast("Stok " + p.name + " tinggal " + r + ".", "err"); return false; }
    return true;
  }

  document.addEventListener("click", function (e) {
    var t = e.target, el;

    if ((el = t.closest("[data-burger]"))) {
      var nav = document.querySelector(".main-nav");
      var open = nav.classList.toggle("open");
      el.setAttribute("aria-expanded", String(open));
      return;
    }
    if ((el = t.closest("[data-go]"))) {
      e.preventDefault();
      var name = el.getAttribute("data-go");
      if (el.hasAttribute("data-cart-close")) DN.closeDrawer();
      if (!document.getElementById("modal").hidden) DN.closeModal();
      closeNav();
      if (name === "produk") DN.navigate("produk", { slug: el.dataset.slug || "" });
      else if (name === "bayar" || name === "struk") DN.navigate(name, { no: el.dataset.no || "" });
      else if (name === "lacak") DN.navigate("lacak", { no: el.dataset.no || "", code: el.dataset.code || "" });
      else if (name === "akun") DN.navigate("akun", { next: el.dataset.next || "" });
      else DN.navigate(name);
      return;
    }
    if ((el = t.closest("[data-open]"))) { e.preventDefault(); DN.navigate("produk", { slug: el.dataset.open }); return; }
    if ((el = t.closest("[data-add]"))) { e.preventDefault(); DN.addQuick(el.dataset.add); return; }
    if ((el = t.closest("[data-pqty]"))) {
      var box = el.closest("[data-pview]"), out = box.querySelector("[data-pqty-out]");
      out.textContent = Math.max(1, Math.min(99, Number(out.textContent) + Number(el.dataset.pqty)));
      return;
    }
    if ((el = t.closest("[data-pview-add]"))) { e.preventDefault(); DN.addFromContainer(el.closest("[data-pview]")); return; }
    if ((el = t.closest("[data-cat]"))) {
      DN.ui.menu.cat = el.dataset.cat;
      document.querySelectorAll("[data-cat]").forEach(function (b) { b.setAttribute("aria-pressed", String(b === el)); });
      DN.updateMenuGrid();
      return;
    }
    if (t.closest("[data-reset-menu]")) {
      DN.ui.menu = { q: "", cat: "all", avail: false, sort: "rec" };
      DN.render();
      return;
    }
    if (t.closest("[data-cart-open]")) { DN.openDrawer(); return; }
    if (t.closest("[data-cart-close]")) { DN.closeDrawer(); return; }
    if ((el = t.closest("[data-line]"))) {
      var i = Number(el.dataset.line), act = el.dataset.act, line = DN.cart.items()[i];
      if (!line) return;
      if (act === "del") DN.cart.remove(i);
      else if (act === "dec") DN.cart.setQty(i, line.qty - 1);
      else if (act === "inc") { if (canAddOne(line.productId)) DN.cart.setQty(i, line.qty + 1); else return; }
      DN.refreshCart();
      return;
    }
    if (t.closest("[data-voucher-apply]")) {
      var vin = document.getElementById("voucher-in");
      DN.ui.voucher = vin ? vin.value.trim().toUpperCase() : "";
      DN.render();
      return;
    }
    if ((el = t.closest("[data-close]"))) { DN.closeModal(); return; }
    if (t.id === "modal") { DN.closeModal(); return; }
    if (t.id === "drawer-backdrop") { DN.closeDrawer(); return; }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (!document.getElementById("modal").hidden) DN.closeModal();
    else if (document.getElementById("drawer").classList.contains("open")) DN.closeDrawer();
    else closeNav();
  });

  window.addEventListener("scroll", function () {
    document.querySelector(".site-header").classList.toggle("scrolled", window.scrollY > 8);
  }, { passive: true });

  window.addEventListener("hashchange", function () {
    var name = location.hash.slice(1) || "beranda";
    if (!DN.routes[name]) name = "beranda";
    if (name !== DN.current.name) { DN.current = { name: name, params: {} }; DN.render(); }
  });

  DN.openDrawerSafe = function () { DN.openDrawer(); };
  setInterval(function () { DN.updateChrome(); }, 60000);

  var start = location.hash.slice(1) || "beranda";
  DN.current = { name: DN.routes[start] ? start : "beranda", params: {} };
  DN.render();
})();

/* Hero photos drift slightly toward the mouse on devices with a hover cursor. */
(function () {
  if (!window.matchMedia || !matchMedia("(hover: hover)").matches || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.addEventListener("mousemove", function (e) {
    var c = document.querySelector("[data-collage]");
    if (!c) return;
    var x = e.clientX / window.innerWidth - 0.5, y = e.clientY / window.innerHeight - 0.5;
    c.querySelectorAll(".fl").forEach(function (f) {
      var k = Number(f.getAttribute("data-px")) || 10;
      f.style.translate = (x * k * 2).toFixed(1) + "px " + (y * k * 2).toFixed(1) + "px";
    });
  });
})();
