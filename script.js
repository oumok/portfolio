/* Helpers */
const qs = (sel, el = document) => el.querySelector(sel);
const qsa = (sel, el = document) => Array.from(el.querySelectorAll(sel));
const setLock = (lock) => document.body.classList.toggle('body--lock', lock);

const CATEGORY_LABELS = {
  architecture: 'Architecture & Interiors',
  production: 'Production Design',
  product: 'Product Design',
  freelance: 'Freelance'
};

const MAPPINGS = {
  architecture: '#architecture-grid',
  production: '#production-grid',
  product: '#product-grid',
  freelance: '#freelance-grid'
};

/* State */
let allProjectsFlat = [];
let groupedProjects = {};
let activeFilter = 'all';
let searchQuery = '';
let currentModalIndex = -1;
let lastFocusedEl = null;
let lbImages = [];
let lbIndex = 0;

/* Modal & Lightbox elements */
const modalEl = () => qs('#project-modal');
const modalCloseBtn = () => qs('#modal-close');
const modalTitle = () => qs('#modal-title');
const modalDesc = () => qs('#modal-description');
const modalTabs = () => qs('#modal-tabs');
const modalGallery = () => qs('#modal-gallery');

const lightboxEl = () => qs('#lightbox');
const lightboxImg = () => qs('#lightbox-img');
const lightboxCaption = () => qs('#lightbox-caption');
const lightboxCounter = () => qs('#lightbox-counter');
const lightboxCloseBtn = () => qs('#lightbox-close');
const lightboxPrevBtn = () => qs('#lightbox-prev');
const lightboxNextBtn = () => qs('#lightbox-next');

/* Utilities */
function escapeHtml(s = '') {
  return String(s || '').replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
  }[m]));
}

function slugify(text = '') {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function countProjectImages(project) {
  if (!Array.isArray(project.gallery)) return 0;
  if (project.gallery.length && project.gallery[0].group) {
    return project.gallery.reduce((sum, g) => sum + ((g.images && g.images.length) || 0), 0);
  }
  return project.gallery.length;
}

function statusBadgeClass(status = '') {
  const s = status.toLowerCase();
  if (s.includes('complete')) return 'badge--completed';
  if (s.includes('active') || s.includes('progress')) return 'badge--active';
  if (s.includes('concept')) return 'badge--concept';
  return 'badge--subtle';
}

function getThumb(project) {
  if (project.thumbnail) return project.thumbnail;
  if (project.gallery && project.gallery[0] && project.gallery[0].images && project.gallery[0].images[0]) {
    return project.gallery[0].images[0].src || '';
  }
  return '';
}

function projectMatches(project) {
  if (activeFilter === 'featured' && countProjectImages(project) === 0) return false;
  if (activeFilter !== 'all' && activeFilter !== 'featured') {
    const status = (project.status || '').toLowerCase();
    if (!status.includes(activeFilter.toLowerCase())) return false;
  }

  if (!searchQuery) return true;
  const q = searchQuery.toLowerCase();
  const details = project.details || {};
  const haystack = [
    project.title,
    project.description,
    project.status,
    project.phase,
    project.categoryLabel,
    details.location,
    details.client,
    details.collaboration,
    details.duration,
    Array.isArray(details.software) ? details.software.join(' ') : details.software,
    Array.isArray(details.scope) ? details.scope.join(' ') : details.scope
  ].filter(Boolean).join(' ').toLowerCase();

  return haystack.includes(q);
}

/* Render card in homepage uniform grid */
function renderCard(project, gridEl) {
  const thumb = getThumb(project);
  const imgCount = countProjectImages(project);
  const statusText = project.status || '';

  const article = document.createElement('article');
  article.className = 'card' + (thumb ? '' : ' card--no-image');
  article.tabIndex = 0;
  article.setAttribute('role', 'button');
  article.setAttribute('aria-label', `Open project: ${project.title}`);

  const mediaHtml = thumb
    ? `<img class="card__thumb" loading="lazy" src="${escapeHtml(thumb)}" alt="${escapeHtml(project.title)}">`
    : `<div class="card__placeholder">
         ${project.phase && project.phase.toLowerCase() !== statusText.toLowerCase() ? `<span class="card__placeholder-phase">${escapeHtml(project.phase)}</span>` : ''}
         <span class="card__placeholder-title">${escapeHtml(project.title)}</span>
       </div>`;

  const statusBadge = statusText
    ? `<span class="badge ${statusBadgeClass(statusText)}">${escapeHtml(statusText)}</span>`
    : '<span></span>';

  const countBadge = imgCount > 0
    ? `<span class="badge badge--count">${imgCount} ${imgCount === 1 ? 'photo' : 'photos'}</span>`
    : `<span class="badge badge--subtle">Coming soon</span>`;

  const labelHtml = thumb
    ? `<div class="card__label">
         <div class="card__label-row">
           <span class="card__title">${escapeHtml(project.title)}</span>
           <span class="card__cta">Gallery →</span>
         </div>
         ${project.description ? `<span class="card__sub">${escapeHtml(project.description)}</span>` : ''}
       </div>`
    : `<div class="card__label card__label--no-image">
         ${project.description ? `<span class="card__sub card__sub--two-line">${escapeHtml(project.description)}</span>` : ''}
         <span class="card__cta">View details →</span>
       </div>`;

  article.innerHTML = `<div class="card__badges">${statusBadge}${countBadge}</div>${mediaHtml}${labelHtml}`;

  const open = (e) => {
    e.stopPropagation();
    lastFocusedEl = article;
    openProjectBySlug(project.slug);
  };
  article.addEventListener('click', open);
  article.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      open(e);
    }
  });

  gridEl.appendChild(article);
}

/* Re-render all grids using active filter & search query */
function renderFilteredProjects() {
  let visibleTotal = 0;

  Object.keys(MAPPINGS).forEach(key => {
    const grid = qs(MAPPINGS[key]);
    const section = qs(`#${key}`);
    const countEl = qs(`#${key}-count`);
    const list = (groupedProjects[key] || []).filter(projectMatches);

    if (!grid) return;
    grid.innerHTML = '';
    list.forEach(p => renderCard(p, grid));

    if (countEl) countEl.textContent = list.length ? `(${list.length})` : '';
    if (section) section.classList.toggle('hidden', list.length === 0);
    visibleTotal += list.length;
  });

  const emptyState = qs('#empty-filter-state');
  if (emptyState) emptyState.classList.toggle('hidden', visibleTotal > 0);

  const summary = qs('#results-summary');
  if (summary) {
    const total = allProjectsFlat.length;
    if (visibleTotal === total && activeFilter === 'all' && !searchQuery) {
      const withGallery = allProjectsFlat.filter(p => countProjectImages(p) > 0).length;
      summary.textContent = `${total} projects (${withGallery} with photo galleries)`;
    } else {
      summary.textContent = `Showing ${visibleTotal} of ${total} projects`;
    }
  }

  qsAllLoadedSetup();
}

/* Open project modal by slug */
function openProjectBySlug(slug, updateHash = true) {
  const idx = allProjectsFlat.findIndex(p => p.slug === slug);
  if (idx === -1) return;
  currentModalIndex = idx;
  openProject(allProjectsFlat[idx], updateHash);
}

/* Open project modal with tabs and grouped galleries */
function openProject(project, updateHash = true) {
  modalTabs().innerHTML = '';
  modalGallery().innerHTML = '';
  modalTitle().textContent = project.title || '';
  modalDesc().textContent = project.description || '';

  const catBadge = qs('#modal-category-badge');
  if (catBadge) catBadge.textContent = project.categoryLabel || '';

  const statusBadge = qs('#modal-status-badge');
  if (statusBadge) {
    if (project.status) {
      statusBadge.textContent = project.phase ? `${project.status} · ${project.phase}` : project.status;
      statusBadge.className = `badge ${statusBadgeClass(project.status)}`;
    } else {
      statusBadge.className = 'badge hidden';
    }
  }

  // Populate Project Details and hide panel if empty
  const details = project.details || {};
  const detailRows = [
    ['#modal-detail-location', 'Location', details.location],
    ['#modal-detail-area', 'Area', details.area],
    ['#modal-detail-client', 'Client', details.client],
    ['#modal-detail-collaboration', 'Collaboration', details.collaboration],
    ['#modal-detail-duration', 'Duration', details.duration],
    ['#modal-detail-phase', 'Phase', project.phase && !String(details.duration || '').toLowerCase().includes(project.phase.toLowerCase()) ? project.phase : ''],
    ['#modal-detail-software', 'Software', details.software],
    ['#modal-detail-scope', 'Scope', details.scope]
  ];

  let hasAnyDetail = false;
  detailRows.forEach(([sel, label, value]) => {
    const el = qs(sel);
    if (!el) return;
    if (value && (!Array.isArray(value) || value.length)) {
      hasAnyDetail = true;
      const displayValue = Array.isArray(value) ? value.join(', ') : value;
      el.innerHTML = `<strong>${label}:</strong> ${escapeHtml(displayValue)}`;
      el.style.display = '';
    } else {
      el.innerHTML = '';
      el.style.display = 'none';
    }
  });

  const infoContainer = qs('#modal-info-container');
  const infoRight = qs('#modal-info-right');
  if (infoRight) infoRight.classList.toggle('hidden', !hasAnyDetail);
  if (infoContainer) infoContainer.classList.toggle('modal__info-container--single', !hasAnyDetail);

  // Build image groups
  let groups = [];
  if (Array.isArray(project.gallery) && project.gallery.length && project.gallery[0].group) {
    groups = project.gallery.map((g, i) => {
      const imgs = (g.images || []).map(it =>
        typeof it === 'string' ? { src: it, caption: '' } : { src: it.src || '', caption: it.caption || '' }
      ).filter(it => it.src);
      return { id: `tab${i}`, name: g.group || `Group ${i + 1}`, images: imgs };
    });
  } else {
    const all = (project.images || project.gallery || []).map(it =>
      typeof it === 'string' ? { src: it, caption: '' } : { src: it.src || '', caption: it.caption || '' }
    ).filter(it => it.src);
    if (all.length) groups.push({ id: 'all', name: 'All', images: all });
  }

  const nonEmptyGroups = groups.filter(g => g.images.length > 0);

  if (!nonEmptyGroups.length) {
    const empty = document.createElement('div');
    empty.className = 'modal-empty-gallery';
    empty.innerHTML = `<strong>Photos &amp; case study coming soon</strong>
      <span>${project.phase ? `Currently in ${escapeHtml(project.phase.toLowerCase())} stage.` : 'Images will be added here once ready.'}</span>`;
    modalGallery().appendChild(empty);
  } else {
    nonEmptyGroups.forEach((g, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.role = 'tab';
      btn.className = 'tab-btn' + (idx === 0 ? ' active' : '');
      btn.innerHTML = `${escapeHtml(g.name)} <span class="tab-count">(${g.images.length})</span>`;
      btn.dataset.tab = g.id;
      modalTabs().appendChild(btn);

      const container = document.createElement('div');
      container.className = 'tab-content' + (idx === 0 ? ' active' : '');
      container.id = g.id;

      const bento = document.createElement('div');
      bento.className = 'bento';
      g.images.forEach((imgObj, imgIndex) => {
        const item = document.createElement('div');
        item.className = 'bento-item';
        const img = document.createElement('img');
        img.loading = 'lazy';
        img.alt = imgObj.caption || project.title || '';
        img.src = imgObj.src;
        img.addEventListener('click', (e) => {
          e.stopPropagation();
          lbImages = g.images;
          lbIndex = imgIndex;
          openLightbox(imgObj.caption || project.title);
        });
        item.appendChild(img);
        bento.appendChild(item);
      });
      container.appendChild(bento);
      modalGallery().appendChild(container);
    });

    modalTabs().querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        modalTabs().querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        modalGallery().querySelectorAll('.tab-content').forEach(tc => tc.classList.remove('active'));
        btn.classList.add('active');
        const target = modalGallery().querySelector(`#${btn.dataset.tab}`);
        if (target) target.classList.add('active');
      });
    });
  }

  // Update prev/next project footer buttons
  updateModalFooterNav();

  // Reset panel scroll & show
  const panel = qs('.modal__panel');
  if (panel) panel.scrollTop = 0;
  modalEl().classList.add('is-open');
  modalEl().setAttribute('aria-hidden', 'false');
  setLock(true);

  if (updateHash && project.slug) {
    history.replaceState(null, '', `#project=${project.slug}`);
  }

  if (window.gtag) {
    try { gtag('event', 'open_project', { project_title: project.title }); } catch (e) {}
  }
}

function updateModalFooterNav() {
  const prevBtn = qs('#modal-prev-project');
  const nextBtn = qs('#modal-next-project');
  const total = allProjectsFlat.length;
  if (!prevBtn || !nextBtn || total <= 1) return;

  const prevProject = allProjectsFlat[(currentModalIndex - 1 + total) % total];
  const nextProject = allProjectsFlat[(currentModalIndex + 1) % total];
  prevBtn.textContent = `← ${prevProject.title}`;
  nextBtn.textContent = `${nextProject.title} →`;
}

function stepModalProject(step) {
  const total = allProjectsFlat.length;
  if (!total) return;
  currentModalIndex = (currentModalIndex + step + total) % total;
  openProject(allProjectsFlat[currentModalIndex]);
}

/* Modal controls */
function closeModal() {
  modalEl().classList.remove('is-open');
  modalEl().setAttribute('aria-hidden', 'true');
  setLock(false);
  if (window.location.hash.startsWith('#project=')) {
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }
  if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
    lastFocusedEl.focus();
  }
}

/* Lightbox controls */
function openLightbox(caption = '') {
  const imgObj = lbImages[lbIndex];
  if (!imgObj || !imgObj.src) return;

  lightboxImg().src = imgObj.src;
  lightboxImg().alt = caption || imgObj.caption || 'Project image';
  lightboxCaption().textContent = caption || imgObj.caption || '';
  if (lightboxCounter()) {
    lightboxCounter().textContent = `${lbIndex + 1} / ${lbImages.length}`;
  }
  lightboxEl().classList.add('is-open');
  lightboxEl().setAttribute('aria-hidden', 'false');
  setLock(true);

  // Preload adjacent images for snappy navigation
  if (lbImages.length > 1) {
    const nextImg = new Image();
    nextImg.src = lbImages[(lbIndex + 1) % lbImages.length].src;
    const prevImg = new Image();
    prevImg.src = lbImages[(lbIndex - 1 + lbImages.length) % lbImages.length].src;
  }
}

function closeLightbox() {
  lightboxEl().classList.remove('is-open');
  lightboxEl().setAttribute('aria-hidden', 'true');
  if (!modalEl().classList.contains('is-open')) setLock(false);
}

function changeLightbox(step) {
  if (!lbImages.length) return;
  lbIndex = (lbIndex + step + lbImages.length) % lbImages.length;
  openLightbox(lbImages[lbIndex].caption || '');
}

/* Scroll helpers */
function initHeroFade() {
  const hero = qs('#landing');
  if (!hero) return;
  const fadeEnd = 520;
  window.addEventListener('scroll', () => {
    const opacity = Math.max(0, Math.min(1, 1 - (window.scrollY / fadeEnd)));
    hero.style.opacity = opacity;
  }, { passive: true });
}

function initStickyNav() {
  const stickyNav = qs('#sticky-nav');
  const header = qs('#landing');
  const backToTop = qs('#back-to-top');
  if (!stickyNav || !header) return;

  const update = () => {
    const threshold = header.offsetHeight - 60;
    const isPast = window.scrollY > threshold;
    stickyNav.classList.toggle('is-sticky', isPast);
    if (backToTop) backToTop.classList.toggle('is-visible', window.scrollY > threshold);
  };
  window.addEventListener('scroll', update, { passive: true });
  update();
}

function initSectionObserver() {
  const stickyLinks = qsa('#sticky-nav .sticky-nav__links a.chip[href^="#"]');
  if (!stickyLinks.length) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const id = entry.target.id;
        stickyLinks.forEach(link => link.classList.toggle('active', link.getAttribute('href') === `#${id}`));
      }
    });
  }, { root: null, rootMargin: '-35% 0px -55% 0px', threshold: 0 });

  qsa('#skills, main .section.frosted-pane').forEach(section => observer.observe(section));
}

/* Event wiring */
document.addEventListener('DOMContentLoaded', () => {
  // Modal & Lightbox wiring
  modalCloseBtn()?.addEventListener('click', closeModal);
  modalEl()?.addEventListener('click', e => { if (e.target === modalEl()) closeModal(); });
  qs('#modal-prev-project')?.addEventListener('click', () => stepModalProject(-1));
  qs('#modal-next-project')?.addEventListener('click', () => stepModalProject(1));

  // Copy link button
  qs('#modal-copy-link')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    try {
      await navigator.clipboard.writeText(window.location.href);
      const original = btn.textContent;
      btn.textContent = 'Copied!';
      setTimeout(() => { btn.textContent = original; }, 1400);
    } catch (_) {
      btn.textContent = 'Link ready';
      setTimeout(() => { btn.textContent = 'Link'; }, 1400);
    }
  });

  lightboxCloseBtn()?.addEventListener('click', closeLightbox);
  lightboxEl()?.addEventListener('click', e => { if (e.target === lightboxEl()) closeLightbox(); });
  lightboxPrevBtn()?.addEventListener('click', () => changeLightbox(-1));
  lightboxNextBtn()?.addEventListener('click', () => changeLightbox(1));

  // Touch swipe in lightbox
  let touchStartX = 0;
  lightboxEl()?.addEventListener('touchstart', e => {
    touchStartX = e.changedTouches[0].clientX;
  }, { passive: true });
  lightboxEl()?.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 50) {
      changeLightbox(dx < 0 ? 1 : -1);
    }
  }, { passive: true });

  // Keyboard shortcuts
  document.addEventListener('keydown', e => {
    if (lightboxEl()?.classList.contains('is-open')) {
      if (e.key === 'ArrowRight') changeLightbox(1);
      if (e.key === 'ArrowLeft') changeLightbox(-1);
      if (e.key === 'Escape') closeLightbox();
    } else if (modalEl()?.classList.contains('is-open')) {
      if (e.key === 'Escape') closeModal();
      if (e.key === 'ArrowRight') stepModalProject(1);
      if (e.key === 'ArrowLeft') stepModalProject(-1);
    }
  });

  // Back to top
  qs('#back-to-top')?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // Smooth Scroll Wiring
  qsa('a[href^="#"]').forEach(link => {
    link.addEventListener('click', e => {
      const href = link.getAttribute('href');
      if (!href || href === '#' || href.startsWith('#project=')) return;
      const target = qs(href);
      if (target) {
        e.preventDefault();
        const stickyNavHeight = qs('#sticky-nav')?.offsetHeight || 0;
        const offset = href === '#landing' ? 0 : stickyNavHeight + 16;
        const targetPosition = target.getBoundingClientRect().top + window.scrollY - offset;
        window.scrollTo({ top: targetPosition, behavior: 'smooth' });
      }
    });
  });

  // Filter & Search Wiring
  const searchInput = qs('#project-search');
  const clearBtn = qs('#search-clear');
  searchInput?.addEventListener('input', () => {
    searchQuery = searchInput.value.trim();
    if (clearBtn) clearBtn.classList.toggle('hidden', !searchQuery);
    renderFilteredProjects();
  });
  clearBtn?.addEventListener('click', () => {
    if (searchInput) {
      searchInput.value = '';
      searchInput.focus();
    }
    searchQuery = '';
    clearBtn.classList.add('hidden');
    renderFilteredProjects();
  });

  qsa('.filter-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      qsa('.filter-pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      activeFilter = pill.dataset.filter || 'all';
      renderFilteredProjects();
    });
  });

  qs('#reset-filters')?.addEventListener('click', () => {
    activeFilter = 'all';
    searchQuery = '';
    if (searchInput) searchInput.value = '';
    if (clearBtn) clearBtn.classList.add('hidden');
    qsa('.filter-pill').forEach(p => p.classList.toggle('active', p.dataset.filter === 'all'));
    renderFilteredProjects();
  });

  // Load Projects
  (async function loadProjects() {
    let data = null;
    const dataEl = document.getElementById('projects-data');
    if (dataEl && dataEl.textContent && dataEl.textContent.trim().length > 50) {
      try { data = JSON.parse(dataEl.textContent); }
      catch (e) { console.error('Error parsing embedded JSON:', e); }
    }

    if (!data) {
      try {
        const res = await fetch('./projects.json');
        if (!res.ok) throw new Error('HTTP ' + res.status);
        data = await res.json();
      } catch (err) {
        console.error('Failed to load projects.json', err);
        const summary = qs('#results-summary');
        if (summary) summary.textContent = 'Could not load projects right now. Please refresh.';
        return;
      }
    }

    groupedProjects = {};
    allProjectsFlat = [];
    const seenSlugs = new Set();

    Object.keys(MAPPINGS).forEach(key => {
      const list = (data[key] || []).map(p => {
        let slug = slugify(p.title || key);
        if (seenSlugs.has(slug)) slug = `${slug}-${key}`;
        seenSlugs.add(slug);
        return {
          ...p,
          category: key,
          categoryLabel: CATEGORY_LABELS[key] || key,
          slug
        };
      });
      groupedProjects[key] = list;
      allProjectsFlat.push(...list);
    });

    renderFilteredProjects();

    // Open deep-linked project if present
    if (window.location.hash.startsWith('#project=')) {
      const slug = window.location.hash.slice('#project='.length);
      openProjectBySlug(slug, false);
    }
  })();

  // Init Skill Meters
  (function initSkillMeters() {
    const skillsSection = document.getElementById('skills');
    if (!skillsSection) return;
    const items = skillsSection.querySelectorAll('.skill-circle');
    items.forEach(it => { it.style.setProperty('--deg', '0deg'); });

    const io = new IntersectionObserver((entries, obs) => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          items.forEach(it => {
            const pct = Number(it.getAttribute('data-percent') || 0);
            const deg = Math.round((pct / 100) * 360);
            requestAnimationFrame(() => {
              it.style.setProperty('--deg', deg + 'deg');
              it.classList.add('animated');
            });
          });
          obs.disconnect();
        }
      });
    }, { threshold: 0.25 });
    io.observe(skillsSection);
  })();

  // Init Experience Ticker
  (function initTicker() {
    const sc = qs('.scroll-content');
    if (!sc) return;
    sc.innerHTML = sc.innerHTML + ' • ' + sc.innerHTML;
  })();

  initHeroFade();
  initStickyNav();
  initSectionObserver();
});

/* Lazy Loading & Image Fade-in Setup */
function qsAllLoadedSetup() {
  const imgs = qsa('.card__thumb');
  imgs.forEach(img => {
    const markLoaded = () => img.classList.add('loaded');
    if (img.complete && img.naturalWidth > 0) {
      markLoaded();
    } else {
      img.addEventListener('load', markLoaded, { once: true });
      img.addEventListener('error', markLoaded, { once: true });
    }
  });
}
