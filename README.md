# WebScrape Pro

A browser-based web scraping tool that extracts text, links, images, headers, and metadata from any web page — including **real websites** via a local Python backend.

---

## Project Structure

```
websc/
├── index.html              ← Frontend entry point
├── server.py               ← Python proxy backend (Flask)
├── requirements.txt        ← Python dependencies
├── .gitignore
├── README.md
└── static/
    ├── css/
    │   └── style.css       ← All styles
    └── js/
        └── scraper.js      ← All frontend logic
```

---

## Quick Start

### 1 — Install dependencies (one time)

```bash
cd /home/tw10559/websc
pip install -r requirements.txt
```

### 2 — Kill any old server.py process and start fresh

```bash
pkill -f server.py 2>/dev/null; sleep 1; python3 server.py
```

### 3 — Serve the frontend (separate terminal)

```bash
python3 -m http.server 8080
```

Open → [http://localhost:8080](http://localhost:8080)

---

## Proxy Modes

| Mode | When to use | Requires backend? |
|------|-------------|:-----------------:|
| 🖥 **Local Backend** | Real websites (Wikipedia, BBC, Reddit…) | ✅ Yes |
| 🌐 **CORS Proxy** | Simple sites, no setup needed | ❌ No |
| ⚡ **Direct** | Open APIs (GitHub, JSONPlaceholder…) | ❌ No |

---

## Usage

1. Paste a URL into the input field (or click a quick-example button)
2. Select a **Proxy** mode from the dropdown
3. Tick what to extract: **Text / Links / Images / Headers / Metadata**
4. Click **Scrape**

### Export
| Button | Output |
|--------|--------|
| ⬇ JSON | Full structured JSON of all extracted data |
| ⬇ CSV  | Flat CSV: `type, value, extra` |

### History
Click **🕘 History** in the navbar — last 10 URLs saved in `localStorage` with one-click re-scrape.

---

## Example URLs

| Site | URL | Mode |
|------|-----|------|
| Wikipedia | `https://en.wikipedia.org/wiki/Python_(programming_language)` | 🖥 Local |
| BBC News | `https://www.bbc.com/news` | 🖥 Local |
| Quotes to Scrape | `https://quotes.toscrape.com` | 🖥 Local / 🌐 CORS |
| Books to Scrape | `https://books.toscrape.com` | 🖥 Local / 🌐 CORS |
| GitHub User API | `https://api.github.com/users/torvalds` | ⚡ Direct |
| JSONPlaceholder | `https://jsonplaceholder.typicode.com/posts/1` | ⚡ Direct |
| Hacker News | `https://hacker-news.firebaseio.com/v0/item/8863.json` | ⚡ Direct |

---

## Requirements

- Python 3.8+
- Modern browser (Chrome, Firefox, Edge, Safari)
- No Node.js needed


A browser-based web scraping tool that extracts text, links, images, headers, and metadata from any web page — including **real websites** via a local Python backend.

---

## Project Structure

```
websc/
├── index.html        ← Main entry point
├── server.py         ← Python proxy backend (for real sites)
├── requirements.txt  ← Python dependencies
├── css/
│   └── style.css
├── js/
│   └── scraper.js
└── README.md
```

---

## How to Run

### Step 1 — Install Python dependencies (one time only)

```bash
cd /home/tw10559/websc
pip install -r requirements.txt
```

### Step 2 — Start the proxy backend

```bash
python3 server.py
```

Leave this terminal open. The backend runs at `http://localhost:5000`.

### Step 3 — Start the frontend

Open a **second terminal**:

```bash
cd /home/tw10559/websc
python3 -m http.server 8080
```

Open → [http://localhost:8080](http://localhost:8080)

---

## Proxy Modes

Select the mode from the **Proxy** dropdown in the UI:

| Mode | When to use | Requires |
|------|-------------|---------|
| 🖥 **Local Backend** | Real websites (Wikipedia, BBC, Reddit…) | `server.py` running |
| 🌐 **CORS Proxy** | Simple sites, no setup needed | Internet connection |
| ⚡ **Direct** | Open APIs (GitHub, JSONPlaceholder…) | Nothing |

---

## Usage

1. Paste a URL into the input field (or click a quick-example button)
2. Select a **Proxy** mode
3. Tick the checkboxes for what you want to extract:
   - **Text** — paragraphs, list items, table cells
   - **Links** — all unique `<a>` hrefs (resolved to absolute URLs)
   - **Images** — all unique `<img>` sources
   - **Headers** — h1–h6 headings
   - **Metadata** — title, description, og: tags, canonical URL
4. Click **Scrape**

### Exporting results

| Button | Output |
|--------|--------|
| ⬇ JSON | Full structured JSON of all extracted data |
| ⬇ CSV  | Flat CSV with columns: type, value, extra |

### History

Click **🕘 History** in the navbar to open the history panel.  
The last 10 scraped URLs are saved in `localStorage` and can be re-scraped with one click.

---

## Example URLs to try

| Name | URL | Proxy mode |
|------|-----|-----------|
| Wikipedia – Python | `https://en.wikipedia.org/wiki/Python_(programming_language)` | 🖥 Local Backend |
| BBC News | `https://www.bbc.com/news` | 🖥 Local Backend |
| Quotes to Scrape | `https://quotes.toscrape.com` | 🖥 Local / 🌐 CORS |
| Books to Scrape | `https://books.toscrape.com` | 🖥 Local / 🌐 CORS |
| GitHub User API | `https://api.github.com/users/torvalds` | ⚡ Direct |
| JSONPlaceholder | `https://jsonplaceholder.typicode.com/posts/1` | ⚡ Direct |
| Hacker News item | `https://hacker-news.firebaseio.com/v0/item/8863.json` | ⚡ Direct |

---

## Requirements

- Python 3.8+
- `pip install -r requirements.txt`
- A modern browser (Chrome, Firefox, Edge, Safari)
- No Node.js needed


A browser-based web scraping tool that extracts text, links, images, headers, and metadata from any web page.

---

## Project Structure

```
websc/
├── index.html        ← Main entry point
├── css/
│   └── style.css     ← All styles
├── js/
│   └── scraper.js    ← All logic
└── README.md
```

---

## How to Run

### Option 1 — VS Code Live Server (recommended)

1. Install the **Live Server** extension in VS Code
2. Right-click `index.html` → **Open with Live Server**
3. Browser opens at `http://127.0.0.1:5500`

### Option 2 — Python (no install needed)

```bash
cd /home/tw10559/websc
python3 -m http.server 8080
```

Open → [http://localhost:8080](http://localhost:8080)

### Option 3 — Node.js (`serve` package)

```bash
npx serve /home/tw10559/websc
```

Open the URL printed in the terminal (usually `http://localhost:3000`).

### Option 4 — Open file directly in browser

```bash
xdg-open /home/tw10559/websc/index.html   # Linux
```

> **Note:** The CORS proxy feature will work, but some browsers may restrict `file://` requests. Use one of the server options above for best results.

---

## Usage

1. Paste a URL into the input field (or click a quick-example button)
2. Tick the checkboxes for what you want to extract:
   - **Text** — paragraphs, list items, table cells
   - **Links** — all unique `<a>` hrefs (resolved to absolute URLs)
   - **Images** — all unique `<img>` sources
   - **Headers** — h1–h6 headings
   - **Metadata** — title, description, og: tags, canonical URL
3. Keep **Use CORS Proxy** enabled for regular websites; disable it for open APIs (GitHub, JSONPlaceholder, etc.)
4. Click **Scrape**

### Exporting results

| Button | Output |
|--------|--------|
| ⬇ JSON | Full structured JSON of all extracted data |
| ⬇ CSV  | Flat CSV with columns: type, value, extra |

### History

Click **🕘 History** in the navbar to open the history panel.  
The last 10 scraped URLs are saved in `localStorage` and can be re-scraped with one click.

---

## Example URLs to try

| Name | URL |
|------|-----|
| JSON Post | `https://jsonplaceholder.typicode.com/posts/1` |
| GitHub User | `https://api.github.com/users/octocat` |
| Hacker News Item | `https://hacker-news.firebaseio.com/v0/item/8863.json` |
| Test HTML page | `https://httpbin.org/html` |

---

## Requirements

- A modern browser (Chrome, Firefox, Edge, Safari)
- No build step, no dependencies, no Node.js required to run
