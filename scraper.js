/**
 * WebScrape Pro — scraper.js
 * Fixes vs original test.html:
 *  1. XSS protection: escapeHtml() on all dynamic content
 *  2. URL validation via new URL() + http/https protocol check
 *  3. CORS proxy support (allorigins.win) with toggle
 *  4. Automatic JSON vs HTML detection (try JSON.parse first)
 *  5. Absolute URL resolution for links & images
 *  6. Deduplication of links and images
 *  7. Page metadata extraction (title, description, og: tags, canonical)
 *  8. "Show more" pagination with remaining-count label
 *  9. Export results as JSON or CSV download
 * 10. Copy-to-clipboard per result section
 * 11. Scrape history persisted in localStorage (last 10 entries)
 * 12. History sidebar panel with re-scrape buttons
 */

/* ------------------------------------------------------------------ */
/* Utility                                                              */
/* ------------------------------------------------------------------ */

/** Escape a string for safe insertion into HTML content or attributes. */
function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

/* ------------------------------------------------------------------ */
/* WebScraper class                                                     */
/* ------------------------------------------------------------------ */

class WebScraper {

    // How many items to show initially per section
    static PAGE_SIZE = { text: 10, links: 20, images: 15, headers: 50 };

    constructor() {
        this._paginatedData = {};  // stores { items, renderFn, offset } per type
        this.currentData    = {};  // stores all scraped data for export
        this._init();
    }

    /* ============================================================ */
    /* Initialisation                                                */
    /* ============================================================ */

    _init() {
        this.urlInput  = document.getElementById('urlInput');
        this.scrapeBtn = document.getElementById('scrapeBtn');
        this.loadingEl = document.getElementById('loading');
        this.errorEl   = document.getElementById('error');
        this.resultsEl = document.getElementById('results');

        // Scrape triggers
        this.scrapeBtn.addEventListener('click',   () => this._scrape());
        this.urlInput.addEventListener('keydown',  (e) => { if (e.key === 'Enter') this._scrape(); });

        // Quick-example buttons
        this._renderExamples();

        // Copy buttons (static — defined in HTML)
        document.querySelectorAll('.copy-btn').forEach(btn => {
            btn.addEventListener('click', () => this._copySection(btn.dataset.target));
        });

        // Export
        document.getElementById('exportJson').addEventListener('click', () => this._exportJson());
        document.getElementById('exportCsv').addEventListener('click',  () => this._exportCsv());

        // Show-more buttons
        ['text','links','images','headers'].forEach(type => {
            document.getElementById(`${type}ShowMore`)
                .addEventListener('click', () => this._showMore(type));
        });

        // History sidebar
        document.getElementById('historyToggle').addEventListener('click',   () => this._openSidebar());
        document.getElementById('closeSidebar').addEventListener('click',    () => this._closeSidebar());
        document.getElementById('sidebarOverlay').addEventListener('click',  () => this._closeSidebar());
        document.getElementById('clearHistoryBtn').addEventListener('click', () => this._clearHistory());

        this._renderHistory();
    }

    _renderExamples() {
        const examples = [
            { name: 'JSONPlaceholder', url: 'https://jsonplaceholder.typicode.com/posts/1' },
            { name: 'GitHub User',     url: 'https://api.github.com/users/octocat' },
            { name: 'Hacker News',     url: 'https://hacker-news.firebaseio.com/v0/item/8863.json' },
            { name: 'Test HTML',       url: 'https://httpbin.org/html' },
        ];
        const container = document.getElementById('exampleBtns');
        examples.forEach(ex => {
            const btn = document.createElement('button');
            btn.className   = 'example-btn';
            btn.textContent = ex.name;
            btn.addEventListener('click', () => {
                this.urlInput.value = ex.url;
                this._scrape();
            });
            container.appendChild(btn);
        });
    }

    /* ============================================================ */
    /* Core scrape flow                                              */
    /* ============================================================ */

    async _scrape() {
        const raw = this.urlInput.value.trim();

        // Validate URL
        let url;
        try {
            url = new URL(raw);
            if (!['http:', 'https:'].includes(url.protocol)) {
                throw new Error('Only http and https URLs are supported.');
            }
        } catch {
            this._showError('Please enter a valid URL — e.g. https://example.com');
            return;
        }

        this._setLoading(true);
        this._hideError();
        this._hideResults();
        this.currentData    = {};
        this._paginatedData = {};

        try {
            const mode     = document.getElementById('proxyMode').value;
            const response = await this._fetchWithFallback(raw, mode);
            const text     = await response.text();

            // Try JSON first; fall back to HTML parsing
            let parsed;
            try   { parsed = JSON.parse(text); }
            catch { parsed = null; }

            if (parsed !== null && typeof parsed === 'object') {
                this.currentData.json = parsed;
                this._renderJson(parsed);
            } else {
                this._parseHtml(text, raw);
            }

            this._saveHistory(raw);

        } catch (err) {
            if (err.name === 'AbortError' || err.message === 'TIMEOUT') {
                this._showError(
                    'Request timed out. ' +
                    'If using "🖥 Local Backend" make sure server.py is running (python3 server.py). ' +
                    'If using "🌐 CORS Proxy" try again — the free proxy may be busy.'
                );
            } else if (err.message && err.message.includes('ERR_CONNECTION_REFUSED')) {
                this._showError(
                    'Local backend is not running. Open a terminal and run: python3 server.py'
                );
            } else if (
                err.message === 'Failed to fetch' ||
                err.message.includes('NetworkError') ||
                err.message.includes('CORS')
            ) {
                const mode = document.getElementById('proxyMode').value;
                if (mode === 'direct') {
                    this._showError('Network / CORS error — switch Proxy to "🖥 Local Backend" or "🌐 CORS Proxy".');
                } else if (mode === 'local') {
                    this._showError('Cannot reach local backend. Make sure server.py is running: python3 server.py');
                } else {
                    this._showError('All CORS proxies failed. Try "🖥 Local Backend" instead.');
                }
            } else {
                this._showError(err.message);
            }
        } finally {
            this._setLoading(false);
        }
    }

    /**
     * Route request through the selected proxy mode:
     *   local  → localhost:5000/proxy?url=...   (Python backend)
     *   cors   → allorigins → corsproxy.io → codetabs  (free public proxies, auto-fallback)
     *   direct → fetch URL directly (open APIs that support CORS)
     */
    async _fetchWithFallback(url, mode) {
        if (mode === 'local') {
            this._setLoading(true, 'Fetching via local backend…');
            return this._fetch(`http://localhost:5000/proxy?url=${encodeURIComponent(url)}`);
        }

        if (mode === 'direct') {
            this._setLoading(true, 'Fetching directly…');
            return this._fetch(url);
        }

        // cors mode: try public proxies in sequence
        const proxies = [
            { label: 'allorigins',   url: `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}` },
            { label: 'corsproxy.io', url: `https://corsproxy.io/?${encodeURIComponent(url)}` },
            { label: 'codetabs',     url: `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}` },
        ];

        let lastErr = null;
        for (const proxy of proxies) {
            this._setLoading(true, `Trying ${proxy.label}…`);
            try {
                const res = await this._fetch(proxy.url);
                return res;
            } catch (err) {
                lastErr = err;
                if (err.name !== 'AbortError' && err.message !== 'Failed to fetch') throw err;
            }
        }
        throw lastErr || new Error('TIMEOUT');
    }

    async _fetch(fetchUrl) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 20000);  // 20 s per attempt

        try {
            const res = await fetch(fetchUrl, {
                signal: controller.signal,
                headers: { Accept: 'application/json,text/html,*/*;q=0.8' },
            });
            clearTimeout(timer);
            if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
            return res;
        } catch (err) {
            clearTimeout(timer);
            throw err;
        }
    }

    /* ============================================================ */
    /* Rendering helpers                                             */
    /* ============================================================ */

    _renderJson(data) {
        const escaped = escapeHtml(JSON.stringify(data, null, 2));
        document.getElementById('textResults').innerHTML =
            `<div class="result-item"><pre class="json-pre">${escaped}</pre></div>`;
        document.getElementById('textCount').textContent = '1';
        document.getElementById('textSection').style.display = 'block';
        this.resultsEl.style.display = 'block';
    }

    _parseHtml(html, baseUrl) {
        const doc = new DOMParser().parseFromString(html, 'text/html');

        if (document.getElementById('extractMeta').checked)    this._extractMeta(doc, baseUrl);
        if (document.getElementById('extractHeaders').checked) this._extractHeaders(doc);
        if (document.getElementById('extractText').checked)    this._extractText(doc);
        if (document.getElementById('extractLinks').checked)   this._extractLinks(doc, baseUrl);
        if (document.getElementById('extractImages').checked)  this._extractImages(doc, baseUrl);

        this.resultsEl.style.display = 'block';
    }

    /* ============================================================ */
    /* Extractors                                                    */
    /* ============================================================ */

    _extractMeta(doc, baseUrl) {
        const getMeta = (name) => {
            const el = doc.querySelector(`meta[name="${name}"],meta[property="${name}"]`);
            return el ? el.getAttribute('content') : null;
        };

        const meta = {
            title:       doc.title || getMeta('og:title') || null,
            description: getMeta('description') || getMeta('og:description') || null,
            keywords:    getMeta('keywords') || null,
            ogImage:     getMeta('og:image') || null,
            ogType:      getMeta('og:type') || null,
            canonical:   doc.querySelector('link[rel="canonical"]')?.getAttribute('href') || baseUrl,
            charset:     doc.characterSet || 'UTF-8',
        };

        this.currentData.meta = meta;

        const rows = Object.entries(meta)
            .filter(([, v]) => v)
            .map(([k, v]) => `
                <div class="meta-row">
                    <span class="meta-key">${escapeHtml(k)}</span>
                    <span class="meta-val">${escapeHtml(v)}</span>
                </div>`)
            .join('');

        document.getElementById('metaResults').innerHTML = rows || '<p class="empty-msg">No metadata found.</p>';
        document.getElementById('metaSection').style.display = 'block';
    }

    _extractHeaders(doc) {
        const headers = [...doc.querySelectorAll('h1,h2,h3,h4,h5,h6')]
            .map(h => ({ level: h.tagName, text: h.textContent.trim() }))
            .filter(h => h.text);

        this.currentData.headers = headers;
        if (!headers.length) return;

        this._renderPaginated('headers', headers, h =>
            `<div class="result-item">
                <span class="tag tag-${h.level.toLowerCase()}">${escapeHtml(h.level)}</span>
                ${escapeHtml(h.text)}
            </div>`
        );
    }

    _extractText(doc) {
        const seen  = new Set();
        const items = [...doc.querySelectorAll('p, li, td, th')]
            .map(el => el.textContent.trim())
            .filter(t => t.length > 20 && !seen.has(t) && seen.add(t));

        this.currentData.text = items;
        if (!items.length) return;

        this._renderPaginated('text', items, t =>
            `<div class="result-item text-item">${escapeHtml(t)}</div>`
        );
    }

    _extractLinks(doc, baseUrl) {
        const base = new URL(baseUrl);
        const seen = new Set();

        const links = [...doc.querySelectorAll('a[href]')]
            .map(a => {
                let href = a.getAttribute('href');
                if (!href || href === '#' || href.startsWith('javascript:')) return null;
                try { href = new URL(href, base).href; } catch { return null; }
                if (seen.has(href)) return null;
                seen.add(href);
                return { href, text: a.textContent.trim() };
            })
            .filter(Boolean);

        this.currentData.links = links;
        if (!links.length) return;

        this._renderPaginated('links', links, l =>
            `<div class="result-item">
                <a href="${escapeHtml(l.href)}" target="_blank" rel="noopener noreferrer" class="link-url">
                    ${escapeHtml(l.href)}
                </a>
                ${l.text ? `<div class="link-text">${escapeHtml(l.text)}</div>` : ''}
            </div>`
        );
    }

    _extractImages(doc, baseUrl) {
        const base = new URL(baseUrl);
        const seen = new Set();

        const images = [...doc.querySelectorAll('img[src]')]
            .map(img => {
                let src = img.getAttribute('src');
                try { src = new URL(src, base).href; } catch { return null; }
                if (seen.has(src)) return null;
                seen.add(src);
                return { src, alt: img.getAttribute('alt') || '' };
            })
            .filter(Boolean);

        this.currentData.images = images;
        if (!images.length) return;

        this._renderPaginated('images', images, img =>
            `<div class="result-item">
                <a href="${escapeHtml(img.src)}" target="_blank" rel="noopener noreferrer" class="link-url">
                    ${escapeHtml(img.src)}
                </a>
                ${img.alt ? `<div class="link-text">Alt: ${escapeHtml(img.alt)}</div>` : ''}
            </div>`
        );
    }

    /* ============================================================ */
    /* Pagination                                                    */
    /* ============================================================ */

    _renderPaginated(type, items, renderFn) {
        const limit      = WebScraper.PAGE_SIZE[type];
        const section    = document.getElementById(`${type}Section`);
        const resultsEl  = document.getElementById(`${type}Results`);
        const countEl    = document.getElementById(`${type}Count`);
        const showMoreBtn= document.getElementById(`${type}ShowMore`);

        countEl.textContent  = items.length;
        resultsEl.innerHTML  = items.slice(0, limit).map(renderFn).join('');
        section.style.display = 'block';

        // Store data for subsequent Show-more calls
        this._paginatedData[type] = { items, renderFn, offset: limit };

        const remaining = items.length - limit;
        if (remaining > 0) {
            showMoreBtn.textContent    = `Show more (${remaining} remaining)`;
            showMoreBtn.style.display  = 'block';
        } else {
            showMoreBtn.style.display  = 'none';
        }
    }

    _showMore(type) {
        const data = this._paginatedData[type];
        if (!data) return;

        const { items, renderFn, offset } = data;
        const batchSize = WebScraper.PAGE_SIZE[type];
        const next      = offset + batchSize;

        document.getElementById(`${type}Results`)
            .insertAdjacentHTML('beforeend', items.slice(offset, next).map(renderFn).join(''));

        data.offset = next;

        const remaining = items.length - next;
        const btn = document.getElementById(`${type}ShowMore`);
        if (remaining > 0) {
            btn.textContent = `Show more (${remaining} remaining)`;
        } else {
            btn.style.display = 'none';
        }
    }

    /* ============================================================ */
    /* Export                                                        */
    /* ============================================================ */

    _exportJson() {
        this._download(
            new Blob([JSON.stringify(this.currentData, null, 2)], { type: 'application/json' }),
            'scraped-data.json'
        );
    }

    _exportCsv() {
        const rows = [['type', 'value', 'extra']];
        (this.currentData.links   || []).forEach(l => rows.push(['link',   l.href, l.text]));
        (this.currentData.images  || []).forEach(i => rows.push(['image',  i.src,  i.alt]));
        (this.currentData.headers || []).forEach(h => rows.push(['header', h.text, h.level]));
        (this.currentData.text    || []).forEach(t => rows.push(['text',   t,      '']));

        const csv = rows
            .map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
            .join('\n');

        this._download(new Blob([csv], { type: 'text/csv' }), 'scraped-data.csv');
    }

    _download(blob, filename) {
        const a = document.createElement('a');
        a.href     = URL.createObjectURL(blob);
        a.download = filename;
        a.click();
        URL.revokeObjectURL(a.href);
    }

    /* ============================================================ */
    /* Copy to clipboard                                             */
    /* ============================================================ */

    async _copySection(targetId) {
        const text = document.getElementById(targetId).innerText;
        const btn  = document.querySelector(`[data-target="${targetId}"]`);
        const orig = btn.textContent;
        try {
            await navigator.clipboard.writeText(text);
        } catch {
            // Fallback for older browsers
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity  = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            ta.remove();
        }
        btn.textContent = 'Copied!';
        setTimeout(() => { btn.textContent = orig; }, 1500);
    }

    /* ============================================================ */
    /* History (localStorage)                                        */
    /* ============================================================ */

    _saveHistory(url) {
        try {
            const history = this._loadHistoryData();
            const entry   = {
                url,
                time: Date.now(),
                summary: {
                    links:   (this.currentData.links   || []).length,
                    images:  (this.currentData.images  || []).length,
                    text:    (this.currentData.text    || []).length,
                    headers: (this.currentData.headers || []).length,
                },
            };
            const deduped = history.filter(h => h.url !== url);
            deduped.unshift(entry);
            localStorage.setItem('ws_history', JSON.stringify(deduped.slice(0, 10)));
            this._renderHistory();
        } catch {
            /* localStorage unavailable — silently skip */
        }
    }

    _loadHistoryData() {
        try   { return JSON.parse(localStorage.getItem('ws_history') || '[]'); }
        catch { return []; }
    }

    _renderHistory() {
        const list    = document.getElementById('historyList');
        const history = this._loadHistoryData();

        if (!history.length) {
            list.innerHTML = '<p class="empty-msg">No history yet. Scrape a URL to start.</p>';
            return;
        }

        list.innerHTML = history.map(h => `
            <div class="history-item">
                <div class="history-url" title="${escapeHtml(h.url)}">${escapeHtml(h.url)}</div>
                <div class="history-meta">
                    ${new Date(h.time).toLocaleString()} &middot;
                    ${h.summary.links} links &middot; ${h.summary.images} images
                </div>
                <button class="btn btn-sm history-reload" data-url="${escapeHtml(h.url)}">Re-scrape</button>
            </div>
        `).join('');

        list.querySelectorAll('.history-reload').forEach(btn => {
            btn.addEventListener('click', () => {
                this.urlInput.value = btn.dataset.url;
                this._closeSidebar();
                this._scrape();
            });
        });
    }

    _clearHistory() {
        localStorage.removeItem('ws_history');
        this._renderHistory();
    }

    _openSidebar() {
        document.getElementById('historySidebar').classList.add('open');
        document.getElementById('sidebarOverlay').classList.add('visible');
    }

    _closeSidebar() {
        document.getElementById('historySidebar').classList.remove('open');
        document.getElementById('sidebarOverlay').classList.remove('visible');
    }

    /* ============================================================ */
    /* UI helpers                                                    */
    /* ============================================================ */

    _setLoading(show, msg = 'Scraping…') {
        this.loadingEl.style.display = show ? 'flex' : 'none';
        this.loadingEl.querySelector('span').textContent = msg;
        this.scrapeBtn.disabled      = show;
        this.scrapeBtn.querySelector('span').textContent = show ? 'Scraping…' : 'Scrape';
    }

    _showError(msg) {
        this.errorEl.textContent     = msg;
        this.errorEl.style.display   = 'block';
    }

    _hideError()   { this.errorEl.style.display   = 'none'; }

    _hideResults() {
        this.resultsEl.style.display = 'none';
        ['text','links','images','headers','meta'].forEach(t => {
            const s = document.getElementById(`${t}Section`);
            if (s) s.style.display = 'none';
        });
    }
}

/* ------------------------------------------------------------------ */
/* Bootstrap                                                            */
/* ------------------------------------------------------------------ */
document.addEventListener('DOMContentLoaded', () => new WebScraper());
