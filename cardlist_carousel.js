(function () {
  var CARD_BASE = "https://raw.githubusercontent.com/DoodleBun/wafrcardbooyahtcgpreview/main/";
  var ICON_BASE = "https://raw.githubusercontent.com/DoodleBun/booyahstuff/main/";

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

  // How many cards are visible on each side of the active one (3 => 7 cards on screen).
  var VISIBLE_RADIUS = 3;
  // How many slides are kept in the DOM on each side of the active card.
  // The extra ones beyond VISIBLE_RADIUS are invisible and only pre-load/pre-decode
  // their image so cards never pop in half-loaded. Everything further is removed.
  var WINDOW_RADIUS = 5;

  var state = {
    artistIdx: 0,
    volumeIdx: 0,
    slideIdx: 0,
    viewMode: "carousel", // "carousel" | "grid"
    azFilter: "ALL",
    searchQuery: "",
    justSwiped: false,
    cards: []
  };

  var slideMap = {};          // card index -> slide element (only the windowed ones)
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

    // Escape Carrd transformed ancestors for the lightbox modal
    var modal = document.getElementById("booyahInspectorModal");
    if (modal && modal.parentNode !== document.body) {
      document.body.appendChild(modal);
    }

    renderAzBar();
    renderArtistStrip();
    applyArtistFilters();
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

  function renderArtistStrip() {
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
      });
      grid.appendChild(btn);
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

  function applyArtistFilters() {
    var grid = document.getElementById("byArtistGrid");
    var letter = state.azFilter;

    if (grid) {
      grid.classList.toggle("is-hidden", letter === "ALL");
    }

    if (letter === "ALL") return;

    document.querySelectorAll(".by-artist-card").forEach(function (card) {
      var name = card.getAttribute("data-artist-name") || "";
      var matchesAz = name.charAt(0).toUpperCase() === letter;
      card.classList.toggle("is-filtered-out", !matchesAz);
    });
  }

  function updateHeaderArtist(artist) {
    if (!artist) return;
    var avatar = document.getElementById("byActiveAvatar");
    var title = document.getElementById("byActiveTitle");
    var profileLink = document.getElementById("byProfileLink");

    // Only touch the DOM when something actually changed
    if (avatar) {
      var src = ICON_BASE + artist.icon;
      if (avatar.getAttribute("src") !== src) avatar.src = src;
      if (avatar.alt !== artist.name) avatar.alt = artist.name;
    }
    if (title && title.textContent !== artist.name) title.textContent = artist.name;
    if (profileLink) {
      var href = artist.profileUrl || "#";
      if (profileLink.getAttribute("href") !== href) profileLink.setAttribute("href", href);
      profileLink.target = "_blank";
      profileLink.rel = "noopener noreferrer";
      profileLink.classList.remove("is-static");
    }
  }

  function renderStageHeader() {
    var volumeTabs = document.getElementById("byVolumeTabs");

    if (state.artistIdx === -1) {
      var activeCard = state.cards[state.slideIdx];
      updateHeaderArtist(activeCard ? activeCard.artist : ARTISTS[0]);
      if (volumeTabs) {
        volumeTabs.innerHTML = "";
        volumeTabs.style.display = "none";
      }
      return;
    }

    var artist = ARTISTS[state.artistIdx];
    updateHeaderArtist(artist);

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

  /* -------------------------------------------------------------
     CAROUSEL SLIDES (windowed: only ~11 exist at any time)
     ------------------------------------------------------------- */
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

    var hint = document.createElement("div");
    hint.className = "by-zoom-hint";
    hint.textContent = "Click to Zoom";

    var img = makeImg(card.url, card.alt);
    slide.appendChild(img);
    slide.appendChild(shield);
    slide.appendChild(hint);

    // Stay invisible until the image is fully decoded, so decoding never
    // happens in the middle of an animation (that is what causes frame drops).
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
      slide.style.transform = "translate(-50%, -50%) translateX(" + (offset * spacing) + "px) scale(0.5)";
      return;
    }

    var tx = offset * spacing;
    var tz = -abs * 95;
    var rotY = offset === 0 ? 0 : (offset > 0 ? -16 : 16);
    var scale = offset === 0 ? 1 : Math.max(0.56, 1 - abs * 0.11);

    slide.style.zIndex = String(20 - abs);
    slide.style.opacity = slide._ready ? "1" : "0";
    slide.style.pointerEvents = slide._ready ? "auto" : "none";
    slide.style.transform =
      "translate(-50%, -50%) translateX(" + tx + "px) translateZ(" + tz + "px) rotateY(" + rotY + "deg) scale(" + scale + ")";
  }

  function updateCarouselPositions() {
    updateQueued = false;
    var track = document.getElementById("byCarouselTrack");
    var total = state.cards.length;
    if (!track || total === 0 || state.viewMode === "grid") return;

    var spacing = window.innerWidth <= 720 ? 135 : 235;
    var cur = state.slideIdx;

    // Which card indexes should exist right now
    var needed = {};
    for (var d = -WINDOW_RADIUS; d <= WINDOW_RADIUS; d++) {
      needed[((cur + d) % total + total) % total] = true;
    }

    // Drop slides that left the window (frees their images)
    Object.keys(slideMap).forEach(function (key) {
      if (!needed[key]) {
        var old = slideMap[key];
        if (old.parentNode) old.parentNode.removeChild(old);
        delete slideMap[key];
      }
    });

    // Create missing slides and position all of them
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

    if (state.artistIdx === -1 && state.cards[cur]) {
      updateHeaderArtist(state.cards[cur].artist);
    }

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

  // Batch several navigation calls into a single update per frame
  function queueUpdate() {
    if (updateQueued) return;
    updateQueued = true;
    requestAnimationFrame(updateCarouselPositions);
  }

  function goToSlide(idx) {
    var total = state.cards.length;
    if (total === 0) return;
    if (idx < 0) idx = total - 1;
    if (idx >= total) idx = 0;
    state.slideIdx = idx;
    queueUpdate();
  }

  /* -------------------------------------------------------------
     THUMBNAIL STRIP (images only exist while near the viewport)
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
    if (!strip || !thumb || !strip.offsetParent) return; // hidden (grid view)
    var left = Math.max(0, thumb.offsetLeft - (strip.clientWidth - thumb.offsetWidth) / 2);
    if (strip.scrollTo) {
      strip.scrollTo({ left: left, behavior: "smooth" });
    } else {
      strip.scrollLeft = left;
    }
  }

  /* -------------------------------------------------------------
     GRID VIEW (built only when shown, images load/unload on scroll)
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
          clearSlides(); // free the carousel images while the grid is showing
          if (gridDirty) renderGridView();
        } else {
          activeThumbIdx = -1; // force re-highlight and re-center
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

    window.addEventListener("resize", queueUpdate, { passive: true });
  }

  function bindSwipeAndDrag() {
    var viewport = document.getElementById("byCarouselViewport");
    if (!viewport) return;

    var startX = 0;
    var tracking = false;

    viewport.addEventListener("touchstart", function (e) {
      if (e.touches.length === 1) {
        startX = e.touches[0].clientX;
        tracking = true;
      }
    }, { passive: true });

    viewport.addEventListener("touchend", function (e) {
      if (!tracking) return;
      tracking = false;
      var endX = e.changedTouches[0].clientX;
      var dx = endX - startX;
      if (Math.abs(dx) > 30) {
        state.justSwiped = true;
        goToSlide(dx < 0 ? state.slideIdx + 1 : state.slideIdx - 1);
        setTimeout(function () { state.justSwiped = false; }, 180);
      }
    }, { passive: true });

    viewport.addEventListener("touchcancel", function () {
      tracking = false;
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
        goToSlide(dx < 0 ? state.slideIdx + 1 : state.slideIdx - 1);
        setTimeout(function () { state.justSwiped = false; }, 180);
      }
    });

    // Slightly longer lock so trackpad inertia doesn't machine-gun through cards
    var wheelLocked = false;
    viewport.addEventListener("wheel", function (e) {
      var delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 6) return;
      e.preventDefault();
      if (wheelLocked) return;
      wheelLocked = true;
      goToSlide(delta > 0 ? state.slideIdx + 1 : state.slideIdx - 1);
      setTimeout(function () { wheelLocked = false; }, 140);
    }, { passive: false });
  }

  /* -------------------------------------------------------------
     ZOOMED LIGHTBOX INSPECTOR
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
    // Release the large zoomed image
    var img = document.getElementById("booyahInspectorImg");
    if (img) img.removeAttribute("src");
    document.documentElement.classList.remove("booyah-modal-open");
    document.body.classList.remove("booyah-modal-open");
    if (carouselSyncPending) {
      carouselSyncPending = false;
      queueUpdate();
    }
  }

  // Makes inline onclick="closeCardInspector()" attributes elsewhere on the page work
  window.closeCardInspector = closeCardInspector;

  function stepInspector(delta, e) {
    if (e) e.stopPropagation();
    if (state.cards.length === 0) return;
    inspectorIdx = (inspectorIdx + delta + state.cards.length) % state.cards.length;
    var img = document.getElementById("booyahInspectorImg");
    var inner = document.getElementById("booyahInspectorInner");
    if (img) {
      img.src = state.cards[inspectorIdx].url;
      img.alt = state.cards[inspectorIdx].alt;
    }
    if (inner) inner.style.transform = "";
    // Don't animate the carousel behind the open lightbox; it syncs when closing
    state.slideIdx = inspectorIdx;
    carouselSyncPending = true;
  }

  function bindInspectorEvents() {
    var modal = document.getElementById("booyahInspectorModal");
    var prevBtn = document.getElementById("byInspectorPrev");
    var nextBtn = document.getElementById("byInspectorNext");
    var container = document.querySelector(".inspector-card-container");
    var inner = document.getElementById("booyahInspectorInner");

    // Close on X button or backdrop click (capture phase so other scripts can't block it)
    document.addEventListener("click", function (e) {
      var open = document.querySelector(".booyah-inspector-modal.open");
      if (!open) return;
      var t = e.target;
      var clickedInside = t.closest(".inspector-card-container, .inspector-nav-btn");
      if (t.closest(".inspector-close-btn") || (open.contains(t) && !clickedInside)) {
        closeCardInspector();
      }
    }, true);

    if (prevBtn) prevBtn.addEventListener("click", function (e) { stepInspector(-1, e); });
    if (nextBtn) nextBtn.addEventListener("click", function (e) { stepInspector(1, e); });

    if (container && inner) {
      // 3D tilt: bounds are cached and writes are limited to once per frame
      var tiltRect = null;
      var tiltRaf = 0;
      var tiltX = 0;
      var tiltY = 0;

      container.addEventListener("mouseenter", function () {
        tiltRect = container.getBoundingClientRect();
      });
      container.addEventListener("mousemove", function (e) {
        if (!tiltRect) tiltRect = container.getBoundingClientRect();
        tiltX = e.clientX;
        tiltY = e.clientY;
        if (tiltRaf) return;
        tiltRaf = requestAnimationFrame(function () {
          tiltRaf = 0;
          if (!tiltRect) return;
          var x = tiltX - tiltRect.left;
          var y = tiltY - tiltRect.top;
          var rx = ((y - tiltRect.height / 2) / (tiltRect.height / 2)) * -12;
          var ry = ((x - tiltRect.width / 2) / (tiltRect.width / 2)) * 12;
          inner.style.transform = "perspective(1000px) rotateX(" + rx.toFixed(2) + "deg) rotateY(" + ry.toFixed(2) + "deg) scale(1.02)";
        });
      });
      container.addEventListener("mouseleave", function () {
        tiltRect = null;
        inner.style.transform = "";
      });
    }

    document.addEventListener("keydown", function (e) {
      var isModalOpen = modal && modal.classList.contains("open");
      if (isModalOpen) {
        if (e.key === "ArrowLeft") stepInspector(-1);
        else if (e.key === "ArrowRight") stepInspector(1);
        else if (e.key === "Escape") closeCardInspector();
        return;
      }
      // Keyboard arrows when viewing #cardlist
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
