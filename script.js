// Small enhancements only. The site works fully without JavaScript.

// 1. Keep the footer year current
document.querySelectorAll("[data-year]").forEach((el) => {
  el.textContent = new Date().getFullYear();
});

// 2. Show the current section name in the side rail as you scroll
const railLabel = document.querySelector("[data-rail-section]");
const sections = document.querySelectorAll("[data-section]");

if (railLabel && sections.length && "IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          railLabel.textContent = entry.target.dataset.section;
        }
      });
    },
    { rootMargin: "-45% 0px -50% 0px" }
  );
  sections.forEach((section) => observer.observe(section));
}

// 2b. Slim the sticky nav and add its bottom line once the page has scrolled
const siteHeader = document.querySelector(".site-header");
if (siteHeader) {
  const setStuck = () => siteHeader.classList.toggle("is-stuck", window.scrollY > 8);
  window.addEventListener("scroll", setStuck, { passive: true });
  setStuck();
}

// 3. Photo gallery: filter chips + click-to-enlarge viewer
const gallery = document.querySelector(".gallery");
const viewer = document.querySelector(".viewer");

if (gallery) {
  const chips = gallery.querySelectorAll(".chip");
  const items = [...gallery.querySelectorAll(".gallery__item")];
  const status = gallery.querySelector("[data-gallery-status]");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Show how many photos are in each filter
  chips.forEach((chip) => {
    const filter = chip.dataset.filter;
    const count = filter === "all" ? items.length : items.filter((i) => i.dataset.tag === filter).length;
    const span = document.createElement("span");
    span.className = "chip__count";
    span.textContent = count;
    chip.append(span);
  });

  const visibleItems = () => items.filter((i) => !i.hidden);

  chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      const filter = chip.dataset.filter;
      chips.forEach((c) => c.setAttribute("aria-pressed", String(c === chip)));
      items.forEach((item, n) => {
        const show = filter === "all" || item.dataset.tag === filter;
        item.hidden = !show;
        item.classList.remove("is-entering");
        if (show && !reduceMotion) {
          void item.offsetWidth; // restart the animation
          item.style.animationDelay = `${Math.min(n, 8) * 30}ms`;
          item.classList.add("is-entering");
        }
      });
      const shown = visibleItems().length;
      status.textContent = `Showing ${shown} ${shown === 1 ? "photo" : "photos"}`;
    });
  });

  // Label each photo button with its caption for screen readers
  // (videos play in place, so they have no button and are left out of the viewer)
  const openable = items.filter((i) => i.querySelector(".gallery__open"));
  openable.forEach((item) => {
    const caption = item.querySelector(".gallery__caption")?.textContent.trim();
    item.querySelector(".gallery__open").setAttribute("aria-label", `Open: ${caption}`);
  });

  // Viewer
  if (viewer && typeof viewer.showModal === "function") {
    const media = viewer.querySelector("[data-viewer-media]");
    const captionEl = viewer.querySelector("[data-viewer-caption]");
    const countEl = viewer.querySelector("[data-viewer-count]");
    let current = 0;
    let opener = null;

    const show = (index) => {
      const list = visibleItems().filter((i) => openable.includes(i));
      current = (index + list.length) % list.length;
      const item = list[current];
      const source = item.querySelector("img, .ph");
      media.replaceChildren(source.cloneNode(true));
      captionEl.textContent = item.querySelector(".gallery__caption").textContent.trim();
      countEl.textContent = `${current + 1} of ${list.length}`;
    };

    openable.forEach((item) => {
      item.querySelector(".gallery__open").addEventListener("click", (e) => {
        opener = e.currentTarget;
        show(visibleItems().filter((i) => openable.includes(i)).indexOf(item));
        viewer.showModal();
      });
    });

    viewer.querySelector("[data-viewer-prev]").addEventListener("click", () => show(current - 1));
    viewer.querySelector("[data-viewer-next]").addEventListener("click", () => show(current + 1));
    viewer.querySelector("[data-viewer-close]").addEventListener("click", () => viewer.close());

    viewer.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") show(current - 1);
      if (e.key === "ArrowRight") show(current + 1);
    });

    // Click outside the photo to close
    viewer.addEventListener("click", (e) => {
      if (e.target === viewer) viewer.close();
    });

    // Swipe on phones
    let startX = null;
    media.addEventListener("touchstart", (e) => { startX = e.touches[0].clientX; }, { passive: true });
    media.addEventListener("touchend", (e) => {
      if (startX === null) return;
      const dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 40) show(current + (dx < 0 ? 1 : -1));
      startX = null;
    });

    viewer.addEventListener("close", () => opener?.focus());
  }
}

// Words the end of the intro cycles through (see 4b). Keep "simple" first so
// it matches the word in your HTML.
const CYCLE_WORDS = ["simple", "intuitive", "understandable", "accessible", "seamless", "effortless", "approachable", "meaningful", "clear"];

// 4. Typewriter effect on the intro title, with a blinking caret at the end.
//    The full sentence stays in the page for screen readers, search engines
//    and anyone without JavaScript; words are only hidden visually, so the
//    layout never jumps while it appears word by word.
//    Does nothing while the intro section is hidden.
const typeTitle = document.querySelector("section:not([hidden]) [data-typewriter]");

if (typeTitle) {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  typeTitle.setAttribute("aria-label", typeTitle.textContent.replace(/→/g, "turned").replace(/\s+/g, " ").trim());   // screen readers hear "nurse turned interaction designer"
  wrapLastWord(typeTitle.querySelector("a"));   // the changing word gets its own span (styled in CSS)
  reserveTitleHeight();                          // fix the heading's height before anything animates
  const originalHTML = typeTitle.innerHTML.trim();

  // Once typing is done, put the original markup back (keeps the link underline
  // clean) and park the blinking caret at the end
  const finish = (caret) => {
    typeTitle.innerHTML = originalHTML;
    typeTitle.append(caret);
  };

  // Wrap every character in its own span, keeping links and other tags intact.
  // Images (your portrait) are typed too: they pop in when the typing reaches them.
  const walker = document.createTreeWalker(typeTitle, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode: (n) => (n.nodeType === 3 || n.tagName === "IMG" ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP),
  });
  const textNodes = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode);

  const chars = [];
  textNodes.forEach((node, i) => {
    if (node.nodeType === 1) {
      node.classList.add("tw-char");
      chars.push(node);
      return;
    }
    let text = node.textContent.replace(/\s+/g, " ");
    if (i === 0) text = text.trimStart();
    if (i === textNodes.length - 1) text = text.trimEnd();
    const frag = document.createDocumentFragment();
    [...text].forEach((ch) => {
      const span = document.createElement("span");
      span.className = "tw-char";
      span.setAttribute("aria-hidden", "true");
      span.textContent = ch;
      frag.append(span);
      chars.push(span);
    });
    node.replaceWith(frag);
  });

  const caret = document.createElement("span");
  caret.className = "caret";
  caret.setAttribute("aria-hidden", "true");

  if (reduceMotion) {
    caret.style.animation = "none";
    finish(caret);
  } else {
    caret.classList.add("is-typing");
    typeTitle.classList.add("is-typing");
    chars[0].before(caret);

    // Group the letters into words: a word ends at a space, and the portrait
    // counts as its own word
    const words = [];
    let current = [];
    chars.forEach((c) => {
      const isImg = c.tagName === "IMG";
      if (isImg && current.length) { words.push(current); current = []; }
      current.push(c);
      if (isImg || c.textContent === " ") { words.push(current); current = []; }
    });
    if (current.length) words.push(current);

    let i = 0;
    const typeNext = () => {
      const word = words[i];
      word.forEach((c) => c.classList.add("is-on"));
      word[word.length - 1].after(caret);
      i += 1;
      if (i >= words.length) {
        caret.classList.remove("is-typing");
        // wait for the last word to finish fading in before tidying up
        setTimeout(() => {
          finish(caret);
          // let the browser paint once, then swipe the highlighter in
          requestAnimationFrame(() => requestAnimationFrame(() => typeTitle.classList.remove("is-typing")));
          startWordCycle(caret);
        }, 350);
        return;
      }
      // A little human rhythm: longer pauses after punctuation and the photo
      const text = word.map((c) => c.textContent).join("").trim();
      const delay = word[0].tagName === "IMG" ? 240 : /[.,!?]$/.test(text) ? 220 : 95 + Math.random() * 25;   // even pace feels smoother
      setTimeout(typeNext, delay);
    };
    setTimeout(typeNext, 300);
  }
}

// 4b. Word cycle: once the intro is typed, the last word of the highlighted
//     phrase is backspaced and retyped through this list, then loops back.
//     Edit the list to change the words (the first should match the word in
//     your HTML). Screen readers keep hearing the original sentence.

// Long words can wrap onto a new line. Reserve the height of the tallest
// version from the very start, so the "See my work" row never moves.
function reserveTitleHeight() {
  const word = typeTitle && typeTitle.querySelector(".tw-word");
  if (!word) return;
  const html = word.innerHTML;            // may hold letter spans while typing
  typeTitle.style.minHeight = "";
  let tallest = typeTitle.offsetHeight;
  CYCLE_WORDS.forEach((w) => {
    word.textContent = w;
    tallest = Math.max(tallest, typeTitle.offsetHeight);
  });
  word.innerHTML = html;
  typeTitle.style.minHeight = tallest + "px";
}
let titleResizeTimer;
window.addEventListener("resize", () => {
  clearTimeout(titleResizeTimer);
  titleResizeTimer = setTimeout(reserveTitleHeight, 150);
});
// web fonts can change the line breaks once they load
if (document.fonts && document.fonts.ready) document.fonts.ready.then(reserveTitleHeight);

// Put the last word of the highlighted link in <span class="tw-word">
function wrapLastWord(link) {
  if (!link) return null;
  const walker = document.createTreeWalker(link, NodeFilter.SHOW_TEXT);
  let lastText = null;
  while (walker.nextNode()) lastText = walker.currentNode;
  if (!lastText) return null;
  const match = lastText.textContent.match(/^([\s\S]*?)(\S+)(\s*)$/);
  if (!match) return null;
  lastText.textContent = match[1];
  const word = document.createElement("span");
  word.className = "tw-word";
  word.textContent = match[2];
  lastText.after(word);
  if (match[3]) word.after(match[3]);
  return word;
}

function startWordCycle(caret) {
  const link = typeTitle && typeTitle.querySelector("a");
  if (!link) return;

  const word = link.querySelector(".tw-word") || wrapLastWord(link);
  if (!word) return;
  word.after(caret);            // caret sits right after the changing word

  const HOLD = 2200;            // how long each word stays (ms)
  const DELETE_SPEED = 55;      // ms per letter when backspacing
  const TYPE_SPEED = 95;        // ms per letter when typing
  const GAP = 300;              // pause between deleting and typing

  let index = Math.max(0, CYCLE_WORDS.indexOf(word.textContent));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  const run = async () => {
    await wait(HOLD + 800);     // let the highlighter swipe in first
    for (;;) {
      caret.classList.add("is-typing");
      while (word.textContent.length) {
        word.textContent = word.textContent.slice(0, -1);
        await wait(DELETE_SPEED);
      }
      await wait(GAP);
      index = (index + 1) % CYCLE_WORDS.length;
      const next = CYCLE_WORDS[index];
      for (let n = 1; n <= next.length; n++) {
        word.textContent = next.slice(0, n);
        await wait(TYPE_SPEED + Math.random() * 30);
      }
      caret.classList.remove("is-typing");
      await wait(HOLD);
    }
  };
  run();
}

// 5. Case-study videos: play automatically when scrolled into view, pause when
//    scrolled away. Videos are muted (browsers only allow muted autoplay).
//    Visitors who prefer reduced motion get a Play button instead.
document.querySelectorAll("video[data-autoplay-on-scroll]").forEach((video) => {
  const stage = video.parentElement;
  const toggle = stage.querySelector("[data-video-toggle]");
  const label = stage.querySelector("[data-video-toggle-label]");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let pausedByVisitor = reduceMotion;

  video.muted = true; // required for autoplay in Chrome, Safari and Firefox

  const setLabel = () => {
    if (label) label.textContent = video.paused ? "Play video" : "Pause video";
  };
  video.addEventListener("play", setLabel);
  video.addEventListener("pause", setLabel);

  if (toggle) {
    toggle.hidden = false;
    setLabel();
    toggle.addEventListener("click", () => {
      if (video.paused) {
        pausedByVisitor = false;
        video.play().catch(() => {});
      } else {
        pausedByVisitor = true;
        video.pause();
      }
    });
  }

  if (!("IntersectionObserver" in window)) {
    video.controls = true;
    return;
  }

  const observer = new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting && !pausedByVisitor) {
        video.play().catch(() => {
          // If the browser still refuses, show the built-in controls instead
          video.controls = true;
        });
      } else if (!entry.isIntersecting && !video.paused) {
        video.pause();
      }
    },
    { threshold: 0.5 } // start once half the video is on screen
  );
  observer.observe(video);
});

// 6. Count-up numbers: each [data-count] counts from 0 to its value when it
//    scrolls into view. The real number is in the HTML, so screen readers and
//    visitors without JavaScript always get it.
const counters = document.querySelectorAll("[data-count]");
if (counters.length && "IntersectionObserver" in window &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const run = (el, delay) => {
    const target = parseFloat(el.dataset.count);
    const suffix = el.dataset.suffix || "";
    const duration = 1400;
    el.setAttribute("aria-label", `${target}${suffix}`);
    el.textContent = `0${suffix}`;
    setTimeout(() => {
      const start = performance.now();
      const tick = (now) => {
        const t = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - t, 3); // fast start, gentle finish
        el.textContent = `${Math.round(target * eased)}${suffix}`;
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, delay);
  };

  counters.forEach((el) => { el.textContent = `0${el.dataset.suffix || ""}`; });

  const counterObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const group = entry.target.closest("ul, ol, div") || entry.target;
      const siblings = [...group.querySelectorAll("[data-count]")];
      run(entry.target, Math.max(siblings.indexOf(entry.target), 0) * 150);
      counterObserver.unobserve(entry.target);
    });
  }, { threshold: 0.6 });
  counters.forEach((el) => counterObserver.observe(el));
}

// 7. Before / after slider: follows the mouse while hovering (no click needed),
//    drags on touch screens, and works with arrow keys via the hidden range input.
document.querySelectorAll("[data-compare]").forEach((box) => {
  const range = box.querySelector(".compare__range");
  const hint = box.parentElement.querySelector(".compare__hint");
  const isTouchOnly = window.matchMedia("(hover: none)").matches;
  if (hint && isTouchOnly) hint.textContent = "Drag across the image to compare the current flow with the redesign.";

  const set = (percent) => {
    const p = Math.max(0, Math.min(100, percent));
    box.style.setProperty("--pos", `${p}%`);
    box.classList.toggle("is-near-left", p < 14);
    box.classList.toggle("is-near-right", p > 86);
    if (range) range.value = Math.round(p);
  };
  const fromPointer = (e) => {
    const r = box.getBoundingClientRect();
    set(((e.clientX - r.left) / r.width) * 100);
  };

  // Mouse: just hovering moves it
  box.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse" || dragging) fromPointer(e);
  });

  // Touch and pen: press and drag
  let dragging = false;
  box.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse") return;
    dragging = true;
    fromPointer(e);
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach((type) =>
    box.addEventListener(type, () => { dragging = false; })
  );

  // Keyboard
  if (range) range.addEventListener("input", () => set(Number(range.value)));
  set(50);
});

// 8. Case study contents (tl;dr): highlight the section you're reading, and
//    show that section's subheadings underneath it (built from the page's h3s)
const toc = document.querySelector(".toc");
if (toc) {
  const links = [...toc.querySelectorAll('.toc__list > li > a[href^="#"]')];
  const targets = links.map((a) => {
    const el = document.getElementById(a.getAttribute("href").slice(1));
    return el ? el.closest("section") || el : null;
  });
  const narrow = window.matchMedia("(max-width: 1100px)");
  const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

  // Group every subheading under the section link that comes before it
  const subHeads = [...document.querySelectorAll(".cs-body h3.cs-sub__title, .cs-body h3.decision__title")];
  const groups = links.map(() => []);
  subHeads.forEach((h) => {
    let owner = -1;
    targets.forEach((t, i) => {
      if (t && (t === h || t.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING)) owner = i;
    });
    if (owner < 0) return;
    if (!h.id) h.id = `${slug(links[owner].textContent)}-${slug(h.textContent)}`;
    groups[owner].push(h);
  });

  // Build a nested list under each section link
  const subLinks = links.map((a, i) => {
    if (!groups[i].length) return [];
    const wrap = document.createElement("div");
    wrap.className = "toc__subwrap";
    const ul = document.createElement("ul");
    ul.className = "toc__sub";
    const made = groups[i].map((h) => {
      const li = document.createElement("li");
      const link = document.createElement("a");
      link.href = `#${h.id}`;
      link.textContent = h.textContent.trim();
      li.append(link);
      ul.append(li);
      return link;
    });
    wrap.append(ul);
    a.parentElement.append(wrap);
    return made;
  });

  let current = -1;
  let currentSub = null;
  let locked = null;
  let unlock;

  const update = () => {
    const line = window.innerHeight * 0.3;
    let index = 0;
    targets.forEach((t, i) => { if (t && t.getBoundingClientRect().top <= line) index = i; });
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) index = targets.length - 1;
    if (locked !== null) index = locked.section;

    // Which subheading inside the current section have we reached?
    let sub = null;
    groups[index].forEach((h, k) => { if (h.getBoundingClientRect().top <= line) sub = k; });
    if (locked !== null && locked.sub !== undefined) sub = locked.sub;

    if (index !== current) {
      current = index;
      links.forEach((a, i) => {
        const on = i === index;
        a.parentElement.classList.toggle("is-open", on);
        if (on) a.setAttribute("aria-current", "location");
        else a.removeAttribute("aria-current");
      });
      if (narrow.matches) {
        const a = links[index];
        toc.scrollTo({ left: a.offsetLeft - toc.clientWidth / 2 + a.offsetWidth / 2, behavior: "smooth" });
      }
      currentSub = null;
    }
    const key = `${index}:${sub}`;
    if (key !== currentSub) {
      currentSub = key;
      subLinks.forEach((list, i) => list.forEach((l, k) => {
        if (i === index && k === sub) l.setAttribute("aria-current", "location");
        else l.removeAttribute("aria-current");
      }));
    }
  };

  // Clicking highlights straight away while the page scrolls there
  const hold = (state) => {
    locked = state; current = -1; currentSub = null; update();
    clearTimeout(unlock);
    unlock = setTimeout(() => { locked = null; }, 900);
  };
  links.forEach((a, i) => a.addEventListener("click", () => hold({ section: i })));
  subLinks.forEach((list, i) => list.forEach((l, k) => l.addEventListener("click", () => hold({ section: i, sub: k }))));

  let ticking = false;
  window.addEventListener("scroll", () => {
    if (!ticking) { requestAnimationFrame(() => { update(); ticking = false; }); ticking = true; }
  }, { passive: true });
  window.addEventListener("resize", () => { current = -1; currentSub = null; update(); });
  update();
}

// 9. Photography strip: previous / next buttons scroll it sideways
document.querySelectorAll(".photos").forEach((wrap) => {
  const track = wrap.querySelector(".photos__track");
  const prev = wrap.querySelector("[data-photos-prev]");
  const next = wrap.querySelector("[data-photos-next]");
  if (!track || !prev || !next) return;
  const step = () => track.clientWidth * 0.8;
  const sync = () => {
    prev.disabled = track.scrollLeft <= 2;
    next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
  };
  prev.addEventListener("click", () => track.scrollBy({ left: -step(), behavior: "smooth" }));
  next.addEventListener("click", () => track.scrollBy({ left: step(), behavior: "smooth" }));
  track.addEventListener("scroll", sync, { passive: true });
  window.addEventListener("resize", sync);
  sync();
});

// 10. Scroll story: pin the stage and move each heading away to reveal the next
document.querySelectorAll("[data-scrolly]").forEach((box) => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return; // keep the simple list
  const steps = [...box.querySelectorAll(".scrolly__step")];
  const shots = [...box.querySelectorAll(".scrolly__shot, .scrolly__mark")];
  const dots = [...box.querySelectorAll(".scrolly__dots span")];
  if (!steps.length) return;
  box.classList.add("is-live");
  let current = -1;

  const stage = box.querySelector(".scrolly__stage");
  const update = () => {
    const r = box.getBoundingClientRect();
    const pinTop = parseFloat(getComputedStyle(stage).top) || 0;
    // how far we've scrolled while the panel is pinned, as 0 → 1
    const travel = Math.max(box.offsetHeight - stage.offsetHeight, 1);
    const progress = Math.min(Math.max((pinTop - r.top) / travel, 0), 0.999);
    const index = Math.floor(progress * steps.length);
    if (index === current) return;
    current = index;
    const mark = (el, i) => {
      el.classList.toggle("is-current", i === index);
      el.classList.toggle("is-past", i < index);
    };
    steps.forEach(mark);
    dots.forEach(mark);
    shots.forEach((s) => mark(s, Number(s.dataset.step) - 1));
  };

  let ticking = false;
  window.addEventListener("scroll", () => {
    if (!ticking) { requestAnimationFrame(() => { update(); ticking = false; }); ticking = true; }
  }, { passive: true });
  window.addEventListener("resize", () => { current = -1; update(); });
  update();
});

// 11. Journey map: as you scroll through the stages, the matching stage and dot
//     on the pinned curve light up. Clicking a stage scrolls to it.
document.querySelectorAll("[data-journey]").forEach((map) => {
  const head = map.querySelector(".journey__head");
  const tabs = [...map.querySelectorAll(".journey__tab")];
  const panels = [...map.querySelectorAll(".journey__panel")];
  const dots = [...map.querySelectorAll(".journey__dot")];
  if (!panels.length) return;
  let current = -1;

  const update = () => {
    if (head) {
      // only cover the gap above the curve once it's stuck under the nav
      const stuckAt = parseFloat(getComputedStyle(head).top) || 0;
      head.classList.toggle("is-pinned", head.getBoundingClientRect().top <= stuckAt + 1);
    }
    const line = (head ? head.getBoundingClientRect().bottom : 0) + 60;
    let index = 0;
    panels.forEach((p, i) => { if (p.getBoundingClientRect().top <= line) index = i; });
    if (index === current) return;
    current = index;
    tabs.forEach((t, i) => {
      if (i === index) t.setAttribute("aria-current", "step");
      else t.removeAttribute("aria-current");
    });
    dots.forEach((d, i) => d.classList.toggle("is-current", i === index));
  };

  let ticking = false;
  window.addEventListener("scroll", () => {
    if (!ticking) { requestAnimationFrame(() => { update(); ticking = false; }); ticking = true; }
  }, { passive: true });
  window.addEventListener("resize", () => { current = -1; update(); });
  update();
});

// 12. Competitive analysis: fill each phone's feature chart from the table, then on
//     wider screens pin the row of phones and slide it sideways as you scroll down.
document.querySelectorAll("[data-hscroll]").forEach((wrap) => {
  const section = wrap.closest(".cs-sub") || document;
  const table = section.querySelector("[data-compete]");
  const cards = [...wrap.querySelectorAll(".rival")];
  const score = { yes: 2, partly: 1, no: 0 };
  const level = (cell) => {
    const r = cell && cell.querySelector(".rate");
    return r ? (r.className.match(/rate--(yes|partly|no)/) || [])[1] : null;
  };

  // build the chart next to each phone
  if (table) {
    const heads = [...table.querySelectorAll("thead th")];
    const col = (app) => heads.findIndex((th) => th.dataset.app === app);
    const ours = col("hiking-project");
    const rows = [...table.querySelectorAll("tbody tr")];
    cards.forEach((card) => {
      const box = card.querySelector("[data-rival-chart]");
      const c = col(card.dataset.app);
      if (!box || c < 0) return;
      const isUs = c === ours;
      const name = heads[c].textContent.trim();
      let better = 0;
      const body = rows.map((tr) => {
        const cells = tr.children;
        const feature = cells[0].textContent.trim();
        const mine = cells[c], theirs = cells[ours];
        if (!isUs && score[level(mine)] > score[level(theirs)]) better++;
        return `<tr><th scope="row">${feature}</th><td>${mine.innerHTML}</td>${isUs ? "" : `<td>${theirs.innerHTML}</td>`}</tr>`;
      }).join("");
      const head = `<thead><tr><th scope="col">Feature</th><th scope="col">${isUs ? "Rating" : name}</th>${isUs ? "" : "<th scope=\"col\">Hiking Project</th>"}</tr></thead>`;
      const sum = isUs ? "" :
        `<p class="rival__sum">Does better than Hiking Project on ${better} of ${rows.length}</p>`;
      box.innerHTML = `${sum}<table>${head}<tbody>${body}</tbody></table>`;
    });
  }

  // pinned sideways scroll
  const stage = wrap.querySelector(".hscroll__stage");
  const track = wrap.querySelector(".hscroll__track");
  const bar = wrap.querySelector(".hscroll__bar");
  const wide = window.matchMedia("(min-width: 721px) and (prefers-reduced-motion: no-preference)");
  let dist = 0;

  const measure = () => {
    if (!wide.matches) {
      wrap.classList.remove("is-live");
      wrap.style.height = "";
      stage.style.top = "";
      track.style.transform = "";
      return;
    }
    wrap.classList.add("is-live");
    // pin the phones in the middle of the screen (below the nav), not at the top
    stage.style.top = "";
    const navTop = parseFloat(getComputedStyle(stage).top) || 0;
    const centred = navTop + (window.innerHeight - navTop - stage.offsetHeight) / 2;
    stage.style.top = `${Math.max(navTop, centred)}px`;
    dist = Math.max(0, track.scrollWidth - stage.clientWidth);
    wrap.style.height = `${stage.offsetHeight + dist}px`;
    update();
  };
  const update = () => {
    if (!wrap.classList.contains("is-live")) return;
    const top = parseFloat(getComputedStyle(stage).top) || 0;
    const p = dist ? Math.min(1, Math.max(0, (top - wrap.getBoundingClientRect().top) / dist)) : 0;
    track.style.transform = `translateX(${-p * dist}px)`;
    if (bar) bar.style.transform = `scaleX(${p})`;
    const i = Math.round(p * (cards.length - 1));
    cards.forEach((c, k) => c.classList.toggle("is-current", k === i));
  };

  let ticking = false;
  window.addEventListener("scroll", () => {
    if (!ticking) { requestAnimationFrame(() => { update(); ticking = false; }); ticking = true; }
  }, { passive: true });
  window.addEventListener("resize", measure);
  wide.addEventListener("change", measure);
  window.addEventListener("load", measure);
  measure();
});

// 13. Hotspots: hovering (or tapping, or tabbing to) a + opens its pop-up and lights
//     up that part of the screen. Moving away, Escape, or tapping elsewhere closes it.
document.querySelectorAll("[data-hotspots]").forEach((box) => {
  const spots = [...box.querySelectorAll(".hot")];
  let closeTimer;
  const open = (spot) => {
    clearTimeout(closeTimer);
    spots.forEach((s) => {
      const on = s === spot;
      s.classList.toggle("is-open", on);
      s.querySelector(".hot__btn").setAttribute("aria-expanded", String(on));
    });
    if (spot) box.dataset.open = spot.dataset.hot;
    else delete box.dataset.open;
  };
  const closeSoon = () => { closeTimer = setTimeout(() => open(null), 180); };
  const canHover = window.matchMedia("(hover: hover)");

  spots.forEach((spot) => {
    const btn = spot.querySelector(".hot__btn");
    // mouse: open on hover, stay open while the pointer is on the + or its pop-up
    spot.addEventListener("mouseenter", () => { if (canHover.matches) open(spot); });
    spot.addEventListener("mouseleave", () => { if (canHover.matches) closeSoon(); });
    // keyboard (a tap also focuses the button, so leave taps to the click handler)
    let tapped = false;
    btn.addEventListener("pointerdown", () => { tapped = true; });
    btn.addEventListener("focus", () => { if (!tapped) open(spot); tapped = false; });
    spot.addEventListener("focusout", (e) => { if (!spot.contains(e.relatedTarget)) closeSoon(); });
    // touch: tap to open, tap again to close
    btn.addEventListener("click", () => {
      if (canHover.matches) return open(spot);
      open(spot.classList.contains("is-open") ? null : spot);
    });
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") open(null); });
  document.addEventListener("click", (e) => { if (!box.contains(e.target)) open(null); });
});

// 14. Smooth open/close for the "How I design" accordion: the card grows and
//     shrinks instead of jumping, and the text fades in as it opens.
document.querySelectorAll(".accordion details").forEach((item) => {
  const summary = item.querySelector("summary");
  const content = item.querySelector("p");
  if (!summary || !content) return;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const EASE = "cubic-bezier(0.25, 0.8, 0.25, 1)";
  const DURATION = 420;
  let anim = null;

  const closedHeight = () => {
    const s = getComputedStyle(item);
    return summary.offsetHeight + parseFloat(s.borderTopWidth) + parseFloat(s.borderBottomWidth);
  };

  summary.addEventListener("click", (e) => {
    if (reduceMotion) return;          // let it open instantly
    e.preventDefault();
    if (anim) anim.cancel();
    const start = item.offsetHeight;

    if (!item.open) {
      item.open = true;
      const end = item.offsetHeight;
      anim = item.animate({ height: [start + "px", end + "px"] }, { duration: DURATION, easing: EASE });
      content.animate(
        { opacity: [0, 1], transform: ["translateY(-6px)", "none"] },
        { duration: DURATION, delay: 80, easing: EASE, fill: "backwards" }
      );
      anim.onfinish = () => { anim = null; };
    } else {
      item.classList.add("is-closing");
      anim = item.animate({ height: [start + "px", closedHeight() + "px"] }, { duration: DURATION - 60, easing: EASE });
      content.animate({ opacity: [1, 0] }, { duration: 200, easing: "ease-out", fill: "forwards" });
      anim.onfinish = () => {
        item.open = false;
        item.classList.remove("is-closing");
        content.getAnimations().forEach((a) => a.cancel());
        anim = null;
      };
    }
  });
});

// 15. No lonely last words: glue the last two words of every paragraph together
//     (with a non-breaking space) so a line never ends with a single word.
//     Works in every browser; CSS text-wrap: pretty improves it further where supported.
(function preventOrphans() {
  const selector = "main p, main li, main dd, main figcaption, main blockquote, main summary, .cs-hero p";
  document.querySelectorAll(selector).forEach((el) => {
    if (el.closest("[data-typewriter]")) return;          // the intro handles its own text
    // find the last text node that actually has words in it
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let last = null;
    while (walker.nextNode()) if (walker.currentNode.textContent.trim()) last = walker.currentNode;
    if (!last) return;
    const text = last.textContent;
    const trimmed = text.replace(/\s+$/, "");
    const i = trimmed.lastIndexOf(" ");
    if (i <= 0) return;                                    // one word only: nothing to glue
    const lastTwo = trimmed.slice(trimmed.lastIndexOf(" ", i - 1) + 1);
    if (lastTwo.length > 22) return;                       // very long pair: let it wrap normally
    last.textContent = trimmed.slice(0, i) + " " + trimmed.slice(i + 1) + text.slice(trimmed.length);
  });
})();

// 15b. Showcase strip (home page): an endless loop of projects.
//      • It moves only when you scroll. (Set SPEED above 0 to make it drift by itself.)
//      • It never ends: the projects are repeated, and the page quietly jumps
//        back by exactly one round, which looks identical.
//      • If drifting, it pauses while you hover over or tab to a project. Visitors
//        who prefer reduced motion never get the drift, and see straight sides.
//      • The page always opens on the first project in the list, centred on wide screens.
//      • The sides curve in very slightly, narrowest at mid-screen.
//      (This has to stay above section 16, so the repeats get the cursor label.)
(function showcaseStrip() {
  const strip = document.querySelector("[data-strip]");
  if (!strip) return;
  const SPEED = 0;        // automatic drift in pixels per second: 0 = off, 28 = slow
  const PINCH = 0.015;    // how far each side curves in, as a share of the width
  const ROUNDS = 5;       // how many times the projects are repeated
  const STEPS = 24;       // points along each side: more = smoother
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touch = window.matchMedia("(pointer: coarse)").matches;
  const indexLinks = [...document.querySelectorAll(".showcase__index a")];

  // Always open on the first project. Browsers normally reopen a page wherever
  // you last scrolled to, so turn that off here and go back to the top.
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  const toTop = () => window.scrollTo({ top: 0, behavior: "instant" });
  toTop();
  window.addEventListener("pageshow", toTop);   // also covers the Back button

  const originals = [...strip.children];
  for (let r = 1; r < ROUNDS; r += 1) {
    originals.forEach((item) => {
      const copy = item.cloneNode(true);
      copy.setAttribute("aria-hidden", "true");              // screen readers and the Tab key
      copy.querySelector("a").tabIndex = -1;                 // only meet each project once
      strip.append(copy);
    });
  }
  const tiles = [...strip.querySelectorAll(".strip__tile")];

  let round = 0;          // height of one full set of projects
  let start = 0;          // where the strip begins on the page
  let drift = 0;          // how far the strip is shifted up
  let ready = false;
  const measure = () => {
    round = strip.children[originals.length].getBoundingClientRect().top - strip.children[0].getBoundingClientRect().top;
    start = strip.parentElement.getBoundingClientRect().top + window.scrollY;
    // Wide screens: rest with the first project centred on the screen and the end of
    // the last one peeking in above it. On phones the list simply follows the intro.
    if (!SPEED || !ready) {
      const wide = window.matchMedia("(min-width: 861px)").matches;
      const centred = (window.innerHeight - tiles[0].getBoundingClientRect().height) / 2;
      const down = Math.max(0, centred - start);
      drift = wide && down > 0 ? round - down : 0;
      ready = true;
    }
  };

  const draw = () => {
    strip.style.transform = `translate3d(0, ${-drift}px, 0)`;
    const mid = window.innerHeight / 2;
    const boxes = tiles.map((tile) => tile.getBoundingClientRect());   // read everything first, then write
    let nearest = 0;
    let nearestGap = Infinity;

    boxes.forEach((box, i) => {
      const gap = Math.abs(box.top + box.height / 2 - mid);
      if (gap < nearestGap) { nearestGap = gap; nearest = i; }
      if (reduceMotion || box.bottom < -200 || box.top > window.innerHeight + 200) return;

      const left = [];
      const right = [];
      for (let s = 0; s <= STEPS; s += 1) {
        const y = (box.height * s) / STEPS;
        const t = Math.min(1, Math.abs(box.top + y - mid) / mid);      // 0 at mid-screen, 1 at its edges
        const inset = box.width * PINCH * (1 - t * t);
        left.push(`${inset.toFixed(1)}px ${y.toFixed(1)}px`);
        right.unshift(`${(box.width - inset).toFixed(1)}px ${y.toFixed(1)}px`);
      }
      tiles[i].style.clipPath = `polygon(${[...left, ...right].join(",")})`;
    });

    tiles.forEach((tile, i) => tile.classList.toggle("is-near", i === nearest));   // touch screens: shown in full colour
    indexLinks.forEach((link, i) => link.classList.toggle("is-current", i === nearest % originals.length));
  };

  // Past the first round? Jump back by whole rounds: the picture stays the same
  const loop = () => {
    const past = window.scrollY - (start + round + 50);
    if (round > 0 && past > 0) {
      window.scrollTo({ top: window.scrollY - Math.ceil(past / round) * round, behavior: "instant" });
    }
  };

  let frame = null;
  const queue = () => {
    if (!frame) frame = requestAnimationFrame(() => { frame = null; draw(); });
  };
  let idle = null;
  window.addEventListener("scroll", () => {
    const nearEnd = window.scrollY > start + round * (ROUNDS - 2);
    if (touch && !nearEnd) {              // on phones, wait for the swipe to finish so it isn't cut short
      clearTimeout(idle);
      idle = setTimeout(loop, 160);
    } else {
      loop();
    }
    queue();
  }, { passive: true });
  // Scrolling up from the very top carries on round the loop too (mouse and trackpad)
  window.addEventListener("wheel", (e) => {
    const wide = window.matchMedia("(min-width: 861px)").matches;
    if (wide && !e.ctrlKey && e.deltaY < 0 && window.scrollY < 2) {
      window.scrollTo({ top: window.scrollY + round, behavior: "instant" });
    }
  }, { passive: true });

  const refresh = () => { measure(); queue(); };
  window.addEventListener("resize", refresh);
  window.addEventListener("load", refresh);
  if (document.fonts) document.fonts.ready.then(refresh);
  measure();
  draw();

  if (reduceMotion || !SPEED) return;
  let last = null;
  const tick = (now) => {
    const seconds = last === null ? 0 : Math.min(0.1, (now - last) / 1000);
    last = now;
    const paused = strip.matches(":has(a:focus-visible)") || (!touch && strip.matches(":hover"));
    if (!paused && round > 0) {
      drift = (drift + SPEED * seconds) % round;
      draw();
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
})();

// 15c. About page photos: an endless loop inside their own box.
//      The photos are copied once before and once after the real ones. When you
//      scroll into a copy, the box quietly jumps back by exactly one set of
//      photos, which looks identical, so there's never a first or last photo.
//      Computers scroll up and down; tablets and phones swipe sideways.
(function aboutPhotosLoop() {
  const box = document.querySelector(".about-photos");
  if (!box) return;
  const originals = [...box.children];
  const count = originals.length;
  if (count < 2) return;
  const copy = (li) => {
    const c = li.cloneNode(true);
    c.setAttribute("aria-hidden", "true");                   // screen readers meet each photo once
    return c;
  };
  originals.forEach((li) => box.append(copy(li)));
  [...originals].reverse().forEach((li) => box.prepend(copy(li)));

  const sideways = () => window.matchMedia("(max-width: 1100px)").matches;
  const where = (el) => (sideways() ? el.offsetLeft : el.offsetTop);
  const round = () => where(box.children[count * 2]) - where(box.children[count]);   // one full set
  const pos = () => (sideways() ? box.scrollLeft : box.scrollTop);
  const go = (to) => box.scrollTo(sideways() ? { left: to, behavior: "instant" } : { top: to, behavior: "instant" });
  const first = () => where(box.children[count]) - where(box.children[0]);         // the first real photo

  // Drifted into the copies? Jump back by one set
  const loop = () => {
    const r = round();
    if (r <= 0) return;
    const p = pos();
    if (p < first() - r / 2) go(p + r);
    else if (p > first() + r / 2) go(p - r);
  };
  let idle = null;
  box.addEventListener("scroll", () => {                     // wait for the scroll to settle, so a swipe isn't cut short
    clearTimeout(idle);
    idle = setTimeout(loop, 140);
  }, { passive: true });

  // Open on the first real photo, and stay on the same photo when the screen changes size
  let lastIndex = 0;
  const settle = () => {
    const r = round();
    const offset = r > 0 ? (((pos() - first()) % r) + r) % r : 0;
    go(first() + (r > 0 ? Math.round((offset / r) * count) * (r / count) : 0));
  };
  box.addEventListener("scroll", () => {
    const r = round();
    if (r > 0) lastIndex = Math.round(((((pos() - first()) % r) + r) % r) / (r / count)) % count;
  }, { passive: true });
  let wasSideways = sideways();
  window.addEventListener("resize", () => {
    if (sideways() !== wasSideways) {
      wasSideways = sideways();
      requestAnimationFrame(() => go(first() + lastIndex * (round() / count)));
    } else {
      settle();
    }
  });
  go(first());
  window.addEventListener("load", () => go(first() + lastIndex * (round() / count)));
})();

// 15d. Gallery masonry (gallery page): each piece spans as many 1px grid rows as it is
//      tall, plus the gap, so every piece starts the same distance below the one above.
(function galleryMasonry() {
  const grid = document.querySelector(".gallery-page .gallery__grid");
  if (!grid) return;
  const items = [...grid.querySelectorAll(".gallery__item")];
  const layout = () => {
    const gap = parseFloat(getComputedStyle(items[0] || grid).marginBottom) || 0;
    items.forEach((item) => {
      if (item.hidden) return;
      const height = item.getBoundingClientRect().height;
      item.style.gridRow = `auto / span ${Math.ceil(height + gap)}`;
    });
  };
  let frame = null;
  const queue = () => { if (!frame) frame = requestAnimationFrame(() => { frame = null; layout(); }); };
  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver(queue);
    items.forEach((item) => ro.observe(item));
  }
  window.addEventListener("resize", queue);
  window.addEventListener("load", queue);
  if (document.fonts) document.fonts.ready.then(queue);
  layout();
})();

// 16. Cursor label: a blue pill that replaces the mouse pointer on hover.
//     • Links in a case study's facts row (Role, etc.) say "Go to LinkedIn"
//       and open in a new tab.
//     • Project images on the home page say "View case study" and open it.
//     • Any other link can use it too: add data-cursor="Your text" to the <a>.
(function cursorLabel() {
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;   // mouse only
  const links = [...document.querySelectorAll(".cs-facts a, a[data-cursor]")];
  const media = [...document.querySelectorAll(".project__media")];
  if (!links.length && !media.length) return;

  const label = document.createElement("div");
  label.className = "cursor-label";
  label.setAttribute("aria-hidden", "true");
  document.body.appendChild(label);

  let x = 0, y = 0, frame = null;
  const place = () => { label.style.left = x + "px"; label.style.top = y + "px"; frame = null; };

  const attach = (el, text) => {
    el.classList.add("has-cursor-label");
    el.addEventListener("mouseenter", (e) => {
      label.textContent = text;
      x = e.clientX; y = e.clientY; place();
      label.classList.add("is-on");
    });
    el.addEventListener("mousemove", (e) => {
      x = e.clientX; y = e.clientY;
      if (!frame) frame = requestAnimationFrame(place);
    });
    el.addEventListener("mouseleave", () => label.classList.remove("is-on"));
  };

  links.forEach((link) => {
    const isLinkedIn = /linkedin\.com/.test(link.href);
    attach(link, link.dataset.cursor || (isLinkedIn ? "Go to LinkedIn" : "Open link"));
    if (link.hostname && link.hostname !== location.hostname) {   // other websites open in a new tab
      link.target = "_blank";
      link.rel = "noopener";
    }
  });

  media.forEach((box) => {
    const caseLink = box.closest(".project")?.querySelector("a.pill, .project__title a");
    if (!caseLink) return;
    attach(box, "View case study");
    box.addEventListener("click", () => { window.location.href = caseLink.href; });
  });

  window.addEventListener("scroll", () => label.classList.remove("is-on"), { passive: true });
})();

// 17. Reveal on scroll: headings, cards and photos fade and slide up as they
//     come into view. Without JavaScript (or with reduced motion) everything
//     simply shows as normal.
(function revealOnScroll() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!("IntersectionObserver" in window)) return;
  const groups = [
    ".section-title", ".project", ".approach__lead", ".approach__body",
    ".accordion__intro", ".accordion details", ".life__intro", ".gallery",
    ".life__subhead", ".inspo article", ".lately > div", ".background > div",
    ".contact__big", ".contact__grid > div", ".quick-facts",
    ".cs-facts", ".cs-section > h2", ".cs-sub", ".cs-lead", ".cs-next"
  ];
  const items = document.querySelectorAll(groups.join(","));
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      io.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });

  items.forEach((el) => {
    if (el.closest(".hero")) return;                       // the intro has its own animation
    // items side by side get a small stagger
    const siblings = [...el.parentElement.children].filter((c) => c.matches(groups.join(",")));
    const i = siblings.indexOf(el);
    if (i > 0) el.style.setProperty("--reveal-delay", Math.min(i, 5) * 80 + "ms");
    el.classList.add("reveal");
    io.observe(el);
  });
})();

// 18. Colour mode: every page is dark by default (data-theme="dark" on <html>).
//     One button in the top right switches to light mode, and back again.
//     The choice is remembered as the visitor moves between pages.
(function colourMode() {
  const root = document.documentElement;
  const KEY = "md-mode";
  const SUN = '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>';

  const wrap = document.createElement("div");
  wrap.className = "theme-switch";
  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("aria-label", "Light mode");
  button.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SUN}</svg>`;
  wrap.append(button);

  const show = () => {
    const light = root.getAttribute("data-theme") !== "dark";
    button.setAttribute("aria-pressed", String(light));           // blue while light mode is on
    button.title = light ? "Turn off light mode" : "Light mode";
  };
  button.addEventListener("click", () => {
    const light = root.getAttribute("data-theme") === "dark";     // dark now, so switch to light
    if (light) root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", "dark");
    try { localStorage.setItem(KEY, light ? "light" : "dark"); } catch (e) {}
    show();
  });
  show();

  // top right of the nav, next to LinkedIn
  const header = document.querySelector(".site-header");
  if (!header) { document.body.append(wrap); return; }
  const end = document.createElement("div");
  end.className = "site-header__end";
  const extra = header.querySelector(".site-header__extra");
  if (extra) end.append(extra);
  end.append(wrap);
  header.append(end);

  // Tablets and phones: the page links fold into a menu button beside this one
  const nav = header.querySelector(".site-nav");
  if (!nav) return;
  nav.id = nav.id || "site-menu";
  const menu = document.createElement("button");
  menu.type = "button";
  menu.className = "menu-toggle";
  menu.setAttribute("aria-label", "Menu");
  menu.setAttribute("aria-controls", nav.id);
  menu.setAttribute("aria-expanded", "false");
  menu.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path class="menu-toggle__top" d="M4 8h16"/><path class="menu-toggle__bottom" d="M4 16h16"/></svg>';
  wrap.before(menu);
  const setOpen = (open) => {
    header.classList.toggle("is-menu-open", open);
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "Close menu" : "Menu");
  };
  menu.addEventListener("click", () => setOpen(!header.classList.contains("is-menu-open")));
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) setOpen(false); });
  document.addEventListener("click", (e) => { if (!header.contains(e.target)) setOpen(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && header.classList.contains("is-menu-open")) { setOpen(false); menu.focus(); }
  });
  window.matchMedia("(min-width: 1101px)").addEventListener("change", (e) => { if (e.matches) setOpen(false); });
})();

// 19. Home page nav: the links live in the showcase's left column. Once that
//     column has scrolled away, the same links fade in at the top of the page.
(function tuckTopNav() {
  const sideNav = document.querySelector(".showcase__nav");
  const header = document.querySelector(".site-header");
  if (!sideNav || !header || !("IntersectionObserver" in window)) return;
  header.classList.add("is-nav-tucked");
  new IntersectionObserver(([entry]) => {
    header.classList.toggle("is-nav-tucked", entry.isIntersecting || entry.boundingClientRect.top > 0);
  }, { rootMargin: "-90px 0px 0px 0px" }).observe(sideNav);
})();

// Project pages: the heading picture stays still while the page scrolls up over it.
// Anything still sitting over the picture (top bar, page links on the left) gets dark letters.
const heroTile = document.querySelector(".cs-hero--tile");
if (heroTile) {
  const picture = heroTile.querySelector(".cs-hero__bg");
  const items = [document.querySelector(".site-header"), ...document.querySelectorAll(".side-nav a")].filter(Boolean);
  let queued = false;
  const update = () => {
    queued = false;
    const edge = heroTile.getBoundingClientRect().bottom;      // top of the page sliding up
    const over = items.map((el) => {
      const r = el.getBoundingClientRect();
      return (r.top + r.bottom) / 2 < edge;
    });
    // tablets and phones: the top bar has its own solid background, so it keeps its usual colours
    const barIsSolid = matchMedia("(max-width: 1100px)").matches;
    items.forEach((el, i) => el.classList.toggle("is-on-tile", over[i] && !(barIsSolid && el.matches(".site-header"))));
    picture.style.visibility = edge < 0 ? "hidden" : "";        // fully covered: nothing to draw
  };
  const queue = () => {
    if (!queued) { queued = true; requestAnimationFrame(update); }
  };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  addEventListener("load", queue);
  // Tabbing back to the button in the picture brings the picture back into view
  heroTile.addEventListener("focusin", () => { if (scrollY > 0) scrollTo({ top: 0 }); });
  update();
}

// Opening animation (home page). The head of index.html adds the "intro" class.
//  1. "Nurse" types out, big, in the middle of the screen.
//  2. Scrolling slides "Nurse" to the left, draws an arrow after it, and types
//     "Interaction Designer" where the arrow points.
//     (Tall, narrow screens: "Nurse" moves up instead and the arrow points down.)
//  3. More scrolling carries the heading to its usual place in the top left, and
//     the rest of the page fades in. Scrolling back up plays it all in reverse.
(function openingAnimation() {
  const root = document.documentElement;
  const title = document.querySelector(".showcase__title");
  const intro = document.querySelector(".showcase__intro");
  if (!root.classList.contains("intro") || !title || !intro) { root.classList.remove("intro"); return; }
  window.introStarted = true;

  // Split words into letters, so they can be typed one at a time
  const letters = (el, text) => {
    el.textContent = "";
    return [...text].map((c) => {
      const span = Object.assign(document.createElement("span"), { className: "ch", textContent: c });
      el.append(span);
      return span;
    });
  };
  const words = title.textContent;
  title.setAttribute("aria-label", words);
  const titleChars = letters(title, words);
  titleChars.forEach((c) => c.setAttribute("aria-hidden", "true"));

  const look = getComputedStyle(title);
  const nurse = document.createElement("div");
  nurse.className = "intro-nurse";
  nurse.setAttribute("aria-hidden", "true");
  ["fontFamily", "fontSize", "fontWeight", "letterSpacing", "lineHeight", "textTransform", "color"].forEach((k) => { nurse.style[k] = look[k]; });
  const nurseChars = letters(nurse, "Nurse");

  const svg = "http://www.w3.org/2000/svg";
  const arrow = document.createElementNS(svg, "svg");
  arrow.setAttribute("class", "intro-arrow");
  arrow.setAttribute("aria-hidden", "true");
  const shaft = document.createElementNS(svg, "path");
  const head = document.createElementNS(svg, "path");
  [shaft, head].forEach((p) => { p.setAttribute("pathLength", "1"); p.style.strokeDasharray = "1"; arrow.append(p); });

  const hint = Object.assign(document.createElement("div"), { className: "intro-hint", textContent: "Scroll" });
  hint.setAttribute("aria-hidden", "true");
  document.body.append(nurse, arrow, hint);

  const seg = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));
  const ease = (x) => 1 - Math.pow(1 - x, 3);
  const mix = (a, b, t) => a + (b - a) * t;

  let goal = 0;          // where the scrolling has asked to be, 0 → 1
  let shown = 0;         // where it is drawn, eases towards goal
  let ready = false;     // scrolling only counts once "Nurse" is typed
  let L = null;          // the layout, worked out by measure()
  const timers = [];

  const measure = () => {
    title.style.transform = intro.style.transform = nurse.style.transform = "";
    const box = title.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(title);
    const rects = [...range.getClientRects()];
    const tW = Math.max(...rects.map((r) => r.right)) - box.left;
    const tH = box.height;
    const firstTop = Math.min(...rects.map((r) => r.top));
    const line1 = Math.max(...rects.filter((r) => r.top < firstTop + 4).map((r) => r.bottom)) - box.top;
    const ib = intro.getBoundingClientRect();
    range.selectNodeContents(intro);
    const iW = Math.max(...[...range.getClientRects()].map((r) => r.right)) - ib.left;
    const nb = nurse.getBoundingClientRect();
    const nW = nb.width, nH = nb.height;
    const f = parseFloat(look.fontSize);
    const vw = innerWidth, vh = innerHeight;
    const room = vh - 2 * Math.min(110, vh * 0.14);
    const gap = 0.3 * f;                                  // around the arrow, before scaling
    const stacked = vh > vw * 1.15 && vw < 700;           // tall, narrow screens
    let iScale = Math.max(1, Math.min(1.2, 0.84 * vw / iW));
    const iGap = 1.5 * 16;
    let k, idX, idY, offN, offA, aw, ah;

    if (!stacked) {
      aw = 1.1 * f; ah = 0.5 * f;
      const wideU = nW + gap * 2 + aw + tW;
      k = Math.min(0.66 * vw / wideU, room / tH, 1.6);
      if (k < 1) iScale = 1;
      k = Math.max(0.45, k);
      const tall = tH * k;
      idX = (vw - wideU * k) / 2 + (nW + gap * 2 + aw) * k;
      idY = (vh - tall) / 2;
      iScale = Math.min(iScale, (vw * 0.95 - idX) / iW);
      offN = { x: -(nW + gap * 2 + aw), y: 0 };          // same font and line height: same baseline
      offA = { x: -(gap + aw), y: (nH - ah) / 2 + 0.06 * f };
    } else {
      aw = 0.45 * f; ah = 0.9 * f;
      const highU = nH + gap * 2 + ah + tH;
      iScale = 1;
      k = Math.max(0.45, Math.min(0.7 * vw / Math.max(tW, nW), room / highU, 1.1));
      const tall = highU * k;
      idX = (vw - Math.max(tW, nW) * k) / 2;
      idY = (vh - tall) / 2 + (nH + gap * 2 + ah) * k;
      offN = { x: 0, y: -(nH + gap * 2 + ah) };
      offA = { x: (nW - aw) / 2, y: -(gap + ah) };
    }

    // the arrow, drawn to its own size (before scaling)
    arrow.setAttribute("width", aw);
    arrow.setAttribute("height", ah);
    arrow.setAttribute("viewBox", `0 0 ${aw} ${ah}`);
    const sw = Math.max(2, 0.06 * f);
    arrow.style.strokeWidth = sw;
    const p = sw;                                        // keep the line ends inside the box
    if (!stacked) {
      shaft.setAttribute("d", `M${p} ${ah / 2} H${aw - p}`);
      head.setAttribute("d", `M${aw - ah / 2} ${p} L${aw - p} ${ah / 2} L${aw - ah / 2} ${ah - p}`);
    } else {
      shaft.setAttribute("d", `M${aw / 2} ${p} V${ah - p}`);
      head.setAttribute("d", `M${p} ${ah - aw / 2} L${aw / 2} ${ah - p} L${aw - p} ${ah - aw / 2}`);
    }

    const k0 = Math.max(k, Math.min(0.45 * vw / nW, 0.2 * vh / nH, 2.2));   // "Nurse" on its own, bigger
    L = {
      k, k0, iScale, offN, offA,
      t: { x: box.left, y: box.top, dx: idX - box.left, dy: idY - box.top },
      n0: { x: (vw - nW * k0) / 2, y: (vh - nH * k0) / 2 },
    };
  };

  let typed = -1;
  const typeTitle = (count) => {
    if (count === typed) return;
    typed = count;
    titleChars.forEach((c, n) => {
      c.classList.toggle("on", n < count);
      c.classList.toggle("is-cursor", n === count - 1 && count < titleChars.length);
    });
  };

  const draw = () => {
    if (!L) return;
    const slide = ease(seg(shown, 0, 0.16));
    const drawArrow = seg(shown, 0.1, 0.24);
    const type = seg(shown, 0.22, 0.56);
    const fly = ease(seg(shown, 0.64, 1));
    const fade = seg(shown, 0.64, 0.76);

    const away = 1 - fly;                               // 1 = in the middle, 0 = home
    const s = 1 + (L.k - 1) * away;                     // heading's size right now
    const x = L.t.x + L.t.dx * away, y = L.t.y + L.t.dy * away;
    title.style.transformOrigin = "0 0";
    title.style.transform = `translate(${L.t.dx * away}px, ${L.t.dy * away}px) scale(${s})`;
    intro.style.opacity = seg(fly, 0.3, 1);              // the tagline arrives with the rest of the page
    typeTitle(Math.round(type * titleChars.length));

    // "Nurse" glides from the middle to its spot beside (or above) the heading
    const nx = mix(L.n0.x, x + L.offN.x * s, slide);
    const ny = mix(L.n0.y, y + L.offN.y * s, slide);
    nurse.style.transform = `translate(${nx}px, ${ny}px) scale(${mix(L.k0, s, slide)})`;
    nurse.style.opacity = 1 - fade;
    nurseChars[nurseChars.length - 1].classList.toggle("is-cursor", ready && type === 0);

    arrow.style.transform = `translate(${x + L.offA.x * s}px, ${y + L.offA.y * s}px) scale(${s})`;
    arrow.style.opacity = drawArrow > 0 ? 1 - fade : 0;
    shaft.style.strokeDashoffset = 1 - seg(drawArrow, 0, 0.7);
    head.style.strokeDashoffset = 1 - seg(drawArrow, 0.6, 1);

    root.style.setProperty("--rest", seg(fly, 0.3, 1).toFixed(3));
    hint.style.opacity = ready ? String(Math.max(0, 1 - shown * 12)) : "0";
  };

  const finish = () => {
    timers.forEach(clearTimeout);
    removeEventListener("wheel", onWheel);
    removeEventListener("touchstart", onTouchStart);
    removeEventListener("touchmove", onTouchMove);
    removeEventListener("keydown", onKey);
    removeEventListener("resize", onResize);
    document.fonts.removeEventListener("loadingdone", onResize);
    title.textContent = words;
    title.removeAttribute("aria-label");
    title.removeAttribute("style");
    intro.removeAttribute("style");
    root.style.removeProperty("--rest");
    root.classList.remove("intro");
    nurse.remove();
    arrow.remove();
    hint.remove();
  };

  let frame = null;
  const tick = () => {
    frame = null;
    shown += (goal - shown) * 0.12;
    if (Math.abs(goal - shown) < 0.0005) shown = goal;
    draw();
    if (shown >= 1) return finish();
    if (shown !== goal) frame = requestAnimationFrame(tick);
  };
  const push = (amount) => {
    if (!ready) { typeNurseNow(); return; }               // impatient? finish typing "Nurse" first
    goal = Math.min(1, Math.max(0, goal + amount / Math.max(1400, innerHeight * 2.2)));
    if (!frame) frame = requestAnimationFrame(tick);
  };

  const onWheel = (e) => { e.preventDefault(); push(e.deltaY * (e.deltaMode === 1 ? 16 : 1)); };
  let touchY = null;
  const onTouchStart = (e) => { touchY = e.touches[0].clientY; };
  const onTouchMove = (e) => {
    e.preventDefault();
    const y = e.touches[0].clientY;
    if (touchY !== null) push((touchY - y) * 2);
    touchY = y;
  };
  const onKey = (e) => {
    const steps = { ArrowDown: 150, PageDown: 500, " ": 500, End: 5000, ArrowUp: -150, PageUp: -500, Home: -5000 };
    if (e.key === "Tab") return finish();               // keyboard users get the page straight away
    if (e.key in steps) { e.preventDefault(); push(steps[e.key]); }
  };
  const onResize = () => { measure(); draw(); };

  const setNurse = (count) => nurseChars.forEach((c, n) => {
    c.classList.toggle("on", n < count);
    c.classList.toggle("is-cursor", n === count - 1);
  });
  const typeNurseNow = () => {
    timers.forEach(clearTimeout);
    setNurse(nurseChars.length);
    ready = true;
    draw();
  };

  const start = () => {
    measure();
    typeTitle(0);
    draw();
    nurseChars.forEach((_, n) => timers.push(setTimeout(() => setNurse(n + 1), 500 + n * 160)));
    timers.push(setTimeout(typeNurseNow, 500 + nurseChars.length * 160 + 400));
  };

  addEventListener("wheel", onWheel, { passive: false });
  addEventListener("touchstart", onTouchStart, { passive: true });
  addEventListener("touchmove", onTouchMove, { passive: false });
  addEventListener("keydown", onKey);
  addEventListener("resize", onResize);
  document.fonts.addEventListener("loadingdone", onResize);   // fonts arriving late change the sizes
  // Wait for the fonts, so the big words are measured at their real size
  Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]).then(start);
})();

// Home heading as a canvas: the cursor works like a paintbrush, painting the blue
// gradient onto the letters wherever it passes. Each stroke lingers, then fades.
// (Without a mouse, or with reduced motion, hovering simply shows the whole gradient.)
(function paintbrushHeading() {
  const title = document.querySelector(".home .showcase__title");
  if (!title || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  title.classList.add("is-brush");

  const LIFE = 1000;        // how long a stroke stays, in milliseconds
  const MAX = 90;           // most dabs of paint at once
  let dabs = [];
  let last = null;
  let frame = null;

  const draw = () => {
    frame = null;
    const now = performance.now();
    dabs = dabs.filter((d) => now - d.t < LIFE);
    if (!dabs.length) { title.style.removeProperty("--paint"); return; }
    title.style.setProperty("--paint", dabs.map((d) => {
      const a = (1 - (now - d.t) / LIFE) ** 0.6;        // fades out gently at the end
      return `radial-gradient(circle ${d.r}px at ${d.x}px ${d.y}px, rgba(0,0,0,${a.toFixed(2)}) 0%, rgba(0,0,0,${(a * 0.7).toFixed(2)}) 45%, transparent 100%)`;
    }).join(","));
    frame = requestAnimationFrame(draw);
  };

  title.addEventListener("pointermove", (e) => {
    if (document.documentElement.classList.contains("intro")) return;
    const box = title.getBoundingClientRect();
    const r = parseFloat(getComputedStyle(title).fontSize) * 0.4;    // brush size
    const x = e.clientX - box.left, y = e.clientY - box.top;
    const now = performance.now();
    // fill in between fast movements, so the stroke stays unbroken
    const from = last && now - last.t < 120 ? last : { x, y };
    const steps = Math.max(1, Math.ceil(Math.hypot(x - from.x, y - from.y) / (r * 0.4)));
    for (let s = 1; s <= steps; s += 1) {
      dabs.push({ x: from.x + (x - from.x) * (s / steps), y: from.y + (y - from.y) * (s / steps), r, t: now });
    }
    if (dabs.length > MAX) dabs = dabs.slice(-MAX);
    last = { x, y, t: now };
    if (!frame) frame = requestAnimationFrame(draw);
  });
  title.addEventListener("pointerleave", () => { last = null; });
})();


// Case study contents as a progress line: the blue part of the line grows as
// you scroll, reaching each section's dot when that section starts.
(() => {
  const list = document.querySelector(".toc__list");
  if (!list) return;
  const links = [...list.querySelectorAll(":scope > li > a[href^='#']")];
  const targets = links.map((a) => {
    const el = document.getElementById(a.getAttribute("href").slice(1));
    return el ? el.closest("section") || el : null;
  });
  if (!links.length || targets.includes(null)) return;

  const draw = () => {
    const box = list.getBoundingClientRect();
    const ys = links.map((a) => { const r = a.getBoundingClientRect(); return r.top + r.height / 2 - box.top; });
    const line = window.innerHeight * 0.3;
    const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    let reached = -1;
    targets.forEach((t, i) => { if (t.getBoundingClientRect().top <= line) reached = i; });
    if (atEnd) reached = targets.length - 1;

    let fill = ys[0];
    if (reached >= 0) {
      fill = ys[reached];
      const next = targets[reached + 1];
      if (next && !atEnd) {
        const start = targets[reached].getBoundingClientRect().top;
        const end = next.getBoundingClientRect().top;
        const p = Math.min(1, Math.max(0, (line - start) / (end - start)));
        fill += p * (ys[reached + 1] - ys[reached]);
      }
    }
    list.style.setProperty("--line-top", `${ys[0]}px`);
    list.style.setProperty("--line-h", `${ys[ys.length - 1] - ys[0]}px`);
    list.style.setProperty("--fill", `${fill - ys[0]}px`);
    links.forEach((a, i) => a.parentElement.classList.toggle("is-reached", i <= reached));
  };

  let ticking = false;
  const queue = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { draw(); ticking = false; }); } };
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", queue);
  if (document.fonts) document.fonts.ready.then(draw);
  draw();
})();
