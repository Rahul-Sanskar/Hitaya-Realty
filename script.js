/* ==========================================================================
   Hitaya Realty — Hero Industrial Park – 3
   Interactive behaviors & email enquiry delivery
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  // ── Footer Year ──
  document.querySelectorAll("[data-year]").forEach((el) => {
    el.textContent = String(new Date().getFullYear());
  });

  // ── Toast Helper ──
  const toastEl = document.getElementById("toast");
  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("is-visible"), 3600);
  }

  // ── Mobile Navigation Drawer ──
  const menuBtn = document.getElementById("mobile-menu-btn");
  const mobileNav = document.getElementById("mobile-nav");
  if (menuBtn && mobileNav) {
    menuBtn.addEventListener("click", () => {
      const expanded = menuBtn.getAttribute("aria-expanded") === "true";
      menuBtn.setAttribute("aria-expanded", String(!expanded));
      mobileNav.classList.toggle("is-open", !expanded);
    });
    mobileNav.querySelectorAll("a, button").forEach((link) => {
      link.addEventListener("click", () => {
        menuBtn.setAttribute("aria-expanded", "false");
        mobileNav.classList.remove("is-open");
      });
    });
  }

  // ── Smooth Scroll Offset for Anchor Links ──
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener("click", (e) => {
      const id = anchor.getAttribute("href");
      if (!id || id === "#") return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      const offset = 104;
      const top = target.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top, behavior: "smooth" });
    });
  });

  // ── Hero Background Auto-Slider ──
  const heroSlides = Array.from(document.querySelectorAll(".hero__slide"));
  const heroDots = Array.from(document.querySelectorAll(".hero__dot"));
  if (heroSlides.length > 1) {
    let heroIdx = 0;
    const setHeroSlide = (next) => {
      heroIdx = (next + heroSlides.length) % heroSlides.length;
      heroSlides.forEach((s, i) => s.classList.toggle("is-active", i === heroIdx));
      heroDots.forEach((d, i) => d.classList.toggle("is-active", i === heroIdx));
    };
    heroDots.forEach((dot, i) => dot.addEventListener("click", () => setHeroSlide(i)));
    setInterval(() => setHeroSlide(heroIdx + 1), 4500);
  }

  // ── About Us Fade Slideshow ──
  const aboutSlides = Array.from(document.querySelectorAll(".about-slider__item"));
  if (aboutSlides.length > 1) {
    let aboutIdx = 0;
    let aboutPaused = false;
    const aboutSliderEl = document.querySelector(".about-slider");
    if (aboutSliderEl) {
      aboutSliderEl.addEventListener("mouseenter", () => (aboutPaused = true));
      aboutSliderEl.addEventListener("mouseleave", () => (aboutPaused = false));
    }
    setInterval(() => {
      if (aboutPaused) return;
      aboutIdx = (aboutIdx + 1) % aboutSlides.length;
      aboutSlides.forEach((s, i) => s.classList.toggle("is-active", i === aboutIdx));
    }, 3000);
  }

  // ── Lightbox Modal ──
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxCap = document.getElementById("lightbox-caption");
  const lightboxClose = document.getElementById("lightbox-close");

  function openLightbox(src, alt) {
    if (!lightbox || !lightboxImg) return;
    lightboxImg.src = src;
    lightboxImg.alt = alt || "Hero Industrial Park – 3";
    if (lightboxCap) lightboxCap.textContent = alt || "";
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
    if (lightboxImg) lightboxImg.src = "";
    document.body.style.overflow = "";
  }

  if (lightboxClose) lightboxClose.addEventListener("click", closeLightbox);
  if (lightbox) {
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) closeLightbox();
    });
  }

  document.addEventListener("click", (e) => {
    const trigger = e.target.closest("[data-lightbox-src]");
    if (!trigger) return;
    e.preventDefault();
    openLightbox(
      trigger.getAttribute("data-lightbox-src"),
      trigger.getAttribute("data-lightbox-caption") || ""
    );
  });

  // ── Gallery Filter + Responsive 2-up Carousel ──
  const galleryTrack = document.getElementById("gallery-track");
  const galleryDotsWrap = document.getElementById("gallery-dots");
  const galleryPrev = document.getElementById("gallery-prev");
  const galleryNext = document.getElementById("gallery-next");
  const galleryTabs = Array.from(document.querySelectorAll("[data-gallery-filter]"));

  const galleryItems = [
    { src: "assets/landscape-hitaya.jpeg", title: "3D Aerial Master Plan — Way to Roorkee", cat: "master" },
    { src: "assets/hitaya-gate.jpeg", title: "Hero Industrial Park Phase 3 — Main Entrance Gate", cat: "master" },
    { src: "assets/site-work-01.jpg", title: "Site Development & Pillar Curing", cat: "progress" },
    { src: "assets/site-work-03.jpg", title: "Earthmoving & Ground Preparation", cat: "progress" },
    { src: "assets/site-work-05.jpg", title: "Active On-Site Structural Construction", cat: "progress" },
    { src: "assets/site-work-07.jpg", title: "Land Levelling & Plot Demarcation", cat: "progress" },
    { src: "assets/site-work-10.jpg", title: "Infrastructure & Internal Road Preparation", cat: "progress" },
    { src: "assets/site-work-11.jpg", title: "On-Site Team & Visitor Walkthrough", cat: "progress" },
    { src: "assets/site-work-12.jpg", title: "Boundary Wall & Plot Trenching", cat: "progress" },
    { src: "assets/site-work-14.jpg", title: "Ongoing Civil Works at Site", cat: "progress" },
    { src: "assets/site-work-15.jpg", title: "Construction Aggregates & Site Materials", cat: "progress" },
    { src: "assets/site-work-16.jpg", title: "Site Office & Material Staging", cat: "progress" },
  ];

  if (galleryTrack && galleryDotsWrap) {
    let activeFilter = "all";
    let currentSlide = 0;
    let filtered = galleryItems.slice();
    let autoTimer = null;

    const perView = () => (window.innerWidth >= 768 ? 2 : 1);

    const updateCarousel = () => {
      const pv = perView();
      const maxIndex = Math.max(0, filtered.length - pv);
      if (currentSlide > maxIndex) currentSlide = 0;
      const pct = (100 / pv) * currentSlide;
      galleryTrack.style.transform = `translateX(-${pct}%)`;
      const dots = Array.from(galleryDotsWrap.children);
      dots.forEach((d, i) => d.classList.toggle("is-active", i === currentSlide));
    };

    const renderGallery = () => {
      filtered =
        activeFilter === "all"
          ? galleryItems.slice()
          : galleryItems.filter((item) => item.cat === activeFilter);
      currentSlide = 0;
      galleryTrack.innerHTML = filtered
        .map(
          (item, i) => `
          <div class="gallery-slide">
            <div class="gallery-slide__card" data-lightbox-src="${item.src}" data-lightbox-caption="${item.title}">
              <img src="${item.src}" alt="${item.title}" loading="lazy">
              <div class="gallery-slide__caption">
                <span>${String(i + 1).padStart(2, "0")} · ${item.title}</span>
                <span aria-hidden="true">↗</span>
              </div>
            </div>
          </div>`
        )
        .join("");

      const pv = perView();
      const dotCount = Math.max(1, filtered.length - pv + 1);
      galleryDotsWrap.innerHTML = Array.from({ length: dotCount })
        .map(
          (_, i) =>
            `<button type="button" class="gallery-dot ${i === 0 ? "is-active" : ""}" aria-label="Slide ${i + 1}"></button>`
        )
        .join("");

      Array.from(galleryDotsWrap.children).forEach((dot, i) => {
        dot.addEventListener("click", () => {
          currentSlide = i;
          updateCarousel();
        });
      });

      updateCarousel();
    };

    const step = (dir) => {
      const pv = perView();
      const maxIndex = Math.max(0, filtered.length - pv);
      if (maxIndex === 0) return;
      currentSlide = currentSlide + dir;
      if (currentSlide > maxIndex) currentSlide = 0;
      if (currentSlide < 0) currentSlide = maxIndex;
      updateCarousel();
    };

    if (galleryPrev) galleryPrev.addEventListener("click", () => step(-1));
    if (galleryNext) galleryNext.addEventListener("click", () => step(1));

    galleryTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        activeFilter = tab.getAttribute("data-gallery-filter") || "all";
        galleryTabs.forEach((t) => t.classList.toggle("is-active", t === tab));
        renderGallery();
      });
    });

    const startAuto = () => {
      clearInterval(autoTimer);
      autoTimer = setInterval(() => step(1), 4000);
    };
    const carouselEl = document.querySelector(".gallery-carousel");
    if (carouselEl) {
      carouselEl.addEventListener("mouseenter", () => clearInterval(autoTimer));
      carouselEl.addEventListener("mouseleave", startAuto);
    }

    window.addEventListener("resize", renderGallery);
    renderGallery();
    startAuto();
  }

  // ── Download All Site Images ──
  const allSitePhotos = Array.from({ length: 16 }, (_, i) => {
    const num = String(i + 1).padStart(2, "0");
    return `assets/site-work-${num}.jpg`;
  });
  document.querySelectorAll("[data-download-all-images]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      showToast("Downloading 16 site progress photographs...");
      allSitePhotos.forEach((src, i) => {
        setTimeout(() => {
          const a = document.createElement("a");
          a.href = src;
          a.download = src.split("/").pop();
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        }, i * 280);
      });
    });
  });

  // ── FAQ Accordion + Load More Toggle ──
  const faqCards = Array.from(document.querySelectorAll(".faq-card"));
  faqCards.forEach((card) => {
    const trigger = card.querySelector(".faq-trigger");
    if (!trigger) return;
    trigger.addEventListener("click", () => {
      const wasOpen = card.classList.contains("is-open");
      faqCards.forEach((c) => {
        c.classList.remove("is-open");
        const t = c.querySelector(".faq-trigger");
        if (t) t.setAttribute("aria-expanded", "false");
      });
      if (!wasOpen) {
        card.classList.add("is-open");
        trigger.setAttribute("aria-expanded", "true");
      }
    });
  });

  const faqMoreBtn = document.getElementById("faq-load-more");
  if (faqMoreBtn) {
    let expanded = false;
    faqMoreBtn.addEventListener("click", () => {
      expanded = !expanded;
      faqCards.forEach((card, i) => {
        if (i >= 5) card.classList.toggle("is-hidden", !expanded);
      });
      const label = faqMoreBtn.querySelector(".btn-label");
      if (label) label.textContent = expanded ? "Show Less FAQs" : "Show More FAQs";
    });
  }

  // ── Ease of Access Interactive Map Switcher ──
  const accessCards = Array.from(document.querySelectorAll(".access-card"));
  const accessIframe = document.getElementById("access-map-iframe");
  const accessImgWrap = document.getElementById("access-map-img-wrap");
  const accessMapBtn = document.getElementById("access-map-btn");
  if (accessCards.length && accessIframe) {
    accessCards.forEach((card) => {
      card.addEventListener("click", () => {
        accessCards.forEach((c) => c.classList.remove("is-active"));
        card.classList.add("is-active");
        const mode = card.getAttribute("data-map-mode");
        const url = card.getAttribute("data-map-src");
        const link = card.getAttribute("data-map-link");
        const name = card.getAttribute("data-map-name") || "Location Map";
        if (accessMapBtn && link) {
          accessMapBtn.href = link;
        }
        if (mode === "image" && accessImgWrap) {
          accessImgWrap.classList.remove("is-hidden");
          accessIframe.classList.add("is-hidden");
        } else if (url) {
          if (accessImgWrap) accessImgWrap.classList.add("is-hidden");
          accessIframe.classList.remove("is-hidden");
          accessIframe.src = url;
          accessIframe.title = `Map showing ${name}`;
        }
      });
    });
  }

  // ── Download Brochure Modal (DO) ──
  const brochureModal = document.getElementById("brochure-modal");
  const brochureForm = document.getElementById("brochure-modal-form");
  const brochureCancel = document.getElementById("brochure-cancel");
  const brochureFile = "assets/hero-industrial-park-3-brochure.pdf";

  function openBrochureModal() {
    if (!brochureModal) return;
    brochureModal.classList.add("is-open");
    brochureModal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeBrochureModal() {
    if (!brochureModal) return;
    brochureModal.classList.remove("is-open");
    brochureModal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  document.querySelectorAll("[data-open-brochure-modal]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      openBrochureModal();
    });
  });

  if (brochureCancel) brochureCancel.addEventListener("click", closeBrochureModal);
  if (brochureModal) {
    brochureModal.addEventListener("click", (e) => {
      if (e.target === brochureModal) closeBrochureModal();
    });
  }

  if (brochureForm) {
    brochureForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const fn = brochureForm.querySelector('[name="firstName"]');
      const ph = brochureForm.querySelector('[name="phone"]');
      const em = brochureForm.querySelector('[name="email"]');
      let ok = true;

      if (!fn || fn.value.trim().length < 2) {
        ok = false;
        fn?.classList.add("is-error");
      } else {
        fn.classList.remove("is-error");
      }

      if (!ph || !/^[+0-9()\-\s]{8,20}$/.test(ph.value.trim())) {
        ok = false;
        ph?.classList.add("is-error");
      } else {
        ph.classList.remove("is-error");
      }

      if (em && em.value.trim() !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em.value.trim())) {
        ok = false;
        em.classList.add("is-error");
      } else {
        em?.classList.remove("is-error");
      }

      if (!ok) {
        showToast("Please enter your name and a valid phone number.");
        return;
      }

      // Trigger download immediately
      const a = document.createElement("a");
      a.href = brochureFile;
      a.download = "Hero-Industrial-Park-3-Brochure-Hitaya-Realty.pdf";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      // Deliver brochure lead to sales@hitayarealty.com
      sendLeadToEmail({
        name: `${fn.value.trim()} ${brochureForm.querySelector('[name="lastName"]')?.value.trim() || ""}`.trim(),
        phone: ph.value.trim(),
        email: em ? em.value.trim() : "",
        interest: "Brochure Download Request",
        message: "Downloaded Hero Industrial Park – 3 Brochure from Hitaya Realty website.",
      }).catch(() => {});

      brochureForm.reset();
      closeBrochureModal();
      showToast("Brochure download started! Our Hitaya Realty team is here to assist.");
    });
  }

  // ── Hostinger PHP Mail Delivery Helper (contact.php -> sales@hitayarealty.com) ──
  async function fetchWithTimeout(url, options, timeoutMs = 12000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  async function sendLeadToEmail(payload) {
    const isHttp = window.location.protocol === "http:" || window.location.protocol === "https:";
    if (!isHttp) {
      return { ok: false, reason: "local_file" };
    }

    try {
      const fd = new FormData();
      fd.append("name", payload.name);
      fd.append("phone", payload.phone);
      fd.append("email", payload.email || "");
      fd.append("interest", payload.interest || "Industrial plot");
      fd.append("message", payload.message || "");
      fd.append("website", "");

      const res = await fetchWithTimeout(
        "contact.php",
        {
          method: "POST",
          headers: { Accept: "application/json" },
          body: fd,
        },
        12000
      );
      const ct = res.headers.get("content-type") || "";
      if (ct.includes("application/json")) {
        const data = await res.json();
        return { ok: Boolean(res.ok && data.ok), reason: data.message || "" };
      }
      return { ok: false, reason: "PHP server did not return a valid response." };
    } catch (_) {
      return { ok: false, reason: "Could not reach contact.php on the server." };
    }
  }

  // ── Enquiry Forms Client Validation & PHP Delivery to sales@hitayarealty.com ──
  document.querySelectorAll("form.js-enquiry-form").forEach((form) => {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();

      const firstName = form.querySelector('[name="firstName"]');
      const phone = form.querySelector('[name="phone"]');
      const email = form.querySelector('[name="email"]');
      const combinedName = form.querySelector('[name="name"]');
      const lastName = form.querySelector('[name="lastName"]');
      const interest = form.querySelector('[name="interest"]');
      const message = form.querySelector('[name="message"]');
      const statusBox = form.querySelector(".form-status") || document.getElementById("form-status");
      const submitBtn = form.querySelector('button[type="submit"]');
      const submitLabel = submitBtn?.querySelector(".btn-label");

      let valid = true;
      if (firstName) {
        const ok = firstName.value.trim().length >= 2;
        firstName.classList.toggle("is-error", !ok);
        if (!ok) valid = false;
      }
      if (phone) {
        const ok = /^[+0-9()\-\s]{8,20}$/.test(phone.value.trim());
        phone.classList.toggle("is-error", !ok);
        if (!ok) valid = false;
      }
      if (email && email.value.trim() !== "") {
        const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
        email.classList.toggle("is-error", !ok);
        if (!ok) valid = false;
      }

      if (!valid) {
        showToast("Please fill in your name and a valid phone number.");
        return;
      }

      const fullName = `${firstName ? firstName.value.trim() : ""} ${lastName ? lastName.value.trim() : ""}`.trim();
      if (combinedName) combinedName.value = fullName;

      const payload = {
        name: fullName,
        phone: phone ? phone.value.trim() : "",
        email: email ? email.value.trim() : "",
        interest: interest ? interest.value : "Industrial plot",
        message: message ? message.value.trim() : "",
      };

      if (submitBtn) submitBtn.disabled = true;
      if (submitLabel) submitLabel.textContent = "Submitting...";
      if (statusBox) {
        statusBox.textContent = "Sending your enquiry...";
        statusBox.className = "form-status";
      }

      const result = await sendLeadToEmail(payload);

      if (submitBtn) submitBtn.disabled = false;
      if (submitLabel) submitLabel.textContent = "Submit Enquiry ↗";

      if (result.ok) {
        const msg = "Thank you — your enquiry has been sent to sales@hitayarealty.com. Our team will contact you shortly.";
        if (statusBox) {
          statusBox.textContent = msg;
          statusBox.className = "form-status form-status--success";
        }
        showToast(msg);
        form.reset();
      } else if (result.reason === "local_file") {
        const msg = "Preview mode (file://): PHP cannot run directly from a local folder. Upload these files to Hostinger public_html/ and enquiries will send directly to sales@hitayarealty.com.";
        if (statusBox) {
          statusBox.textContent = msg;
          statusBox.className = "form-status form-status--error";
        }
        showToast("Upload to Hostinger to test live PHP email delivery.");
      } else {
        const msg = result.reason || "Could not submit your enquiry right now. Please call +91 99999 35454 or email sales@hitayarealty.com.";
        if (statusBox) {
          statusBox.textContent = msg;
          statusBox.className = "form-status form-status--error";
        }
        showToast(msg);
      }
    });
  });

  const params = new URLSearchParams(window.location.search);
  const statusEl = document.getElementById("form-status");
  if (params.has("sent")) {
    const msg = "Thank you — your enquiry has been submitted. Our Hitaya Realty team will contact you shortly.";
    if (statusEl) {
      statusEl.textContent = msg;
      statusEl.className = "form-status form-status--success";
    }
    showToast(msg);
    history.replaceState({}, "", window.location.pathname + window.location.hash);
  } else if (params.has("error")) {
    const msg = "Could not submit your enquiry. Please call +91 99999 35454 or email sales@hitayarealty.com.";
    if (statusEl) {
      statusEl.textContent = msg;
      statusEl.className = "form-status form-status--error";
    }
    showToast(msg);
    history.replaceState({}, "", window.location.pathname + window.location.hash);
  }

  // ── Keyboard Escape closes modals ──
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeLightbox();
      closeBrochureModal();
    }
  });

  // ── AOS-like Scroll Reveal ──
  const revealEls = Array.from(document.querySelectorAll("[data-reveal]"));
  if ("IntersectionObserver" in window && revealEls.length) {
    document.documentElement.classList.add("js-reveal");
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const delay = entry.target.getAttribute("data-reveal-delay") || "0";
            entry.target.style.transitionDelay = `${delay}ms`;
            entry.target.classList.add("is-revealed");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -20px 0px" }
    );
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("is-revealed"));
  }
});
