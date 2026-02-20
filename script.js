const STORAGE_KEYS = {
    generatorSettings: "pw_generator_settings_v1",
    generatedHistory: "pw_generated_history_v1",
    testedHistory: "pw_tested_history_v1"
};

function safeParse(value, fallback) {
    try {
        return JSON.parse(value) ?? fallback;
    } catch {
        return fallback;
    }
}

function getStorage(key, fallback) {
    return safeParse(localStorage.getItem(key), fallback);
}

function setStorage(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}

function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}

function randomInt(max) {
    const array = new Uint32Array(1);
    crypto.getRandomValues(array);
    return array[0] % max;
}

function buildCharset(options) {
    let charset = "";
    if (options.includeLowercase) charset += "abcdefghijklmnopqrstuvwxyz";
    if (options.includeUppercase) charset += "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    if (options.includeNumbers) charset += "0123456789";
    if (options.includeSymbols) charset += "!@#$%^&*()-_=+[]{}|;:,.<>?/";
    return charset;
}

function generatePassword(length, charset) {
    let output = "";
    for (let index = 0; index < length; index += 1) {
        output += charset[randomInt(charset.length)];
    }
    return output;
}

function initHomePage() {
    const generatedPasswordInput = document.getElementById("generatedPassword");
    if (!generatedPasswordInput) return;

    const lengthRange = document.getElementById("lengthRange");
    const lengthNumber = document.getElementById("lengthNumber");
    const includeUppercase = document.getElementById("includeUppercase");
    const includeLowercase = document.getElementById("includeLowercase");
    const includeNumbers = document.getElementById("includeNumbers");
    const includeSymbols = document.getElementById("includeSymbols");
    const generateBtn = document.getElementById("generateBtn");
    const copyBtn = document.getElementById("copyBtn");
    const message = document.getElementById("generatorMessage");
    const historyList = document.getElementById("generatedHistory");
    const clearHistoryBtn = document.getElementById("clearHistoryBtn");

    const defaultSettings = {
        length: 16,
        includeUppercase: true,
        includeLowercase: true,
        includeNumbers: true,
        includeSymbols: true
    };

    const savedSettings = getStorage(STORAGE_KEYS.generatorSettings, defaultSettings);
    const settings = {
        ...defaultSettings,
        ...savedSettings,
        length: clamp(Number(savedSettings.length) || defaultSettings.length, 6, 64)
    };

    lengthRange.value = settings.length;
    lengthNumber.value = settings.length;
    includeUppercase.checked = Boolean(settings.includeUppercase);
    includeLowercase.checked = Boolean(settings.includeLowercase);
    includeNumbers.checked = Boolean(settings.includeNumbers);
    includeSymbols.checked = Boolean(settings.includeSymbols);

    function currentSettings() {
        return {
            length: clamp(Number(lengthRange.value) || 16, 6, 64),
            includeUppercase: includeUppercase.checked,
            includeLowercase: includeLowercase.checked,
            includeNumbers: includeNumbers.checked,
            includeSymbols: includeSymbols.checked
        };
    }

    function persistSettings(nextSettings) {
        setStorage(STORAGE_KEYS.generatorSettings, nextSettings);
    }

    function syncLength(value) {
        const normalized = clamp(Number(value) || 16, 6, 64);
        lengthRange.value = normalized;
        lengthNumber.value = normalized;
        persistSettings(currentSettings());
    }

    function renderHistory() {
        const history = getStorage(STORAGE_KEYS.generatedHistory, []);
        historyList.innerHTML = "";
        if (history.length === 0) {
            const empty = document.createElement("li");
            empty.textContent = "No generated passwords yet.";
            historyList.appendChild(empty);
            return;
        }

        history.slice(0, 8).forEach((entry) => {
            const li = document.createElement("li");
            li.textContent = `${entry.password} • ${new Date(entry.createdAt).toLocaleString()}`;
            historyList.appendChild(li);
        });
    }

    function pushHistory(password) {
        const history = getStorage(STORAGE_KEYS.generatedHistory, []);
        history.unshift({ password, createdAt: Date.now() });
        setStorage(STORAGE_KEYS.generatedHistory, history.slice(0, 20));
        renderHistory();
    }

    function showMessage(text) {
        message.textContent = text;
    }

    lengthRange.addEventListener("input", (event) => syncLength(event.target.value));
    lengthNumber.addEventListener("input", (event) => syncLength(event.target.value));

    [includeUppercase, includeLowercase, includeNumbers, includeSymbols].forEach((checkbox) => {
        checkbox.addEventListener("change", () => persistSettings(currentSettings()));
    });

    generateBtn.addEventListener("click", () => {
        const options = currentSettings();
        const charset = buildCharset(options);

        if (!charset.length) {
            showMessage("Select at least one character type.");
            return;
        }

        const password = generatePassword(options.length, charset);
        generatedPasswordInput.value = password;
        pushHistory(password);
        persistSettings(options);
        showMessage("Password generated successfully.");
    });

    copyBtn.addEventListener("click", async () => {
        if (!generatedPasswordInput.value) {
            showMessage("Generate a password first.");
            return;
        }

        try {
            await navigator.clipboard.writeText(generatedPasswordInput.value);
            showMessage("Password copied to clipboard.");
        } catch {
            showMessage("Could not copy automatically. Please copy manually.");
        }
    });

    clearHistoryBtn.addEventListener("click", () => {
        setStorage(STORAGE_KEYS.generatedHistory, []);
        renderHistory();
        showMessage("History cleared.");
    });

    renderHistory();
}

function evaluatePassword(password) {
    const tips = [];
    let score = 0;

    if (password.length >= 12) {
        score += 30;
    } else {
        tips.push("Use at least 12 characters.");
    }

    if (/[A-Z]/.test(password)) {
        score += 20;
    } else {
        tips.push("Add uppercase letters.");
    }

    if (/[a-z]/.test(password)) {
        score += 20;
    } else {
        tips.push("Add lowercase letters.");
    }

    if (/[0-9]/.test(password)) {
        score += 15;
    } else {
        tips.push("Include numbers.");
    }

    if (/[^A-Za-z0-9]/.test(password)) {
        score += 15;
    } else {
        tips.push("Include symbols (e.g. !@#$).\n");
    }

    score = clamp(score, 0, 100);

    let label = "Very Weak";
    if (score >= 80) label = "Strong";
    else if (score >= 60) label = "Medium";
    else if (score >= 40) label = "Weak";

    return { score, label, tips: tips.length ? tips : ["Great password. Keep it unique for each account."] };
}

function initPasswordTestPage() {
    const testInput = document.getElementById("passwordToTest");
    if (!testInput) return;

    const testBtn = document.getElementById("testPasswordBtn");
    const strengthBar = document.getElementById("strengthBar");
    const strengthLabel = document.getElementById("strengthLabel");
    const tipsList = document.getElementById("strengthTips");
    const testedHistoryList = document.getElementById("testedHistory");

    function scoreToColor(score) {
        if (score >= 80) return "var(--success)";
        if (score >= 60) return "#74d6ff";
        if (score >= 40) return "var(--warning)";
        return "var(--danger)";
    }

    function maskPassword(password) {
        if (password.length <= 2) return "*".repeat(password.length);
        return `${password[0]}${"*".repeat(password.length - 2)}${password[password.length - 1]}`;
    }

    function renderTips(tips) {
        tipsList.innerHTML = "";
        tips.forEach((tip) => {
            const li = document.createElement("li");
            li.textContent = tip;
            tipsList.appendChild(li);
        });
    }

    function renderTestHistory() {
        const history = getStorage(STORAGE_KEYS.testedHistory, []);
        testedHistoryList.innerHTML = "";

        if (history.length === 0) {
            const empty = document.createElement("li");
            empty.textContent = "No tested passwords yet.";
            testedHistoryList.appendChild(empty);
            return;
        }

        history.slice(0, 8).forEach((item) => {
            const li = document.createElement("li");
            li.textContent = `${maskPassword(item.password)} • ${item.label} (${item.score}%) • ${new Date(item.createdAt).toLocaleString()}`;
            testedHistoryList.appendChild(li);
        });
    }

    function pushTestHistory(password, result) {
        const history = getStorage(STORAGE_KEYS.testedHistory, []);
        history.unshift({
            password,
            score: result.score,
            label: result.label,
            createdAt: Date.now()
        });
        setStorage(STORAGE_KEYS.testedHistory, history.slice(0, 20));
        renderTestHistory();
    }

    testBtn.addEventListener("click", () => {
        const password = testInput.value || "";
        const result = evaluatePassword(password);

        strengthBar.style.width = `${result.score}%`;
        strengthBar.style.background = scoreToColor(result.score);
        strengthLabel.textContent = `${result.label} (${result.score}%)`;
        renderTips(result.tips);

        if (password) pushTestHistory(password, result);
    });

    renderTestHistory();
}

document.addEventListener("DOMContentLoaded", () => {
    initHomePage();
    initPasswordTestPage();
});
