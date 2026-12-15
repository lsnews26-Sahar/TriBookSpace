(function () {
    'use strict';

    let currentLang = 'ar';
    let isSlideMode = false;
    let currentSlide = 0;
    let touchStartX = 0;
    let touchStartY = 0;
    let currentAudio = null;
    let audioQueue = [];
    let isPlayingAudio = false;
    let activePlayBtn = null;

    try {
        const savedLang = localStorage.getItem('trideck_lang');
        if (savedLang && ['ar', 'tr', 'en'].includes(savedLang)) {
            currentLang = savedLang;
        }
    } catch (e) {}

    function getHeader() {
        return document.querySelector('header, .fixed-header, .sticky-header, .top-header, .header');
    }

    function adjustSpacer() {
        const header = getHeader();
        const spacer = document.querySelector('.header-spacer, #headerSpacer');
        if (header) {
            header.style.position = 'fixed';
            header.style.top = '0';
            header.style.left = '0';
            header.style.right = '0';
            header.style.zIndex = '9999';
            const h = header.offsetHeight;
            if (spacer) {
                spacer.style.height = (h + 14) + 'px';
            } else {
                document.body.style.paddingTop = (h + 14) + 'px';
            }
        }
    }

    function stopAllAudio() {
        isPlayingAudio = false;
        audioQueue = [];
        if (currentAudio) {
            try {
                currentAudio.pause();
                currentAudio.src = '';
            } catch (e) {}
            currentAudio = null;
        }
        if ('speechSynthesis' in window) {
            try {
                window.speechSynthesis.cancel();
            } catch (e) {}
        }
        document.querySelectorAll('.playing').forEach(el => el.classList.remove('playing'));
        activePlayBtn = null;
    }

    function splitIntoChunks(text, maxLen) {
        const clean = text
            .replace(/ﷺ/g, ' صلى الله عليه وسلم ')
            .replace(/[•●▪■◆▶►]/g, '. ')
            .replace(/\s+/g, ' ')
            .trim();
        if (!clean) return [];

        const sentences = clean.split(/(?<=[.!?؟،؛\n])\s+/);
        const chunks = [];
        let current = '';

        for (const s of sentences) {
            if ((current + ' ' + s).trim().length <= maxLen) {
                current = (current + ' ' + s).trim();
            } else {
                if (current) chunks.push(current);
                if (s.length <= maxLen) {
                    current = s;
                } else {
                    const words = s.split(' ');
                    let part = '';
                    for (const w of words) {
                        if ((part + ' ' + w).trim().length <= maxLen) {
                            part = (part + ' ' + w).trim();
                        } else {
                            if (part) chunks.push(part);
                            part = w;
                        }
                    }
                    current = part;
                }
            }
        }
        if (current) chunks.push(current);
        return chunks;
    }

    function playNextChunk(lang) {
        if (!isPlayingAudio || audioQueue.length === 0) {
            stopAllAudio();
            return;
        }

        const chunk = audioQueue.shift();
        const tl = lang === 'ar' ? 'ar' : (lang === 'tr' ? 'tr' : 'en');
        const ttsUrl = 'https://translate.googleapis.com/translate_tts?client=gtx&ie=UTF-8&tl=' + tl + '&q=' + encodeURIComponent(chunk);

        const audio = new Audio();
        audio.referrerPolicy = 'no-referrer';
        audio.src = ttsUrl;
        currentAudio = audio;

        let fallbackDone = false;
        const fallbackToBrowserTTS = () => {
            if (fallbackDone || !isPlayingAudio) return;
            fallbackDone = true;
            if ('speechSynthesis' in window) {
                const utter = new SpeechSynthesisUtterance(chunk);
                utter.lang = tl === 'ar' ? 'ar-SA' : (tl === 'tr' ? 'tr-TR' : 'en-US');
                const voices = window.speechSynthesis.getVoices();
                const match = voices.find(v => v.lang && v.lang.toLowerCase().startsWith(tl));
                if (match) utter.voice = match;
                utter.rate = 0.95;
                utter.onend = () => playNextChunk(lang);
                utter.onerror = () => playNextChunk(lang);
                window.speechSynthesis.speak(utter);
            } else {
                stopAllAudio();
            }
        };

        const timeout = setTimeout(() => {
            if (audio.paused && !fallbackDone) {
                fallbackToBrowserTTS();
            }
        }, 3000);

        audio.onended = () => {
            clearTimeout(timeout);
            playNextChunk(lang);
        };

        audio.onerror = () => {
            clearTimeout(timeout);
            fallbackToBrowserTTS();
        };

        const playPromise = audio.play();
        if (playPromise !== undefined) {
            playPromise.catch(() => {
                clearTimeout(timeout);
                fallbackToBrowserTTS();
            });
        }
    }

    function speakText(text, lang, btn) {
        stopAllAudio();
        const chunks = splitIntoChunks(text, 160);
        if (chunks.length === 0) return;

        isPlayingAudio = true;
        audioQueue = chunks;
        if (btn) {
            btn.classList.add('playing');
            activePlayBtn = btn;
        }
        playNextChunk(lang || currentLang);
    }

    function detectMode() {
        const wrappers = document.querySelectorAll('.lang-section, .lang-view, .lang-container, [id^="lang-"], [id^="section-"]');
        if (wrappers.length > 0) return 'wrappers';

        const cardsWithLang = document.querySelectorAll('.card[data-lang], .deck-card[data-lang], .slide-card[data-lang], article[data-lang]');
        if (cardsWithLang.length > 0) return 'cards-by-lang';

        return 'inner-lang';
    }

    function getVisibleCards() {
        const mode = detectMode();
        if (mode === 'wrappers') {
            const activeWrapper = document.querySelector(
                `.lang-section[data-lang="${currentLang}"], .lang-view[data-lang="${currentLang}"], .lang-container[data-lang="${currentLang}"], #lang-${currentLang}, #section-${currentLang}`
            );
            if (activeWrapper) {
                return Array.from(activeWrapper.querySelectorAll('.card, .deck-card, .slide-card, article'));
            }
        }
        if (mode === 'cards-by-lang') {
            return Array.from(document.querySelectorAll(
                `.card[data-lang="${currentLang}"], .deck-card[data-lang="${currentLang}"], .slide-card[data-lang="${currentLang}"], article[data-lang="${currentLang}"]`
            ));
        }
        return Array.from(document.querySelectorAll('.card, .deck-card, .slide-card, article'));
    }

    function updateUI() {
        stopAllAudio();
        document.documentElement.lang = currentLang;
        document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
        document.body.classList.remove('lang-ar', 'lang-tr', 'lang-en');
        document.body.classList.add('lang-' + currentLang);

        try {
            localStorage.setItem('trideck_lang', currentLang);
        } catch (e) {}

        // Update language buttons
        document.querySelectorAll('.lang-btn, [data-lang]').forEach(el => {
            if (el.tagName === 'BUTTON' || el.classList.contains('lang-btn')) {
                let bLang = el.getAttribute('data-lang');
                if (!bLang) {
                    const txt = el.textContent.trim();
                    if (txt.includes('العربية')) bLang = 'ar';
                    else if (txt.includes('Türkçe')) bLang = 'tr';
                    else if (txt.includes('English')) bLang = 'en';
                }
                if (bLang) {
                    el.classList.toggle('active', bLang === currentLang);
                }
            }
        });

        // Update inline i18n data attributes
        document.querySelectorAll('[data-ar], [data-tr], [data-en]').forEach(el => {
            const val = el.getAttribute('data-' + currentLang);
            if (val !== null) el.textContent = val;
        });

        if (window.i18nData && window.i18nData[currentLang]) {
            document.querySelectorAll('[data-i18n]').forEach(el => {
                const key = el.getAttribute('data-i18n');
                if (window.i18nData[currentLang][key]) {
                    el.textContent = window.i18nData[currentLang][key];
                }
            });
        }

        const mode = detectMode();
        if (mode === 'wrappers') {
            document.querySelectorAll('.lang-section, .lang-view, .lang-container, [id^="lang-"], [id^="section-"]').forEach(w => {
                const wLang = w.getAttribute('data-lang') || w.id.replace('lang-', '').replace('section-', '');
                const show = wLang === currentLang;
                w.style.display = show ? 'block' : 'none';
                w.classList.toggle('active', show);
            });
        } else if (mode === 'cards-by-lang') {
            document.querySelectorAll('.card, .deck-card, .slide-card, article').forEach(c => {
                const cLang = c.getAttribute('data-lang');
                if (cLang) {
                    const show = cLang === currentLang;
                    c.style.display = show ? 'block' : 'none';
                    c.classList.toggle('active', show);
                } else {
                    c.style.display = 'block';
                    c.classList.add('active');
                }
            });
        } else {
            document.querySelectorAll('.card, .deck-card, .slide-card, article').forEach(c => {
                c.style.display = 'block';
                c.classList.add('active');
            });
            document.querySelectorAll('.lang-block, .lang-content, .t-ar, .t-tr, .t-en, [data-lang]').forEach(el => {
                if (el.tagName === 'BUTTON' || el.classList.contains('lang-btn')) return;
                let elLang = el.getAttribute('data-lang');
                if (!elLang) {
                    if (el.classList.contains('t-ar') || el.classList.contains('lang-ar')) elLang = 'ar';
                    else if (el.classList.contains('t-tr') || el.classList.contains('lang-tr')) elLang = 'tr';
                    else if (el.classList.contains('t-en') || el.classList.contains('lang-en')) elLang = 'en';
                }
                if (elLang) {
                    const show = elLang === currentLang;
                    el.style.display = show ? '' : 'none';
                    el.classList.toggle('active', show);
                }
            });
        }

        // Slide mode handling
        const cards = getVisibleCards();
        const slideControls = document.querySelector('#slideControls, .slide-controls, .slide-nav');
        if (isSlideMode && cards.length > 0) {
            if (slideControls) slideControls.style.display = 'flex';
            if (currentSlide >= cards.length) currentSlide = 0;
            if (currentSlide < 0) currentSlide = cards.length - 1;
            cards.forEach((c, idx) => {
                const isCurrent = idx === currentSlide;
                c.style.display = isCurrent ? 'block' : 'none';
                c.classList.toggle('active', isCurrent);
            });
            renderDots(cards.length);
        } else {
            if (slideControls) slideControls.style.display = 'none';
            cards.forEach(c => {
                c.style.display = 'block';
                c.classList.add('active');
            });
        }

        adjustSpacer();
    }

    function renderDots(count) {
        const container = document.querySelector('#slideDots, .slide-dots');
        if (!container) return;
        container.innerHTML = '';
        for (let i = 0; i < count; i++) {
            const dot = document.createElement('span');
            dot.className = 'dot' + (i === currentSlide ? ' active' : '');
            dot.style.cssText = 'display:inline-block;width:11px;height:11px;border-radius:50%;margin:0 5px;cursor:pointer;background:' + (i === currentSlide ? 'var(--accent, #1D4ED8)' : '#CBD5E1');
            dot.addEventListener('click', () => {
                currentSlide = i;
                updateUI();
            });
            container.appendChild(dot);
        }
    }

    // Global functions for compatibility with all templates
    window.setLang = function (lang) {
        if (!lang) return;
        currentLang = lang;
        currentSlide = 0;
        updateUI();
    };
    window.switchLang = window.setLang;
    window.changeLang = window.setLang;

    window.toggleSlideMode = function () {
        isSlideMode = !isSlideMode;
        currentSlide = 0;
        document.querySelectorAll('#slideToggleBtn, .slide-toggle-btn, .slide-mode-btn').forEach(b => {
            b.classList.toggle('active', isSlideMode);
        });
        updateUI();
    };
    window.toggleMode = window.toggleSlideMode;

    window.changeSlide = function (delta) {
        const cards = getVisibleCards();
        if (!cards.length) return;
        currentSlide = (currentSlide + delta + cards.length) % cards.length;
        updateUI();
    };
    window.nextSlide = function () { window.changeSlide(1); };
    window.prevSlide = function () { window.changeSlide(-1); };
    window.goToSlide = function (idx) { currentSlide = idx; updateUI(); };

    window.playCardAudio = function (btnOrEl, lang) {
        const btn = btnOrEl && btnOrEl.nodeType === 1 ? btnOrEl : null;
        const container = btn ? (btn.closest('.card, .deck-card, .slide-card, article') || document.body) : document.body;
        const clone = container.cloneNode(true);
        clone.querySelectorAll('button, svg, .audio-controls, .audio-bar, script, style').forEach(el => el.remove());

        const hiddenLangs = ['ar', 'tr', 'en'].filter(l => l !== (lang || currentLang));
        hiddenLangs.forEach(hl => {
            clone.querySelectorAll(`[data-lang="${hl}"], .t-${hl}, .lang-${hl}`).forEach(el => el.remove());
        });

        speakText(clone.textContent, lang || currentLang, btn);
    };
    window.playAudio = window.playCardAudio;
    window.speakCard = window.playCardAudio;

    window.stopAudio = stopAllAudio;
    window.stopAllAudio = stopAllAudio;

    window.exportPDF = function () {
        const wasSlide = isSlideMode;
        if (wasSlide) {
            isSlideMode = false;
            updateUI();
        }
        window.print();
        if (wasSlide) {
            isSlideMode = true;
            updateUI();
        }
    };
    window.printDeck = window.exportPDF;

    function bindEvents() {
        // Language buttons
        document.querySelectorAll('.lang-btn, button[data-lang]').forEach(btn => {
            if (!btn.dataset.bound) {
                btn.dataset.bound = '1';
                btn.addEventListener('click', function (e) {
                    e.preventDefault();
                    let l = this.getAttribute('data-lang');
                    if (!l) {
                        const t = this.textContent.trim();
                        if (t.includes('العربية')) l = 'ar';
                        else if (t.includes('Türkçe')) l = 'tr';
                        else if (t.includes('English')) l = 'en';
                    }
                    if (l) window.setLang(l);
                });
            }
        });

        // Slide toggle button
        document.querySelectorAll('#slideToggleBtn, .slide-toggle-btn, .slide-mode-btn').forEach(btn => {
            if (!btn.dataset.bound && !btn.getAttribute('onclick')) {
                btn.dataset.bound = '1';
                btn.addEventListener('click', function (e) {
                    e.preventDefault();
                    window.toggleSlideMode();
                });
            }
        });

        // PDF button
        document.querySelectorAll('#pdfBtn, .pdf-btn, .print-btn').forEach(btn => {
            if (!btn.dataset.bound && !btn.getAttribute('onclick')) {
                btn.dataset.bound = '1';
                btn.addEventListener('click', function (e) {
                    e.preventDefault();
                    window.exportPDF();
                });
            }
        });

        // Prev / Next slide buttons
        document.querySelectorAll('#prevSlideBtn, .prev-slide-btn').forEach(btn => {
            if (!btn.dataset.bound && !btn.getAttribute('onclick')) {
                btn.dataset.bound = '1';
                btn.addEventListener('click', () => window.changeSlide(-1));
            }
        });
        document.querySelectorAll('#nextSlideBtn, .next-slide-btn').forEach(btn => {
            if (!btn.dataset.bound && !btn.getAttribute('onclick')) {
                btn.dataset.bound = '1';
                btn.addEventListener('click', () => window.changeSlide(1));
            }
        });

        // Audio buttons
        document.querySelectorAll('.play-btn, .audio-play, .listen-btn').forEach(btn => {
            if (!btn.dataset.bound && !btn.getAttribute('onclick')) {
                btn.dataset.bound = '1';
                btn.addEventListener('click', function (e) {
                    e.stopPropagation();
                    window.playCardAudio(this, this.getAttribute('data-lang') || currentLang);
                });
            }
        });

        document.querySelectorAll('.stop-btn, .audio-stop').forEach(btn => {
            if (!btn.dataset.bound && !btn.getAttribute('onclick')) {
                btn.dataset.bound = '1';
                btn.addEventListener('click', function (e) {
                    e.stopPropagation();
                    stopAllAudio();
                });
            }
        });

        // Touch swipe support for Slide Mode
        document.addEventListener('touchstart', function (e) {
            if (e.changedTouches && e.changedTouches.length > 0) {
                touchStartX = e.changedTouches[0].screenX;
                touchStartY = e.changedTouches[0].screenY;
            }
        }, { passive: true });

        document.addEventListener('touchend', function (e) {
            if (!isSlideMode || !e.changedTouches || e.changedTouches.length === 0) return;
            const diffX = touchStartX - e.changedTouches[0].screenX;
            const diffY = touchStartY - e.changedTouches[0].screenY;
            if (Math.abs(diffX) > 45 && Math.abs(diffX) > Math.abs(diffY)) {
                if (currentLang === 'ar') {
                    window.changeSlide(diffX < 0 ? 1 : -1);
                } else {
                    window.changeSlide(diffX > 0 ? 1 : -1);
                }
            }
        }, { passive: true });

        if ('speechSynthesis' in window) {
            window.speechSynthesis.getVoices();
            window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
        }

        window.addEventListener('resize', adjustSpacer);
        updateUI();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bindEvents);
    } else {
        bindEvents();
    }
})();
