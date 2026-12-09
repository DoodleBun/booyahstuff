/* =========================================================================
   BOOYAH! TCG — CAROUSEL CARD DISPLAY (CARRD COMPATIBLE)
   ========================================================================= */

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

  var slideEls = [];
  var thumbEls = [];

  function pad(n) {
    return n < 10 ? "0" + n : "" + n;
  }

  function totalArtistCards(artist) {
    if (!artist || !artist.volumes) return 0;
    return artist.volumes.reduce(function (sum, v) { return sum + (v.n || 0); }, 0);
  }

  function totalAllCards() {
    return ARTISTS.reduce(function (sum, a) { return sum + totalArtistCards(a); }, 0);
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
        '<img class="by-artist-card-avatar" src="' + (ICON_BASE + artist.icon) + '" alt="' + artist.name + '">' +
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

    renderStageHeader();
    renderDeck();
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

    if (avatar) {
      avatar.src = ICON_BASE + artist.icon;
      avatar.alt = artist.name;
    }
    if (title) title.textContent = artist.name;
    if (profileLink) {
      profileLink.href = artist.profileUrl || "#";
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
            renderStageHeader();
            renderDeck();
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
    renderCarouselSlides();
    renderThumbStrip();
    renderGridView();
    updateCarouselPositions();
  }

  function renderCarouselSlides() {
    var track = document.getElementById("byCarouselTrack");
    if (!track) return;
    track.innerHTML = "";
    slideEls = [];

    state.cards.forEach(function (card, idx) {
      var slide = document.createElement("div");
      slide.className = "by-slide";
      slide.setAttribute("data-idx", idx);
      slide.innerHTML =
        '<img src="' + card.url + '" alt="' + card.alt + '" loading="' + (idx < 5 ? "eager" : "lazy") + '">' +
        '<div class="by-card-shield"></div>' +
        '<div class="by-zoom-hint">Click to Zoom</div>';

      slide.addEventListener("click", function () {
        if (state.justSwiped) return;
        if (idx === state.slideIdx) {
          openCardInspector(idx);
        } else {
          goToSlide(idx);
        }
      });

      track.appendChild(slide);
      slideEls.push(slide);
    });
  }

  function renderThumbStrip() {
    var strip = document.getElementById("byThumbStrip");
    if (!strip) return;
    strip.innerHTML = "";
    thumbEls = [];

    state.cards.forEach(function (card, idx) {
      var thumb = document.createElement("button");
      thumb.type = "button";
      thumb.className = "by-thumb" + (idx === state.slideIdx ? " active" : "");
      thumb.setAttribute("aria-label", card.alt);
      thumb.innerHTML = '<img src="' + card.url + '" alt="' + card.alt + '" loading="lazy">';

      thumb.addEventListener("click", function () {
        goToSlide(idx);
      });

      strip.appendChild(thumb);
      thumbEls.push(thumb);
    });
  }

  function renderGridView() {
    var grid = document.getElementById("byGridView");
    if (!grid) return;
    grid.innerHTML = "";

    state.cards.forEach(function (card, idx) {
      var item = document.createElement("div");
      item.className = "by-grid-card";
      item.innerHTML =
        '<img src="' + card.url + '" alt="' + card.alt + '" loading="lazy">' +
        '<div class="by-card-shield"></div>';
      item.addEventListener("click", function () {
        openCardInspector(idx);
      });
      grid.appendChild(item);
    });
  }

  function goToSlide(idx) {
    var total = state.cards.length;
    if (total === 0) return;
    if (idx < 0) idx = total - 1;
    if (idx >= total) idx = 0;
    state.slideIdx = idx;
    updateCarouselPositions();
  }

  function updateCarouselPositions() {
    var total = slideEls.length;
    var isMobile = window.innerWidth <= 720;
    var spacing = isMobile ? 135 : 235;

    slideEls.forEach(function (slide, idx) {
      var offset = idx - state.slideIdx;
      if (total > 1) {
        if (offset > total / 2) offset -= total;
        if (offset < -total / 2) offset += total;
      }
      var abs = Math.abs(offset);

      slide.classList.toggle("is-center", offset === 0);

      if (abs > 5) {
        slide.style.display = "none";
        return;
      }

      slide.style.display = "block";

      if (abs > 4) {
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
      slide.style.opacity = "1";
      slide.style.pointerEvents = "auto";
      slide.style.transform =
        "translate(-50%, -50%) translateX(" + tx + "px) translateZ(" + tz + "px) rotateY(" + rotY + "deg) scale(" + scale + ")";
    });

    if (state.artistIdx === -1 && state.cards[state.slideIdx]) {
      updateHeaderArtist(state.cards[state.slideIdx].artist);
    }

    // Update thumbnails
    thumbEls.forEach(function (thumb, idx) {
      var active = idx === state.slideIdx;
      thumb.classList.toggle("active", active);
      if (active && thumb.scrollIntoView) {
        thumb.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }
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
      });
    });
  }

  function bindCarouselArrows() {
    var prev = document.getElementById("byCarouselPrev");
    var next = document.getElementById("byCarouselNext");
    if (prev) prev.addEventListener("click", function () { goToSlide(state.slideIdx - 1); });
    if (next) next.addEventListener("click", function () { goToSlide(state.slideIdx + 1); });

    window.addEventListener("resize", updateCarouselPositions, { passive: true });
  }

  function bindSwipeAndDrag() {
    var viewport = document.getElementById("byCarouselViewport");
    if (!viewport) return;

    var startX = 0;
    var startY = 0;
    var tracking = false;
    var isHorizontalSwipe = false;

    viewport.addEventListener("touchstart", function (e) {
      if (e.touches.length === 1) {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        tracking = true;
        isHorizontalSwipe = false;
      }
    }, { passive: true });

    viewport.addEventListener("touchmove", function (e) {
      if (!tracking || e.touches.length !== 1) return;
      var dx = e.touches[0].clientX - startX;
      var dy = e.touches[0].clientY - startY;
      if (!isHorizontalSwipe && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
        isHorizontalSwipe = true;
      }
      if (isHorizontalSwipe) {
        e.preventDefault();
      }
    }, { passive: false });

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
      isHorizontalSwipe = false;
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

    var wheelLocked = false;
    viewport.addEventListener("wheel", function (e) {
      var delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 6) return;
      e.preventDefault();
      if (wheelLocked) return;
      wheelLocked = true;
      goToSlide(delta > 0 ? state.slideIdx + 1 : state.slideIdx - 1);
      setTimeout(function () { wheelLocked = false; }, 45);
    }, { passive: false });
  }

  /* -------------------------------------------------------------
     ZOOMED LIGHTBOX INSPECTOR + DRM PROTECTION
     ------------------------------------------------------------- */
  var inspectorIdx = 0;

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

  function closeCardInspector(e) {
    var modal = document.getElementById("booyahInspectorModal");
    if (!modal) return;
    if (e && (e.target.closest(".inspector-card-container") || e.target.closest(".inspector-nav-btn"))) {
      return;
    }
    modal.classList.remove("open");
    modal.style.opacity = "0";
    modal.style.pointerEvents = "none";
    modal.style.display = "none";
    document.documentElement.classList.remove("booyah-modal-open");
    document.body.classList.remove("booyah-modal-open");
  }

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
    goToSlide(inspectorIdx);
  }

  function bindInspectorEvents() {
    var modal = document.getElementById("booyahInspectorModal");
    var closeBtn = document.getElementById("byInspectorClose");
    var prevBtn = document.getElementById("byInspectorPrev");
    var nextBtn = document.getElementById("byInspectorNext");
    var container = document.querySelector(".inspector-card-container");
    var inner = document.getElementById("booyahInspectorInner");

    if (modal) modal.addEventListener("click", closeCardInspector);
    if (closeBtn) closeBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      closeCardInspector();
    });
    if (prevBtn) prevBtn.addEventListener("click", function (e) { stepInspector(-1, e); });
    if (nextBtn) nextBtn.addEventListener("click", function (e) { stepInspector(1, e); });

    if (container && inner) {
      container.addEventListener("mousemove", function (e) {
        var rect = container.getBoundingClientRect();
        var x = e.clientX - rect.left;
        var y = e.clientY - rect.top;
        var rx = ((y - rect.height / 2) / (rect.height / 2)) * -12;
        var ry = ((x - rect.width / 2) / (rect.width / 2)) * 12;
        inner.style.transform = "perspective(1000px) rotateX(" + rx.toFixed(2) + "deg) rotateY(" + ry.toFixed(2) + "deg) scale(1.02)";
      });
      container.addEventListener("mouseleave", function () {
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
