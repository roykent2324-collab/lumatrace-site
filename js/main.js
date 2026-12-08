/* LumaTrace 溯光 — 站点交互
   观测规：动效只用描线、淡入位移与裁切三种语法；
   唯一常驻循环是徽标后的光晕呼吸（仅首屏可见时运行）。 */
(() => {
  'use strict';

  const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- 首屏图纸刻度尺 ---------- */
  const rulers = document.querySelector('.hero-rulers');
  if (rulers) {
    const buildRulers = () => {
      rulers.textContent = '';
      const w = rulers.clientWidth;
      const h = rulers.clientHeight;
      const frag = document.createDocumentFragment();

      for (let x = 48, i = 1; x < w - 24; x += 48, i += 1) {
        const tick = document.createElement('span');
        const isLong = i % 4 === 0;
        tick.className = 'tick tick-x' + (isLong ? ' long' : '');
        tick.style.left = x + 'px';
        frag.appendChild(tick);
        if (isLong) {
          const num = document.createElement('span');
          num.className = 'tick-num nx';
          num.style.left = x + 'px';
          num.textContent = String(Math.round(x)).padStart(3, '0');
          frag.appendChild(num);
        }
      }

      for (let y = 48, i = 1; y < h - 24; y += 48, i += 1) {
        const tick = document.createElement('span');
        const isLong = i % 4 === 0;
        tick.className = 'tick tick-y' + (isLong ? ' long' : '');
        tick.style.top = y + 'px';
        frag.appendChild(tick);
        if (isLong) {
          const num = document.createElement('span');
          num.className = 'tick-num ny';
          num.style.top = y + 'px';
          num.textContent = String(Math.round(y)).padStart(3, '0');
          frag.appendChild(num);
        }
      }

      rulers.appendChild(frag);
    };

    buildRulers();
    let rulerTimer = 0;
    window.addEventListener('resize', () => {
      window.clearTimeout(rulerTimer);
      rulerTimer = window.setTimeout(buildRulers, 180);
    });
  }

  /* ---------- 滚动显现 ---------- */
  const revealEls = Array.from(document.querySelectorAll('[data-reveal]'));
  if (revealEls.length) {
    if ('IntersectionObserver' in window && !reducedQuery.matches) {
      const io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-in');
              io.unobserve(entry.target);
            }
          }
        },
        { threshold: 0.15, rootMargin: '0px 0px -8% 0px' }
      );
      revealEls.forEach((el) => io.observe(el));
    } else {
      revealEls.forEach((el) => el.classList.add('is-in'));
    }
  }

  /* ---------- 顶栏：滚出首屏 20% 吸附为「总线」 + 进度线 ---------- */
  const header = document.querySelector('.site-header');
  const progress = document.querySelector('.scroll-progress');
  if (header) {
    let lastY = window.scrollY;
    const compact = window.matchMedia('(max-width: 880px)');
    const onScroll = () => {
      const y = window.scrollY;
      const threshold = window.innerHeight * 0.2;
      header.classList.toggle('is-scrolled', y > threshold);
      const dy = y - lastY;
      const focusInHeader = header.contains(document.activeElement);
      if (compact.matches && y > 180 && dy > 4 && !focusInHeader) {
        header.classList.add('is-hidden');
      } else if (!compact.matches || dy < -4 || y <= 180) {
        header.classList.remove('is-hidden');
      }
      lastY = y;
      if (progress) {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const p = max > 0 ? Math.min(1, y / max) : 0;
        progress.style.transform = 'scaleX(' + p.toFixed(4) + ')';
      }
    };
    document.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    onScroll();
  }

  /* ---------- 导航当前版块 ---------- */
  const navLinks = Array.from(document.querySelectorAll('.site-nav a[href^="#"]'));
  if (navLinks.length && 'IntersectionObserver' in window) {
    const byId = new Map();
    const sections = [];
    for (const link of navLinks) {
      const id = link.getAttribute('href').slice(1);
      const section = document.getElementById(id);
      if (section) {
        sections.push(section);
        byId.set(section, link);
      }
    }
    const navIo = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          for (const link of navLinks) {
            link.classList.remove('is-active');
            link.removeAttribute('aria-current');
          }
          const link = byId.get(entry.target);
          if (link) {
            link.classList.add('is-active');
            link.setAttribute('aria-current', 'location');
            if (window.innerWidth <= 880) {
              link.scrollIntoView({ inline: 'nearest', block: 'nearest' });
            }
          }
        }
      },
      { rootMargin: '-42% 0px -52% 0px' }
    );
    sections.forEach((s) => navIo.observe(s));

    /* 回到首屏时清空高亮（首屏不属于任何导航项） */
    const heroSection = document.querySelector('.hero');
    if (heroSection) {
      const heroNavIo = new IntersectionObserver(
        (entries) => {
          if (!entries[0].isIntersecting) return;
          for (const link of navLinks) {
            link.classList.remove('is-active');
            link.removeAttribute('aria-current');
          }
        },
        { rootMargin: '-42% 0px -52% 0px' }
      );
      heroNavIo.observe(heroSection);
    }
  }

  /* ---------- 光晕呼吸：仅首屏可见时运行 ---------- */
  const hero = document.querySelector('.hero');
  if (hero && 'IntersectionObserver' in window) {
    const heroIo = new IntersectionObserver(
      (entries) => {
        document.body.classList.toggle('hero-inview', entries[0].isIntersecting);
      },
      { threshold: 0.15 }
    );
    heroIo.observe(hero);
  } else {
    document.body.classList.add('hero-inview');
  }

  /* ---------- 复制邮箱 ---------- */
  const copyBtn = document.querySelector('.copy-btn');
  const copyStatus = document.getElementById('copy-status');
  if (copyBtn) {
    let copyTimer = 0;
    copyBtn.addEventListener('click', async () => {
      const text = copyBtn.dataset.copy || '';
      try {
        await navigator.clipboard.writeText(text);
      } catch (err) {
        const area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        try {
          document.execCommand('copy');
        } catch (e) {
          /* 复制失败时保留原文案 */
        }
        area.remove();
      }
      copyBtn.classList.add('is-copied', 'pulse');
      copyBtn.textContent = '已复制';
      if (copyStatus) copyStatus.textContent = '邮箱已复制';
      window.clearTimeout(copyTimer);
      copyTimer = window.setTimeout(() => {
        copyBtn.classList.remove('is-copied', 'pulse');
        copyBtn.textContent = '复制邮箱';
        if (copyStatus) copyStatus.textContent = '';
      }, 1800);
    });
  }

  /* ---------- 白天 / 夜晚主题 ---------- */
  const themeBtn = document.querySelector('.theme-toggle');
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const syncTheme = () => {
    const isDay = document.documentElement.dataset.theme === 'day';
    if (themeBtn) {
      themeBtn.setAttribute('aria-pressed', String(isDay));
      themeBtn.setAttribute('aria-label', isDay ? '切换到夜晚主题' : '切换到白天主题');
    }
    if (themeMeta) themeMeta.content = isDay ? '#EFF1F4' : '#05070B';
  };
  syncTheme();
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'day' ? 'night' : 'day';
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem('lumatrace-theme', next);
      } catch (e) {
        /* 隐私模式下忽略 */
      }
      syncTheme();
    });
  }
  requestAnimationFrame(() => {
    requestAnimationFrame(() => document.documentElement.classList.add('theme-ready'));
  });

  /* ---------- 静观开关 ---------- */
  const stillBtn = document.querySelector('.still-toggle');
  if (stillBtn) {
    const apply = (on, persist) => {
      document.body.classList.toggle('still', on);
      stillBtn.setAttribute('aria-pressed', String(on));
      stillBtn.textContent = on ? '静观中' : '静观';
      if (persist) {
        try {
          localStorage.setItem('lumatrace-still', on ? '1' : '0');
        } catch (e) {
          /* 隐私模式下忽略 */
        }
      }
    };

    let saved = null;
    try {
      saved = localStorage.getItem('lumatrace-still');
    } catch (e) {
      saved = null;
    }
    if (saved === '1') apply(true, false);

    stillBtn.addEventListener('click', () => {
      apply(!document.body.classList.contains('still'), true);
    });
  }

  /* ---------- 页脚年份 ---------- */
  const year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());
})();
