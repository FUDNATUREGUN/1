(() => {
  "use strict";

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- Header scroll state ---------------- */
  const header = document.getElementById("siteHeader");
  const onScrollHeader = () => {
    header.classList.toggle("is-scrolled", window.scrollY > 12);
  };
  onScrollHeader();
  window.addEventListener("scroll", onScrollHeader, { passive: true });

  /* ---------------- Mobile nav ---------------- */
  const navToggle = document.getElementById("navToggle");
  const mobileNav = document.getElementById("mobileNav");
  navToggle.addEventListener("click", () => {
    const isOpen = mobileNav.classList.toggle("is-open");
    navToggle.setAttribute("aria-expanded", String(isOpen));
    navToggle.setAttribute("aria-label", isOpen ? "Close menu" : "Open menu");
  });
  mobileNav.querySelectorAll("a").forEach((a) =>
    a.addEventListener("click", () => {
      mobileNav.classList.remove("is-open");
      navToggle.setAttribute("aria-expanded", "false");
    })
  );

  /* ---------------- Cursor mark (hard-edged, not a soft glow) ---------------- */
  if (!prefersReducedMotion && window.matchMedia("(hover: hover)").matches) {
    const cursor = document.querySelector(".cursor-mark");
    let cx = window.innerWidth / 2, cy = window.innerHeight / 2;
    let tx = cx, ty = cy;

    window.addEventListener("mousemove", (e) => {
      tx = e.clientX; ty = e.clientY;
      cursor.classList.add("is-visible");
    }, { passive: true });

    document.querySelectorAll("a, button, .plate").forEach((el) => {
      el.addEventListener("mouseenter", () => cursor.classList.add("is-active"));
      el.addEventListener("mouseleave", () => cursor.classList.remove("is-active"));
    });

    const raf = () => {
      cx += (tx - cx) * 0.2;
      cy += (ty - cy) * 0.2;
      cursor.style.transform = `translate(${cx}px, ${cy}px) translate(-50%, -50%) rotate(45deg)`;
      requestAnimationFrame(raf);
    };
    requestAnimationFrame(raf);
  }

  /* ---------------- Scroll reveal (shutter) ---------------- */
  const revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !prefersReducedMotion) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15, rootMargin: "0px 0px -8% 0px" }
    );
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("is-visible"));
  }

  /* ---------------- The Corridor: scroll-driven gallery ---------------- */
  const corridorSection = document.getElementById("corridor");
  const artworks = Array.from(document.querySelectorAll(".artwork"));
  const total = artworks.length;

  const idxCurrentEl = document.getElementById("idxCurrent");
  const idxTotalEl = document.getElementById("idxTotal");
  const artTitleEl = document.getElementById("artTitle");
  const artMetaEl = document.getElementById("artMeta");
  const artDescEl = document.getElementById("artDesc");
  const railWrap = document.getElementById("corridorRail");

  idxTotalEl.textContent = String(total).padStart(2, "0");

  const artworkData = artworks.map((art) => ({
    title: art.querySelector(".artwork-title").textContent,
    meta: art.querySelector(".artwork-meta").textContent,
    desc: art.querySelector(".artwork-desc").textContent,
  }));

  railWrap.innerHTML = artworkData
    .map((_, i) => `<button type="button" class="tick${i === 0 ? " current" : ""}" data-goto="${i}" aria-label="Go to room ${i + 1}"></button>`)
    .join("");
  const tickEls = Array.from(railWrap.querySelectorAll(".tick"));

  let activeIndex = 0;
  function setActive(index) {
    if (index === activeIndex && artworks[index].classList.contains("active")) return;
    activeIndex = index;

    artworks.forEach((art, i) => {
      const isActive = i === index;
      art.classList.toggle("active", isActive);
      art.querySelector(".artwork-surface").setAttribute("aria-hidden", String(!isActive));
    });

    tickEls.forEach((tick, i) => {
      tick.classList.toggle("done", i < index);
      tick.classList.toggle("current", i === index);
    });

    idxCurrentEl.textContent = String(index + 1).padStart(2, "0");
    artTitleEl.textContent = artworkData[index].title;
    artMetaEl.textContent = artworkData[index].meta;
    artDescEl.textContent = artworkData[index].desc;
  }

  tickEls.forEach((tick) => {
    tick.addEventListener("click", () => {
      const i = Number(tick.dataset.goto);
      if (window.__gsapCorridorST) {
        const st = window.__gsapCorridorST;
        const target = st.start + (st.end - st.start) * (i / (total - 1));
        window.scrollTo({ top: target, behavior: prefersReducedMotion ? "auto" : "smooth" });
      } else {
        artworks[i].scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth", block: "center" });
      }
    });
  });

  if (!prefersReducedMotion && window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);

    // matchMedia tears the pin (and any inline styles GSAP applied) back
    // down if the viewport crosses 900px, instead of leaving a stale
    // fixed-position pin behind on resize.
    ScrollTrigger.matchMedia({
      "(min-width: 900px)": function () {
        corridorSection.dataset.mode = "pinned";

        const st = ScrollTrigger.create({
          trigger: ".corridor-pin",
          start: "top top",
          end: () => "+=" + window.innerHeight * (total - 1) * 0.9,
          pin: ".corridor-pin",
          scrub: 1,
          onUpdate(self) {
            const idx = Math.min(total - 1, Math.floor(self.progress * total));
            setActive(idx);
          },
        });
        window.__gsapCorridorST = st;

        return () => {
          window.__gsapCorridorST = null;
          corridorSection.dataset.mode = "stacked";
          setActive(0);
        };
      },
    });
  }

  /* ---------------- Newsletter (static demo) ---------------- */
  const form = document.getElementById("newsletterForm");
  const note = document.getElementById("newsletterNote");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    note.textContent = "Logged — you're on the list.";
    form.reset();
  });
})();
