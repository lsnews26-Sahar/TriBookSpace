document.addEventListener('DOMContentLoaded', () => {
    let currentLang = 'ar';
    let isSlideMode = false;
    let currentSlide = 0;
    let touchStartX = 0;
    let touchEndX = 0;
    let currentAudio = null;

    const langButtons = document.querySelectorAll('.lang-btn');
    const slideToggleBtn = document.getElementById('slideToggleBtn');
    const pdfBtn = document.getElementById('pdfBtn');
    const cardsContainer = document.querySelector('.cards-container');
    const slideControls = document.getElementById('slideControls');
    const prevSlideBtn = document.getElementById('prevSlideBtn');
    const nextSlideBtn = document.getElementById('nextSlideBtn');
    const slideDotsContainer = document.getElementById('slideDots');

    function adjustSpacer() {
        const header = document.querySelector('.fixed-header');
        const spacer = document.querySelector('.header-spacer');
        if (header && spacer) {
            spacer.style.height = (header.offsetHeight + 15) + 'px';
        }
    }

    function stopAllAudio() {
        if (currentAudio) {
            currentAudio.pause();
            currentAudio.currentTime = 0;
            currentAudio = null;
        }
        if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
        }
        document.querySelectorAll('.audio-btn').forEach(btn => btn.classList.remove('playing'));
    }

    function speakText(text, lang, btnElement) {
        stopAllAudio();
        if (!text) return;
        btnElement.classList.add('playing');

        const langCode = lang === 'ar' ? 'ar-SA' : (lang === 'tr' ? 'tr-TR' : 'en-US');

        // Fallback to native browser speech synthesis
        const useNativeSpeech = () => {
            if ('speechSynthesis' in window) {
                const utterance = new SpeechSynthesisUtterance(text);
                utterance.lang = langCode;
                utterance.rate = 0.95;
                utterance.onend = () => btnElement.classList.remove('playing');
                utterance.onerror = () => btnElement.classList.remove('playing');
                window.speechSynthesis.speak(utterance);
            } else {
                btnElement.classList.remove('playing');
            }
        };

        // Cloud TTS with no-referrer for GitHub Pages compatibility
        try {
            const cleanText = text.replace(/ﷺ/g, 'صلى الله عليه وسلم').substring(0, 200);
            const url = `https://google.com{encodeURIComponent(cleanText)}&tl=${lang}&client=tw-ob`;
            const audio = new Audio();
            audio.referrerPolicy = 'no-referrer';
            audio.src = url;
            currentAudio = audio;

            let fallbackTriggered = false;
            const timer = setTimeout(() => {
                if (audio.paused && !fallbackTriggered) {
                    fallbackTriggered = true;
                    useNativeSpeech();
                }
            }, 2500);

            audio.onended = () => {
                clearTimeout(timer);
                btnElement.classList.remove('playing');
            };
            audio.onerror = () => {
                clearTimeout(timer);
                if (!fallbackTriggered) {
                    fallbackTriggered = true;
                    useNativeSpeech();
                }
            };
            audio.play().catch(() => {
                clearTimeout(timer);
                if (!fallbackTriggered) {
                    fallbackTriggered = true;
                    useNativeSpeech();
                }
            });
        } catch (e) {
            useNativeSpeech();
        }
    }

    function updateUI() {
        stopAllAudio();
        document.documentElement.lang = currentLang;
        document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
        document.body.className = `lang-${currentLang}`;

        langButtons.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.lang === currentLang);
        });

        document.querySelectorAll('[data-i18n]').forEach(el => {
            const key = el.dataset.i18n;
            if (window.i18nData && window.i18nData[currentLang] && window.i18nData[currentLang][key]) {
                el.textContent = window.i18nData[currentLang][key];
            }
        });

        const visibleCards = Array.from(document.querySelectorAll(`.card[data-lang="${currentLang}"]`));
        document.querySelectorAll('.card').forEach(c => c.style.display = 'none');

        if (isSlideMode) {
            if (slideControls) slideControls.style.display = 'flex';
            if (currentSlide >= visibleCards.length) currentSlide = 0;
            if (visibleCards[currentSlide]) {
                visibleCards[currentSlide].style.display = 'block';
            }
            renderDots(visibleCards.length);
        } else {
            if (slideControls) slideControls.style.display = 'none';
            visibleCards.forEach(c => c.style.display = 'block');
        }

        adjustSpacer();
    }

    function renderDots(count) {
        if (!slideDotsContainer) return;
        slideDotsContainer.innerHTML = '';
        for (let i = 0; i < count; i++) {
            const dot = document.createElement('span');
            dot.className = 'dot' + (i === currentSlide ? ' active' : '');
            dot.onclick = () => {
                currentSlide = i;
                updateUI();
            };
            slideDotsContainer.appendChild(dot);
        }
    }

    langButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            currentLang = btn.dataset.lang;
            currentSlide = 0;
            updateUI();
        });
    });

    if (slideToggleBtn) {
        slideToggleBtn.addEventListener('click', () => {
            isSlideMode = !isSlideMode;
            currentSlide = 0;
            slideToggleBtn.classList.toggle('active', isSlideMode);
            updateUI();
        });
    }

    if (pdfBtn) {
        pdfBtn.addEventListener('click', () => {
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
        });
    }

    if (prevSlideBtn) {
        prevSlideBtn.addEventListener('click', () => {
            const count = document.querySelectorAll(`.card[data-lang="${currentLang}"]`).length;
            currentSlide = (currentSlide - 1 + count) % count;
            updateUI();
        });
    }

    if (nextSlideBtn) {
        nextSlideBtn.addEventListener('click', () => {
            const count = document.querySelectorAll(`.card[data-lang="${currentLang}"]`).length;
            currentSlide = (currentSlide + 1) % count;
            updateUI();
        });
    }

    // Touch Swipe Support
    if (cardsContainer) {
        cardsContainer.addEventListener('touchstart', e => {
            touchStartX = e.changedTouches[0].screenX;
        }, { passive: true });

        cardsContainer.addEventListener('touchend', e => {
            if (!isSlideMode) return;
            touchEndX = e.changedTouches[0].screenX;
            const diff = touchStartX - touchEndX;
            const count = document.querySelectorAll(`.card[data-lang="${currentLang}"]`).length;
            if (Math.abs(diff) > 50) {
                if (currentLang === 'ar') {
                    currentSlide = diff < 0 ? (currentSlide + 1) % count : (currentSlide - 1 + count) % count;
                } else {
                    currentSlide = diff > 0 ? (currentSlide + 1) % count : (currentSlide - 1 + count) % count;
                }
                updateUI();
            }
        }, { passive: true });
    }

    // Attach Audio Listeners
    document.querySelectorAll('.card').forEach(card => {
        const playBtn = card.querySelector('.play-btn');
        const stopBtn = card.querySelector('.stop-btn');
        if (playBtn) {
            playBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const lang = card.dataset.lang;
                const title = card.querySelector('h2')?.textContent || '';
                const items = Array.from(card.querySelectorAll('li')).map(li => li.textContent).join('. ');
                speakText(`${title}. ${items}`, lang, playBtn);
            });
        }
        if (stopBtn) {
            stopBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                stopAllAudio();
            });
        }
    });

    window.addEventListener('resize', adjustSpacer);
    updateUI();
});
