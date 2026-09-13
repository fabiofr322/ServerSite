/* Universe shell: keep existing feature/data handlers while replacing the navigation model. */
(() => {
    'use strict';
    const destinations = [
        ['home', 'Início', 'A entrada do seu próximo capítulo', 'house'],
        ['como-entrar', 'Como entrar', 'Java, Bedrock e dados de conexão', 'cube'],
        ['rankings-jogadores', 'Rankings de Jogadores', 'Categorias e destaques da temporada', 'trophy'],
        ['rankings-clans', 'Rankings de Clans', 'Os clans que fazem história', 'shield-halved'],
        ['perfil-jogador', 'Perfil do Jogador', 'Seu personagem, estatísticas e atividades', 'user'],
        ['galeria', 'Galeria de Construções', 'Explore o legado de cada temporada', 'images'],
        ['loja', 'Loja FR32SURVIVAL', 'VIPs, benefícios e kits', 'gem'],
        ['eventos', 'Notícias & Eventos', 'Tudo o que acontece no nosso mundo', 'calendar-days'],
        ['comunidade', 'Nossa comunidade', 'Equipe, Discord e suporte', 'users'],
        ['mural', 'Mural dos Veteranos', 'Quem construiu a nossa história', 'medal'],
        ['regras', 'Regras do Servidor', 'Um survival justo para todos', 'scroll'],
        ['estatisticas', 'Destaques da Temporada', 'Rankings e Top Clans', 'ranking-star'],
        ['home-galeria', 'Momentos da Comunidade', 'Construções e lembranças', 'camera']
    ];
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const reduced = () => motionQuery.matches || document.body.classList.contains('effects-reduced');

    // Called by the existing script's DOMContentLoaded initialization.
    window.setupNavigation = function setupUniverseNavigation() {
        const sections = Array.from(document.querySelectorAll('.container > section[id]'));
        const menuButton = document.getElementById('mobileMenuBtn');
        const mobileMenu = document.getElementById('mobileDropdown');
        let focusDestination = false;
        document.body.classList.add('experience-ready');

        function closeMenus() {
            mobileMenu?.classList.remove('show');
            menuButton?.setAttribute('aria-expanded', 'false');
            menuButton?.setAttribute('aria-label', 'Abrir menu');
            const icon = menuButton?.querySelector('i');
            if (icon) icon.className = 'fa-solid fa-bars';
            document.querySelectorAll('.nav-dropdown').forEach(dropdown => {
                dropdown.classList.remove('is-open');
                dropdown.querySelector('button')?.setAttribute('aria-expanded', 'false');
            });
        }

        function showSiteTab(target, updateHash = true) {
            const requested = String(target || 'home').replace(/^#/, '');
            const section = sections.find(item => item.id === requested.split('?')[0]) || sections[0];
            const route = section.id === requested.split('?')[0] ? requested : section.id;
            if (updateHash) {
                focusDestination = true;
                const oldURL = location.href;
                if (location.hash !== `#${route}`) history.pushState(null, '', `#${route}`);
                // Existing ranking, player and form handlers listen to hashchange.
                window.dispatchEvent(new HashChangeEvent('hashchange', { oldURL, newURL: location.href }));
                return;
            }
            sections.forEach(item => {
                const active = item === section;
                item.classList.toggle('site-tab-active', active);
                item.setAttribute('aria-hidden', String(!active));
            });
            document.body.dataset.destination = section.id;
            document.querySelectorAll('.nav-link, [data-route], .explorer-destination').forEach(link => {
                const match = link.getAttribute('href')?.split('?')[0] === `#${section.id}`;
                link.classList.toggle('active', match);
                if (match) link.setAttribute('aria-current', 'page');
                else link.removeAttribute('aria-current');
            });
            const rankingToggle = document.querySelector('.nav-dropdown-toggle');
            rankingToggle?.classList.toggle('active', section.id.startsWith('rankings-'));
            const name = destinations.find(item => item[0] === section.id)?.[1] || section.querySelector('h2')?.textContent || 'FR32SURVIVAL';
            const label = document.getElementById('destinationName');
            if (label) label.textContent = name;
            document.title = section.id === 'home' ? 'FR32SURVIVAL - Melhor Servidor Survival 1.21+' : `${name} — FR32SURVIVAL`;
            closeMenus();
            window.scrollTo({ top: 0, behavior: 'instant' });
            document.dispatchEvent(new CustomEvent('site:navigate', { detail: { id: section.id } }));
            if (focusDestination) {
                const heading = section.querySelector('h1, h2') || section;
                heading.setAttribute('tabindex', '-1');
                heading.focus({ preventScroll: true });
                focusDestination = false;
            }
        }
        window.showSiteTab = showSiteTab;
        menuButton?.addEventListener('click', event => {
            event.stopPropagation();
            const open = mobileMenu.classList.toggle('show');
            menuButton.setAttribute('aria-expanded', String(open));
            menuButton.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
            menuButton.querySelector('i').className = open ? 'fa-solid fa-xmark' : 'fa-solid fa-bars';
        });
        document.querySelectorAll('.nav-dropdown-toggle').forEach(toggle => {
            toggle.addEventListener('click', event => {
                event.stopPropagation();
                const open = toggle.closest('.nav-dropdown').classList.toggle('is-open');
                toggle.setAttribute('aria-expanded', String(open));
            });
        });
        document.addEventListener('click', event => {
            const anchor = event.target.closest('a[href^="#"]');
            if (anchor && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
                const hash = anchor.getAttribute('href').slice(1);
                if (sections.some(section => section.id === hash.split('?')[0])) {
                    event.preventDefault();
                    const dialog = anchor.closest('dialog');
                    if (dialog) dialog.close();
                    showSiteTab(hash);
                }
            }
            if (!event.target.closest('.mobile-dropdown, .mobile-menu-btn, .nav-dropdown')) closeMenus();
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape') {
                const mobileWasOpen = mobileMenu?.classList.contains('show');
                closeMenus();
                if (mobileWasOpen) menuButton?.focus();
            }
        });
        window.addEventListener('hashchange', () => showSiteTab(location.hash.slice(1), false));
        showSiteTab(location.hash.slice(1), false);
    };

    // Ambient CSS particles avoid the previous permanent full-screen canvas render loop.
    window.setupParticles = function setupAmbientParticles() {};

    function initializeExperience() {
        const explorer = document.getElementById('explorerDialog');
        const join = document.getElementById('joinDialog');
        const toast = document.getElementById('toast');
        const explorerNav = document.getElementById('explorerDestinations');
        explorerNav.innerHTML = destinations.map(([id, title, description, icon]) => `<a class="explorer-destination" href="#${id}" target="_self" data-search="${title} ${description}"><i class="fa-solid fa-${icon}" aria-hidden="true"></i><span><strong>${title}</strong><small>${description}</small></span><span aria-hidden="true">↗</span></a>`).join('');

        const closeTimers = new WeakMap();
        function openDialog(dialog) {
            clearTimeout(closeTimers.get(dialog));
            dialog.classList.remove('is-closing');
            if (!dialog.open) dialog.showModal();
            if (toast) dialog.appendChild(toast);
            document.body.style.overflow = 'hidden';
            if (dialog === explorer) {
                const input = document.getElementById('explorerSearch');
                input.value = '';
                input.dispatchEvent(new Event('input'));
                input.focus();
                explorerNav.querySelectorAll('a').forEach(link => link.classList.toggle('active', link.hash === location.hash.split('?')[0]));
            }
        }
        function closeDialog(dialog) {
            if (!dialog.open || dialog.classList.contains('is-closing')) return;
            dialog.classList.add('is-closing');
            closeTimers.set(dialog, setTimeout(() => dialog.close(), reduced() ? 0 : 175));
        }
        document.querySelectorAll('[data-open-explorer]').forEach(button => button.addEventListener('click', () => openDialog(explorer)));
        document.querySelectorAll('[data-open-join]').forEach(button => button.addEventListener('click', () => openDialog(join)));
        document.querySelectorAll('.world-dialog').forEach(dialog => {
            dialog.querySelector('[data-close-dialog]')?.addEventListener('click', () => closeDialog(dialog));
            dialog.addEventListener('cancel', event => { event.preventDefault(); closeDialog(dialog); });
            dialog.addEventListener('click', event => {
                const rect = dialog.getBoundingClientRect();
                if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) closeDialog(dialog);
            });
            dialog.addEventListener('close', () => {
                clearTimeout(closeTimers.get(dialog));
                dialog.classList.remove('is-closing');
                document.body.style.overflow = document.querySelector('.modal.show, .vip-package-modal.show, .vip-cart-modal.show') ? 'hidden' : '';
                if (toast && dialog.contains(toast)) document.body.appendChild(toast);
            });
        });
        document.getElementById('explorerSearch').addEventListener('input', event => {
            const normalize = text => text.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
            const query = normalize(event.target.value.trim());
            let matches = 0;
            explorerNav.querySelectorAll('a').forEach(link => {
                const visible = normalize(link.dataset.search).includes(query);
                link.hidden = !visible;
                if (visible) matches++;
            });
            document.getElementById('explorerEmpty').hidden = matches > 0;
        });
        document.addEventListener('keydown', event => {
            const editing = event.target.closest('input,textarea,select,[contenteditable="true"]');
            if (event.key === '/' && !editing && !event.ctrlKey && !event.metaKey && !document.querySelector('dialog[open],.modal.show,.vip-package-modal.show,.vip-cart-modal.show')) {
                event.preventDefault(); openDialog(explorer);
            }
        });
        const editionButtons = Array.from(document.querySelectorAll('[data-edition]'));
        function selectEdition(button) {
            const bedrock = button.dataset.edition === 'bedrock';
            editionButtons.forEach(tab => {
                tab.setAttribute('aria-selected', String(tab === button));
                tab.tabIndex = tab === button ? 0 : -1;
            });
            document.getElementById('editionPanel').setAttribute('aria-labelledby', button.id);
            document.getElementById('bedrockPort').hidden = !bedrock;
            document.getElementById('editionNote').textContent = bedrock ? 'Minecraft Bedrock · última versão · Celular, Tablet e Consoles' : 'Minecraft Java · versão 1.21.1+';
            document.getElementById('editionInstruction').textContent = bedrock ? 'Abra Servidores → Adicionar Servidor e preencha o endereço e a porta.' : 'Abra Multiplayer → Adicionar Servidor e cole o endereço.';
            if (!reduced()) document.getElementById('editionPanel').animate([{ opacity: .35, transform: 'translateY(5px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 220, easing: 'ease-out' });
        }
        editionButtons.forEach((button, index) => {
            button.addEventListener('click', () => selectEdition(button));
            button.addEventListener('keydown', event => {
                if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
                event.preventDefault();
                const target = event.key === 'Home' ? editionButtons[0] : event.key === 'End' ? editionButtons[1] : editionButtons[1-index];
                target.focus(); selectEdition(target);
            });
        });

        const effectsButton = document.getElementById('ambientToggle');
        let userReduced = false;
        try { userReduced = localStorage.getItem('fr32_reduced_effects') === 'true'; } catch (_) {}
        function syncEffects() {
            const off = userReduced || motionQuery.matches;
            document.body.classList.toggle('effects-reduced', off);
            effectsButton.setAttribute('aria-pressed', String(off));
            effectsButton.disabled = motionQuery.matches;
            effectsButton.querySelector('span').textContent = off ? 'Efeitos reduzidos' : 'Efeitos ativados';
            effectsButton.title = motionQuery.matches ? 'Movimento reduzido pela preferência do seu sistema' : off ? 'Ativar efeitos de movimento' : 'Reduzir efeitos de movimento';
        }
        effectsButton.addEventListener('click', () => {
            userReduced = !userReduced;
            try { localStorage.setItem('fr32_reduced_effects', String(userReduced)); } catch (_) {}
            syncEffects();
        });
        motionQuery.addEventListener('change', syncEffects);
        syncEffects();
        document.addEventListener('visibilitychange', () => document.body.classList.toggle('tab-inactive', document.hidden));
        const hero = document.getElementById('worldHero');
        let pointerFrame = 0;
        hero.addEventListener('pointermove', event => {
            if (reduced() || event.pointerType !== 'mouse' || innerWidth < 1000 || pointerFrame) return;
            pointerFrame = requestAnimationFrame(() => {
                const rect = hero.getBoundingClientRect();
                const x = (event.clientX - rect.left) / rect.width - .5;
                const y = (event.clientY - rect.top) / rect.height - .5;
                hero.style.setProperty('--art-x', `${x * 12}px`);
                hero.style.setProperty('--art-y', `${y * 10}px`);
                hero.style.setProperty('--land-x', `${x * -7}px`);
                hero.style.setProperty('--land-y', `${y * -5}px`);
                pointerFrame = 0;
            });
        });
        hero.addEventListener('pointerleave', () => {
            cancelAnimationFrame(pointerFrame); pointerFrame = 0;
            ['--art-x','--art-y','--land-x','--land-y'].forEach(property => hero.style.removeProperty(property));
        });
        document.querySelectorAll('.home-hub-card').forEach(card => {
            card.addEventListener('pointermove', event => {
                if (reduced() || event.pointerType !== 'mouse') return;
                const rect = card.getBoundingClientRect();
                card.style.setProperty('--tilt-x', `${((event.clientX - rect.left) / rect.width - .5) * 4}deg`);
                card.style.setProperty('--tilt-y', `${-((event.clientY - rect.top) / rect.height - .5) * 4}deg`);
            });
            card.addEventListener('pointerleave', () => { card.style.removeProperty('--tilt-x'); card.style.removeProperty('--tilt-y'); });
        });
        const mascot = document.getElementById('mascotTrigger');
        let mascotTimer;
        mascot.addEventListener('click', () => {
            clearTimeout(mascotTimer);
            mascot.classList.remove('is-celebrating');
            requestAnimationFrame(() => mascot.classList.add('is-celebrating'));
            mascotTimer = setTimeout(() => mascot.classList.remove('is-celebrating'), 750);
            window.showToast?.('Um axolote, uma ametista e um mundo de histórias. Bem-vindo ao FR32!');
        });

        // Progressive enhancement: content stays visible if observers are unavailable.
        if ('IntersectionObserver' in window) {
            const observer = new IntersectionObserver(entries => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        if (!reduced()) entry.target.classList.add('is-revealing');
                        observer.unobserve(entry.target);
                    }
                });
            }, { threshold: .12 });
            document.querySelectorAll('.home-hub-card,.home-community-invite,.rule-card,.join-step,.news-panel,.events-panel').forEach((card, index) => {
                card.classList.add('reveal-item');
                card.style.setProperty('--reveal-delay', `${(index % 4) * 55}ms`);
                observer.observe(card);
            });
        }
        document.querySelectorAll('img').forEach(img => {
            if (!img.closest('.world-hero,.nav-logo')) { img.loading = 'lazy'; img.decoding = 'async'; }
        });
        document.querySelectorAll('.season-tab,.period-btn').forEach(button => {
            button.addEventListener('click', () => {
                const container = button.closest('.season-tabs,.period-tabs');
                container?.querySelectorAll('button').forEach(tab => tab.setAttribute('aria-pressed', String(tab === button)));
            });
        });
        setupLegacyDialogAccessibility();
        setupVipInventoryNavigation();
        const cartCount = document.getElementById('vipCartCount');
        if (cartCount) {
            const syncCartVisibility = () => document.body.classList.toggle('has-vip-items', Number(cartCount.textContent) > 0);
            new MutationObserver(syncCartVisibility).observe(cartCount, { childList: true, characterData: true, subtree: true });
            syncCartVisibility();
        }
    }

    function setupVipInventoryNavigation() {
        const grid = document.getElementById('vipProductsGrid');
        if (!grid) return;
        const controls = document.createElement('div');
        controls.className = 'vip-inventory-controls';
        controls.innerHTML = '<span aria-live="polite"></span><div><button type="button" aria-label="Plano VIP anterior"><i class="fa-solid fa-arrow-left"></i></button><button type="button" aria-label="Próximo plano VIP"><i class="fa-solid fa-arrow-right"></i></button></div>';
        grid.before(controls);
        grid.setAttribute('aria-label', 'Planos VIP. Deslize para explorar.');
        const [previous, next] = controls.querySelectorAll('button');
        let frame = 0;
        const update = () => {
            const cards = Array.from(grid.children);
            if (!cards.length) return;
            const step = cards[0].getBoundingClientRect().width + 13;
            const index = Math.max(0, Math.min(cards.length - 1, Math.round(grid.scrollLeft / step)));
            controls.querySelector('span').textContent = `${index + 1} / ${cards.length} · Explore os planos`;
            previous.disabled = grid.scrollLeft < 4;
            next.disabled = grid.scrollLeft >= grid.scrollWidth - grid.clientWidth - 4;
        };
        const move = direction => {
            const step = (grid.firstElementChild?.getBoundingClientRect().width || 280) + 13;
            grid.scrollBy({ left: direction * step, behavior: reduced() ? 'instant' : 'smooth' });
        };
        previous.addEventListener('click', () => move(-1));
        next.addEventListener('click', () => move(1));
        grid.addEventListener('scroll', () => {
            if (frame) return;
            frame = requestAnimationFrame(() => { update(); frame = 0; });
        }, { passive: true });
        new MutationObserver(update).observe(grid, { childList: true });
        new ResizeObserver(update).observe(grid);
        document.addEventListener('site:navigate', update);
        update();
    }

    function setupLegacyDialogAccessibility() {
        const layers = Array.from(document.querySelectorAll('.modal,.vip-package-modal,.vip-cart-modal'));
        let activeLayer = null;
        const focusOrigins = new WeakMap();
        function focusables(layer) {
            return Array.from(layer.querySelectorAll('a[href],button,input,textarea,select,[tabindex="0"]')).filter(el => !el.disabled && el.getClientRects().length && !el.closest('[hidden],.hidden'));
        }
        const observer = new MutationObserver(() => {
            const visible = layers.filter(layer => layer.classList.contains('show'));
            const next = visible[visible.length - 1] || null;
            if (next === activeLayer) return;
            const previous = activeLayer;
            activeLayer = next;
            if (next) {
                if (!focusOrigins.has(next)) focusOrigins.set(next, document.activeElement);
                next.setAttribute('aria-hidden','false');
                const dialog = next.querySelector('[role="dialog"]') || next;
                dialog.setAttribute('role','dialog'); dialog.setAttribute('aria-modal','true');
                if (!dialog.hasAttribute('aria-label') && !dialog.hasAttribute('aria-labelledby')) dialog.setAttribute('aria-label', next.id === 'albumModal' ? 'Galeria de fotos e comentários' : 'Conta e interações FR32');
                const close = next.querySelector('.close-modal');
                if (close) { close.setAttribute('role','button'); close.tabIndex = 0; close.setAttribute('aria-label','Fechar'); }
                focusables(next)[0]?.focus({ preventScroll: true });
            } else if (previous) {
                previous.setAttribute('aria-hidden','true');
                focusOrigins.get(previous)?.focus({ preventScroll: true });
                focusOrigins.delete(previous);
            }
        });
        layers.forEach(layer => observer.observe(layer, { attributes: true, attributeFilter: ['class'] }));
        document.addEventListener('keydown', event => {
            if (!activeLayer || document.querySelector('dialog[open]')) return;
            if (event.key === 'Tab') {
                const items = focusables(activeLayer);
                const first = items[0], last = items[items.length - 1];
                if (!first) return;
                if (event.shiftKey && (document.activeElement === first || !activeLayer.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
                else if (!event.shiftKey && (document.activeElement === last || !activeLayer.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
            }
            if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('.close-modal')) { event.preventDefault(); event.target.click(); }
        });
    }
    document.addEventListener('DOMContentLoaded', initializeExperience);
})();
