(function () {
  var CARD_BASE = "https://raw.githubusercontent.com/DoodleBun/wafrcardbooyahtcgpreview/main/";
  var ICON_BASE = "https://raw.githubusercontent.com/DoodleBun/booyahstuff/main/";
  var ALL_ARTISTS_ICON = "NikkiYay.png";

  var ARTISTS = [
    { name: "Aperture Plushies", icon: "Aperture.jpg", profileUrl: "https://booyahtcg.com/#apertureplushies", volumes: [{ id: "ap", label: "Volume 1", n: 18 }] },
    { name: "B.A",               icon: "ba.jpg",       profileUrl: "https://booyahtcg.com/#ba",                volumes: [{ id: "ba", label: "Volume 1", n: 10 }] },
    { name: "Beeps Creatures",   icon: "Beep.jpg",     profileUrl: "https://booyahtcg.com/#beeps-creatures",  volumes: [{ id: "be", label: "Volume 1", n: 10 }] },
    { name: "CORKiE",            icon: "Co.jpg",       profileUrl: "https://booyahtcg.com/#corkie",           volumes: [{ id: "co", label: "Volume 1", n: 10 }] },
    { name: "Dead Bois",         icon: "de.jpg",       profileUrl: "https://booyahtcg.com/#deadbois",         volumes: [{ id: "de", label: "Volume 1", n: 10 }] },
    {
      name: "DoodleBun",
      icon: "do.jpg",
      profileUrl: "https://booyahtcg.com/#doodlebun",
      volumes: [
        { id: "do",  label: "Volume 1", n: 18 },
        { id: "do2", label: "Volume 2", n: 18 }
      ]
    },
    {
      name: "Feral Foliage",
      icon: "fe.jpg",
      profileUrl: "https://booyahtcg.com/#feralfoliage",
      volumes: [
        { id: "fe",  label: "Volume 1", n: 10 },
        { id: "fe2", label: "Volume 2", n: 10 },
        { id: "fe3", label: "Volume 3", n: 10 }
      ]
    },
    { name: "Kaladania",         icon: "ka.jpg",       profileUrl: "https://booyahtcg.com/#kaladania",        volumes: [{ id: "ka", label: "Volume 1", n: 10 }] },
    { name: "Kirava1",           icon: "ki.jpg",       profileUrl: "https://booyahtcg.com/#kirava1",          volumes: [{ id: "ki", label: "Volume 1", n: 10 }] },
    { name: "M.McRobo",          icon: "mc.png",       profileUrl: "https://booyahtcg.com/#mmcrobo",          volumes: [{ id: "mm", label: "Volume 1", n: 10 }] },
    { name: "Valkyrie Art",      icon: "va.jpg",       profileUrl: "https://booyahtcg.com/#valkyrieart",      volumes: [{ id: "va", label: "Volume 1", n: 10 }] },
    { name: "Zenelionn",         icon: "ze.jpg",       profileUrl: "https://booyahtcg.com/#zenelionn",        volumes: [{ id: "ze", label: "Volume 1", n: 10 }] }
  ];

  var WINDOW_RADIUS = 5;
  var PERSPECTIVE = 1400;
  var Z_STEP = 95;
  var spacingCache = 0;

  var state = {
    artistIdx: -1,
    volumeIdx: 0,
    slideIdx: 0,
    viewMode: "carousel",
    azFilter: "ALL",
    searchQuery: "",
    justSwiped: false,
    cards: []
  };

  // Continuous scroll state for 60fps smooth wheel & mobile touch
  var scrollPos = 0;
  var targetPos = 0;
  var animRaf = 0;
  var isDraggingTouch = false;

  var slideMap = {};
  var thumbEls = [];
  var activeThumbIdx = -1;
  var thumbObserver = null;
  var gridObserver = null;
  var gridDirty = true;

  // Scoped modal references (avoids duplicate-ID conflicts on Carrd)
  var inspectorModalEl = null;
  var inspectorImgEl = null;
  var inspectorInnerEl = null;
  var azModalEl = null;
  var inspectorIdx = 0;
  var inspectorZoom = 1;
  var carouselSyncPending = false;

  function getVisibleRadius() {
    var w = window.innerWidth;
    if (w <= 600) return 0;   // Mobile portrait: 1 card
    if (w <= 1024) return 2;  // Tablet / landscape: 5 cards
    return 3;                 // Desktop: 7 cards
  }

  function pad(n) {
    return n < 10 ? "0" + n : "" + n;
  }

  function wrapIndex(idx, total) {
    if (total <= 0) return 0;
    return ((idx % total) + total) % total;
  }

  function makeImg(src, alt) {
    var img = document.createElement("img");
    img.decoding = "async";
    img.draggable = false;
    img.alt = alt || "";
    img.src = src;
    return img;
  }

  function buildCardsForSelection() {
    var list = [];
    if (state.artistIdx === -1) {
      ARTISTS.forEach(function (artist) {
        if (!artist.volumes) return;
        artist.volumes.forEach(function (vol) {
          for (var i = 1; i <= vol.n; i++) {
            list.push({
              url: CARD_BASE + vol.id + "_" + pad(i) + ".png",
              alt: artist.name + " " + vol.label + " Card #" + i,
              label: artist.name + " • #" + i,
              artist: artist
            });
          }
        });
      });
      state.cards = list;
      return;
    }

    var artist = ARTISTS[state.artistIdx];
    var vol = artist.volumes[state.volumeIdx] || artist.volumes[0];
    for (var i = 1; i <= vol.n; i++) {
      list.push({
        url: CARD_BASE + vol.id + "_" + pad(i) + ".png",
        alt: artist.name + " " + vol.label + " Card #" + i,
        label: vol.label + " • #" + i,
        artist: artist
      });
    }
    state.cards = list;
  }

  function initCarousel() {
    var root = document.getElementById("booyahCarouselRoot");
    if (!root) return;

    var scope = root.parentNode || document;
    inspectorModalEl = scope.querySelector("#booyahInspectorModal") || document.getElementById("booyahInspectorModal");
    azModalEl = scope.querySelector("#byAzModal") || document.getElementById("byAzModal");

    if (inspectorModalEl) {
      inspectorImgEl = inspectorModalEl.querySelector("#booyahInspectorImg");
      inspectorInnerEl = inspectorModalEl.querySelector("#booyahInspectorInner");
      if (inspectorModalEl.parentNode !== document.body) {
        document.body.appendChild(inspectorModalEl);
      }
    }
    if (azModalEl && azModalEl.parentNode !== document.body) {
      document.body.appendChild(azModalEl);
    }

    renderAzBar();
    renderArtistGrid();
    applyArtistFilters();
    bindAzModal();
    bindArtistSearch();
    bindViewToggle();
    bindCarouselArrows();
    bindTrackClicks();
    bindThumbClicks();
    bindGridClicks();
    bindSwipeAndDrag();
    bindInspectorEvents();
    selectArtist(-1);
  }

  /* -------------------------------------------------------------
     A-Z POPUP WINDOW + INTEGRATED SEARCH
     ------------------------------------------------------------- */
  function openAzModal() {
    if (!azModalEl) return;
    if (azModalEl.parentNode !== document.body) {
      document.body.appendChild(azModalEl);
    }
    azModalEl.classList.add("open");
    document.documentElement.classList.add("booyah-modal-open");
    document.body.classList.add("booyah-modal-open");
  }

  function closeAzModal() {
    if (!azModalEl) return;
    azModalEl.classList.remove("open");
    document.documentElement.classList.remove("booyah-modal-open");
    document.body.classList.remove("booyah-modal-open");
  }

  function bindAzModal() {
    var trigger = document.getElementById("byAzTriggerBtn");
    var closeBtn = azModalEl ? azModalEl.querySelector("#byAzCloseBtn") : document.getElementById("byAzCloseBtn");

    if (trigger) trigger.addEventListener("click", openAzModal);
    if (closeBtn) closeBtn.addEventListener("click", closeAzModal);
    if (azModalEl) {
      azModalEl.addEventListener("click", function (e) {
        if (e.target === azModalEl) closeAzModal();
      });
    }
  }

  function renderAzBar() {
    var bar = azModalEl ? azModalEl.querySelector("#byAzBar") : document.getElementById("byAzBar");
    if (!bar) return;
    bar.innerHTML = "";

    var availableLetters = {};
    ARTISTS.forEach(function (a) {
      var ch = (a.name || "").trim().charAt(0).toUpperCase();
      if (ch) availableLetters[ch] = true;
    });

    "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach(function (letter) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "by-az-btn";
      btn.textContent = letter;
      btn.setAttribute("data-letter", letter);
      btn.disabled = !availableLetters[letter];
      btn.addEventListener("click", function () {
        state.azFilter = (state.azFilter === letter) ? "ALL" : letter;
        updateAzButtons();
        applyArtistFilters();
      });
      bar.appendChild(btn);
    });

    var allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = "by-az-btn active";
    allBtn.textContent = "ALL";
    allBtn.setAttribute("data-letter", "ALL");
    allBtn.addEventListener("click", function () {
      state.azFilter = "ALL";
      updateAzButtons();
      applyArtistFilters();
      selectArtist(-1);
    });
    bar.appendChild(allBtn);
  }

  function updateAzButtons() {
    if (!azModalEl) return;
    azModalEl.querySelectorAll(".by-az-btn").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-letter") === state.azFilter);
    });
  }

  function renderArtistGrid() {
    var grid = azModalEl ? azModalEl.querySelector("#byArtistGrid") : document.getElementById("byArtistGrid");
    if (!grid) return;
    grid.innerHTML = "";

    ARTISTS.forEach(function (artist, idx) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "by-artist-card" + (idx === state.artistIdx ? " active" : "");
      btn.setAttribute("data-artist-idx", idx);
      btn.setAttribute("data-artist-name", artist.name.toLowerCase());
      btn.innerHTML =
        '<img class="by-artist-card-avatar" src="' + (ICON_BASE + artist.icon) + '" alt="' + artist.name + '" loading="lazy" decoding="async">' +
        '<span class="by-artist-card-name">' + artist.name + '</span>';

      btn.addEventListener("click", function () {
        selectArtist(idx);
        closeAzModal();
      });
      grid.appendChild(btn);
    });
  }

  function bindArtistSearch() {
    var scope = azModalEl || document;
    var wrap = scope.querySelector("#byArtistSearchWrap");
    var btn = scope.querySelector("#byArtistSearchBtn");
    var input = scope.querySelector("#byArtistSearchInput");
    if (!wrap || !btn || !input) return;

    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      var isOpen = wrap.classList.toggle("open");
      if (isOpen) {
        input.focus();
      } else {
        input.value = "";
        state.searchQuery = "";
        applyArtistFilters();
      }
    });

    input.addEventListener("input", function () {
      state.searchQuery = (input.value || "").trim().toLowerCase();
      applyArtistFilters();
    });
  }

  function applyArtistFilters() {
    if (!azModalEl) return;
    var q = state.searchQuery;
    var letter = state.azFilter;
    azModalEl.querySelectorAll(".by-artist-card").forEach(function (card) {
      var name = card.getAttribute("data-artist-name") || "";
      var matchesSearch = !q || name.indexOf(q) !== -1;
      var matchesAz = q ? true : (letter === "ALL" || name.charAt(0).toUpperCase() === letter);
      card.classList.toggle("is-filtered-out", !(matchesSearch && matchesAz));
    });
  }

  function selectArtist(idx) {
    if (idx < -1 || idx >= ARTISTS.length) return;
    state.artistIdx = idx;
    state.volumeIdx = 0;
    state.slideIdx = 0;
    scrollPos = 0;
    targetPos = 0;

    if (azModalEl) {
      azModalEl.querySelectorAll(".by-artist-card").forEach(function (c) {
        var cIdx = parseInt(c.getAttribute("data-artist-idx"), 10);
        c.classList.toggle("active", cIdx === idx);
      });
    }

    renderDeck();
    renderStageHeader();
  }

  /* -------------------------------------------------------------
     STAGE HEADER ("All Artists" + NikkiYay.png when ALL is active)
     ------------------------------------------------------------- */
  function renderStageHeader() {
    var avatar = document.getElementById("byActiveAvatar");
    var title = document.getElementById("byActiveTitle");
    var profileLink = document.getElementById("byProfileLink");
    var volumeTabs = document.getElementById("byVolumeTabs");

    if (state.artistIdx === -1) {
      if (avatar) {
        avatar.src = ICON_BASE + ALL_ARTISTS_ICON;
        avatar.alt = "All Artists";
      }
      if (title) title.textContent = "All Artists";
      if (profileLink) {
        profileLink.removeAttribute("href");
        profileLink.removeAttribute("target");
        profileLink.classList.add("is-static");
        profileLink.classList.add("is-all-artists");
      }
      if (volumeTabs) {
        volumeTabs.innerHTML = "";
        volumeTabs.style.display = "none";
      }
      return;
    }

    var artist = ARTISTS[state.artistIdx];
    if (avatar) {
      avatar.src = ICON_BASE + artist.icon;
      avatar.alt = artist.name;
    }
    if (title) title.textContent = artist.name;
    if (profileLink) {
      profileLink.setAttribute("href", artist.profileUrl || "#");
      profileLink.target = "_blank";
      profileLink.rel = "noopener noreferrer";
      profileLink.classList.remove("is-static");
      profileLink.classList.remove("is-all-artists");
    }

    if (volumeTabs) {
      volumeTabs.innerHTML = "";
      if (artist.volumes.length > 1) {
        volumeTabs.style.display = "inline-flex";
        artist.volumes.forEach(function (vol, vIdx) {
          var vBtn = document.createElement("button");
          vBtn.type = "button";
          vBtn.className = "by-volume-tab" + (vIdx === state.volumeIdx ? " active" : "");
          vBtn.textContent = vol.label;
          vBtn.addEventListener("click", function () {
            state.volumeIdx = vIdx;
            state.slideIdx = 0;
            scrollPos = 0;
            targetPos = 0;
            renderDeck();
            renderStageHeader();
          });
          volumeTabs.appendChild(vBtn);
        });
      } else {
        volumeTabs.style.display = "none";
      }
    }
  }

  /* -------------------------------------------------------------
     CONTINUOUS 60FPS CAROUSEL ENGINE
     ------------------------------------------------------------- */
  function renderDeck() {
    buildCardsForSelection();
    clearSlides();
    renderThumbStrip();
    gridDirty = true;
    if (state.viewMode === "grid") {
      renderGridView();
    } else {
      renderCarouselFrame();
    }
  }

  function clearSlides() {
    var track = document.getElementById("byCarouselTrack");
    if (track) track.innerHTML = "";
    slideMap = {};
  }

  function createSlide(idx) {
    var card = state.cards[idx];
    var slide = document.createElement("div");
    slide.className = "by-slide";
    slide.setAttribute("data-idx", idx);

    var shield = document.createElement("div");
    shield.className = "by-card-shield";

    var img = makeImg(card.url, card.alt);
    slide.appendChild(img);
    slide.appendChild(shield);

    slide._ready = false;
    var markReady = function () {
      if (!slide._ready) {
        slide._ready = true;
        renderCarouselFrame();
      }
    };
    if (img.decode) {
      img.decode().then(markReady, markReady);
    } else {
      img.addEventListener("load", markReady);
      img.addEventListener("error", markReady);
    }
    return slide;
  }

  function bindTrackClicks() {
    var track = document.getElementById("byCarouselTrack");
    if (!track) return;
    track.addEventListener("click", function (e) {
      var slide = e.target.closest(".by-slide");
      if (!slide || state.justSwiped) return;
      var idx = parseInt(slide.getAttribute("data-idx"), 10);
      if (idx === state.slideIdx) {
        openCardInspector(idx);
      } else {
        goToSlide(idx);
      }
    });
  }

  function getSpacing(track, visRadius) {
    if (spacingCache) return spacingCache;
    if (visRadius === 0) {
      spacingCache = 265;
      return spacingCache;
    }
    var mobile = window.innerWidth <= 720;
    var ideal = mobile ? 145 : 235;
    var vw = track.clientWidth;
    if (!vw) return ideal;
    var cardW = mobile ? 265 : 420;
    var outerScale = Math.max(0.56, 1 - visRadius * 0.11);
    var outerHalf = (cardW * outerScale * Math.cos(16 * Math.PI / 180)) / 2;
    var persp = PERSPECTIVE / (PERSPECTIVE + Z_STEP * visRadius);
    var maxSpacing = ((vw / 2 - 8) / persp - outerHalf) / visRadius;
    spacingCache = Math.max(40, Math.min(ideal, maxSpacing));
    return spacingCache;
  }

  function positionSlideContinuous(slide, idx, curFloat, total, spacing, visRadius) {
    var offset = idx - curFloat;
    if (total > 1) {
      while (offset > total / 2) offset -= total;
      while (offset < -total / 2) offset += total;
    }
    var abs = Math.abs(offset);
    var isCenter = abs < 0.35;

    slide.classList.toggle("is-center", isCenter);

    if (abs > visRadius + 0.5) {
      slide.style.opacity = "0";
      slide.style.pointerEvents = "none";
      slide.style.zIndex = "0";
      slide.style.transform = "translate3d(" + (offset * spacing) + "px, 0, -400px) translate(-50%, -50%) scale(0.5)";
      return;
    }

    var tx = offset * spacing;
    var tz = -abs * Z_STEP;
    var rotY = Math.max(-16, Math.min(16, -offset * 16));
    var scale = Math.max(0.56, 1 - abs * 0.11);

    slide.style.zIndex = String(Math.round(20 - abs));
    slide.style.opacity = slide._ready ? "1" : "0";
    slide.style.pointerEvents = slide._ready ? "auto" : "none";
    slide.style.transform =
      "translate3d(" + tx.toFixed(1) + "px, 0, " + tz.toFixed(1) + "px) translate(-50%, -50%) rotateY(" + rotY.toFixed(2) + "deg) scale(" + scale.toFixed(3) + ")";
  }

  function renderCarouselFrame() {
    var track = document.getElementById("byCarouselTrack");
    var total = state.cards.length;
    if (!track || total === 0 || state.viewMode === "grid") return;

    var visRadius = getVisibleRadius();
    var spacing = getSpacing(track, visRadius);
    var centerIdx = wrapIndex(Math.round(scrollPos), total);
    state.slideIdx = centerIdx;

    var winRadius = Math.max(visRadius + 2, WINDOW_RADIUS);
    var needed = {};
    for (var d = -winRadius; d <= winRadius; d++) {
      needed[wrapIndex(centerIdx + d, total)] = true;
    }

    Object.keys(slideMap).forEach(function (key) {
      if (!needed[key]) {
        var old = slideMap[key];
        if (old.parentNode) old.parentNode.removeChild(old);
        delete slideMap[key];
      }
    });

    Object.keys(needed).forEach(function (key) {
      var idx = parseInt(key, 10);
      var slide = slideMap[idx];
      if (!slide) {
        slide = createSlide(idx);
        slideMap[idx] = slide;
        track.appendChild(slide);
      }
      positionSlideContinuous(slide, idx, scrollPos, total, spacing, visRadius);
    });

    if (activeThumbIdx !== centerIdx) {
      if (thumbEls[activeThumbIdx]) thumbEls[activeThumbIdx].classList.remove("active");
      var t = thumbEls[centerIdx];
      if (t) {
        t.classList.add("active");
        centerThumb(t);
      }
      activeThumbIdx = centerIdx;
    }
  }

  function startCarouselAnim() {
    if (animRaf) return;
    function tick() {
      var diff = targetPos - scrollPos;
      if (isDraggingTouch) {
        scrollPos = targetPos;
        renderCarouselFrame();
        animRaf = requestAnimationFrame(tick);
        return;
      }

      if (Math.abs(diff) < 0.004) {
        scrollPos = targetPos;
        renderCarouselFrame();
        animRaf = 0;
        return;
      }

      scrollPos += diff * 0.28;
      renderCarouselFrame();
      animRaf = requestAnimationFrame(tick);
    }
    animRaf = requestAnimationFrame(tick);
  }

  function goToSlide(idx) {
    var total = state.cards.length;
    if (total === 0) return;
    var curRounded = Math.round(targetPos);
    var curWrapped = wrapIndex(curRounded, total);
    var delta = idx - curWrapped;
    if (delta > total / 2) delta -= total;
    if (delta < -total / 2) delta += total;
    targetPos = curRounded + delta;
    startCarouselAnim();
  }

  /* -------------------------------------------------------------
     THUMBNAIL STRIP
     ------------------------------------------------------------- */
  function renderThumbStrip() {
    var strip = document.getElementById("byThumbStrip");
    if (!strip) return;

    if (thumbObserver) {
      thumbObserver.disconnect();
      thumbObserver = null;
    }
    strip.innerHTML = "";
    thumbEls = [];
    activeThumbIdx = -1;

    var hasIO = "IntersectionObserver" in window;
    if (hasIO) {
      thumbObserver = new IntersectionObserver(onThumbVisibility, {
        root: strip,
        rootMargin: "0px 240px 0px 240px"
      });
    }

    var frag = document.createDocumentFragment();
    state.cards.forEach(function (card, idx) {
      var thumb = document.createElement("button");
      thumb.type = "button";
      thumb.className = "by-thumb";
      thumb.setAttribute("data-idx", idx);
      thumb.setAttribute("data-src", card.url);
      thumb.setAttribute("aria-label", card.alt);
      if (!hasIO) thumb.appendChild(makeImg(card.url, ""));
      frag.appendChild(thumb);
      thumbEls.push(thumb);
    });
    strip.appendChild(frag);

    if (thumbObserver) {
      thumbEls.forEach(function (t) { thumbObserver.observe(t); });
    }
  }

  function onThumbVisibility(entries) {
    entries.forEach(function (entry) {
      var btn = entry.target;
      var img = btn.firstChild;
      if (entry.isIntersecting) {
        if (!img) btn.appendChild(makeImg(btn.getAttribute("data-src"), ""));
      } else if (img) {
        btn.removeChild(img);
      }
    });
  }

  function bindThumbClicks() {
    var strip = document.getElementById("byThumbStrip");
    if (!strip) return;
    strip.addEventListener("click", function (e) {
      var btn = e.target.closest(".by-thumb");
      if (btn) goToSlide(parseInt(btn.getAttribute("data-idx"), 10));
    });
  }

  function centerThumb(thumb) {
    var strip = document.getElementById("byThumbStrip");
    if (!strip || !thumb || !strip.offsetParent) return;
    strip.scrollLeft = Math.max(0, thumb.offsetLeft - (strip.clientWidth - thumb.offsetWidth) / 2);
  }

  /* -------------------------------------------------------------
     GRID VIEW
     ------------------------------------------------------------- */
  function renderGridView() {
    var grid = document.getElementById("byGridView");
    if (!grid) return;

    if (gridObserver) {
      gridObserver.disconnect();
      gridObserver = null;
    }
    grid.innerHTML = "";
    gridDirty = false;

    var hasIO = "IntersectionObserver" in window;
    if (hasIO) {
      gridObserver = new IntersectionObserver(onGridVisibility, { rootMargin: "700px 0px" });
    }

    var frag = document.createDocumentFragment();
    state.cards.forEach(function (card, idx) {
      var item = document.createElement("div");
      item.className = "by-grid-card";
      item.setAttribute("data-idx", idx);
      item.setAttribute("data-src", card.url);
      item.setAttribute("data-alt", card.alt);
      if (!hasIO) item.appendChild(makeImg(card.url, card.alt));

      var shield = document.createElement("div");
      shield.className = "by-card-shield";
      item.appendChild(shield);
      frag.appendChild(item);
    });
    grid.appendChild(frag);

    if (gridObserver) {
      Array.prototype.forEach.call(grid.children, function (el) { gridObserver.observe(el); });
    }
  }

  function onGridVisibility(entries) {
    entries.forEach(function (entry) {
      var item = entry.target;
      var img = item.querySelector("img");
      if (entry.isIntersecting) {
        if (!img) {
          item.insertBefore(
            makeImg(item.getAttribute("data-src"), item.getAttribute("data-alt")),
            item.firstChild
          );
        }
      } else if (img) {
        item.removeChild(img);
      }
    });
  }

  function bindGridClicks() {
    var grid = document.getElementById("byGridView");
    if (!grid) return;
    grid.addEventListener("click", function (e) {
      var item = e.target.closest(".by-grid-card");
      if (item) openCardInspector(parseInt(item.getAttribute("data-idx"), 10));
    });
  }

  function bindViewToggle() {
    var btns = document.querySelectorAll(".by-view-btn");
    var stageWrap = document.getElementById("byCarouselStageWrap");
    var gridView = document.getElementById("byGridView");

    btns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var mode = btn.getAttribute("data-view");
        state.viewMode = mode;
        btns.forEach(function (b) { b.classList.toggle("active", b === btn); });
        if (stageWrap) stageWrap.classList.toggle("is-hidden", mode === "grid");
        if (gridView) gridView.classList.toggle("active", mode === "grid");

        if (mode === "grid") {
          clearSlides();
          if (gridDirty) renderGridView();
        } else {
          activeThumbIdx = -1;
          spacingCache = 0;
          renderCarouselFrame();
        }
      });
    });
  }

  function bindCarouselArrows() {
    var prev = document.getElementById("byCarouselPrev");
    var next = document.getElementById("byCarouselNext");
    if (prev) prev.addEventListener("click", function () { targetPos = Math.round(targetPos) - 1; startCarouselAnim(); });
    if (next) next.addEventListener("click", function () { targetPos = Math.round(targetPos) + 1; startCarouselAnim(); });

    window.addEventListener("resize", function () {
      spacingCache = 0;
      renderCarouselFrame();
    }, { passive: true });
  }

  /* -------------------------------------------------------------
     SMOOTH TOUCH & INSTANT-STOP WHEEL SCROLLING
     ------------------------------------------------------------- */
  function bindSwipeAndDrag() {
    var viewport = document.getElementById("byCarouselViewport");
    if (!viewport) return;

    var startX = 0;
    var startY = 0;
    var startScrollPos = 0;
    var lastX = 0;
    var lastTime = 0;
    var velocity = 0;
    var tracking = false;
    var isHorizontalSwipe = false;

    viewport.addEventListener("touchstart", function (e) {
      if (e.touches.length === 1) {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        lastX = startX;
        lastTime = Date.now();
        velocity = 0;
        startScrollPos = scrollPos;
        tracking = true;
        isHorizontalSwipe = false;
      }
    }, { passive: true });

    viewport.addEventListener("touchmove", function (e) {
      if (!tracking || e.touches.length !== 1) return;
      var curX = e.touches[0].clientX;
      var curY = e.touches[0].clientY;
      var dx = curX - startX;
      var dy = curY - startY;

      if (!isHorizontalSwipe && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
        isHorizontalSwipe = true;
        isDraggingTouch = true;
        state.justSwiped = true;
        startCarouselAnim();
      }
      if (!isHorizontalSwipe) return;

      e.preventDefault();

      var now = Date.now();
      var dt = Math.max(1, now - lastTime);
      velocity = (curX - lastX) / dt;
      lastX = curX;
      lastTime = now;

      var sensitivity = window.innerWidth <= 600 ? 150 : 110;
      targetPos = startScrollPos - dx / sensitivity;
    }, { passive: false });

    function finishTouch() {
      if (!tracking) return;
      tracking = false;
      isDraggingTouch = false;
      if (isHorizontalSwipe) {
        var boost = Math.abs(velocity) > 0.25 ? -velocity * 1.4 : 0;
        targetPos = Math.round(targetPos + boost);
        startCarouselAnim();
        setTimeout(function () { state.justSwiped = false; }, 160);
      }
    }

    viewport.addEventListener("touchend", finishTouch, { passive: true });
    viewport.addEventListener("touchcancel", finishTouch, { passive: true });

    var mouseDown = false;
    var mouseStartX = 0;
    viewport.addEventListener("mousedown", function (e) {
      if (e.target.closest(".by-nav-arrow")) return;
      mouseDown = true;
      mouseStartX = e.clientX;
    });

    window.addEventListener("mouseup", function (e) {
      if (!mouseDown) return;
      mouseDown = false;
      var dx = e.clientX - mouseStartX;
      if (Math.abs(dx) > 35) {
        state.justSwiped = true;
        var steps = Math.max(1, Math.round(Math.abs(dx) / 140));
        targetPos = Math.round(targetPos) + (dx < 0 ? steps : -steps);
        startCarouselAnim();
        setTimeout(function () { state.justSwiped = false; }, 160);
      }
    });

    // Smooth wheel scroll that stops immediately when wheel stops
    var wheelSnapTimer = null;
    viewport.addEventListener("wheel", function (e) {
      var delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 2) return;
      e.preventDefault();

      targetPos += delta * 0.0085;
      startCarouselAnim();

      clearTimeout(wheelSnapTimer);
      wheelSnapTimer = setTimeout(function () {
        targetPos = Math.round(targetPos);
        startCarouselAnim();
      }, 65);
    }, { passive: false });
  }

  /* -------------------------------------------------------------
     ZOOMED LIGHTBOX INSPECTOR + SCROLL-WHEEL ZOOM (1x - 3.5x)
     ------------------------------------------------------------- */
  function applyInspectorZoom(originX, originY) {
    if (!inspectorInnerEl) return;
    if (originX !== undefined && originY !== undefined) {
      inspectorInnerEl.style.transformOrigin = originX + "% " + originY + "%";
    } else if (inspectorZoom <= 1) {
      inspectorInnerEl.style.transformOrigin = "50% 50%";
    }
    inspectorInnerEl.style.transform = "scale(" + inspectorZoom.toFixed(2) + ")";
  }

  function openCardInspector(idx) {
    if (!inspectorModalEl || !inspectorImgEl || state.cards.length === 0) return;

    if (inspectorModalEl.parentNode !== document.body) {
      document.body.appendChild(inspectorModalEl);
    }

    inspectorIdx = idx;
    inspectorZoom = 1;
    applyInspectorZoom(50, 50);
    inspectorImgEl.src = state.cards[inspectorIdx].url;
    inspectorImgEl.alt = state.cards[inspectorIdx].alt;

    inspectorModalEl.style.display = "flex";
    inspectorModalEl.style.opacity = "1";
    inspectorModalEl.style.pointerEvents = "auto";
    inspectorModalEl.classList.add("open");
    document.documentElement.classList.add("booyah-modal-open");
    document.body.classList.add("booyah-modal-open");
  }

  function closeCardInspector() {
    if (inspectorModalEl) {
      inspectorModalEl.classList.remove("open");
      inspectorModalEl.style.opacity = "0";
      inspectorModalEl.style.pointerEvents = "none";
      inspectorModalEl.style.display = "none";
    }
    inspectorZoom = 1;
    applyInspectorZoom(50, 50);
    if (inspectorImgEl) inspectorImgEl.removeAttribute("src");
    document.documentElement.classList.remove("booyah-modal-open");
    document.body.classList.remove("booyah-modal-open");
    if (carouselSyncPending) {
      carouselSyncPending = false;
      renderCarouselFrame();
    }
  }

  window.closeCardInspector = closeCardInspector;

  function stepInspector(delta, e) {
    if (e) e.stopPropagation();
    if (state.cards.length === 0) return;
    inspectorIdx = wrapIndex(inspectorIdx + delta, state.cards.length);
    inspectorZoom = 1;
    applyInspectorZoom(50, 50);
    if (inspectorImgEl) {
      inspectorImgEl.src = state.cards[inspectorIdx].url;
      inspectorImgEl.alt = state.cards[inspectorIdx].alt;
    }
    state.slideIdx = inspectorIdx;
    scrollPos = inspectorIdx;
    targetPos = inspectorIdx;
    carouselSyncPending = true;
  }

  function bindInspectorEvents() {
    if (inspectorModalEl) {
      inspectorModalEl.addEventListener("click", function (e) {
        var t = e.target;
        if (t.closest(".inspector-prev-btn")) {
          e.stopPropagation();
          stepInspector(-1, e);
          return;
        }
        if (t.closest(".inspector-next-btn")) {
          e.stopPropagation();
          stepInspector(1, e);
          return;
        }
        if (t.closest(".inspector-close-btn") || !t.closest(".inspector-card-container")) {
          closeCardInspector();
        }
      });

      inspectorModalEl.addEventListener("wheel", function (e) {
        if (!inspectorModalEl.classList.contains("open")) return;
        e.preventDefault();
        var step = e.deltaY < 0 ? 0.22 : -0.22;
        inspectorZoom = Math.min(3.5, Math.max(1, inspectorZoom + step));

        if (inspectorInnerEl) {
          var rect = inspectorInnerEl.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            var ox = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
            var oy = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
            applyInspectorZoom(ox.toFixed(1), oy.toFixed(1));
          } else {
            applyInspectorZoom();
          }
        }
      }, { passive: false });

      var inspTouchX = 0;
      inspectorModalEl.addEventListener("touchstart", function (e) {
        if (e.touches.length === 1) {
          inspTouchX = e.touches[0].clientX;
        }
      }, { passive: true });

      inspectorModalEl.addEventListener("touchend", function (e) {
        if (!e.changedTouches.length) return;
        var dx = e.changedTouches[0].clientX - inspTouchX;
        if (Math.abs(dx) > 40) {
          stepInspector(dx < 0 ? 1 : -1);
        }
      }, { passive: true });
    }

    document.addEventListener("keydown", function (e) {
      if (azModalEl && azModalEl.classList.contains("open")) {
        if (e.key === "Escape") closeAzModal();
        return;
      }

      if (inspectorModalEl && inspectorModalEl.classList.contains("open")) {
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          stepInspector(-1);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          stepInspector(1);
        } else if (e.key === "Escape") {
          closeCardInspector();
        }
        return;
      }

      var tag = e.target && e.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      var hash = (window.location.hash || "").toLowerCase();
      if (hash === "#cardlist" || !hash) {
        if (e.key === "ArrowLeft") {
          targetPos = Math.round(targetPos) - 1;
          startCarouselAnim();
        } else if (e.key === "ArrowRight") {
          targetPos = Math.round(targetPos) + 1;
          startCarouselAnim();
        }
      }
    });

    document.addEventListener("contextmenu", function (e) {
      if (e.target.closest(".by-slide") || e.target.closest(".by-grid-card") || e.target.closest(".inspector-card-container")) {
        e.preventDefault();
        return false;
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initCarousel);
  } else {
    initCarousel();
  }
})();
(function () {
  var CARD_BASE = "https://raw.githubusercontent.com/DoodleBun/wafrcardbooyahtcgpreview/main/";
  var ICON_BASE = "https://raw.githubusercontent.com/DoodleBun/booyahstuff/main/";
  var ALL_ARTISTS_ICON = "NikkiYay.png";

  var ARTISTS = [
    { name: "Aperture Plushies", icon: "Aperture.jpg", profileUrl: "https://booyahtcg.com/#apertureplushies", volumes: [{ id: "ap", label: "Volume 1", n: 18 }] },
    { name: "B.A",               icon: "ba.jpg",       profileUrl: "https://booyahtcg.com/#ba",                volumes: [{ id: "ba", label: "Volume 1", n: 10 }] },
    { name: "Beeps Creatures",   icon: "Beep.jpg",     profileUrl: "https://booyahtcg.com/#beeps-creatures",  volumes: [{ id: "be", label: "Volume 1", n: 10 }] },
    { name: "CORKiE",            icon: "Co.jpg",       profileUrl: "https://booyahtcg.com/#corkie",           volumes: [{ id: "co", label: "Volume 1", n: 10 }] },
    { name: "Dead Bois",         icon: "de.jpg",       profileUrl: "https://booyahtcg.com/#deadbois",         volumes: [{ id: "de", label: "Volume 1", n: 10 }] },
    {
      name: "DoodleBun",
      icon: "do.jpg",
      profileUrl: "https://booyahtcg.com/#doodlebun",
      volumes: [
        { id: "do",  label: "Volume 1", n: 18 },
        { id: "do2", label: "Volume 2", n: 18 }
      ]
    },
    {
      name: "Feral Foliage",
      icon: "fe.jpg",
      profileUrl: "https://booyahtcg.com/#feralfoliage",
      volumes: [
        { id: "fe",  label: "Volume 1", n: 10 },
        { id: "fe2", label: "Volume 2", n: 10 },
        { id: "fe3", label: "Volume 3", n: 10 }
      ]
    },
    { name: "Kaladania",         icon: "ka.jpg",       profileUrl: "https://booyahtcg.com/#kaladania",        volumes: [{ id: "ka", label: "Volume 1", n: 10 }] },
    { name: "Kirava1",           icon: "ki.jpg",       profileUrl: "https://booyahtcg.com/#kirava1",          volumes: [{ id: "ki", label: "Volume 1", n: 10 }] },
    { name: "M.McRobo",          icon: "mc.png",       profileUrl: "https://booyahtcg.com/#mmcrobo",          volumes: [{ id: "mm", label: "Volume 1", n: 10 }] },
    { name: "Valkyrie Art",      icon: "va.jpg",       profileUrl: "https://booyahtcg.com/#valkyrieart",      volumes: [{ id: "va", label: "Volume 1", n: 10 }] },
    { name: "Zenelionn",         icon: "ze.jpg",       profileUrl: "https://booyahtcg.com/#zenelionn",        volumes: [{ id: "ze", label: "Volume 1", n: 10 }] }
  ];

  // 3 on each side + center = 7 cards visible on screen
  var VISIBLE_RADIUS = 3;
  var WINDOW_RADIUS = 5;
  var PERSPECTIVE = 1400;
  var Z_STEP = 95;
  var spacingCache = 0;

  var state = {
    artistIdx: -1,
    volumeIdx: 0,
    slideIdx: 0,
    viewMode: "carousel",
    azFilter: "ALL",
    justSwiped: false,
    cards: []
  };

  var slideMap = {};
  var thumbEls = [];
  var activeThumbIdx = -1;
  var thumbObserver = null;
  var gridObserver = null;
  var gridDirty = true;
  var updateQueued = false;
  var inspectorIdx = 0;
  var carouselSyncPending = false;

  function pad(n) {
    return n < 10 ? "0" + n : "" + n;
  }

  function makeImg(src, alt) {
    var img = document.createElement("img");
    img.decoding = "async";
    img.draggable = false;
    img.alt = alt || "";
    img.src = src;
    return img;
  }

  function buildCardsForSelection() {
    var list = [];
    if (state.artistIdx === -1) {
      ARTISTS.forEach(function (artist) {
        if (!artist.volumes) return;
        artist.volumes.forEach(function (vol) {
          for (var i = 1; i <= vol.n; i++) {
            list.push({
              url: CARD_BASE + vol.id + "_" + pad(i) + ".png",
              alt: artist.name + " " + vol.label + " Card #" + i,
              label: artist.name + " • #" + i,
              artist: artist
            });
          }
        });
      });
      state.cards = list;
      return;
    }

    var artist = ARTISTS[state.artistIdx];
    var vol = artist.volumes[state.volumeIdx] || artist.volumes[0];
    for (var i = 1; i <= vol.n; i++) {
      list.push({
        url: CARD_BASE + vol.id + "_" + pad(i) + ".png",
        alt: artist.name + " " + vol.label + " Card #" + i,
        label: vol.label + " • #" + i,
        artist: artist
      });
    }
    state.cards = list;
  }

  function initCarousel() {
    var root = document.getElementById("booyahCarouselRoot");
    if (!root) return;

    // Escape Carrd transformed ancestors for both modals
    ["booyahInspectorModal", "byAzModal"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el && el.parentNode !== document.body) {
        document.body.appendChild(el);
      }
    });

    renderAzBar();
    renderArtistGrid();
    applyArtistFilters();
    bindAzModal();
    bindArtistSearch();
    bindViewToggle();
    bindCarouselArrows();
    bindTrackClicks();
    bindThumbClicks();
    bindGridClicks();
    bindSwipeAndDrag();
    bindInspectorEvents();
    selectArtist(-1);
  }

  /* -------------------------------------------------------------
     A-Z POPUP WINDOW
     ------------------------------------------------------------- */
  function openAzModal() {
    var azModal = document.getElementById("byAzModal");
    if (!azModal) return;
    if (azModal.parentNode !== document.body) {
      document.body.appendChild(azModal);
    }
    azModal.classList.add("open");
    document.documentElement.classList.add("booyah-modal-open");
    document.body.classList.add("booyah-modal-open");
  }

  function closeAzModal() {
    var azModal = document.getElementById("byAzModal");
    if (!azModal) return;
    azModal.classList.remove("open");
    document.documentElement.classList.remove("booyah-modal-open");
    document.body.classList.remove("booyah-modal-open");
  }

  function bindAzModal() {
    var trigger = document.getElementById("byAzTriggerBtn");
    var azModal = document.getElementById("byAzModal");
    var closeBtn = document.getElementById("byAzCloseBtn");

    if (trigger) {
      trigger.addEventListener("click", openAzModal);
    }
    if (closeBtn) {
      closeBtn.addEventListener("click", closeAzModal);
    }
    if (azModal) {
      azModal.addEventListener("click", function (e) {
        if (e.target === azModal) closeAzModal();
      });
    }
  }

  function renderAzBar() {
    var bar = document.getElementById("byAzBar");
    if (!bar) return;
    bar.innerHTML = "";

    var availableLetters = {};
    ARTISTS.forEach(function (a) {
      var ch = (a.name || "").trim().charAt(0).toUpperCase();
      if (ch) availableLetters[ch] = true;
    });

    "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach(function (letter) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "by-az-btn";
      btn.textContent = letter;
      btn.setAttribute("data-letter", letter);
      btn.disabled = !availableLetters[letter];
      btn.addEventListener("click", function () {
        state.azFilter = (state.azFilter === letter) ? "ALL" : letter;
        updateAzButtons();
        applyArtistFilters();
      });
      bar.appendChild(btn);
    });

    var allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = "by-az-btn active";
    allBtn.textContent = "ALL";
    allBtn.setAttribute("data-letter", "ALL");
    allBtn.addEventListener("click", function () {
      state.azFilter = "ALL";
      updateAzButtons();
      applyArtistFilters();
      selectArtist(-1);
    });
    bar.appendChild(allBtn);
  }

  function updateAzButtons() {
    document.querySelectorAll(".by-az-btn").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-letter") === state.azFilter);
    });
  }

  function renderArtistGrid() {
    var grid = document.getElementById("byArtistGrid");
    if (!grid) return;
    grid.innerHTML = "";

    ARTISTS.forEach(function (artist, idx) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "by-artist-card" + (idx === state.artistIdx ? " active" : "");
      btn.setAttribute("data-artist-idx", idx);
      btn.setAttribute("data-artist-name", artist.name.toLowerCase());
      btn.innerHTML =
        '<img class="by-artist-card-avatar" src="' + (ICON_BASE + artist.icon) + '" alt="' + artist.name + '" loading="lazy" decoding="async">' +
        '<span class="by-artist-card-name">' + artist.name + '</span>';

      btn.addEventListener("click", function () {
        selectArtist(idx);
        closeAzModal();
      });
      grid.appendChild(btn);
    });
  }

  function applyArtistFilters() {
    var letter = state.azFilter;
    document.querySelectorAll(".by-artist-card").forEach(function (card) {
      var name = card.getAttribute("data-artist-name") || "";
      var matchesAz = letter === "ALL" || name.charAt(0).toUpperCase() === letter;
      card.classList.toggle("is-filtered-out", !matchesAz);
    });
  }

  function selectArtist(idx) {
    if (idx < -1 || idx >= ARTISTS.length) return;
    state.artistIdx = idx;
    state.volumeIdx = 0;
    state.slideIdx = 0;

    document.querySelectorAll(".by-artist-card").forEach(function (c) {
      var cIdx = parseInt(c.getAttribute("data-artist-idx"), 10);
      c.classList.toggle("active", cIdx === idx);
    });

    renderDeck();
    renderStageHeader();
  }

  /* -------------------------------------------------------------
     SEARCH BUBBLE
     ------------------------------------------------------------- */
  function bindArtistSearch() {
    var wrap = document.getElementById("byArtistSearchWrap");
    var btn = document.getElementById("byArtistSearchBtn");
    var input = document.getElementById("byArtistSearchInput");
    var dropdown = document.getElementById("bySearchDropdown");
    if (!wrap || !btn || !input || !dropdown) return;

    function closeSearch() {
      wrap.classList.remove("open");
      dropdown.classList.remove("open");
      input.value = "";
    }

    function renderSearchDropdown(query) {
      var q = (query || "").trim().toLowerCase();
      dropdown.innerHTML = "";
      if (!q) {
        dropdown.classList.remove("open");
        return;
      }

      var matches = [];
      ARTISTS.forEach(function (artist, idx) {
        if (artist.name.toLowerCase().indexOf(q) !== -1) {
          matches.push({ artist: artist, idx: idx });
        }
      });

      if (matches.length === 0) {
        dropdown.innerHTML = '<div class="by-search-empty">No artists found</div>';
      } else {
        matches.forEach(function (m) {
          var item = document.createElement("button");
          item.type = "button";
          item.className = "by-search-item";
          item.innerHTML =
            '<img class="by-search-item-avatar" src="' + (ICON_BASE + m.artist.icon) + '" alt="' + m.artist.name + '">' +
            '<span>' + m.artist.name + '</span>';
          item.addEventListener("click", function () {
            selectArtist(m.idx);
            closeSearch();
          });
          dropdown.appendChild(item);
        });
      }

      dropdown.classList.add("open");
    }

    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      var isOpen = wrap.classList.toggle("open");
      if (isOpen) {
        input.focus();
        if (input.value.trim()) renderSearchDropdown(input.value);
      } else {
        closeSearch();
      }
    });

    input.addEventListener("input", function () {
      renderSearchDropdown(input.value);
    });

    document.addEventListener("click", function (e) {
      if (!wrap.contains(e.target)) {
        dropdown.classList.remove("open");
      }
    });
  }

  /* -------------------------------------------------------------
     STAGE HEADER ("All Artists" + NikkiYay.png when ALL is active)
     ------------------------------------------------------------- */
  function renderStageHeader() {
    var avatar = document.getElementById("byActiveAvatar");
    var title = document.getElementById("byActiveTitle");
    var profileLink = document.getElementById("byProfileLink");
    var volumeTabs = document.getElementById("byVolumeTabs");

    if (state.artistIdx === -1) {
      if (avatar) {
        avatar.src = ICON_BASE + ALL_ARTISTS_ICON;
        avatar.alt = "All Artists";
      }
      if (title) title.textContent = "All Artists";
      if (profileLink) {
        profileLink.removeAttribute("href");
        profileLink.removeAttribute("target");
        profileLink.classList.add("is-static");
        profileLink.classList.add("is-all-artists");
      }
      if (volumeTabs) {
        volumeTabs.innerHTML = "";
        volumeTabs.style.display = "none";
      }
      return;
    }

    var artist = ARTISTS[state.artistIdx];
    if (avatar) {
      avatar.src = ICON_BASE + artist.icon;
      avatar.alt = artist.name;
    }
    if (title) title.textContent = artist.name;
    if (profileLink) {
      profileLink.setAttribute("href", artist.profileUrl || "#");
      profileLink.target = "_blank";
      profileLink.rel = "noopener noreferrer";
      profileLink.classList.remove("is-static");
      profileLink.classList.remove("is-all-artists");
    }

    if (volumeTabs) {
      volumeTabs.innerHTML = "";
      if (artist.volumes.length > 1) {
        volumeTabs.style.display = "inline-flex";
        artist.volumes.forEach(function (vol, vIdx) {
          var vBtn = document.createElement("button");
          vBtn.type = "button";
          vBtn.className = "by-volume-tab" + (vIdx === state.volumeIdx ? " active" : "");
          vBtn.textContent = vol.label;
          vBtn.addEventListener("click", function () {
            state.volumeIdx = vIdx;
            state.slideIdx = 0;
            renderDeck();
            renderStageHeader();
          });
          volumeTabs.appendChild(vBtn);
        });
      } else {
        volumeTabs.style.display = "none";
      }
    }
  }

  /* -------------------------------------------------------------
     CAROUSEL DECK (WINDOWED + 60FPS GPU TRANSFORMS)
     ------------------------------------------------------------- */
  function renderDeck() {
    buildCardsForSelection();
    clearSlides();
    renderThumbStrip();
    gridDirty = true;
    if (state.viewMode === "grid") {
      renderGridView();
    } else {
      updateCarouselPositions();
    }
  }

  function clearSlides() {
    var track = document.getElementById("byCarouselTrack");
    if (track) track.innerHTML = "";
    slideMap = {};
  }

  function createSlide(idx) {
    var card = state.cards[idx];
    var slide = document.createElement("div");
    slide.className = "by-slide";
    slide.setAttribute("data-idx", idx);

    var shield = document.createElement("div");
    shield.className = "by-card-shield";

    var img = makeImg(card.url, card.alt);
    slide.appendChild(img);
    slide.appendChild(shield);

    slide._ready = false;
    var markReady = function () {
      if (!slide._ready) {
        slide._ready = true;
        queueUpdate();
      }
    };
    if (img.decode) {
      img.decode().then(markReady, markReady);
    } else {
      img.addEventListener("load", markReady);
      img.addEventListener("error", markReady);
    }
    return slide;
  }

  function bindTrackClicks() {
    var track = document.getElementById("byCarouselTrack");
    if (!track) return;
    track.addEventListener("click", function (e) {
      var slide = e.target.closest(".by-slide");
      if (!slide || state.justSwiped) return;
      var idx = parseInt(slide.getAttribute("data-idx"), 10);
      if (idx === state.slideIdx) {
        openCardInspector(idx);
      } else {
        goToSlide(idx);
      }
    });
  }

  function positionSlide(slide, idx, cur, total, spacing) {
    var offset = idx - cur;
    if (total > 1) {
      if (offset > total / 2) offset -= total;
      if (offset < -total / 2) offset += total;
    }
    var abs = Math.abs(offset);

    slide.classList.toggle("is-center", offset === 0);

    if (abs > VISIBLE_RADIUS) {
      slide.style.opacity = "0";
      slide.style.pointerEvents = "none";
      slide.style.zIndex = "0";
      slide.style.transform = "translate3d(" + (offset * spacing) + "px, 0, -400px) translate(-50%, -50%) scale(0.5)";
      return;
    }

    var tx = Math.round(offset * spacing);
    var tz = -abs * Z_STEP;
    var rotY = offset === 0 ? 0 : (offset > 0 ? -16 : 16);
    var scale = offset === 0 ? 1 : Math.max(0.56, 1 - abs * 0.11);

    slide.style.zIndex = String(20 - abs);
    slide.style.opacity = slide._ready ? "1" : "0";
    slide.style.pointerEvents = slide._ready ? "auto" : "none";
    slide.style.transform =
      "translate3d(" + tx + "px, 0, " + tz + "px) translate(-50%, -50%) rotateY(" + rotY + "deg) scale(" + scale + ")";
  }

  function getSpacing(track) {
    if (spacingCache) return spacingCache;
    var mobile = window.innerWidth <= 720;
    var ideal = mobile ? 135 : 235;
    var vw = track.clientWidth;
    if (!vw) return ideal;
    var cardW = mobile ? 220 : 420;
    var outerScale = Math.max(0.56, 1 - VISIBLE_RADIUS * 0.11);
    var outerHalf = (cardW * outerScale * Math.cos(16 * Math.PI / 180)) / 2;
    var persp = PERSPECTIVE / (PERSPECTIVE + Z_STEP * VISIBLE_RADIUS);
    var maxSpacing = ((vw / 2 - 8) / persp - outerHalf) / VISIBLE_RADIUS;
    spacingCache = Math.max(40, Math.min(ideal, maxSpacing));
    return spacingCache;
  }

  function updateCarouselPositions() {
    updateQueued = false;
    var track = document.getElementById("byCarouselTrack");
    var total = state.cards.length;
    if (!track || total === 0 || state.viewMode === "grid") return;

    var spacing = getSpacing(track);
    var cur = state.slideIdx;

    var needed = {};
    for (var d = -WINDOW_RADIUS; d <= WINDOW_RADIUS; d++) {
      needed[((cur + d) % total + total) % total] = true;
    }

    Object.keys(slideMap).forEach(function (key) {
      if (!needed[key]) {
        var old = slideMap[key];
        if (old.parentNode) old.parentNode.removeChild(old);
        delete slideMap[key];
      }
    });

    Object.keys(needed).forEach(function (key) {
      var idx = parseInt(key, 10);
      var slide = slideMap[idx];
      if (!slide) {
        slide = createSlide(idx);
        slideMap[idx] = slide;
        track.appendChild(slide);
      }
      positionSlide(slide, idx, cur, total, spacing);
    });

    if (activeThumbIdx !== cur) {
      if (thumbEls[activeThumbIdx]) thumbEls[activeThumbIdx].classList.remove("active");
      var t = thumbEls[cur];
      if (t) {
        t.classList.add("active");
        centerThumb(t);
      }
      activeThumbIdx = cur;
    }
  }

  function queueUpdate() {
    if (updateQueued) return;
    updateQueued = true;
    requestAnimationFrame(updateCarouselPositions);
  }

  function goToSlide(idx) {
    var total = state.cards.length;
    if (total === 0) return;
    idx = ((idx % total) + total) % total;
    state.slideIdx = idx;
    queueUpdate();
  }

  /* -------------------------------------------------------------
     THUMBNAIL STRIP
     ------------------------------------------------------------- */
  function renderThumbStrip() {
    var strip = document.getElementById("byThumbStrip");
    if (!strip) return;

    if (thumbObserver) {
      thumbObserver.disconnect();
      thumbObserver = null;
    }
    strip.innerHTML = "";
    thumbEls = [];
    activeThumbIdx = -1;

    var hasIO = "IntersectionObserver" in window;
    if (hasIO) {
      thumbObserver = new IntersectionObserver(onThumbVisibility, {
        root: strip,
        rootMargin: "0px 240px 0px 240px"
      });
    }

    var frag = document.createDocumentFragment();
    state.cards.forEach(function (card, idx) {
      var thumb = document.createElement("button");
      thumb.type = "button";
      thumb.className = "by-thumb";
      thumb.setAttribute("data-idx", idx);
      thumb.setAttribute("data-src", card.url);
      thumb.setAttribute("aria-label", card.alt);
      if (!hasIO) thumb.appendChild(makeImg(card.url, ""));
      frag.appendChild(thumb);
      thumbEls.push(thumb);
    });
    strip.appendChild(frag);

    if (thumbObserver) {
      thumbEls.forEach(function (t) { thumbObserver.observe(t); });
    }
  }

  function onThumbVisibility(entries) {
    entries.forEach(function (entry) {
      var btn = entry.target;
      var img = btn.firstChild;
      if (entry.isIntersecting) {
        if (!img) btn.appendChild(makeImg(btn.getAttribute("data-src"), ""));
      } else if (img) {
        btn.removeChild(img);
      }
    });
  }

  function bindThumbClicks() {
    var strip = document.getElementById("byThumbStrip");
    if (!strip) return;
    strip.addEventListener("click", function (e) {
      var btn = e.target.closest(".by-thumb");
      if (btn) goToSlide(parseInt(btn.getAttribute("data-idx"), 10));
    });
  }

  function centerThumb(thumb) {
    var strip = document.getElementById("byThumbStrip");
    if (!strip || !thumb || !strip.offsetParent) return;
    strip.scrollLeft = Math.max(0, thumb.offsetLeft - (strip.clientWidth - thumb.offsetWidth) / 2);
  }

  /* -------------------------------------------------------------
     GRID VIEW
     ------------------------------------------------------------- */
  function renderGridView() {
    var grid = document.getElementById("byGridView");
    if (!grid) return;

    if (gridObserver) {
      gridObserver.disconnect();
      gridObserver = null;
    }
    grid.innerHTML = "";
    gridDirty = false;

    var hasIO = "IntersectionObserver" in window;
    if (hasIO) {
      gridObserver = new IntersectionObserver(onGridVisibility, { rootMargin: "700px 0px" });
    }

    var frag = document.createDocumentFragment();
    state.cards.forEach(function (card, idx) {
      var item = document.createElement("div");
      item.className = "by-grid-card";
      item.setAttribute("data-idx", idx);
      item.setAttribute("data-src", card.url);
      item.setAttribute("data-alt", card.alt);
      if (!hasIO) item.appendChild(makeImg(card.url, card.alt));

      var shield = document.createElement("div");
      shield.className = "by-card-shield";
      item.appendChild(shield);
      frag.appendChild(item);
    });
    grid.appendChild(frag);

    if (gridObserver) {
      Array.prototype.forEach.call(grid.children, function (el) { gridObserver.observe(el); });
    }
  }

  function onGridVisibility(entries) {
    entries.forEach(function (entry) {
      var item = entry.target;
      var img = item.querySelector("img");
      if (entry.isIntersecting) {
        if (!img) {
          item.insertBefore(
            makeImg(item.getAttribute("data-src"), item.getAttribute("data-alt")),
            item.firstChild
          );
        }
      } else if (img) {
        item.removeChild(img);
      }
    });
  }

  function bindGridClicks() {
    var grid = document.getElementById("byGridView");
    if (!grid) return;
    grid.addEventListener("click", function (e) {
      var item = e.target.closest(".by-grid-card");
      if (item) openCardInspector(parseInt(item.getAttribute("data-idx"), 10));
    });
  }

  function bindViewToggle() {
    var btns = document.querySelectorAll(".by-view-btn");
    var stageWrap = document.getElementById("byCarouselStageWrap");
    var gridView = document.getElementById("byGridView");

    btns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var mode = btn.getAttribute("data-view");
        state.viewMode = mode;
        btns.forEach(function (b) { b.classList.toggle("active", b === btn); });
        if (stageWrap) stageWrap.classList.toggle("is-hidden", mode === "grid");
        if (gridView) gridView.classList.toggle("active", mode === "grid");

        if (mode === "grid") {
          clearSlides();
          if (gridDirty) renderGridView();
        } else {
          activeThumbIdx = -1;
          spacingCache = 0;
          updateCarouselPositions();
        }
      });
    });
  }

  function bindCarouselArrows() {
    var prev = document.getElementById("byCarouselPrev");
    var next = document.getElementById("byCarouselNext");
    if (prev) prev.addEventListener("click", function () { goToSlide(state.slideIdx - 1); });
    if (next) next.addEventListener("click", function () { goToSlide(state.slideIdx + 1); });

    window.addEventListener("resize", function () {
      spacingCache = 0;
      queueUpdate();
    }, { passive: true });
  }

  /* -------------------------------------------------------------
     MOBILE FREE-SCROLL SWIPE + MOUSE DRAG + WHEEL
     ------------------------------------------------------------- */
  function bindSwipeAndDrag() {
    var viewport = document.getElementById("byCarouselViewport");
    if (!viewport) return;

    var startX = 0;
    var startY = 0;
    var lastX = 0;
    var lastTime = 0;
    var velocity = 0;
    var startSlideIdx = 0;
    var tracking = false;
    var isHorizontalSwipe = false;

    viewport.addEventListener("touchstart", function (e) {
      if (e.touches.length === 1) {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        lastX = startX;
        lastTime = Date.now();
        velocity = 0;
        startSlideIdx = state.slideIdx;
        tracking = true;
        isHorizontalSwipe = false;
      }
    }, { passive: true });

    viewport.addEventListener("touchmove", function (e) {
      if (!tracking || e.touches.length !== 1) return;
      var curX = e.touches[0].clientX;
      var curY = e.touches[0].clientY;
      var dx = curX - startX;
      var dy = curY - startY;

      if (!isHorizontalSwipe && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
        isHorizontalSwipe = true;
      }
      if (!isHorizontalSwipe) return;

      e.preventDefault();
      state.justSwiped = true;

      var now = Date.now();
      var dt = Math.max(1, now - lastTime);
      velocity = (curX - lastX) / dt; // px per ms
      lastX = curX;
      lastTime = now;

      // Scrub freely across multiple cards as finger moves
      var steps = Math.round(-dx / 65);
      var target = startSlideIdx + steps;
      var total = state.cards.length;
      if (total > 0) {
        var wrapped = ((target % total) + total) % total;
        if (wrapped !== state.slideIdx) {
          goToSlide(wrapped);
        }
      }
    }, { passive: false });

    viewport.addEventListener("touchend", function () {
      if (!tracking) return;
      tracking = false;

      if (isHorizontalSwipe) {
        // Momentum flick: fast swipe glides extra cards
        var extra = 0;
        if (Math.abs(velocity) > 0.35) {
          extra = Math.round(-velocity * 4);
          if (extra > 5) extra = 5;
          if (extra < -5) extra = -5;
        }
        if (extra !== 0) {
          goToSlide(state.slideIdx + extra);
        }
        setTimeout(function () { state.justSwiped = false; }, 180);
      }
    }, { passive: true });

    viewport.addEventListener("touchcancel", function () {
      tracking = false;
      isHorizontalSwipe = false;
      setTimeout(function () { state.justSwiped = false; }, 180);
    }, { passive: true });

    var mouseDown = false;
    var mouseStartX = 0;
    viewport.addEventListener("mousedown", function (e) {
      if (e.target.closest(".by-nav-arrow")) return;
      mouseDown = true;
      mouseStartX = e.clientX;
    });

    window.addEventListener("mouseup", function (e) {
      if (!mouseDown) return;
      mouseDown = false;
      var dx = e.clientX - mouseStartX;
      if (Math.abs(dx) > 35) {
        state.justSwiped = true;
        var steps = Math.max(1, Math.round(Math.abs(dx) / 140));
        goToSlide(dx < 0 ? state.slideIdx + steps : state.slideIdx - steps);
        setTimeout(function () { state.justSwiped = false; }, 180);
      }
    });

    var wheelLocked = false;
    viewport.addEventListener("wheel", function (e) {
      var delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 6) return;
      e.preventDefault();
      if (wheelLocked) return;
      wheelLocked = true;
      goToSlide(delta > 0 ? state.slideIdx + 1 : state.slideIdx - 1);
      setTimeout(function () { wheelLocked = false; }, 90);
    }, { passive: false });
  }

  /* -------------------------------------------------------------
     ZOOMED LIGHTBOX INSPECTOR (NO 3D TILT)
     ------------------------------------------------------------- */
  function openCardInspector(idx) {
    var modal = document.getElementById("booyahInspectorModal");
    var img = document.getElementById("booyahInspectorImg");
    if (!modal || !img || state.cards.length === 0) return;

    if (modal.parentNode !== document.body) {
      document.body.appendChild(modal);
    }

    inspectorIdx = idx;
    img.src = state.cards[inspectorIdx].url;
    img.alt = state.cards[inspectorIdx].alt;
    modal.style.display = "flex";
    modal.style.opacity = "1";
    modal.style.pointerEvents = "auto";
    modal.classList.add("open");
    document.documentElement.classList.add("booyah-modal-open");
    document.body.classList.add("booyah-modal-open");
  }

  function closeCardInspector() {
    document.querySelectorAll(".booyah-inspector-modal").forEach(function (m) {
      m.classList.remove("open");
      m.style.opacity = "0";
      m.style.pointerEvents = "none";
      m.style.display = "none";
    });
    var img = document.getElementById("booyahInspectorImg");
    if (img) img.removeAttribute("src");
    document.documentElement.classList.remove("booyah-modal-open");
    document.body.classList.remove("booyah-modal-open");
    if (carouselSyncPending) {
      carouselSyncPending = false;
      queueUpdate();
    }
  }

  window.closeCardInspector = closeCardInspector;

  function stepInspector(delta, e) {
    if (e) e.stopPropagation();
    if (state.cards.length === 0) return;
    inspectorIdx = (inspectorIdx + delta + state.cards.length) % state.cards.length;
    var img = document.getElementById("booyahInspectorImg");
    if (img) {
      img.src = state.cards[inspectorIdx].url;
      img.alt = state.cards[inspectorIdx].alt;
    }
    state.slideIdx = inspectorIdx;
    carouselSyncPending = true;
  }

  function bindInspectorEvents() {
    document.addEventListener("click", function (e) {
      var open = document.querySelector(".booyah-inspector-modal.open");
      if (!open) return;
      var t = e.target;
      if (t.closest(".inspector-prev-btn")) {
        e.stopPropagation();
        stepInspector(-1, e);
        return;
      }
      if (t.closest(".inspector-next-btn")) {
        e.stopPropagation();
        stepInspector(1, e);
        return;
      }
      var clickedInside = t.closest(".inspector-card-container, .inspector-nav-btn");
      if (t.closest(".inspector-close-btn") || (open.contains(t) && !clickedInside)) {
        closeCardInspector();
      }
    }, true);

    var inspTouchX = 0;
    document.addEventListener("touchstart", function (e) {
      var open = document.querySelector(".booyah-inspector-modal.open");
      if (!open || e.touches.length !== 1) return;
      inspTouchX = e.touches[0].clientX;
    }, { passive: true });

    document.addEventListener("touchend", function (e) {
      var open = document.querySelector(".booyah-inspector-modal.open");
      if (!open || !e.changedTouches.length) return;
      var dx = e.changedTouches[0].clientX - inspTouchX;
      if (Math.abs(dx) > 40) {
        stepInspector(dx < 0 ? 1 : -1);
      }
    }, { passive: true });

    document.addEventListener("keydown", function (e) {
      var azModal = document.getElementById("byAzModal");
      if (azModal && azModal.classList.contains("open")) {
        if (e.key === "Escape") closeAzModal();
        return;
      }

      var openModal = document.querySelector(".booyah-inspector-modal.open");
      if (openModal) {
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          stepInspector(-1);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          stepInspector(1);
        } else if (e.key === "Escape") {
          closeCardInspector();
        }
        return;
      }

      var tag = e.target && e.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      var hash = (window.location.hash || "").toLowerCase();
      if (hash === "#cardlist" || !hash) {
        if (e.key === "ArrowLeft") goToSlide(state.slideIdx - 1);
        else if (e.key === "ArrowRight") goToSlide(state.slideIdx + 1);
      }
    });

    document.addEventListener("contextmenu", function (e) {
      if (e.target.closest(".by-slide") || e.target.closest(".by-grid-card") || e.target.closest(".inspector-card-container")) {
        e.preventDefault();
        return false;
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initCarousel);
  } else {
    initCarousel();
  }
})();
