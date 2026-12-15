const API = "https://dummyjson.com/quotes";

const $ = (id) => document.getElementById(id);
const quoteText = $("quote"), quoteAuthor = $("author"), quoteBox = $("quote-box");
const newQuoteBtn = $("new-quote"), copyBtn = $("copy");
const dailyBtn = $("daily"), favBtn = $("fav"), themeBtn = $("theme");
const searchForm = $("search-form"), searchInput = $("search"), authorsList = $("authors");
const listEl = $("list"), listTitle = $("list-title");
const favCount = $("fav-count"), resCount = $("res-count"), toastEl = $("toast");
const tabs = document.querySelectorAll(".tab");
const resultsTab = document.querySelector('[data-tab="results"]');

let currentQuote = null;
let allQuotes = null;       // все цитаты (загружаются один раз)
let searchResults = [];     // цитаты найденного автора
let searchIndex = 0;        // позиция в результатах для кнопки New Quote
let resultsLabel = "";
let activeTab = "favorites";

// ---------- Хранилище ----------
const load = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
};
const save = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
};

let favorites = load("qg-favorites", []);

// ---------- Уведомление ----------
let toastTimer;
function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 1600);
}

// ---------- API ----------
async function api(path) {
    const res = await fetch(`${API}${path}`);
    if (!res.ok) throw new Error("API error");
    return res.json();
}

const fetchRandom = () => api("/random");

// Цитата дня: один и тот же id для всех в течение суток
async function fetchDaily() {
    const { total } = await api("?limit=1&select=id");
    const day = Math.floor(Date.now() / 86400000);
    return api(`/${(day % total) + 1}`);
}

// Все цитаты сразу — по ним ищем авторов
async function getAll() {
    if (!allQuotes) allQuotes = (await api("?limit=0")).quotes;
    return allQuotes;
}

// Подсказки с именами авторов для поля поиска
function fillAuthors(quotes) {
    const names = [...new Set(quotes.map((q) => q.author))].sort();
    authorsList.innerHTML = names.map((n) => `<option value="${n.replace(/"/g, "&quot;")}">`).join("");
}

// ---------- Показ цитаты ----------
function showQuote(q) {
    currentQuote = q;
    quoteBox.classList.remove("fade");
    void quoteBox.offsetWidth;            // перезапуск анимации
    quoteBox.classList.add("fade");

    quoteText.textContent = `"${q.quote}"`;
    quoteAuthor.textContent = q.author;
    quoteAuthor.title = "Show all quotes by this author";

    updateFavButton();
    renderList();
}

function setLoading(on) {
    [newQuoteBtn, dailyBtn, searchForm.querySelector("button")].forEach((b) => (b.disabled = on));
    if (on) {
        quoteText.textContent = "Loading...";
        quoteAuthor.textContent = "";
    }
}

async function run(fetcher) {
    try {
        setLoading(true);
        showQuote(await fetcher());
    } catch {
        currentQuote = null;
        quoteText.textContent = "Could not load quote. Check your connection and try again.";
    } finally {
        setLoading(false);
    }
}

// ---------- Кнопки ----------
function nextQuote() {
    if (searchResults.length) {
        searchIndex = (searchIndex + 1) % searchResults.length;   // идём по цитатам автора по кругу
        showQuote(searchResults[searchIndex]);
    } else {
        run(fetchRandom);
    }
}

async function copyQuote() {
    if (!currentQuote) return;
    try {
        await navigator.clipboard.writeText(`"${currentQuote.quote}" — ${currentQuote.author}`);
        copyBtn.textContent = "✅ Copied!";
    } catch {
        copyBtn.textContent = "Copy failed";
    }
    setTimeout(() => (copyBtn.textContent = "📋 Copy"), 1500);
}

function toggleFavorite() {
    if (!currentQuote) return;
    const exists = favorites.some((f) => f.id === currentQuote.id);
    favorites = exists
        ? favorites.filter((f) => f.id !== currentQuote.id)
        : [currentQuote, ...favorites];
    save("qg-favorites", favorites);
    toast(exists ? "Removed from favorites" : "Added to favorites");
    updateFavButton();
    renderList();
}

function updateFavButton() {
    const on = currentQuote && favorites.some((f) => f.id === currentQuote.id);
    favBtn.textContent = on ? "♥" : "♡";
    favBtn.classList.toggle("active", !!on);
    favBtn.setAttribute("aria-label", on ? "Remove from favorites" : "Add to favorites");
    favCount.textContent = favorites.length;
}

// ---------- Поиск по автору ----------
async function doSearch(query) {
    const q = query.trim().toLowerCase();

    if (!q) {                                   // пустой поиск — снова случайные цитаты
        searchResults = [];
        resultsTab.hidden = true;
        setTab("favorites");
        return run(fetchRandom);
    }

    try {
        setLoading(true);
        const all = await getAll();
        fillAuthors(all);

        let found = all.filter((x) => x.author.toLowerCase().includes(q));
        if (found.length) {
            const names = [...new Set(found.map((x) => x.author))];
            resultsLabel = names.length === 1
                ? `Quotes by ${names[0]} (${found.length})`
                : `${names.length} authors match “${query.trim()}” (${found.length} quotes)`;
        } else {
            // Автора нет — ищем слово в тексте цитат
            found = all.filter((x) => x.quote.toLowerCase().includes(q));
            resultsLabel = `Quotes containing “${query.trim()}” (${found.length})`;
        }

        if (!found.length) {
            searchResults = [];
            resultsTab.hidden = true;
            setTab("favorites");
            quoteText.textContent = `Nothing found for “${query.trim()}”. Try another author.`;
            quoteAuthor.textContent = "";
            return;
        }

        searchResults = found;
        searchIndex = 0;
        resultsTab.hidden = false;
        setTab("results");
        showQuote(found[0]);
    } catch {
        quoteText.textContent = "Search failed. Check your connection and try again.";
    } finally {
        setLoading(false);
    }
}

searchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    doSearch(searchInput.value);
});

// Клик по имени автора на карточке — показать все его цитаты
function searchCurrentAuthor() {
    if (!currentQuote) return;
    searchInput.value = currentQuote.author;
    doSearch(currentQuote.author);
}
quoteAuthor.addEventListener("click", searchCurrentAuthor);
quoteAuthor.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); searchCurrentAuthor(); }
});

// ---------- Списки: результаты и избранное ----------
function setTab(name) {
    activeTab = name;
    tabs.forEach((t) => t.classList.toggle("active", t.dataset.tab === name));
    renderList();
}

function renderList() {
    const items = activeTab === "results" ? searchResults : favorites;
    resCount.textContent = searchResults.length;
    favCount.textContent = favorites.length;

    listTitle.hidden = activeTab !== "results";
    listTitle.textContent = resultsLabel;

    listEl.innerHTML = "";
    if (!items.length) {
        const li = document.createElement("li");
        li.className = "empty";
        li.textContent = "Tap the heart on a quote to save it.";
        listEl.append(li);
        return;
    }
    items.forEach((q, i) => {
        const li = document.createElement("li");
        const btn = document.createElement("button");
        btn.className = "item" + (currentQuote && q.id === currentQuote.id ? " current" : "");
        btn.innerHTML = `<span class="item-text"></span><span class="item-author"></span>`;
        btn.children[0].textContent = q.quote;
        btn.children[1].textContent = q.author;
        btn.addEventListener("click", () => {
            if (activeTab === "results") searchIndex = i;
            showQuote(q);
            window.scrollTo({ top: 0, behavior: "smooth" });
        });
        li.append(btn);
        listEl.append(li);
    });
}

tabs.forEach((tab) => tab.addEventListener("click", () => setTab(tab.dataset.tab)));

// ---------- Тема ----------
function applyTheme(t) {
    document.documentElement.dataset.theme = t;
    themeBtn.textContent = t === "dark" ? "☀️" : "🌙";
    save("qg-theme", t);
}
themeBtn.addEventListener("click", () =>
    applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark")
);

// ---------- События ----------
newQuoteBtn.addEventListener("click", nextQuote);
copyBtn.addEventListener("click", copyQuote);
dailyBtn.addEventListener("click", () => run(fetchDaily));
favBtn.addEventListener("click", toggleFavorite);

// ---------- Старт ----------
applyTheme(load("qg-theme", matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
updateFavButton();
renderList();
run(fetchRandom);
getAll().then(fillAuthors).catch(() => {});   // подсказки авторов подгружаются в фоне
