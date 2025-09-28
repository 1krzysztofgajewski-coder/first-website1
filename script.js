
(function(){
  const viewport = document.getElementById('reviewsViewport');
  const track = document.getElementById('reviewsTrack');
  if(!viewport || !track) return;

  const rootStyles = getComputedStyle(document.documentElement);
  let visible = parseInt(rootStyles.getPropertyValue('--visible')) || 4;
  
  let buffer = Math.max(visible, Math.ceil(visible * 1.25));
  let state = { itemWidth: 0, originalCount: 0, buffer };

  
  function disableSelectionAndImageDrag() {
    track.querySelectorAll('img').forEach(img => {
      try { img.draggable = false; } catch(_) {}
    });
    track.addEventListener('dragstart', (e) => e.preventDefault());
    viewport.addEventListener('selectstart', (e) => e.preventDefault());
    viewport.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  function removeClones() {
    const clones = track.querySelectorAll('[data-clone]');
    clones.forEach(c => c.remove());
  }

  function setup() {
    removeClones();
    const originals = Array.from(track.children).filter(n => !n.dataset.clone);
    const originalCount = originals.length;
    if(originalCount === 0) return;

    
    buffer = Math.min(originalCount, Math.max(visible, Math.ceil(visible * 1.25)));

    
    for (let i = originalCount - buffer; i < originalCount; i++) {
      const clone = originals[i].cloneNode(true);
      clone.dataset.clone = 'true';
      track.insertBefore(clone, track.firstChild);
    }

    
    for (let i = 0; i < buffer; i++) {
      const clone = originals[i].cloneNode(true);
      clone.dataset.clone = 'true';
      track.appendChild(clone);
    }

    
    disableSelectionAndImageDrag();

    
    const items = Array.from(track.children);
    const gapStyle = parseFloat(getComputedStyle(track).gap) || parseFloat(rootStyles.getPropertyValue('--gap')) || 14;
    const firstOriginal = items[buffer];
    const rect = firstOriginal.getBoundingClientRect();
    const itemWidth = rect.width + gapStyle;

    
    viewport.scrollLeft = Math.round(itemWidth * buffer);

    state = { itemWidth, originalCount, buffer };
  }

  function safeSetup() {
    setup();
    setTimeout(setup, 120);
  }

  safeSetup();
  window.addEventListener('load', safeSetup);
  window.addEventListener('resize', safeSetup);

  
  let isDown = false;
  let startX = 0, startScroll = 0;
  let originalBodyUserSelect = '';

  viewport.addEventListener('pointerdown', (e) => {
    isDown = true;
    stopAuto();
    viewport.setPointerCapture && viewport.setPointerCapture(e.pointerId);
    startX = e.clientX;
    startScroll = viewport.scrollLeft;
    viewport.classList.add('dragging');

    try {
      originalBodyUserSelect = document.body.style.userSelect || '';
      document.body.style.userSelect = 'none';
      document.body.style.webkitUserSelect = 'none';
      document.body.style.msUserSelect = 'none';
    } catch(_) {}
  });

  viewport.addEventListener('pointermove', (e) => {
    if (!isDown) return;
    const dx = e.clientX - startX;
    viewport.scrollLeft = startScroll - dx;
  });

  function onPointerEnd(e) {
    if (!isDown) return;
    isDown = false;
    try { viewport.releasePointerCapture && viewport.releasePointerCapture(e.pointerId); } catch(_) {}
    viewport.classList.remove('dragging');

    try {
      document.body.style.userSelect = originalBodyUserSelect;
      document.body.style.webkitUserSelect = '';
      document.body.style.msUserSelect = '';
    } catch(_) {}

    snapToClosest();
    setTimeout(checkLoop, 380);
    resumeAutoDelayed();
  }

  viewport.addEventListener('pointerup', onPointerEnd);
  viewport.addEventListener('pointercancel', onPointerEnd);
  viewport.addEventListener('pointerleave', (e) => { if(isDown) onPointerEnd(e); });

  
  let scrollTimeout = null;
  let ticking = false;
  viewport.addEventListener('scroll', () => {
    if (!ticking) {
      requestAnimationFrame(() => {
        checkLoop();
        ticking = false;
      });
      ticking = true;
    }

    if (isDown) {
      if (scrollTimeout) { clearTimeout(scrollTimeout); scrollTimeout = null; }
      return;
    }

    if (scrollTimeout) clearTimeout(scrollTimeout);
    scrollTimeout = setTimeout(() => {
      snapToClosest();
      setTimeout(checkLoop, 380);
    }, 150);

    stopAuto();
    resumeAutoDelayed();
  });

  function snapToClosest() {
    const { itemWidth } = state;
    if (!itemWidth) return;
    const current = viewport.scrollLeft;
    const nearestIndex = Math.round(current / itemWidth);
    const target = Math.round(nearestIndex * itemWidth);
    if (Math.abs(current - target) < 2) {
      checkLoop();
      return;
    }
    viewport.scrollTo({ left: target, behavior: 'smooth' });
  }

  function checkLoop() {
    const { itemWidth, originalCount, buffer } = state;
    if (!itemWidth || !originalCount) return;

    const totalOriginalWidth = originalCount * itemWidth;
    const leftThreshold = itemWidth * 0.5;
    const rightThreshold = itemWidth * (buffer + originalCount) - itemWidth * 0.5;

    if (viewport.scrollLeft <= leftThreshold) {
      viewport.scrollLeft += totalOriginalWidth;
    } else if (viewport.scrollLeft >= rightThreshold) {
      viewport.scrollLeft -= totalOriginalWidth;
    }
  }

  
  const AUTOPLAY_DELAY = 5000;
  let autoTimer = null;
  let autoPausedUntil = 0;

  function advanceOnce() {
    const { itemWidth } = state;
    if (!itemWidth) return;
    const target = Math.round(viewport.scrollLeft + itemWidth);
    viewport.scrollTo({ left: target, behavior: 'smooth' });
    setTimeout(checkLoop, 420);
  }

  function startAuto() {
    stopAuto();
    autoTimer = setInterval(() => {
      if (document.hidden) return;
      if (Date.now() < autoPausedUntil) return;
      advanceOnce();
    }, AUTOPLAY_DELAY);
  }

  function stopAuto() {
    if (autoTimer) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
  }

  function resumeAutoDelayed(ms = 3000) {
    autoPausedUntil = Date.now() + ms;
    if (!autoTimer) startAuto();
  }

  viewport.addEventListener('mouseenter', () => { stopAuto(); });
  viewport.addEventListener('mouseleave', () => { resumeAutoDelayed(1500); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopAuto(); else resumeAutoDelayed(800);
  });

  setTimeout(() => { startAuto(); }, 700);

})();

