const API = "https://dummyjson.com/quotes/random";

const quoteText = document.getElementById("quote");
const quoteAuthor = document.getElementById("author");

const newQuoteBtn = document.getElementById("new-quote");
const copyBtn = document.getElementById("copy");

let currentQuote = null;

// Get random quote from API
async function getQuote() {
    try {
        newQuoteBtn.disabled = true;
        currentQuote = null;
        quoteText.textContent = "Loading...";
        quoteAuthor.textContent = "";

        const response = await fetch(API);

        if (!response.ok) {
            throw new Error("API error");
        }

        currentQuote = await response.json();

        quoteText.textContent = `"${currentQuote.quote}"`;
        quoteAuthor.textContent = `— ${currentQuote.author}`;

    } catch (error) {
        quoteText.textContent = "Could not load quote. Try again.";
    } finally {
        newQuoteBtn.disabled = false;
    }
}

// Copy quote and author
async function copyQuote() {
    if (!currentQuote) return;

    const text = `"${currentQuote.quote}" — ${currentQuote.author}`;

    try {
        await navigator.clipboard.writeText(text);
        copyBtn.textContent = "✅ Copied!";
    } catch {
        copyBtn.textContent = "Copy failed";
    }

    setTimeout(() => {
        copyBtn.textContent = "📋 Copy";
    }, 1500);
}

// Button events
newQuoteBtn.addEventListener("click", getQuote);
copyBtn.addEventListener("click", copyQuote);

// Start application
getQuote();