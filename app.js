(() => {
  'use strict';

  const DEFAULT_CONFIG = {
    lang: 'es',
    whatsappNumber: '584247271032',
    assetsBase: './assets/',
    i18nUrl: './assets/i18n.json',
    hubspot: {
      portalId: '51637627',
      formId: '35c3407e-1e05-441d-8841-ae46dc232630',
      region: 'na1',
      mode: 'api',
      sendLanguageProperty: false,
    },
  };

  const CONFIG = {
    ...DEFAULT_CONFIG,
    ...(window.GROWTHIVE_CONFIG || {}),
    hubspot: {
      ...DEFAULT_CONFIG.hubspot,
      ...((window.GROWTHIVE_CONFIG && window.GROWTHIVE_CONFIG.hubspot) || {}),
    },
  };

  let I18N_DICT = window.GROWTHIVE_I18N || null;
  let currentLang = detectInitialLang();
  let currentRole = 'corredor';
  let activeRoom = 0;
  let roomTimer = null;
  let cinemaPlaying = true;
  let latestConfigSummary = '';
  let twTimeout = null;

  function detectInitialLang() {
    if (window.GROWTHIVE_CONFIG && window.GROWTHIVE_CONFIG.lang) {
      return window.GROWTHIVE_CONFIG.lang === 'en' ? 'en' : 'es';
    }
    const urlLang = new URLSearchParams(window.location.search).get('lang');
    if (urlLang === 'en' || urlLang === 'es') return urlLang;
    const saved = localStorage.getItem('growthive_lang');
    if (saved === 'en' || saved === 'es') return saved;
    return 'es';
  }

  function T() {
    if (!I18N_DICT) return null;
    return I18N_DICT[currentLang] || I18N_DICT.es;
  }

  function getByPath(obj, path) {
    return path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
  }

  function assetUrl(file) {
    const base = CONFIG.assetsBase.endsWith('/') ? CONFIG.assetsBase : `${CONFIG.assetsBase}/`;
    return `${base}${file}`;
  }

  function buildWhatsAppUrl(message) {
    return `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(message)}`;
  }

  function getCookie(name) {
    const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
    return match ? decodeURIComponent(match[2]) : '';
  }

  /* ---------------------------------------------------------
     1. I18N APPLY ENGINE (ES <-> EN Live + WordPress Parity)
     --------------------------------------------------------- */
  function applyLanguage(lang, skipUrlPersist) {
    if (!I18N_DICT || !I18N_DICT[lang]) return;
    currentLang = lang;
    const dict = T();

    document.documentElement.lang = dict.meta.lang;
    document.title = dict.meta.title;

    if (!skipUrlPersist) {
      localStorage.setItem('growthive_lang', lang);
    }

    document.querySelectorAll('.lang-btn[data-lang]').forEach((btn) => {
      const active = btn.dataset.lang === lang;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const val = getByPath(dict, el.dataset.i18n);
      if (typeof val === 'string') el.textContent = val;
    });

    document.querySelectorAll('[data-i18n-html]').forEach((el) => {
      const val = getByPath(dict, el.dataset.i18nHtml);
      if (typeof val === 'string') el.innerHTML = val;
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const val = getByPath(dict, el.dataset.i18nPlaceholder);
      if (typeof val === 'string') el.setAttribute('placeholder', val);
    });

    // Update select dropdown options while preserving selected index
    document.querySelectorAll('.js-service-select').forEach((select) => {
      const prevIdx = select.selectedIndex >= 0 ? select.selectedIndex : 0;
      select.innerHTML = dict.form.serviceOptions
        .map((opt) => `<option value="${opt.replace(/"/g, '&quot;')}">${opt}</option>`)
        .join('');
      select.selectedIndex = Math.min(prevIdx, dict.form.serviceOptions.length - 1);
    });

    // Update marquee track text
    document.querySelectorAll('.js-marquee-copy').forEach((el) => {
      el.textContent = dict.prefooter.marquee;
    });

    // Re-render dynamic interactive widgets in the active language
    renderRolePanel(currentRole);
    selectRoom(activeRoom);
    updateConfigurator();
    startTypewriter();
    countryPickers.forEach((p) => renderCountryPickerList(p, p.querySelector('.country-search').value));
    renderTermsContent();

    if (autoPlayTourBtn) {
      autoPlayTourBtn.textContent = roomTimer ? dict.video.tour.stopBtn : dict.video.tour.playBtn;
    }
    if (cinemaPlayToggle) {
      cinemaPlayToggle.textContent = cinemaPlaying ? dict.video.modalPause : dict.video.modalResume;
    }
  }

  /* ---------------------------------------------------------
     2. INTERACTIVE MOUSE-TRACKING GREEN GLOW (Hero & Pre-footer)
     --------------------------------------------------------- */
  const prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.querySelectorAll('.js-glow-zone').forEach((zone) => {
    let targetX = zone.classList.contains('hero-section') ? 24 : 50;
    let targetY = zone.classList.contains('hero-section') ? 26 : 50;
    let currentX = targetX;
    let currentY = targetY;
    let rafId = null;

    function renderGlow() {
      currentX += (targetX - currentX) * 0.14;
      currentY += (targetY - currentY) * 0.14;
      zone.style.setProperty('--glow-x', `${currentX.toFixed(2)}%`);
      zone.style.setProperty('--glow-y', `${currentY.toFixed(2)}%`);

      if (Math.abs(targetX - currentX) > 0.08 || Math.abs(targetY - currentY) > 0.08) {
        rafId = requestAnimationFrame(renderGlow);
      } else {
        rafId = null;
      }
    }

    if (!prefersReducedMotion) {
      zone.addEventListener('pointermove', (e) => {
        const rect = zone.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        targetX = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
        targetY = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
        if (!rafId) rafId = requestAnimationFrame(renderGlow);
      });

      zone.addEventListener('pointerleave', () => {
        targetX = zone.classList.contains('hero-section') ? 24 : 50;
        targetY = zone.classList.contains('hero-section') ? 26 : 50;
        if (!rafId) rafId = requestAnimationFrame(renderGlow);
      });
    }
  });

  /* ---------------------------------------------------------
     3. INTERACTIVE ROLE SELECTOR
     --------------------------------------------------------- */
  const roleTabs = document.querySelectorAll('.role-tab');
  const roleBadge = document.getElementById('roleBadge');
  const roleTitle = document.getElementById('roleTitle');
  const roleSummary = document.getElementById('roleSummary');
  const roleAnchorLink = document.getElementById('roleAnchorLink');

  const ROLE_HREFS = {
    corredor: '#soluciones',
    inmobiliaria: '#soluciones',
    airbnb: '#video-airbnb',
  };

  function renderRolePanel(roleKey) {
    currentRole = roleKey;
    const dict = T();
    if (!dict || !dict.lead.roles[roleKey]) return;
    const data = dict.lead.roles[roleKey];
    roleBadge.textContent = data.badge;
    roleTitle.textContent = data.title;
    roleSummary.textContent = data.summary;
    roleAnchorLink.textContent = data.anchorText;
    roleAnchorLink.setAttribute('href', ROLE_HREFS[roleKey] || '#soluciones');
  }

  roleTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      roleTabs.forEach((t) => {
        t.classList.remove('is-active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('is-active');
      tab.setAttribute('aria-selected', 'true');
      renderRolePanel(tab.dataset.role);
    });
  });

  /* ---------------------------------------------------------
     4. KPI COUNT-UP ANIMATION ON SCROLL
     --------------------------------------------------------- */
  const metricValues = document.querySelectorAll('.metric-val[data-target]');
  let metricsAnimated = false;

  function animateMetrics() {
    if (metricsAnimated) return;
    metricsAnimated = true;

    metricValues.forEach((el) => {
      const target = parseFloat(el.dataset.target);
      const decimals = parseInt(el.dataset.decimals || '0', 10);
      const prefix = el.dataset.prefix || '';
      const suffix = el.dataset.suffix || '';
      const duration = 1100;
      const startTime = performance.now();

      function tick(now) {
        const progress = Math.min((now - startTime) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = (target * eased).toFixed(decimals);
        el.textContent = `${prefix}${current}${suffix}`;
        if (progress < 1) {
          requestAnimationFrame(tick);
        } else {
          el.textContent = `${prefix}${target.toFixed(decimals)}${suffix}`;
        }
      }
      requestAnimationFrame(tick);
    });
  }

  const metricsSection = document.getElementById('metricsGrid');
  if (metricsSection && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            animateMetrics();
            observer.disconnect();
          }
        });
      },
      { threshold: 0.3 }
    );
    observer.observe(metricsSection);
  }

  /* ---------------------------------------------------------
     5. VIDEO PREVIEW MODAL
     --------------------------------------------------------- */
  const PROJECT_IMAGES = {
    villa: 'villa-exterior.jpg',
    penthouse: 'penthouse-living.jpg',
    airbnb: 'airbnb-suite.jpg',
    kitchen: 'kitchen-pavilion.jpg',
  };

  const videoModal = document.getElementById('videoModal');
  const closeVideoModal = document.getElementById('closeVideoModal');
  const videoModalImg = document.getElementById('videoModalImg');
  const videoModalFormat = document.getElementById('videoModalFormat');
  const videoModalKicker = document.getElementById('videoModalKicker');
  const videoModalTitle = document.getElementById('videoModalTitle');
  const videoModalDesc = document.getElementById('videoModalDesc');
  const videoModalDeliverables = document.getElementById('videoModalDeliverables');
  const cinemaPlayToggle = document.getElementById('cinemaPlayToggle');
  const cinemaProgressFill = document.getElementById('cinemaProgressFill');

  function setCinemaPlayback(playing) {
    cinemaPlaying = playing;
    const dict = T();
    videoModalImg.classList.toggle('is-paused', !playing);
    cinemaProgressFill.classList.toggle('is-paused', !playing);
    if (dict) {
      cinemaPlayToggle.textContent = playing ? dict.video.modalPause : dict.video.modalResume;
    }
  }

  document.querySelectorAll('.showcase-card[data-project]').forEach((card) => {
    card.addEventListener('click', () => {
      const dict = T();
      const key = card.dataset.project;
      const p = dict && dict.video.projects[key];
      if (!p || !PROJECT_IMAGES[key]) return;

      videoModalImg.src = assetUrl(PROJECT_IMAGES[key]);
      videoModalImg.alt = p.title;
      videoModalFormat.textContent = p.format;
      videoModalKicker.textContent = p.kicker;
      videoModalTitle.textContent = p.title;
      videoModalDesc.textContent = p.desc;
      videoModalDeliverables.innerHTML = p.deliverables.map((d) => `<span>✓ ${d}</span>`).join('');

      setCinemaPlayback(true);
      videoModal.hidden = false;
      document.body.style.overflow = 'hidden';
    });
  });

  if (cinemaPlayToggle) {
    cinemaPlayToggle.addEventListener('click', () => setCinemaPlayback(!cinemaPlaying));
  }

  function hideVideoModal() {
    videoModal.hidden = true;
    document.body.style.overflow = '';
  }

  if (closeVideoModal) closeVideoModal.addEventListener('click', hideVideoModal);
  if (videoModal) {
    videoModal.addEventListener('click', (e) => {
      if (e.target === videoModal) hideVideoModal();
    });
  }

  /* ---------------------------------------------------------
     8. INTERACTIVE AIRBNB PHOTO TOUR BY ROOM
     --------------------------------------------------------- */
  const ROOM_IMAGES = [
    'villa-exterior.jpg',
    'penthouse-living.jpg',
    'kitchen-pavilion.jpg',
    'airbnb-suite.jpg',
  ];

  const roomSteps = document.querySelectorAll('.room-step');
  const roomPreviewImg = document.getElementById('roomPreviewImg');
  const roomPreviewBadge = document.getElementById('roomPreviewBadge');
  const roomPreviewTitle = document.getElementById('roomPreviewTitle');
  const roomPreviewNote = document.getElementById('roomPreviewNote');
  const autoPlayTourBtn = document.getElementById('autoPlayTourBtn');

  function selectRoom(index) {
    activeRoom = index;
    const dict = T();
    roomSteps.forEach((btn, i) => btn.classList.toggle('is-active', i === index));
    roomPreviewImg.src = assetUrl(ROOM_IMAGES[index] || ROOM_IMAGES[0]);
    if (!dict || !dict.video.tour.rooms[index]) return;
    const room = dict.video.tour.rooms[index];
    roomPreviewImg.alt = room.title;
    roomPreviewBadge.textContent = room.badge;
    roomPreviewTitle.textContent = room.title;
    roomPreviewNote.textContent = room.note;
  }

  roomSteps.forEach((btn) => {
    btn.addEventListener('click', () => {
      const dict = T();
      if (roomTimer) {
        clearInterval(roomTimer);
        roomTimer = null;
        if (dict) autoPlayTourBtn.textContent = dict.video.tour.playBtn;
      }
      selectRoom(parseInt(btn.dataset.room, 10));
    });
  });

  if (autoPlayTourBtn) {
    autoPlayTourBtn.addEventListener('click', () => {
      const dict = T();
      if (roomTimer) {
        clearInterval(roomTimer);
        roomTimer = null;
        if (dict) autoPlayTourBtn.textContent = dict.video.tour.playBtn;
        return;
      }
      if (dict) autoPlayTourBtn.textContent = dict.video.tour.stopBtn;
      roomTimer = setInterval(() => {
        selectRoom((activeRoom + 1) % ROOM_IMAGES.length);
      }, 2400);
    });
  }

  /* ---------------------------------------------------------
     9. INTERACTIVE PLAN CONFIGURATOR
     --------------------------------------------------------- */
  const agentsSlider = document.getElementById('agentsSlider');
  const agentsCountLabel = document.getElementById('agentsCountLabel');
  const cfgChecks = document.querySelectorAll('.js-cfg-check');
  const cfgPlanTitle = document.getElementById('cfgPlanTitle');
  const cfgPlanSummary = document.getElementById('cfgPlanSummary');
  const cfgPlanBullets = document.getElementById('cfgPlanBullets');
  const cfgOpenAuditBtn = document.getElementById('cfgOpenAuditBtn');

  function updateConfigurator() {
    if (!agentsSlider) return;
    const dict = T();
    if (!dict) return;

    const c = dict.configurator;
    const count = parseInt(agentsSlider.value, 10);
    const countLabel = count === 1 ? c.unitSingle : c.unitPlural.replace('{n}', count);
    agentsCountLabel.textContent = countLabel;

    const selectedKeys = Array.from(cfgChecks)
      .filter((chk) => chk.checked)
      .map((chk) => chk.dataset.cfgKey);

    const selectedLabels = Array.from(cfgChecks)
      .filter((chk) => chk.checked)
      .map((chk) => chk.parentElement.querySelector('span').textContent);

    const bullets = [c.bBase];
    if (selectedKeys.includes('meta')) bullets.push(c.bMeta);
    if (selectedKeys.includes('google')) bullets.push(c.bGoogle);
    if (selectedKeys.includes('crm')) bullets.push(c.bCrm);
    if (selectedKeys.includes('funnels')) bullets.push(c.bFunnels);
    if (selectedKeys.includes('video')) bullets.push(c.bVideo);
    if (selectedKeys.includes('tour360')) bullets.push(c.b360);

    if (selectedKeys.length === 0) {
      cfgPlanTitle.textContent = c.titleEmpty;
      cfgPlanSummary.textContent = c.summaryEmpty;
    } else if (selectedKeys.includes('meta') && selectedKeys.includes('google')) {
      cfgPlanTitle.textContent = c.titleCore;
      const hasExtra = selectedKeys.some((k) => ['funnels', 'video', 'tour360'].includes(k));
      cfgPlanSummary.textContent = c.summaryCore
        .replace('{countLabel}', countLabel)
        .replace('{extra}', hasExtra ? c.extraSuffix : '');
    } else {
      cfgPlanTitle.textContent = c.titleModular.replace('{list}', selectedLabels.join(' + '));
      cfgPlanSummary.textContent = c.summaryModular.replace('{countLabel}', countLabel);
    }

    cfgPlanBullets.innerHTML = bullets.map((b) => `<li>${b}</li>`).join('');
    latestConfigSummary = `${countLabel} — ${selectedLabels.length ? selectedLabels.join(', ') : c.titleEmpty}`;
  }

  if (agentsSlider) {
    agentsSlider.addEventListener('input', updateConfigurator);
    cfgChecks.forEach((c) => c.addEventListener('change', updateConfigurator));
  }

  /* ---------------------------------------------------------
     10. EXPANDABLE FAQ ACCORDION
     --------------------------------------------------------- */
  document.querySelectorAll('.faq-question').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.faq-item');
      const isOpen = item.classList.contains('is-open');

      item.classList.toggle('is-open', !isOpen);
      btn.setAttribute('aria-expanded', String(!isOpen));
      btn.querySelector('.faq-icon').textContent = isOpen ? '+' : '−';
    });
  });

  /* ---------------------------------------------------------
     11. PRE-FOOTER TYPEWRITER EFFECT
     --------------------------------------------------------- */
  const twEl = document.getElementById('typewriterText');

  function startTypewriter() {
    if (!twEl) return;
    if (twTimeout) clearTimeout(twTimeout);
    const dict = T();
    const phrases = dict ? dict.prefooter.phrases : ['más leads con Meta Ads'];

    let phraseIdx = 0;
    let charIdx = phrases[0].length;
    let deleting = true;
    twEl.textContent = phrases[0];

    const tick = () => {
      const phrase = phrases[phraseIdx];
      if (deleting) {
        charIdx--;
        twEl.textContent = phrase.slice(0, charIdx);
        if (charIdx <= 0) {
          deleting = false;
          phraseIdx = (phraseIdx + 1) % phrases.length;
          twTimeout = setTimeout(tick, 320);
          return;
        }
        twTimeout = setTimeout(tick, 36);
      } else {
        charIdx++;
        twEl.textContent = phrase.slice(0, charIdx);
        if (charIdx >= phrase.length) {
          deleting = true;
          twTimeout = setTimeout(tick, 1900);
          return;
        }
        twTimeout = setTimeout(tick, 58);
      }
    };

    twTimeout = setTimeout(tick, 1800);
  }

  /* ---------------------------------------------------------
     12. SVG FLAG COUNTRY PICKER + HUBSPOT FORMS INTEGRATION
     --------------------------------------------------------- */
  const COUNTRY_LIST = [
    { iso: 'US', dial: '+1', es: 'EE.UU. / PR / Canadá', en: 'United States / PR / Canada' },
    { iso: 'VE', dial: '+58', es: 'Venezuela', en: 'Venezuela' },
    { iso: 'MX', dial: '+52', es: 'México', en: 'Mexico' },
    { iso: 'CO', dial: '+57', es: 'Colombia', en: 'Colombia' },
    { iso: 'ES', dial: '+34', es: 'España', en: 'Spain' },
    { iso: 'DO', dial: '+1', es: 'República Dominicana', en: 'Dominican Republic' },
    { iso: 'AR', dial: '+54', es: 'Argentina', en: 'Argentina' },
    { iso: 'CL', dial: '+56', es: 'Chile', en: 'Chile' },
    { iso: 'PE', dial: '+51', es: 'Perú', en: 'Peru' },
    { iso: 'PA', dial: '+507', es: 'Panamá', en: 'Panama' },
    { iso: 'CR', dial: '+506', es: 'Costa Rica', en: 'Costa Rica' },
    { iso: 'EC', dial: '+593', es: 'Ecuador', en: 'Ecuador' },
    { iso: 'UY', dial: '+598', es: 'Uruguay', en: 'Uruguay' },
    { iso: 'GT', dial: '+502', es: 'Guatemala', en: 'Guatemala' },
    { iso: 'SV', dial: '+503', es: 'El Salvador', en: 'El Salvador' },
    { iso: 'HN', dial: '+504', es: 'Honduras', en: 'Honduras' },
    { iso: 'NI', dial: '+505', es: 'Nicaragua', en: 'Nicaragua' },
    { iso: 'BO', dial: '+591', es: 'Bolivia', en: 'Bolivia' },
    { iso: 'PY', dial: '+595', es: 'Paraguay', en: 'Paraguay' },
    { iso: 'GB', dial: '+44', es: 'Reino Unido', en: 'United Kingdom' },
  ];

  function flagSvg(iso) {
    const shapes = {
      US: '<rect width="24" height="16" fill="#fff"/><path d="M0 0h24v2.3H0zm0 4.6h24v2.3H0zm0 4.6h24v2.3H0zm0 4.5h24V16H0z" fill="#b22234"/><rect width="10.5" height="9.2" fill="#3c3b6e"/><circle cx="3" cy="2.5" r=".7" fill="#fff"/><circle cx="5.5" cy="2.5" r=".7" fill="#fff"/><circle cx="8" cy="2.5" r=".7" fill="#fff"/><circle cx="4.2" cy="4.6" r=".7" fill="#fff"/><circle cx="6.8" cy="4.6" r=".7" fill="#fff"/><circle cx="3" cy="6.8" r=".7" fill="#fff"/><circle cx="5.5" cy="6.8" r=".7" fill="#fff"/><circle cx="8" cy="6.8" r=".7" fill="#fff"/>',
      VE: '<rect width="24" height="5.4" fill="#ffcc00"/><rect y="5.4" width="24" height="5.3" fill="#00247d"/><rect y="10.7" width="24" height="5.3" fill="#cf142b"/><path d="M8 9.2a4.8 4.8 0 0 1 8 0" stroke="#fff" stroke-width="1.1" stroke-dasharray="1 1.2" fill="none"/>',
      MX: '<rect width="8" height="16" fill="#006847"/><rect x="8" width="8" height="16" fill="#fff"/><rect x="16" width="8" height="16" fill="#ce1126"/><circle cx="12" cy="8" r="2" fill="#7c5628"/>',
      CO: '<rect width="24" height="8" fill="#fcd116"/><rect y="8" width="24" height="4" fill="#003893"/><rect y="12" width="24" height="4" fill="#ce1126"/>',
      ES: '<rect width="24" height="4" fill="#aa151b"/><rect y="4" width="24" height="8" fill="#f1bf00"/><rect y="12" width="24" height="4" fill="#aa151b"/><rect x="5" y="6" width="3" height="4" rx=".6" fill="#aa151b"/>',
      DO: '<rect width="24" height="16" fill="#fff"/><rect width="10" height="6.5" fill="#002d62"/><rect x="14" width="10" height="6.5" fill="#ce1126"/><rect y="9.5" width="10" height="6.5" fill="#ce1126"/><rect x="14" y="9.5" width="10" height="6.5" fill="#002d62"/><rect x="10.8" y="6.8" width="2.4" height="2.4" fill="#007a3d"/>',
      AR: '<rect width="24" height="5.3" fill="#74acdf"/><rect y="5.3" width="24" height="5.4" fill="#fff"/><rect y="10.7" width="24" height="5.3" fill="#74acdf"/><circle cx="12" cy="8" r="1.8" fill="#f6b40e"/>',
      CL: '<rect width="24" height="8" fill="#fff"/><rect y="8" width="24" height="8" fill="#d52b1e"/><rect width="8.5" height="8" fill="#0039a6"/><polygon points="4.25,2 4.8,3.6 6.5,3.6 5.1,4.6 5.6,6.2 4.25,5.2 2.9,6.2 3.4,4.6 2,3.6 3.7,3.6" fill="#fff"/>',
      PE: '<rect width="8" height="16" fill="#d91023"/><rect x="8" width="8" height="16" fill="#fff"/><rect x="16" width="8" height="16" fill="#d91023"/>',
      PA: '<rect width="24" height="16" fill="#fff"/><rect x="12" width="12" height="8" fill="#d21034"/><rect y="8" width="12" height="8" fill="#005293"/><circle cx="6" cy="4" r="1.6" fill="#005293"/><circle cx="18" cy="12" r="1.6" fill="#d21034"/>',
      CR: '<rect width="24" height="16" fill="#002b7f"/><rect y="2.8" width="24" height="10.4" fill="#fff"/><rect y="5.4" width="24" height="5.2" fill="#ce1126"/>',
      EC: '<rect width="24" height="8" fill="#ffdd00"/><rect y="8" width="24" height="4" fill="#034ea2"/><rect y="12" width="24" height="4" fill="#ed1c24"/><circle cx="12" cy="8" r="1.8" fill="#7c5628"/>',
      UY: '<rect width="24" height="16" fill="#fff"/><path d="M0 2.5h24v1.8H0zm0 3.6h24v1.8H0zm0 3.6h24v1.8H0zm0 3.6h24v1.8H0z" fill="#0038a8"/><rect width="9" height="8" fill="#fff"/><circle cx="4.5" cy="4" r="2.2" fill="#fcd116"/>',
      GT: '<rect width="8" height="16" fill="#4997d0"/><rect x="8" width="8" height="16" fill="#fff"/><rect x="16" width="8" height="16" fill="#4997d0"/><circle cx="12" cy="8" r="1.8" fill="#3b7a3d"/>',
      SV: '<rect width="24" height="5.3" fill="#0f47af"/><rect y="5.3" width="24" height="5.4" fill="#fff"/><rect y="10.7" width="24" height="5.3" fill="#0f47af"/><polygon points="12,6.4 13.7,9.2 10.3,9.2" fill="#c8a434"/>',
      HN: '<rect width="24" height="5.3" fill="#0073cf"/><rect y="5.3" width="24" height="5.4" fill="#fff"/><rect y="10.7" width="24" height="5.3" fill="#0073cf"/><circle cx="12" cy="8" r="1" fill="#0073cf"/><circle cx="9" cy="7.2" r=".7" fill="#0073cf"/><circle cx="15" cy="7.2" r=".7" fill="#0073cf"/>',
      NI: '<rect width="24" height="5.3" fill="#0067c6"/><rect y="5.3" width="24" height="5.4" fill="#fff"/><rect y="10.7" width="24" height="5.3" fill="#0067c6"/><polygon points="12,6.4 13.8,9.4 10.2,9.4" fill="#d4af37"/>',
      BO: '<rect width="24" height="5.3" fill="#d52b1e"/><rect y="5.3" width="24" height="5.4" fill="#f9e300"/><rect y="10.7" width="24" height="5.3" fill="#007934"/>',
      PY: '<rect width="24" height="5.3" fill="#d52b1e"/><rect y="5.3" width="24" height="5.4" fill="#fff"/><rect y="10.7" width="24" height="5.3" fill="#0038a8"/><circle cx="12" cy="8" r="1.5" fill="#d4af37"/>',
      GB: '<rect width="24" height="16" fill="#012169"/><path d="M0 0l24 16M24 0L0 16" stroke="#fff" stroke-width="2.6"/><path d="M0 0l24 16M24 0L0 16" stroke="#c8102e" stroke-width="1.3"/><path d="M12 0v16M0 8h24" stroke="#fff" stroke-width="4.4"/><path d="M12 0v16M0 8h24" stroke="#c8102e" stroke-width="2.4"/>',
    };
    return `<svg viewBox="0 0 24 16" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${shapes[iso] || shapes.US}</svg>`;
  }

  const countryPickers = [];

  function closeAllCountryPickers(except) {
    countryPickers.forEach((picker) => {
      if (picker === except) return;
      const dropdown = picker.querySelector('.country-dropdown');
      const trigger = picker.querySelector('.country-trigger');
      if (dropdown) dropdown.hidden = true;
      if (trigger) trigger.setAttribute('aria-expanded', 'false');
    });
  }

  function renderCountryPickerList(picker, filterText) {
    const listEl = picker.querySelector('.country-list');
    const hiddenInput = picker.querySelector('.phone-country-code');
    const selectedIso = picker.dataset.selectedIso || picker.dataset.defaultIso || 'US';
    const q = (filterText || '').trim().toLowerCase();

    const filtered = COUNTRY_LIST.filter((c) => {
      if (!q) return true;
      return (
        c.es.toLowerCase().includes(q) ||
        c.en.toLowerCase().includes(q) ||
        c.dial.includes(q) ||
        c.iso.toLowerCase().includes(q)
      );
    });

    listEl.innerHTML = filtered
      .map((c) => {
        const label = currentLang === 'en' ? c.en : c.es;
        const activeCls = c.iso === selectedIso ? ' is-selected' : '';
        return `<li><button type="button" class="country-option${activeCls}" role="option" data-iso="${c.iso}" data-dial="${c.dial}" aria-selected="${c.iso === selectedIso}"><span class="cp-flag">${flagSvg(c.iso)}</span><span class="country-option-name">${label}</span><span class="country-option-dial">${c.dial}</span></button></li>`;
      })
      .join('');

    listEl.querySelectorAll('.country-option').forEach((optBtn) => {
      optBtn.addEventListener('click', () => {
        const iso = optBtn.dataset.iso;
        const dial = optBtn.dataset.dial;
        picker.dataset.selectedIso = iso;
        hiddenInput.value = dial;
        picker.querySelector('.cp-flag').innerHTML = flagSvg(iso);
        picker.querySelector('.cp-dial').textContent = dial;
        closeAllCountryPickers();
      });
    });
  }

  document.querySelectorAll('.country-picker').forEach((picker) => {
    countryPickers.push(picker);
    const defaultIso = picker.dataset.defaultIso || 'US';
    const initial = COUNTRY_LIST.find((c) => c.iso === defaultIso) || COUNTRY_LIST[0];
    picker.dataset.selectedIso = initial.iso;
    picker.querySelector('.phone-country-code').value = initial.dial;
    picker.querySelector('.cp-flag').innerHTML = flagSvg(initial.iso);
    picker.querySelector('.cp-dial').textContent = initial.dial;

    const trigger = picker.querySelector('.country-trigger');
    const dropdown = picker.querySelector('.country-dropdown');
    const search = picker.querySelector('.country-search');

    renderCountryPickerList(picker, '');

    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = dropdown.hidden;
      closeAllCountryPickers(picker);
      dropdown.hidden = !willOpen;
      trigger.setAttribute('aria-expanded', String(willOpen));
      if (willOpen) {
        search.value = '';
        renderCountryPickerList(picker, '');
        setTimeout(() => search.focus(), 20);
      }
    });

    dropdown.addEventListener('click', (e) => e.stopPropagation());
    search.addEventListener('input', () => renderCountryPickerList(picker, search.value));
  });

  document.addEventListener('click', () => closeAllCountryPickers());

  const auditModal = document.getElementById('auditModal');
  const closeAuditModal = document.getElementById('closeAuditModal');
  const leadServiceSelect = document.getElementById('leadService');
  const leadNotesInput = document.getElementById('leadNotes');

  function openAuditModal(topicIdx, prefillMessage) {
    if (leadServiceSelect && typeof topicIdx === 'number' && !Number.isNaN(topicIdx)) {
      if (topicIdx >= 0 && topicIdx < leadServiceSelect.options.length) {
        leadServiceSelect.selectedIndex = topicIdx;
      }
    }
    if (prefillMessage && leadNotesInput) {
      leadNotesInput.value = prefillMessage;
    }
    if (videoModal && !videoModal.hidden) hideVideoModal();
    auditModal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function hideAuditModal() {
    auditModal.hidden = true;
    document.body.style.overflow = '';
  }

  document.querySelectorAll('.js-open-audit').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = btn.dataset.topicIdx !== undefined ? parseInt(btn.dataset.topicIdx, 10) : 0;
      openAuditModal(idx, '');
    });
  });

  if (cfgOpenAuditBtn) {
    cfgOpenAuditBtn.addEventListener('click', () => {
      openAuditModal(0, latestConfigSummary);
    });
  }

  if (closeAuditModal) closeAuditModal.addEventListener('click', hideAuditModal);
  if (auditModal) {
    auditModal.addEventListener('click', (e) => {
      if (e.target === auditModal) hideAuditModal();
    });
  }

  function maybeMountHubspotEmbeds() {
    const { portalId, formId, region, mode } = CONFIG.hubspot;
    if (mode !== 'embed' || !portalId || !formId) return;

    const script = document.createElement('script');
    script.src = 'https://js.hsforms.net/forms/embed/v2.js';
    script.async = true;
    script.onload = () => {
      if (!window.hbspt || !window.hbspt.forms) return;
      const targets = [
        { formEl: document.getElementById('inlineHubspotForm'), targetId: '#hubspotInlineEmbedTarget' },
        { formEl: document.getElementById('auditForm'), targetId: '#hubspotModalEmbedTarget' },
      ];
      targets.forEach(({ formEl, targetId }) => {
        if (!formEl || !document.querySelector(targetId)) return;
        formEl.hidden = true;
        window.hbspt.forms.create({
          region: region || 'na1',
          portalId,
          formId,
          locale: currentLang,
          target: targetId,
        });
      });
    };
    document.head.appendChild(script);
  }
  maybeMountHubspotEmbeds();

  document.querySelectorAll('.js-hubspot-form').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const dict = T();
      const feedback = form.querySelector('.hs-form-feedback');
      const submitBtn = form.querySelector('button[type="submit"]');
      const formData = new FormData(form);
      const langTag = currentLang.toUpperCase();
      const countryCodeInput = form.querySelector('.phone-country-code');
      const countryPrefix = countryCodeInput ? countryCodeInput.value : '';

      const fields = [];
      let formattedPhone = '';
      formData.forEach((value, name) => {
        let clean = String(value).trim();
        if (name === 'phone' && clean) {
          clean = clean.startsWith('+') ? clean : `${countryPrefix} ${clean}`.trim();
          formattedPhone = clean;
        }
        if (name === 'message') {
          clean = clean ? `[${langTag}] ${clean}` : `[${langTag}]`;
        }
        if (clean) fields.push({ objectTypeId: '0-1', name, value: clean });
      });

      if (CONFIG.hubspot.sendLanguageProperty) {
        fields.push({ objectTypeId: '0-1', name: 'hs_language', value: currentLang });
      }

      const originalBtnText = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = dict ? dict.form.sending : 'Enviando solicitud...';
      feedback.hidden = true;
      feedback.classList.remove('is-error');

      const { portalId, formId, region } = CONFIG.hubspot;

      try {
        if (portalId && formId) {
          const hsHost = region && region !== 'na1' ? `api-${region}.hsforms.com` : 'api.hsforms.com';
          const endpoint = `https://${hsHost}/submissions/v3/integration/submit/${encodeURIComponent(portalId)}/${encodeURIComponent(formId)}`;
          const hutk = getCookie('hubspotutk');
          const context = {
            pageUri: window.location.href,
            pageName: `${document.title} [${langTag}]`,
          };
          if (hutk) context.hutk = hutk;

          const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              submittedAt: Date.now(),
              fields,
              context,
            }),
          });

          if (!res.ok) {
            const errText = await res.text().catch(() => '');
            console.error('HubSpot submit error:', res.status, errText);
            throw new Error(`CRM HTTP ${res.status}`);
          }

          feedback.innerHTML = dict ? dict.form.successLive : '¡Solicitud recibida con éxito!';
          feedback.hidden = false;
          form.reset();
        } else {
          const summaryMsg = [
            `[${langTag}] Growthive Audit Request:`,
            `• ${formData.get('firstname') || ''} ${formData.get('lastname') || ''}`,
            `• ${formData.get('email') || ''}`,
            `• ${formattedPhone || formData.get('phone') || ''}`,
            `• ${formData.get('company') || ''}`,
            `• ${formData.get('service_interest') || ''}`,
          ].join('\n');

          const waUrl = buildWhatsAppUrl(summaryMsg);
          feedback.innerHTML = (dict ? dict.form.successPreview : '').replace('{waUrl}', waUrl);
          feedback.hidden = false;
          form.reset();
        }
      } catch (err) {
        feedback.classList.add('is-error');
        feedback.textContent = dict ? dict.form.errorMsg : 'Error sending request.';
        feedback.hidden = false;
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalBtnText;
      }
    });
  });

  /* ---------------------------------------------------------
     13. LANGUAGE SWITCHER, CHAT DRAWER, MOBILE MENU & SCROLL TOP
     --------------------------------------------------------- */
  document.querySelectorAll('.lang-btn[data-lang]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      // If rendered inside WordPress with an <a href="..."> Polylang/WPML URL, let the browser navigate
      if (btn.tagName === 'A' && btn.getAttribute('href') && btn.getAttribute('href') !== '#') {
        return;
      }
      e.preventDefault();
      applyLanguage(btn.dataset.lang);
    });
  });

  const chatDrawer = document.getElementById('chatDrawer');
  const openChatDrawerBtn = document.getElementById('openChatDrawerBtn');
  const closeChatDrawerBtn = document.getElementById('closeChatDrawerBtn');

  if (openChatDrawerBtn && chatDrawer) {
    openChatDrawerBtn.addEventListener('click', () => {
      chatDrawer.hidden = !chatDrawer.hidden;
    });
  }
  if (closeChatDrawerBtn && chatDrawer) {
    closeChatDrawerBtn.addEventListener('click', () => {
      chatDrawer.hidden = true;
    });
  }
  document.querySelectorAll('.js-chat-audit').forEach((btn) => {
    btn.addEventListener('click', () => {
      chatDrawer.hidden = true;
      const idx = btn.dataset.topicIdx !== undefined ? parseInt(btn.dataset.topicIdx, 10) : 0;
      openAuditModal(idx, '');
    });
  });

  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const mobileDrawer = document.getElementById('mobileDrawer');

  if (mobileMenuBtn && mobileDrawer) {
    mobileMenuBtn.addEventListener('click', () => {
      const open = !mobileDrawer.hidden;
      mobileDrawer.hidden = open;
      mobileMenuBtn.setAttribute('aria-expanded', String(!open));
    });
    mobileDrawer.querySelectorAll('a, button').forEach((el) => {
      el.addEventListener('click', () => {
        if (el.classList.contains('lang-btn')) return;
        mobileDrawer.hidden = true;
        mobileMenuBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  const scrollTopBtn = document.getElementById('scrollTopBtn');
  if (scrollTopBtn) {
    window.addEventListener('scroll', () => {
      scrollTopBtn.hidden = window.scrollY < 450;
    });
    scrollTopBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  const termsModal = document.getElementById('termsModal');
  const closeTermsModal = document.getElementById('closeTermsModal');
  const termsModalBody = document.getElementById('termsModalBody');

  function renderTermsContent() {
    if (!termsModalBody) return;
    const dict = T();
    if (!dict || !dict.terms || !dict.terms.sections) return;

    termsModalBody.innerHTML = dict.terms.sections
      .map((sec) => {
        const paras = (sec.p || []).map((txt) => `<p>${txt}</p>`).join('');
        const list = sec.ul ? `<ul>${sec.ul.map((li) => `<li>${li}</li>`).join('')}</ul>` : '';
        const link = sec.link
          ? `<p><a href="${sec.link.url}" target="_blank" rel="noopener">${sec.link.label} ↗</a></p>`
          : '';
        return `<section><h4>${sec.h}</h4>${paras}${list}${link}</section>`;
      })
      .join('');
  }

  function openTermsModal() {
    renderTermsContent();
    if (videoModal && !videoModal.hidden) hideVideoModal();
    if (auditModal && !auditModal.hidden) hideAuditModal();
    termsModal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function hideTermsModal() {
    termsModal.hidden = true;
    document.body.style.overflow = '';
  }

  document.querySelectorAll('.js-open-terms').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      openTermsModal();
    });
  });

  if (closeTermsModal) closeTermsModal.addEventListener('click', hideTermsModal);
  if (termsModal) {
    termsModal.addEventListener('click', (e) => {
      if (e.target === termsModal) hideTermsModal();
    });
  }

  if (window.location.hash === '#terminos' || window.location.hash === '#terms') {
    setTimeout(openTermsModal, 150);
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeAllCountryPickers();
      if (termsModal && !termsModal.hidden) hideTermsModal();
      if (videoModal && !videoModal.hidden) hideVideoModal();
      if (auditModal && !auditModal.hidden) hideAuditModal();
      if (chatDrawer && !chatDrawer.hidden) chatDrawer.hidden = true;
    }
  });

  /* ---------------------------------------------------------
     BOOT: Load i18n dictionary if not already injected by WP
     --------------------------------------------------------- */
  async function initI18n() {
    if (!I18N_DICT) {
      try {
        const res = await fetch(CONFIG.i18nUrl);
        if (res.ok) I18N_DICT = await res.json();
      } catch (err) {
        // Keep Spanish fallback HTML if offline
      }
    }
    if (I18N_DICT) {
      applyLanguage(currentLang, true);
    }
  }
  initI18n();
})();
