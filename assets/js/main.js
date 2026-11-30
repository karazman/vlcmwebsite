// Header background on scroll
const siteHeader = document.querySelector('.site-header');
if (siteHeader) {
    const onScroll = () => siteHeader.classList.toggle('scrolled', window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
}

// Continuous ticker loop
const ticker = document.querySelector('.hero-ticker');
const tickerTrack = ticker ? ticker.querySelector('.ticker-track') : null;
if (ticker && tickerTrack) {
    const seedItems = Array.from(tickerTrack.children).map((item) => item.cloneNode(true));

    const fillTicker = () => {
        const minWidth = ticker.clientWidth * 2;
        while (tickerTrack.scrollWidth < minWidth) {
            seedItems.forEach((item) => tickerTrack.appendChild(item.cloneNode(true)));
        }
    };

    fillTicker();

    let offsetX = 0;
    let lastTime = performance.now();
    let frameId = null;
    const speedPxPerSecond = 52;

    const step = (now) => {
        const deltaSeconds = (now - lastTime) / 1000;
        lastTime = now;
        offsetX -= speedPxPerSecond * deltaSeconds;

        // Recycle items that are fully out of view on the left.
        while (tickerTrack.firstElementChild) {
            const first = tickerTrack.firstElementChild;
            const firstStyles = getComputedStyle(first);
            const firstWidth = first.getBoundingClientRect().width + parseFloat(firstStyles.marginRight || '0');
            if (-offsetX >= firstWidth) {
                offsetX += firstWidth;
                tickerTrack.appendChild(first);
            } else {
                break;
            }
        }

        tickerTrack.style.transform = `translate3d(${offsetX}px, 0, 0)`;
        frameId = requestAnimationFrame(step);
    };

    frameId = requestAnimationFrame(step);

    window.addEventListener('resize', fillTicker);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            if (frameId) {
                cancelAnimationFrame(frameId);
            }
            return;
        }
        lastTime = performance.now();
        frameId = requestAnimationFrame(step);
    });
}

// Mobile nav toggle
const toggle = document.querySelector('.nav-toggle');
const navList = document.querySelector('.nav-list');
if (toggle && navList) {
    navList.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');

    toggle.addEventListener('click', () => {
        const open = navList.classList.toggle('open');
        toggle.setAttribute('aria-expanded', String(open));
    });

    document.addEventListener('click', (event) => {
        if (!navList.classList.contains('open')) {
            return;
        }
        if (!event.target.closest('.main-nav')) {
            navList.classList.remove('open');
            toggle.setAttribute('aria-expanded', 'false');
        }
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            navList.classList.remove('open');
            toggle.setAttribute('aria-expanded', 'false');
        }
    });

    navList.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', () => {
            navList.classList.remove('open');
            toggle.setAttribute('aria-expanded', 'false');
        });
    });
}

// Preload Calendly widget after page loads for faster booking experience
const calendlyWidget = document.querySelector('.calendly-inline-widget');
if (calendlyWidget) {
    let calendarlyScriptLoaded = false;
    
    const loadCalendlyScript = () => {
        if (!calendarlyScriptLoaded) {
            calendarlyScriptLoaded = true;
            const script = document.createElement('script');
            script.src = 'https://assets.calendly.com/assets/external/widget.js';
            script.async = true;
            document.body.appendChild(script);
        }
    };
    
    // Load Calendly after page is interactive using requestIdleCallback
    if ('requestIdleCallback' in window) {
        requestIdleCallback(() => loadCalendlyScript(), { timeout: 2000 });
    } else {
        // Fallback for browsers without requestIdleCallback
        setTimeout(loadCalendlyScript, 1500);
    }
}

// Reveal on scroll
const revealEls = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window && revealEls.length) {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.12 });
    revealEls.forEach((el) => observer.observe(el));
} else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
}

// AJAX forms (contact + custom intake pages)
document.querySelectorAll('form[data-endpoint]').forEach((ajaxForm) => {
    const formNote = ajaxForm.querySelector('.form-note');
    const sendingMessage = ajaxForm.dataset.msgSending || 'Sending your request...';
    const successMessage = ajaxForm.dataset.msgSuccess || 'Thank you. Your request was sent successfully.';
    const errorMessage = ajaxForm.dataset.msgError || 'There was a problem sending your request. Please email us directly.';

    ajaxForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (formNote) {
            formNote.classList.remove('is-success', 'is-error');
            formNote.textContent = sendingMessage;
        }

        const endpoint = ajaxForm.getAttribute('data-endpoint');
        const subject = ajaxForm.getAttribute('data-subject') || 'New quote request - VL Capital Management';
        const formData = new FormData(ajaxForm);
        formData.set('subject', subject);
        const payload = Object.fromEntries(formData.entries());
        payload.botcheck = ajaxForm.querySelector('[name="botcheck"]')?.checked || false;

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 20000);

        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
                body: JSON.stringify(payload),
                signal: controller.signal,
            });
            const result = await response.json();

            if (!response.ok || String(result.success).toLowerCase() !== 'true') {
                throw new Error(result.message || `Form submission failed (${response.status})`);
            }

            ajaxForm.reset();
            if (formNote) {
                formNote.classList.add('is-success');
                formNote.textContent = successMessage;
            }
        } catch (error) {
            console.error('Form submission failed:', error);
            if (formNote) {
                formNote.classList.add('is-error');
                formNote.textContent = errorMessage;
            }
        } finally {
            clearTimeout(timeoutId);
        }
    });
});

// Insights list interactions (search, category filter, load more)
const insightsHub = document.querySelector('[data-insights-hub]');
if (insightsHub) {
    const cards = Array.from(insightsHub.querySelectorAll('.js-insight-card'));
    const searchInput = insightsHub.querySelector('[data-insights-search]');
    const categoryButtons = Array.from(insightsHub.querySelectorAll('[data-category]'));
    const countEl = insightsHub.querySelector('[data-insights-count]');
    const loadMoreButton = insightsHub.querySelector('[data-insights-load-more]');

    const initialCount = Number(loadMoreButton?.dataset.initialCount || cards.length || 6);
    let visibleLimit = initialCount;
    let activeCategory = 'all';
    let searchValue = '';

    const applyFilters = () => {
        const filtered = cards.filter((card) => {
            const categoryMatch = activeCategory === 'all' || card.dataset.category === activeCategory;
            const haystack = `${card.dataset.title || ''} ${card.dataset.excerpt || ''} ${card.dataset.tags || ''}`;
            const searchMatch = !searchValue || haystack.includes(searchValue);
            return categoryMatch && searchMatch;
        });

        cards.forEach((card) => card.classList.add('is-hidden'));
        filtered.slice(0, visibleLimit).forEach((card) => card.classList.remove('is-hidden'));

        if (countEl) {
            countEl.textContent = `${filtered.length} article(s) found`;
        }

        if (loadMoreButton) {
            const showLoadMore = filtered.length > visibleLimit;
            loadMoreButton.style.display = showLoadMore ? 'inline-flex' : 'none';
        }
    };

    if (searchInput) {
        searchInput.addEventListener('input', (event) => {
            searchValue = String(event.target.value || '').trim().toLowerCase();
            visibleLimit = initialCount;
            applyFilters();
        });
    }

    categoryButtons.forEach((button) => {
        button.addEventListener('click', () => {
            activeCategory = String(button.dataset.category || 'all');
            visibleLimit = initialCount;
            categoryButtons.forEach((item) => item.classList.toggle('is-active', item === button));
            applyFilters();
        });
    });

    if (loadMoreButton) {
        loadMoreButton.addEventListener('click', () => {
            visibleLimit += initialCount;
            applyFilters();
        });
    }

    applyFilters();
}

// Bilingual pages: the default language pane is rendered visible server-side
document.querySelectorAll('[data-lang-root]').forEach((langRoot) => {
    const langButtons = Array.from(langRoot.querySelectorAll('[data-lang-btn]'));
    const langPanes = Array.from(langRoot.querySelectorAll('[data-lang-pane]'));
    if (!langButtons.length || !langPanes.length) {
        return;
    }

    langButtons.forEach((button) => {
        button.addEventListener('click', () => {
            const lang = button.dataset.langBtn;

            langPanes.forEach((pane) => {
                pane.hidden = pane.dataset.langPane !== lang;
            });

            langButtons.forEach((btn) => {
                const isActive = btn.dataset.langBtn === lang;
                btn.classList.toggle('is-active', isActive);
                btn.setAttribute('aria-pressed', String(isActive));
            });
        });
    });
});

// Live market ticker (crypto prices via CoinGecko public API).
// Stays hidden if the API is unreachable, so no stale or made-up numbers are ever shown.
const marketTicker = document.querySelector('[data-market-ticker]');
if (marketTicker) {
    const track = marketTicker.querySelector('.market-ticker-track');
    const coins = [
        ['bitcoin', 'BTC'],
        ['ethereum', 'ETH'],
        ['solana', 'SOL'],
        ['ripple', 'XRP'],
        ['binancecoin', 'BNB'],
        ['tron', 'TRX'],
        ['cardano', 'ADA'],
        ['dogecoin', 'DOGE'],
    ];
    const url = 'https://api.coingecko.com/api/v3/simple/price?vs_currencies=usd&include_24hr_change=true&ids='
        + coins.map(([id]) => id).join(',');

    const formatPrice = (value) => {
        const digits = value >= 1000 ? 0 : value >= 1 ? 2 : 4;
        return '$' + value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
    };

    const renderTicker = (data) => {
        const items = coins
            .filter(([id]) => data[id] && typeof data[id].usd === 'number')
            .map(([id, symbol]) => {
                const { usd, usd_24h_change: change = 0 } = data[id];
                const dir = change >= 0 ? 'up' : 'down';
                const arrow = change >= 0 ? '▲' : '▼';
                return `<span class="market-item"><strong>${symbol}</strong> ${formatPrice(usd)} <em class="is-${dir}">${arrow} ${Math.abs(change).toFixed(2)}%</em></span>`;
            });
        if (!items.length) return false;
        const group = `<div class="market-ticker-group">${items.join('')}</div>`;
        // Two identical groups make the CSS loop seamless.
        track.innerHTML = group + group.replace('class="market-ticker-group"', 'class="market-ticker-group" aria-hidden="true"');
        return true;
    };

    const loadTicker = async () => {
        try {
            const response = await fetch(url, { headers: { Accept: 'application/json' } });
            if (!response.ok) throw new Error(`Ticker request failed (${response.status})`);
            if (renderTicker(await response.json())) marketTicker.hidden = false;
        } catch (error) {
            console.warn('Market ticker unavailable:', error);
        }
    };

    loadTicker();
    setInterval(loadTicker, 60000);
}
