(() => {
  "use strict";

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const supportsPin = window.matchMedia("(min-width: 900px)").matches && !prefersReducedMotion;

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

  /* ---------------- Cursor glow ---------------- */
  if (!prefersReducedMotion && window.matchMedia("(hover: hover)").matches) {
    const cursor = document.querySelector(".cursor-glow");
    let cx = window.innerWidth / 2, cy = window.innerHeight / 2;
    let tx = cx, ty = cy;

    window.addEventListener("mousemove", (e) => {
      tx = e.clientX; ty = e.clientY;
      cursor.classList.add("is-visible");
    }, { passive: true });

    document.querySelectorAll("a, button, .frame").forEach((el) => {
      el.addEventListener("mouseenter", () => cursor.classList.add("is-active"));
      el.addEventListener("mouseleave", () => cursor.classList.remove("is-active"));
    });

    const raf = () => {
      cx += (tx - cx) * 0.16;
      cy += (ty - cy) * 0.16;
      cursor.style.transform = `translate(${cx}px, ${cy}px) translate(-50%, -50%)`;
      requestAnimationFrame(raf);
    };
    requestAnimationFrame(raf);
  }

  /* ---------------- Scroll reveal ---------------- */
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

  /* ---------------- Scroll-driven gallery ---------------- */
  const gallerySection = document.getElementById("gallery");
  const artworks = Array.from(document.querySelectorAll(".artwork"));
  const total = artworks.length;

  const idxCurrentEl = document.getElementById("idxCurrent");
  const idxTotalEl = document.getElementById("idxTotal");
  const artTitleEl = document.getElementById("artTitle");
  const artMetaEl = document.getElementById("artMeta");
  const artDescEl = document.getElementById("artDesc");
  const progressBar = document.getElementById("galleryProgressBar");
  const dotsWrap = document.getElementById("galleryDots");

  idxTotalEl.textContent = String(total).padStart(2, "0");

  const artworkData = artworks.map((art) => ({
    title: art.querySelector(".artwork-title").textContent,
    meta: art.querySelector(".artwork-meta").textContent,
    desc: art.querySelector(".artwork-desc").textContent,
  }));

  dotsWrap.innerHTML = artworkData
    .map((_, i) => `<button type="button" data-goto="${i}" aria-label="Go to artwork ${i + 1}"${i === 0 ? ' class="active"' : ""}></button>`)
    .join("");
  const dotEls = Array.from(dotsWrap.querySelectorAll("button"));

  let activeIndex = 0;
  function setActive(index) {
    if (index === activeIndex && artworks[index].classList.contains("active")) return;
    activeIndex = index;

    artworks.forEach((art, i) => {
      const isActive = i === index;
      art.classList.toggle("active", isActive);
      art.querySelector(".artwork-surface").setAttribute("aria-hidden", String(!isActive));
    });

    dotEls.forEach((dot, i) => dot.classList.toggle("active", i === index));

    idxCurrentEl.textContent = String(index + 1).padStart(2, "0");
    artTitleEl.textContent = artworkData[index].title;
    artMetaEl.textContent = artworkData[index].meta;
    artDescEl.textContent = artworkData[index].desc;
  }

  dotEls.forEach((dot) => {
    dot.addEventListener("click", () => {
      const i = Number(dot.dataset.goto);
      if (window.__gsapGalleryST) {
        const st = window.__gsapGalleryST;
        const target = st.start + (st.end - st.start) * (i / (total - 1));
        window.scrollTo({ top: target, behavior: prefersReducedMotion ? "auto" : "smooth" });
      } else {
        artworks[i].scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth", block: "center" });
      }
    });
  });

  if (!prefersReducedMotion && window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);

    // matchMedia handles the desktop/mobile boundary live: it tears the pin
    // (and any inline styles GSAP applied) back down if the viewport is
    // resized below 900px, instead of leaving a stale fixed-position pin.
    ScrollTrigger.matchMedia({
      "(min-width: 900px)": function () {
        gallerySection.dataset.mode = "pinned";

        const st = ScrollTrigger.create({
          trigger: ".gallery-pin",
          start: "top top",
          end: () => "+=" + window.innerHeight * (total - 1) * 0.9,
          pin: ".gallery-pin",
          scrub: 1,
          onUpdate(self) {
            const idx = Math.min(total - 1, Math.floor(self.progress * total));
            setActive(idx);
            progressBar.style.width = self.progress * 100 + "%";
          },
        });
        window.__gsapGalleryST = st;

        return () => {
          window.__gsapGalleryST = null;
          gallerySection.dataset.mode = "stacked";
          setActive(0);
          progressBar.style.width = "0%";
        };
      },
    });
  }

  /* ---------------- Newsletter (static demo) ---------------- */
  const form = document.getElementById("newsletterForm");
  const note = document.getElementById("newsletterNote");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    note.textContent = "Thank you — you're on the list.";
    form.reset();
  });
})();
