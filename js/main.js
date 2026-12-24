/* ==========================================================================
   Berkay Bilgin — Portfolio Interactive Behavior
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_THEME = "portfolio-theme";

  const root = document.documentElement;
  const langToggleBtn = document.getElementById("lang-toggle");
  const themeToggleBtn = document.getElementById("theme-toggle");
  const menuToggleBtn = document.getElementById("menu-toggle");
  const siteNav = document.getElementById("site-nav");
  const navLinks = Array.from(document.querySelectorAll(".nav-link"));
  const filterButtons = Array.from(document.querySelectorAll(".filter-btn"));
  const projectCards = Array.from(document.querySelectorAll(".project-card"));
  const copyEmailBtn = document.getElementById("copy-email-btn");
  const cvDownloadBtn = document.getElementById("cv-download-btn");
  const toastEl = document.getElementById("toast");
  const yearEl = document.getElementById("current-year");

  let currentLang = "en";
  let currentTheme = getSavedTheme();
  let toastTimer = null;

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */

  function getSavedTheme() {
    try {
      const saved = localStorage.getItem(STORAGE_THEME);
      if (saved === "dark" || saved === "light") return saved;
    } catch (_) {}
    return "dark";
  }

  function lookupTranslation(lang, key) {
    const dict = window.PORTFOLIO_I18N && window.PORTFOLIO_I18N[lang];
    if (!dict) return null;
    return key.split(".").reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : null), dict);
  }

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3200);
  }

  /* ------------------------------------------------------------------------
     Language (TR / EN)
     ------------------------------------------------------------------------ */

  function applyLanguage(lang) {
    currentLang = lang;
    root.setAttribute("lang", lang);

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      const value = lookupTranslation(lang, key);
      if (typeof value === "string") {
        el.textContent = value;
      }
    });

    const metaTitle = lookupTranslation(lang, "meta.title");
    if (metaTitle) document.title = metaTitle;

    const metaDesc = lookupTranslation(lang, "meta.description");
    const descTag = document.querySelector('meta[name="description"]');
    if (metaDesc && descTag) descTag.setAttribute("content", metaDesc);

    document.querySelectorAll("[data-lang-indicator]").forEach((span) => {
      const isMatch = span.getAttribute("data-lang-indicator") === lang;
      span.classList.toggle("is-current", isMatch);
    });

    updateControlAriaLabels();
  }

  /* ------------------------------------------------------------------------
     Theme (Dark / Light)
     ------------------------------------------------------------------------ */

  function applyTheme(theme) {
    currentTheme = theme;
    root.setAttribute("data-theme", theme);

    try {
      localStorage.setItem(STORAGE_THEME, theme);
    } catch (_) {}

    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute("content", theme === "dark" ? "#0b1120" : "#f8fafc");
    }

    updateControlAriaLabels();
  }

  function updateControlAriaLabels() {
    if (langToggleBtn) {
      const label = lookupTranslation(currentLang, "a11y.langLabel");
      if (label) langToggleBtn.setAttribute("aria-label", label);
    }

    if (themeToggleBtn) {
      const key = currentTheme === "dark" ? "a11y.themeToLight" : "a11y.themeToDark";
      const label = lookupTranslation(currentLang, key);
      if (label) {
        themeToggleBtn.setAttribute("aria-label", label);
        themeToggleBtn.setAttribute("title", label);
      }
    }

    if (menuToggleBtn) {
      const isOpen = menuToggleBtn.getAttribute("aria-expanded") === "true";
      const key = isOpen ? "a11y.menuClose" : "a11y.menuOpen";
      const label = lookupTranslation(currentLang, key);
      if (label) menuToggleBtn.setAttribute("aria-label", label);
    }
  }

  /* ------------------------------------------------------------------------
     Mobile Navigation
     ------------------------------------------------------------------------ */

  function setMenuOpen(open) {
    if (!siteNav || !menuToggleBtn) return;
    siteNav.classList.toggle("is-open", open);
    menuToggleBtn.setAttribute("aria-expanded", String(open));
    updateControlAriaLabels();
  }

  /* ------------------------------------------------------------------------
     Project Category Filter
     ------------------------------------------------------------------------ */

  function applyProjectFilter(category) {
    filterButtons.forEach((btn) => {
      const isActive = btn.getAttribute("data-filter") === category;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-selected", String(isActive));
    });

    projectCards.forEach((card) => {
      const cardCat = card.getAttribute("data-category");
      const show = category === "all" || cardCat === category;
      card.classList.toggle("is-hidden", !show);
      if (show) {
        card.classList.add("is-visible");
      }
    });
  }

  /* ------------------------------------------------------------------------
     Copy Email
     ------------------------------------------------------------------------ */

  async function handleCopyEmail() {
    if (!copyEmailBtn) return;
    const email = copyEmailBtn.getAttribute("data-email");
    if (!email) return;

    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(email);
        copied = true;
      }
    } catch (_) {
      copied = false;
    }

    if (!copied) {
      const temp = document.createElement("textarea");
      temp.value = email;
      temp.setAttribute("readonly", "");
      temp.style.position = "absolute";
      temp.style.left = "-9999px";
      document.body.appendChild(temp);
      temp.select();
      try {
        copied = document.execCommand("copy");
      } catch (_) {
        copied = false;
      }
      document.body.removeChild(temp);
    }

    if (copied) {
      const labelSpan = copyEmailBtn.querySelector("span");
      copyEmailBtn.classList.add("is-copied");
      if (labelSpan) {
        labelSpan.textContent = lookupTranslation(currentLang, "contact.copied") || "Copied!";
      }
      showToast(lookupTranslation(currentLang, "contact.copyToast") || email);

      setTimeout(() => {
        copyEmailBtn.classList.remove("is-copied");
        if (labelSpan) {
          labelSpan.textContent = lookupTranslation(currentLang, "contact.copy") || "Copy";
        }
      }, 2200);
    }
  }

  /* ------------------------------------------------------------------------
     Graceful CV Check (when served over HTTP/HTTPS)
     ------------------------------------------------------------------------ */

  function setupCvCheck() {
    if (!cvDownloadBtn) return;
    cvDownloadBtn.addEventListener("click", async (event) => {
      // Only probe over http(s); file:// allows direct link attempt
      if (!window.location.protocol.startsWith("http")) return;
      const href = cvDownloadBtn.getAttribute("href");
      if (!href) return;

      event.preventDefault();
      try {
        const res = await fetch(href, { method: "HEAD" });
        if (res.ok) {
          const link = document.createElement("a");
          link.href = href;
          link.download = cvDownloadBtn.getAttribute("download") || "Berkay_Bilgin_CV.pdf";
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        } else {
          showToast(lookupTranslation(currentLang, "cv.missingToast") || "CV PDF not found.");
        }
      } catch (_) {
        showToast(lookupTranslation(currentLang, "cv.missingToast") || "CV PDF not found.");
      }
    });
  }

  /* ------------------------------------------------------------------------
     Scroll Reveal & Active Nav Tracking
     ------------------------------------------------------------------------ */

  function setupObservers() {
    const revealItems = Array.from(document.querySelectorAll(".reveal"));
    const prefersReduced =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if ("IntersectionObserver" in window && !prefersReduced) {
      root.classList.add("js-ready");

      const revealObserver = new IntersectionObserver(
        (entries, observer) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.05, rootMargin: "0px 0px -20px 0px" }
      );

      const viewportH = window.innerHeight || document.documentElement.clientHeight;
      revealItems.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top < viewportH * 0.98) {
          el.classList.add("is-visible");
        } else {
          revealObserver.observe(el);
        }
      });

      const sections = navLinks
        .map((link) => document.querySelector(link.getAttribute("href")))
        .filter(Boolean);

      const navObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const id = entry.target.getAttribute("id");
            navLinks.forEach((link) => {
              link.classList.toggle("is-active", link.getAttribute("href") === `#${id}`);
            });
          });
        },
        { rootMargin: "-35% 0px -55% 0px" }
      );

      sections.forEach((section) => navObserver.observe(section));
    } else {
      revealItems.forEach((el) => el.classList.add("is-visible"));
    }
  }

  /* ------------------------------------------------------------------------
     Init
     ------------------------------------------------------------------------ */

  function init() {
    if (yearEl) {
      yearEl.textContent = String(new Date().getFullYear());
    }

    applyTheme(currentTheme);
    applyLanguage(currentLang);
    setupObservers();
    setupCvCheck();

    if (langToggleBtn) {
      langToggleBtn.addEventListener("click", () => {
        applyLanguage(currentLang === "tr" ? "en" : "tr");
      });
    }

    if (themeToggleBtn) {
      themeToggleBtn.addEventListener("click", () => {
        applyTheme(currentTheme === "dark" ? "light" : "dark");
      });
    }

    if (menuToggleBtn) {
      menuToggleBtn.addEventListener("click", () => {
        const isOpen = menuToggleBtn.getAttribute("aria-expanded") === "true";
        setMenuOpen(!isOpen);
      });
    }

    navLinks.forEach((link) => {
      link.addEventListener("click", () => setMenuOpen(false));
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    });

    filterButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        applyProjectFilter(btn.getAttribute("data-filter") || "all");
      });
    });

    if (copyEmailBtn) {
      copyEmailBtn.addEventListener("click", handleCopyEmail);
    }
  }

  init();
})();
