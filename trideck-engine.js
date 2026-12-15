(function () {
    let currentLang = 'ar';
    let isSlideMode = false;
    let currentSlide = 0;
    let touchStartX = 0;
    let currentAudio = null;

    function getHeader() {
        return document.querySelector('header, .sticky-header, .fixed-header, .top-bar');
    }

    function adjustSpacer() {
        const header = getHeader();
        const spacer = document.querySelector('.header-spacer');
        if (header) {
            header.style.position = 'fixed';
            header.style.top = '0';
            header.style.left = '0';
            header.style.right = '0';
            header.style.zIndex = '9999';
            if (spacer) {
                spacer.style.height = (header.offsetHeight + 12) + 'px';
            } else {
                document.body.style.paddingTop = (header.offsetHeight + 12) + 'px';
            }
        }
    }

    function stopAllAudio() {
        if (currentAudio) {
            try { currentAudio.pause(); currentAudio.currentTime = 0; } catch (e) {}
            currentAudio = null;
        }
        if ('speechSynthesis' in window) {
            try { window.speechSynthesis.cancel(); } catch (e) {}
        }
        document.querySelectorAll('.audio-btn, .play-btn, button').forEach(b => b.classList.remove('playing'));
    }

    function speakText(text, lang, btn) {
        stopAllAudio();
        if (!text || !text.trim()) return;
        const targetLang = lang || currentLang || 'ar';
        if (btn) btn.classList.add('playing');

        const langCode = targetLang === 'ar' ? 'ar-SA' : (targetLang === 'tr' ? 'tr-TR' : 'en-US');

        const playNative = () => {
            if ('speechSynthesis' in window) {
                const u = new SpeechSynthesisUtterance(text.replace(/ﷺ/g, 'صلى الله عليه وسلم'));
                u.lang = langCode;
                u.rate = 0.95;
                u.onend = () => { if (btn) btn.classList.remove('playing'); };
                u.onerror = () => { if (btn) btn.classList.remove('playing'); };
                window.speechSynthesis.speak(u);
            } else if (btn) {
                btn.classList.remove('playing');
            }
        };

        try {
            const cleanText = text.replace(/ﷺ/g, 'صلى الله عليه وسلم').replace(/\s+/g, ' ').trim().slice(0, 190);
            const url = 'https://translate.google.com/translate_tts?ie=UTF-8&q=' + encodeURIComponent(cleanText) + '&tl=' + targetLang + '&client=tw-ob';
            const audio = new Audio();
            audio.referrerPolicy = 'no-referrer';
            audio.src = url;
            currentAudio = audio;

            let switched = false;
            const timer = setTimeout(() => {
                if (audio.paused && !switched) { switched = true; playNative(); }
            }, 2500);

            audio.onended = () => { clearTimeout(timer); if (btn) btn.classList.remove('playing'); };
            audio.onerror = () => { clearTimeout(timer); if (!switched) { switched = true; playNative(); } };
            audio.play().catch(() => { clearTimeout(timer); if (!switched) { switched = true; playNative(); } });
        } catch (e) {
            playNative();
        }
    }

    function getActiveCards() {
        const langSection = document.querySelector(`.lang-section[data-lang="${currentLang}"], .lang-${currentLang}-section, #section-${currentLang}`);
        if (langSection) {
            return Array.from(langSection.querySelectorAll('.card, .slide-card, article'));
        }
        const directCards = Array.from(document.querySelectorAll(`.card[data-lang="${currentLang}"], .slide-card[data-lang="${currentLang}"]`));
        if (directCards.length > 0) return directCards;
        return Array.from(document.querySelectorAll('.card, .slide-card, article'));
    }

    function updateUI() {
        stopAllAudio();
        document.documentElement.lang = currentLang;
        document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
        document.body.classList.remove('lang-ar', 'lang-tr', 'lang-en');
        document.body.classList.add('lang-' + currentLang);

        document.querySelectorAll('.lang-btn, [data-lang]').forEach(btn => {
            if (btn.tagName === 'BUTTON' || btn.classList.contains('lang-btn')) {
                const btnLang = btn.dataset.lang || (btn.textContent.includes('العربية') ? 'ar' : btn.textContent.includes('Türkçe') ? 'tr' : 'en');
                btn.classList.toggle('active', btnLang === currentLang);
            }
        });

        const sections = document.querySelectorAll('.lang-section, [id^="section-"]');
        if (sections.length > 0) {
            sections.forEach(sec => {
                const sLang = sec.dataset.lang || sec.id.replace('section-', '');
                sec.style.display = (sLang === currentLang) ? 'block' : 'none';
            });
        } else {
            const allCards = document.querySelectorAll('.card, .slide-card');
            allCards.forEach(c => {
                if (c.dataset.lang) {
                    c.style.display = (c.dataset.lang === currentLang) ? 'block' : 'none';
                } else {
                    c.style.display = 'block';
                }
            });
        }

        document.querySelectorAll('[data-ar], [data-tr], [data-en]').forEach(el => {
            const val = el.getAttribute('data-' + currentLang);
            if (val) el.textContent = val;
        });

        const cards = getActiveCards();
        const slideNav = document.querySelector('.slide-nav, .slide-controls, #slideControls');
        if (isSlideMode && cards.length > 0) {
            if (slideNav) slideNav.style.display = 'flex';
            if (currentSlide >= cards.length) currentSlide = 0;
            cards.forEach((c, idx) => {
                c.style.display = (idx === currentSlide) ? 'block' : 'none';
            });
            renderDots(cards.length);
        } else {
            if (slideNav) slideNav.style.display = 'none';
            cards.forEach(c => { c.style.display = 'block'; });
        }

        adjustSpacer();
    }

    function renderDots(count) {
        const dotsBox = document.querySelector('.slide-dots, #slideDots');
        if (!dotsBox) return;
        dotsBox.innerHTML = '';
        for (let i = 0; i < count; i++) {
            const d = document.createElement('span');
            d.className = 'dot' + (i === currentSlide ? ' active' : '');
            d.style.cssText = 'display:inline-block;width:10px;height:10px;border-radius:50%;margin:0 4px;cursor:pointer;background:' + (i === currentSlide ? 'var(--accent, #1D4ED8)' : '#CBD5E1');
            d.onclick = () => { currentSlide = i; updateUI(); };
            dotsBox.appendChild(d);
        }
    }

    window.setLang = function (lang) {
        currentLang = lang;
        currentSlide = 0;
        updateUI();
    };

    window.toggleSlideMode = function () {
        isSlideMode = !isSlideMode;
        currentSlide = 0;
        const btn = document.querySelector('#slideToggleBtn, .slide-mode-btn');
        if (btn) btn.classList.toggle('active', isSlideMode);
        updateUI();
    };

    window.changeSlide = function (dir) {
        const cards = getActiveCards();
        if (!cards.length) return;
        currentSlide = (currentSlide + dir + cards.length) % cards.length;
        updateUI();
    };

    window.playCardAudio = function (btn, lang) {
        const card = btn.closest('.card, .slide-card, article') || document.body;
        const clone = card.cloneNode(true);
        clone.querySelectorAll('button, svg, .audio-controls').forEach(el => el.remove());
        speakText(clone.textContent, lang || currentLang, btn);
    };

    window.stopAudio = stopAllAudio;

    window.exportPDF = function () {
        const wasSlide = isSlideMode;
        if (wasSlide) { isSlideMode = false; updateUI(); }
        window.print();
        if (wasSlide) { isSlideMode = true; updateUI(); }
    };

    function init() {
        document.querySelectorAll('.lang-btn').forEach(btn => {
            if (!btn.getAttribute('onclick')) {
                btn.addEventListener('click', () => {
                    const l = btn.dataset.lang || (btn.textContent.includes('العربية') ? 'ar' : btn.textContent.includes('Türkçe') ? 'tr' : 'en');
                    window.setLang(l);
                });
            }
        });

        const slideBtn = document.querySelector('#slideToggleBtn, .slide-mode-btn');
        if (slideBtn && !slideBtn.getAttribute('onclick')) {
            slideBtn.addEventListener('click', window.toggleSlideMode);
        }

        const pdfBtn = document.querySelector('#pdfBtn, .pdf-btn');
        if (pdfBtn && !pdfBtn.getAttribute('onclick')) {
            pdfBtn.addEventListener('click', window.exportPDF);
        }

        document.querySelectorAll('.play-btn, .audio-play').forEach(btn => {
            if (!btn.getAttribute('onclick')) {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    window.playCardAudio(btn, btn.dataset.lang || currentLang);
                });
            }
        });

        document.querySelectorAll('.stop-btn, .audio-stop').forEach(btn => {
            if (!btn.getAttribute('onclick')) {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    stopAllAudio();
                });
            }
        });

        document.addEventListener('touchstart', e => {
            touchStartX = e.changedTouches[0].screenX;
        }, { passive: true });

        document.addEventListener('touchend', e => {
            if (!isSlideMode) return;
            const diff = touchStartX - e.changedTouches.screenX;
            if (Math.abs(diff) > 50) {
                if (currentLang === 'ar') {
                    window.changeSlide(diff < 0 ? 1 : -1);
                } else {
                    window.changeSlide(diff > 0 ? 1 : -1);
                }
            }
        }, { passive: true });

        window.addEventListener('resize', adjustSpacer);
        updateUI();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
