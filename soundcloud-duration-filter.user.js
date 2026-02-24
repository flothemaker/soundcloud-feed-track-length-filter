// ==UserScript==
// @name         SoundCloud - Filter Tracks by Length
// @namespace    https://github.com/flothemaker/
// @version      1.0.0
// @description  Hides short tracks by intercepting the actual API JSON responses. Includes a UI slider up to 120min.
// @match        https://soundcloud.com/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function() {
    'use strict';

    // --- SETTINGS STORAGE ---
    const STORAGE_KEY = 'sc_min_duration_sec';

    // Retrieve the user's saved setting (default to 180 seconds / 3 minutes)
    function getMinSeconds() {
        const val = parseInt(localStorage.getItem(STORAGE_KEY), 10);
        return isNaN(val) ? 180 : val;
    }

    function setMinSeconds(sec) {
        localStorage.setItem(STORAGE_KEY, sec);
    }

    // --- FILTER LOGIC (API INTERCEPTOR) ---
    function shouldKeepItem(item) {
        if (!item) return true;

        // Find the track data (handles standard tracks, reposts, and playlists)
        const entity = item.track || item.playlist || item;

        if (entity && typeof entity.duration === 'number') {
            return entity.duration >= (getMinSeconds() * 1000);
        }

        return true; // Keep items we can't parse so we don't break the feed structure
    }

    function filterCollection(collection) {
        if (!Array.isArray(collection)) return collection;
        return collection.filter(shouldKeepItem);
    }

    // 1. Intercept Initial Page Load (embedded HTML JSON payload)
    let _hydration = [];
    Object.defineProperty(window, '__sc_hydration', {
        get: () => _hydration,
        set: (val) => {
            if (Array.isArray(val)) {
                val.forEach(block => {
                    if (block && (block.hydratable === 'stream' || block.hydratable === 'feed' || block.hydratable === 'streamItems')) {
                        if (block.data && Array.isArray(block.data.collection)) {
                            block.data.collection = filterCollection(block.data.collection);
                        }
                    }
                });
            }
            _hydration = val;
        },
        configurable: true
    });

    // 2. Intercept Fetch API (Infinite scrolling)
    const originalFetch = window.fetch;
    window.fetch = async function(...args) {
        let requestUrl = (typeof args[0] === 'string') ? args[0] : (args[0] && args[0].url ? args[0].url : '');
        const response = await originalFetch.apply(this, args);

        if (requestUrl.includes('api-v2.soundcloud.com/stream') || requestUrl.includes('api-v2.soundcloud.com/feed')) {
            const originalJson = response.json.bind(response);
            response.json = async function() {
                const data = await originalJson();
                if (data && Array.isArray(data.collection)) {
                    data.collection = filterCollection(data.collection);
                }
                return data;
            };

            const originalText = response.text.bind(response);
            response.text = async function() {
                const text = await originalText();
                try {
                    const data = JSON.parse(text);
                    if (data && Array.isArray(data.collection)) {
                        data.collection = filterCollection(data.collection);
                        return JSON.stringify(data);
                    }
                } catch(e) {}
                return text;
            };
        }
        return response;
    };

    // 3. Intercept XMLHttpRequest (Fallback for older network requests)
    const originalXHROpen = XMLHttpRequest.prototype.open;
    const originalXHRSend = XMLHttpRequest.prototype.send;

    XMLHttpRequest.prototype.open = function(method, url, ...rest) {
        this._sc_url = url;
        return originalXHROpen.call(this, method, url, ...rest);
    };

    XMLHttpRequest.prototype.send = function(...args) {
        if (this._sc_url && (this._sc_url.includes('api-v2.soundcloud.com/stream') || this._sc_url.includes('api-v2.soundcloud.com/feed'))) {
            this.addEventListener('readystatechange', function() {
                if (this.readyState === 4 && this.status === 200) {
                    try {
                        const data = JSON.parse(this.responseText);
                        if (data && Array.isArray(data.collection)) {
                            data.collection = filterCollection(data.collection);
                            const modifiedText = JSON.stringify(data);
                            Object.defineProperty(this, 'responseText', { get: () => modifiedText });
                            Object.defineProperty(this, 'response', { get: () => modifiedText });
                        }
                    } catch(e) {}
                }
            }, false);
        }
        return originalXHRSend.apply(this, args);
    };

    // --- UI INJECTION ---
    function formatTime(sec) {
        const h = Math.floor(sec / 3600);
        const m = Math.floor((sec % 3600) / 60);
        const s = sec % 60;
        if (h > 0) {
            return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
        }
        return `${m}:${s.toString().padStart(2, '0')}`;
    }

    function injectUI() {
        if (document.getElementById('sc-df-panel')) return;
        if (!document.body) return;

        const panel = document.createElement('div');
        panel.id = 'sc-df-panel';
        panel.style.cssText = `
            position: fixed;
            bottom: 76px;
            right: 16px;
            background: rgb(26, 26, 26);
            color: rgb(242, 242, 242);
            border: 1px solid rgb(255, 85, 0);
            border-radius: 10px;
            padding: 12px 14px;
            z-index: 99999;
            font-family: -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif;
            font-size: 12px;
            width: 234px;
            box-shadow: rgba(0, 0, 0, 0.65) 0px 4px 20px;
            user-select: none;
        `;

        // Updated max to 7200 (120 minutes) and step to 30 (seconds)
        panel.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                <span style="font-weight: 700; font-size: 13px; color: rgb(255, 85, 0);">Duration Filter</span>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                <span style="color: #aaa;">Minimum Length:</span>
                <span id="sc-df-val" style="font-weight: bold; font-size: 14px;">${formatTime(getMinSeconds())}</span>
            </div>
            <input type="range" id="sc-df-slider" min="0" max="7200" step="30" value="${getMinSeconds()}"
                   style="width: 100%; accent-color: rgb(255, 85, 0); cursor: pointer; margin-bottom: 12px;">
            <button id="sc-df-apply"
                    style="width: 100%; background: rgb(255, 85, 0); color: white; border: none; border-radius: 5px; padding: 8px; font-weight: bold; cursor: pointer; transition: opacity 0.2s;">
                Apply & Reload
            </button>
        `;

        document.body.appendChild(panel);

        // Bind events
        const slider = document.getElementById('sc-df-slider');
        const valDisplay = document.getElementById('sc-df-val');
        const applyBtn = document.getElementById('sc-df-apply');

        slider.addEventListener('input', (e) => {
            valDisplay.textContent = formatTime(e.target.value);
        });

        applyBtn.addEventListener('mouseenter', () => applyBtn.style.opacity = '0.8');
        applyBtn.addEventListener('mouseleave', () => applyBtn.style.opacity = '1');

        applyBtn.addEventListener('click', () => {
            setMinSeconds(slider.value);
            location.reload();
        });
    }

    const uiObserver = new MutationObserver(() => injectUI());

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            injectUI();
            uiObserver.observe(document.body, { childList: true, subtree: true });
        });
    } else {
        injectUI();
        uiObserver.observe(document.body, { childList: true, subtree: true });
    }

})();
