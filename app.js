/**
 * app.js – Event Photo Capture Application
 *
 * URL format: /foto/<eventId>   e.g. /foto/casamento-2025
 *
 * Depends on:
 *   - config.js  (firebaseConfig, eventFrames)
 *   - Firebase SDK v9 compat (loaded via CDN in index.html)
 */

const App = (() => {
  /* ------------------------------------------------------------------ */
  /*  Internal state                                                      */
  /* ------------------------------------------------------------------ */
  let db = null;
  let storage = null;
  let stream = null;
  let capturedBlob = null;
  let eventId = '';
  let galleryVisible = false;
  let photoCount = 0;
  let countdownTimer = null;
  let firebaseReady = false;

  // Ratio of the larger video dimension used as the fallback CSS frame border width
  const FALLBACK_BORDER_WIDTH_RATIO = 0.02;

  /* ------------------------------------------------------------------ */
  /*  DOM refs                                                            */
  /* ------------------------------------------------------------------ */
  const video          = document.getElementById('video');
  const canvas         = document.getElementById('preview-canvas');
  const molduraEl      = document.getElementById('moldura-overlay');
  const countdownEl    = document.getElementById('countdown');
  const flashEl        = document.getElementById('flash');
  const statusEl       = document.getElementById('status');
  const captureBtn     = document.getElementById('capture-btn');
  const cameraSection  = document.getElementById('camera-section');
  const previewSection = document.getElementById('preview-section');
  const gallerySection = document.getElementById('gallery-section');
  const galleryGrid    = document.getElementById('gallery-grid');
  const photoCountEl   = document.getElementById('photo-count');
  const photoCountBtn  = document.getElementById('photo-count-btn');
  const cameraWrapper  = document.getElementById('camera-wrapper');
  const noCameraEl     = document.getElementById('no-camera');
  const lightbox       = document.getElementById('lightbox');
  const lightboxImg    = document.getElementById('lightbox-img');
  const lightboxDl     = document.getElementById('lightbox-download');
  const eventNameEl    = document.getElementById('event-name');
  const galleryToggle  = document.getElementById('gallery-toggle-btn');

  /* ------------------------------------------------------------------ */
  /*  Helpers                                                             */
  /* ------------------------------------------------------------------ */
  function setStatus(msg, type = '') {
    statusEl.textContent = msg;
    statusEl.className = type;
  }

  function showSection(section) {
    cameraSection.classList.toggle('hidden', section !== 'camera');
    previewSection.classList.toggle('visible', section === 'preview');
    previewSection.style.display = section === 'preview' ? '' : 'none';
    noCameraEl.classList.toggle('visible', section === 'no-camera');
  }

  function updateCounts(n) {
    photoCount = n;
    photoCountEl.textContent = n;
    photoCountBtn.textContent = n;
  }

  /* ------------------------------------------------------------------ */
  /*  Initialisation                                                      */
  /* ------------------------------------------------------------------ */
  function init() {
    // Read event ID from URL: /foto/<eventId>
    // Also supports redirects from static hosts like GitHub Pages via ?redirectPath=...
    const url = new URL(window.location.href);
    const redirectedPath = url.searchParams.get('redirectPath');
    const effectivePath = (redirectedPath || window.location.pathname).split('?')[0].split('#')[0];
    const parts = effectivePath.split('/').filter(Boolean);
    // Support both /foto/<id> and bare /<id>
    const fotoIdx = parts.indexOf('foto');
    eventId = fotoIdx !== -1 ? parts[fotoIdx + 1] : parts[parts.length - 1];

    if (redirectedPath && window.history.replaceState) {
      window.history.replaceState({}, document.title, redirectedPath);
    }

    if (!eventId) {
      eventId = 'evento-demo';
    }

    // Update page title / subtitle
    eventNameEl.textContent = decodeURIComponent(eventId);
    document.title = `📷 ${decodeURIComponent(eventId)}`;

    // Firebase init
    try {
      firebase.initializeApp(firebaseConfig);
      db      = firebase.database();
      storage = firebase.storage();
      firebaseReady = true;
    } catch (e) {
      console.warn('Firebase init failed – gallery sync disabled.', e);
      setStatus('⚠️ Galeria em tempo real desativada (Firebase não configurado)', 'error');
    }

    // Load moldura for this event
    loadMoldura();

    // Start camera
    startCamera();

    // Subscribe to gallery updates (only if Firebase is ready)
    if (firebaseReady) {
      subscribeGallery();
    }

    // Close lightbox on backdrop click
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) closeLightbox();
    });
  }

  /* ------------------------------------------------------------------ */
  /*  Moldura (frame) loading                                             */
  /* ------------------------------------------------------------------ */
  function loadMoldura() {
    let url = null;

    if (typeof eventFrames !== 'undefined') {
      url = eventFrames[eventId] || eventFrames['default'] || null;
    }

    if (url) {
      molduraEl.src = url;
      molduraEl.onload = () => molduraEl.classList.add('visible');
      molduraEl.onerror = () => {
        console.warn('Moldura image failed to load:', url);
        molduraEl.classList.remove('visible');
        cameraWrapper.classList.add('default-frame');
      };
    } else {
      // Use CSS fallback border frame
      cameraWrapper.classList.add('default-frame');
    }
  }

  /* ------------------------------------------------------------------ */
  /*  Camera                                                              */
  /* ------------------------------------------------------------------ */
  async function startCamera() {
    noCameraEl.classList.remove('visible');
    cameraSection.classList.remove('hidden');

    const constraints = {
      video: {
        facingMode: { ideal: 'user' },
        width:  { ideal: 1080 },
        height: { ideal: 1440 },
      },
      audio: false,
    };

    try {
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
      stream = await navigator.mediaDevices.getUserMedia(constraints);
      video.srcObject = stream;
      await video.play();
      setStatus('');
      captureBtn.disabled = false;
    } catch (err) {
      console.error('Camera error:', err);
      showSection('no-camera');
      setStatus('Não foi possível acessar a câmera.', 'error');
    }
  }

  /* ------------------------------------------------------------------ */
  /*  Photo capture                                                       */
  /* ------------------------------------------------------------------ */
  function capturePhoto() {
    if (captureBtn.disabled) return;
    captureBtn.disabled = true;
    setStatus('');

    // 3-second countdown
    let count = 3;
    countdownEl.textContent = count;
    countdownEl.classList.add('show');

    countdownTimer = setInterval(() => {
      count--;
      if (count > 0) {
        countdownEl.textContent = count;
      } else {
        clearInterval(countdownTimer);
        countdownEl.classList.remove('show');
        doCapture();
      }
    }, 1000);
  }

  function doCapture() {
    // Flash effect
    flashEl.classList.add('active');
    setTimeout(() => flashEl.classList.remove('active'), 150);

    const vw = video.videoWidth  || 480;
    const vh = video.videoHeight || 640;

    canvas.width  = vw;
    canvas.height = vh;

    const ctx = canvas.getContext('2d');

    // Mirror the image to match what the user sees in the preview
    ctx.save();
    ctx.translate(vw, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, vw, vh);
    ctx.restore();

    // Draw moldura on top if available
    if (molduraEl.src && molduraEl.classList.contains('visible')) {
      ctx.drawImage(molduraEl, 0, 0, vw, vh);
    } else if (cameraWrapper.classList.contains('default-frame')) {
      // Draw a decorative border as fallback
      ctx.save();
      ctx.strokeStyle = 'rgba(233,69,96,0.8)';
      ctx.lineWidth = Math.max(vw, vh) * FALLBACK_BORDER_WIDTH_RATIO;
      const inset = ctx.lineWidth / 2;
      ctx.strokeRect(inset, inset, vw - inset * 2, vh - inset * 2);
      ctx.restore();
    }

    // Convert to blob
    canvas.toBlob((blob) => {
      capturedBlob = blob;
      showPreview();
    }, 'image/jpeg', 0.9);
  }

  function showPreview() {
    cameraSection.classList.add('hidden');
    previewSection.style.display = 'flex';
    previewSection.classList.add('visible');
    setStatus('Gostou da foto? Envie para a galeria! 🎉');
    // Scroll into view on mobile
    previewSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  /* ------------------------------------------------------------------ */
  /*  Retake                                                              */
  /* ------------------------------------------------------------------ */
  function retake() {
    capturedBlob = null;
    previewSection.style.display = 'none';
    previewSection.classList.remove('visible');
    cameraSection.classList.remove('hidden');
    captureBtn.disabled = false;
    setStatus('');
  }

  /* ------------------------------------------------------------------ */
  /*  Upload to Firebase Storage                                          */
  /* ------------------------------------------------------------------ */
  async function sendPhoto() {
    if (!capturedBlob) return;

    const sendBtn = previewSection.querySelector('.btn-send');
    const retakeBtn = previewSection.querySelector('.btn-retake');
    sendBtn.disabled = true;
    retakeBtn.disabled = true;
    setStatus('Enviando...', 'info');

    // Show spinner inside button without using innerHTML with a string
    const spinner = document.createElement('span');
    spinner.className = 'spinner';
    const btnLabel = document.createTextNode(' Enviando...');
    sendBtn.textContent = '';
    sendBtn.appendChild(spinner);
    sendBtn.appendChild(btnLabel);

    const timestamp = Date.now();
    const filename  = `foto_${timestamp}.jpg`;

    if (!firebaseReady) {
      // Demo mode – show locally without uploading
      setStatus('⚠️ Firebase não configurado. Foto não salva na nuvem.', 'error');
      sendBtn.disabled = false;
      retakeBtn.disabled = false;
      sendBtn.textContent = '✅ Enviar Foto';
      return;
    }

    try {
      const ref = storage.ref(`eventos/${eventId}/${filename}`);
      await ref.put(capturedBlob, { contentType: 'image/jpeg' });
      const downloadURL = await ref.getDownloadURL();

      // Save metadata to Realtime Database
      await db.ref(`eventos/${eventId}/fotos`).push({
        url:      downloadURL,
        filename: filename,
        ts:       timestamp,
      });

      setStatus('✅ Foto enviada! Aparecerá na galeria em instantes.', 'success');

      // Return to camera
      setTimeout(() => {
        retake();
        if (!galleryVisible) {
          setStatus('📸 Pronto! Tire mais fotos ou veja a galeria.', 'info');
        }
      }, 1500);

    } catch (err) {
      console.error('Upload error:', err);
      setStatus('❌ Falha no envio. Tente novamente.', 'error');
      sendBtn.disabled = false;
      retakeBtn.disabled = false;
      sendBtn.textContent = '✅ Enviar Foto';
    }
  }

  /* ------------------------------------------------------------------ */
  /*  Gallery – real-time sync                                            */
  /* ------------------------------------------------------------------ */
  function subscribeGallery() {
    const ref = db.ref(`eventos/${eventId}/fotos`);

    ref.on('value', (snapshot) => {
      const data = snapshot.val();
      galleryGrid.innerHTML = '';

      if (!data) {
        updateCounts(0);
        if (galleryVisible) {
          const emptyMsg = document.createElement('p');
          emptyMsg.className = 'gallery-empty';
          emptyMsg.textContent = 'Ainda não há fotos. Seja o primeiro! 📸';
          galleryGrid.appendChild(emptyMsg);
        }
        return;
      }

      const photos = Object.values(data).sort((a, b) => b.ts - a.ts);
      updateCounts(photos.length);

      photos.forEach((photo) => {
        const item = createGalleryItem(photo);
        galleryGrid.appendChild(item);
      });
    });
  }

  function createGalleryItem(photo) {
    const div = document.createElement('div');
    div.className = 'gallery-item';
    div.tabIndex = 0;
    div.setAttribute('role', 'button');
    div.setAttribute('aria-label', 'Ver foto em destaque');

    const img = document.createElement('img');
    img.src     = photo.url;
    img.alt     = 'Foto do evento';
    img.loading = 'lazy';
    img.decoding = 'async';

    const dlBtn = document.createElement('button');
    dlBtn.className = 'dl-btn';
    dlBtn.title = 'Baixar foto';
    dlBtn.innerHTML = '⬇️';
    dlBtn.setAttribute('aria-label', 'Baixar foto');
    dlBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      downloadPhoto(photo.url, photo.filename || 'foto.jpg');
    });

    div.appendChild(img);
    div.appendChild(dlBtn);

    div.addEventListener('click', () => openLightbox(photo));
    div.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') openLightbox(photo);
    });

    return div;
  }

  /* ------------------------------------------------------------------ */
  /*  Gallery toggle                                                      */
  /* ------------------------------------------------------------------ */
  function toggleGallery() {
    galleryVisible = !galleryVisible;
    gallerySection.classList.toggle('visible', galleryVisible);
    galleryToggle.textContent = galleryVisible
      ? `📷 Fechar Galeria`
      : `🖼️ Ver Galeria (${photoCount})`;

    if (galleryVisible) {
      gallerySection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      // Populate placeholder if firebase is not available
      if (!firebaseReady && galleryGrid.children.length === 0) {
        const msg = document.createElement('p');
        msg.className = 'gallery-empty';
        msg.textContent = 'Configure o Firebase para ver a galeria em tempo real.';
        galleryGrid.appendChild(msg);
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /*  Lightbox                                                            */
  /* ------------------------------------------------------------------ */
  function openLightbox(photo) {
    lightboxImg.src = photo.url;
    lightboxDl.href = photo.url;
    lightboxDl.download = photo.filename || 'foto.jpg';
    lightbox.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    lightbox.classList.remove('open');
    document.body.style.overflow = '';
    lightboxImg.src = '';
  }

  /* ------------------------------------------------------------------ */
  /*  Download helper                                                     */
  /* ------------------------------------------------------------------ */
  function downloadPhoto(url, filename) {
    // Fetch the image and trigger a download to bypass CORS constraints
    fetch(url)
      .then((r) => r.blob())
      .then((blob) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      })
      .catch(() => {
        // Fallback: open in new tab
        window.open(url, '_blank');
      });
  }

  /* ------------------------------------------------------------------ */
  /*  Keyboard shortcuts                                                  */
  /* ------------------------------------------------------------------ */
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && lightbox.classList.contains('open')) {
      closeLightbox();
    }
    // Spacebar triggers capture only when no interactive element is focused
    const tag = document.activeElement && document.activeElement.tagName;
    const isFocusedControl = tag === 'BUTTON' || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'A';
    if (e.key === ' ' && !isFocusedControl && !previewSection.classList.contains('visible') && !lightbox.classList.contains('open')) {
      e.preventDefault();
      capturePhoto();
    }
  });

  /* ------------------------------------------------------------------ */
  /*  Bootstrap                                                           */
  /* ------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', init);

  // Public API
  return {
    startCamera,
    capturePhoto,
    sendPhoto,
    retake,
    toggleGallery,
    openLightbox,
    closeLightbox,
  };
})();
