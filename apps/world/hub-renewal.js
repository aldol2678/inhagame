(() => {
  'use strict';

  const header = document.getElementById('site-header');
  const menuToggle = document.getElementById('menu-toggle');
  const navList = document.getElementById('primary-menu');
  const navLinks = Array.from(document.querySelectorAll('.renewal-section-nav .nav-link'));

  /* 1. Sticky Header Scroll State */
  const updateHeaderScroll = () => {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 24);
  };
  updateHeaderScroll();
  window.addEventListener('scroll', updateHeaderScroll, { passive: true });

  /* 2. Mobile Navigation Drawer Toggle */
  const setMenuOpen = (open) => {
    if (!menuToggle || !navList) return;
    navList.classList.toggle('is-open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
  };

  if (menuToggle && navList) {
    menuToggle.addEventListener('click', () => {
      const nextState = menuToggle.getAttribute('aria-expanded') !== 'true';
      setMenuOpen(nextState);
    });

    navLinks.forEach((link) => {
      link.addEventListener('click', () => setMenuOpen(false));
    });

    document.addEventListener('click', (event) => {
      if (menuToggle.getAttribute('aria-expanded') !== 'true') return;
      if (!navList.contains(event.target) && !menuToggle.contains(event.target)) {
        setMenuOpen(false);
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
        setMenuOpen(false);
        menuToggle.focus();
      }
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 768) {
        setMenuOpen(false);
      }
    });
  }

  /* 3. World Section Day / Night Preview Toggle */
  const timeButtons = Array.from(document.querySelectorAll('[data-world-time]'));
  const vistaImg = document.getElementById('world-vista-img');
  const vistaBadge = document.getElementById('world-vista-badge');

  timeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.worldTime;
      if (!vistaImg || !vistaBadge) return;

      timeButtons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });

      if (mode === 'night') {
        vistaImg.src = vistaImg.dataset.nightSrc || '/assets/hub/renewal/world-night.webp';
        vistaImg.alt = '불 켜진 본관과 중앙 수로가 보이는 인하월드 캠퍼스의 밤';
        vistaBadge.textContent = '캠퍼스 전경 (밤)';
      } else {
        vistaImg.src = vistaImg.dataset.daySrc || '/assets/hub/renewal/world-day.webp';
        vistaImg.alt = '낮의 중앙 수로와 본관이 보이는 인하월드 캠퍼스 전경';
        vistaBadge.textContent = '캠퍼스 전경 (낮)';
      }
    });
  });

  /* 4. Native Dialog Lightbox for Places & Gallery */
  const dialog = document.getElementById('preview-dialog');
  const dialogClose = document.getElementById('dialog-close');
  const dialogTitle = document.getElementById('dialog-title');
  const dialogShot = document.getElementById('dialog-shot-label');
  const dialogImg = document.getElementById('dialog-img');
  const dialogDesc = document.getElementById('dialog-desc');

  const modalTriggers = Array.from(document.querySelectorAll('[data-modal-title]'));
  let lastTrigger = null;

  const openPreview = (trigger) => {
    if (!dialog || typeof dialog.showModal !== 'function') return;
    lastTrigger = trigger;
    dialogTitle.textContent = trigger.dataset.modalTitle || '';
    dialogShot.textContent = trigger.dataset.modalShot || '';
    dialogDesc.textContent = trigger.dataset.modalDesc || '';
    dialogImg.src = trigger.dataset.modalSrc || '';
    dialogImg.alt = `${trigger.dataset.modalTitle || '캠퍼스'} 미리보기`;
    dialog.showModal();
  };

  modalTriggers.forEach((trigger) => {
    trigger.addEventListener('click', () => openPreview(trigger));
  });

  if (dialog && dialogClose) {
    dialogClose.addEventListener('click', () => dialog.close());

    // Light dismiss on backdrop click
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) {
        dialog.close();
      }
    });

    dialog.addEventListener('close', () => {
      if (lastTrigger && typeof lastTrigger.focus === 'function') {
        lastTrigger.focus();
      }
    });
  }

  /* 5. Scroll Reveal (Opt-in when motion is allowed) */
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealItems = Array.from(document.querySelectorAll('.renewal-home .reveal'));

  if (!prefersReducedMotion && 'IntersectionObserver' in window && revealItems.length > 0) {
    document.documentElement.classList.add('js-reveal-ready');
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -32px 0px' }
    );

    revealItems.forEach((el) => revealObserver.observe(el));
  } else {
    revealItems.forEach((el) => el.classList.add('is-visible'));
  }

  /* 6. Scrollspy for Primary Navigation */
  const sectionIds = navLinks
    .map((link) => link.getAttribute('href'))
    .filter((href) => href && href.startsWith('#'))
    .map((href) => href.slice(1));

  const sections = sectionIds
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  if ('IntersectionObserver' in window && sections.length > 0) {
    const spyObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length === 0) return;

        const activeId = visible[0].target.id;
        navLinks.forEach((link) => {
          const isMatch = link.getAttribute('href') === `#${activeId}`;
          if (isMatch) {
            link.setAttribute('aria-current', 'location');
          } else {
            link.removeAttribute('aria-current');
          }
        });
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: [0.1, 0.4] }
    );

    sections.forEach((section) => spyObserver.observe(section));
  }
})();

(() => {
  const host = document.getElementById('game-cards');
  if (!host) return;
  const shots = Object.freeze({classic:'arcade-classic',induckup:'arcade-induckup',survival:'arcade-survival','induck-grow':'arcade-grow'});
  function updateArt() {
    for (const card of host.querySelectorAll('.game-card[data-game-id]')) {
      const name = shots[card.dataset.gameId];
      const image = card.querySelector('.portal-poster img:not(.portal-official-mascot)');
      if (name && image && image.dataset.renewalShot !== name) {
        image.dataset.renewalShot = name;
        image.src = '/assets/hub/renewal/' + name + '.webp';
      }
    }
  }
  updateArt();
  new MutationObserver(updateArt).observe(host,{childList:true});
})();
