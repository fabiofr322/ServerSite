/* Character interface: existing Player Hub nodes and data remain owned by script.js. */
(() => {
    'use strict';

    function setupCharacterExperience() {
        const hub = document.getElementById('perfil-jogador');
        if (!hub || hub.dataset.characterExperience === 'ready') return;

        const hero = hub.querySelector('.player-hub-hero');
        const shell = document.getElementById('playerProfileShell');
        const dashboard = hub.querySelector('.player-dashboard');
        const character = hub.querySelector('.player-profile-card');
        const basicGrid = hub.querySelector('.player-basic-grid');
        const statsGrid = document.getElementById('playerStatsGrid');
        const historyCard = hub.querySelector('.player-history-card');
        const search = document.getElementById('playerSearchInput');
        if (!hero || !shell || !dashboard || !character || !basicGrid || !statsGrid || !historyCard || !search) return;
        hub.dataset.characterExperience = 'ready';

        const intro = document.createElement('div');
        intro.className = 'player-rpg-intro';
        [...hero.children].filter(node => node.matches('.player-hub-eyebrow, .section-title, .section-subtitle'))
            .forEach(node => intro.append(node));
        hero.prepend(intro);
        const searchPanel = hero.querySelector('.player-search-panel');
        if (searchPanel) intro.after(searchPanel);
        search.setAttribute('aria-label', 'Pesquisar nick do jogador');
        search.setAttribute('aria-controls', 'playerSearchSuggestions');

        const stage = document.createElement('div');
        stage.className = 'player-character-stage';
        const stageLabel = document.createElement('span');
        stageLabel.className = 'player-stage-label';
        stageLabel.textContent = 'PERSONAGEM';
        stageLabel.setAttribute('aria-hidden', 'true');
        stage.append(stageLabel);
        [character.querySelector('.player-banner'), character.querySelector('.player-body')]
            .filter(Boolean).forEach(node => stage.append(node));
        character.prepend(stage);

        const tabs = document.createElement('div');
        tabs.className = 'player-rpg-tabs';
        tabs.setAttribute('role', 'tablist');
        tabs.setAttribute('aria-label', 'Informações do personagem');
        const content = document.createElement('div');
        content.className = 'player-rpg-content';
        const sections = [
            { key: 'overview', label: 'Visão geral', icon: 'fa-user', node: basicGrid },
            { key: 'stats', label: 'Estatísticas', icon: 'fa-chart-simple', node: statsGrid },
            { key: 'activity', label: 'Atividade', icon: 'fa-clock-rotate-left', node: historyCard }
        ];
        const tabButtons = [];
        const panels = [];

        sections.forEach((section, index) => {
            const tab = document.createElement('button');
            tab.type = 'button';
            tab.className = 'player-rpg-tab';
            tab.id = `player-tab-${section.key}`;
            tab.setAttribute('role', 'tab');
            tab.setAttribute('aria-controls', `player-panel-${section.key}`);
            tab.setAttribute('aria-selected', String(index === 0));
            tab.tabIndex = index === 0 ? 0 : -1;
            const icon = document.createElement('i');
            icon.className = `fa-solid ${section.icon}`;
            icon.setAttribute('aria-hidden', 'true');
            const label = document.createElement('span');
            label.textContent = section.label;
            tab.append(icon, label);
            tabs.append(tab);
            tabButtons.push(tab);

            const panel = document.createElement('div');
            panel.className = 'player-rpg-panel';
            panel.id = `player-panel-${section.key}`;
            panel.setAttribute('role', 'tabpanel');
            panel.setAttribute('aria-labelledby', tab.id);
            panel.tabIndex = 0;
            panel.hidden = index !== 0;
            panel.append(section.node);
            content.append(panel);
            panels.push(panel);
        });
        dashboard.prepend(tabs, content);

        function activateTab(index, focus = false) {
            tabButtons.forEach((tab, tabIndex) => {
                const selected = index === tabIndex;
                tab.setAttribute('aria-selected', String(selected));
                tab.tabIndex = selected ? 0 : -1;
                panels[tabIndex].hidden = !selected;
            });
            if (focus) tabButtons[index].focus({ preventScroll: true });
        }
        tabs.addEventListener('click', event => {
            const index = tabButtons.indexOf(event.target.closest('.player-rpg-tab'));
            if (index !== -1) activateTab(index);
        });
        tabs.addEventListener('keydown', event => {
            const index = tabButtons.indexOf(event.target.closest('.player-rpg-tab'));
            if (index === -1) return;
            let next;
            if (event.key === 'ArrowRight') next = (index + 1) % tabButtons.length;
            if (event.key === 'ArrowLeft') next = (index + tabButtons.length - 1) % tabButtons.length;
            if (event.key === 'Home') next = 0;
            if (event.key === 'End') next = tabButtons.length - 1;
            if (next !== undefined) {
                event.preventDefault();
                activateTab(next, true);
            }
        });

        const overviewHeading = document.createElement('div');
        overviewHeading.className = 'player-rpg-panel-heading';
        overviewHeading.innerHTML = '<span>REGISTRO DO PERSONAGEM</span><h3>Sua jornada no survival.</h3>';
        panels[0].prepend(overviewHeading);
        const summaryGrid = document.createElement('div');
        summaryGrid.className = 'player-summary-grid';
        summaryGrid.setAttribute('aria-label', 'Destaques do perfil');
        panels[0].append(summaryGrid);

        const filters = document.createElement('div');
        filters.className = 'player-stat-filters';
        filters.setAttribute('role', 'group');
        filters.setAttribute('aria-label', 'Filtrar estatísticas');
        const categories = [
            { key: 'all', label: 'Todas', stats: null },
            { key: 'world', label: 'Mundo', stats: ['blocks_broken', 'blocks_placed', 'distance_walked', 'homes', 'claims'] },
            { key: 'combat', label: 'Combate', stats: ['deaths', 'kills', 'mobs_killed'] },
            { key: 'journey', label: 'Jornada', stats: ['playtime_hours', 'site_rank', 'clan', 'role', 'achievements', 'events_won'] }
        ];
        let activeCategory = categories[0];
        categories.forEach(category => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = category.label;
            button.dataset.statFilter = category.key;
            button.setAttribute('aria-pressed', String(category === activeCategory));
            button.setAttribute('aria-controls', statsGrid.id);
            filters.append(button);
        });
        panels[1].prepend(filters);

        function applyStatFilter() {
            [...statsGrid.children].forEach(card => {
                card.hidden = Boolean(activeCategory.stats && card.dataset.statKey && !activeCategory.stats.includes(card.dataset.statKey));
            });
        }
        filters.addEventListener('click', event => {
            const button = event.target.closest('[data-stat-filter]');
            if (!button) return;
            activeCategory = categories.find(category => category.key === button.dataset.statFilter) || categories[0];
            [...filters.children].forEach(item => item.setAttribute('aria-pressed', String(item === button)));
            applyStatFilter();
        });

        function updateStatSummary() {
            summaryGrid.replaceChildren();
            ['site_rank', 'clan', 'achievements', 'events_won'].forEach(key => {
                const original = statsGrid.querySelector(`[data-stat-key="${key}"]`);
                if (!original) return;
                const preview = original.cloneNode(true);
                preview.hidden = false;
                preview.classList.add('player-summary-stat');
                summaryGrid.append(preview);
            });
            applyStatFilter();
        }
        updateStatSummary();
        new MutationObserver(updateStatSummary).observe(statsGrid, { childList: true, subtree: true, characterData: true });

        const statusBox = document.getElementById('playerHubStatus');
        if (statusBox) {
            statusBox.setAttribute('role', 'status');
            statusBox.setAttribute('aria-live', 'polite');
            statusBox.setAttribute('aria-atomic', 'true');
        }
        const profileHint = document.createElement('p');
        profileHint.className = 'player-profile-hint';
        profileHint.textContent = 'Selecione um jogador para consultar os dados do servidor.';
        tabs.before(profileHint);
        const nick = document.getElementById('playerNick');
        const online = document.getElementById('playerStatus');
        const initialNick = 'Pesquise um jogador';
        function updateProfileState() {
            const ready = Boolean(nick && nick.textContent.trim() && nick.textContent.trim() !== initialNick);
            profileHint.hidden = ready;
            shell.dataset.profileReady = String(ready);
            shell.dataset.playerOnline = String(online?.textContent.trim() === 'Online');
        }
        updateProfileState();
        if (nick) new MutationObserver(updateProfileState).observe(nick, { childList: true, characterData: true, subtree: true });
        if (online) new MutationObserver(updateProfileState).observe(online, { childList: true, characterData: true, subtree: true });

        const top5 = document.getElementById('playerTop5Grid');
        if (top5) {
            function enhanceLeaderboard() {
                top5.querySelectorAll('.top5-item').forEach(item => {
                    item.tabIndex = 0;
                    item.setAttribute('role', 'button');
                    item.setAttribute('aria-label', `Abrir perfil de ${item.dataset.playerNick || 'jogador'}`);
                });
            }
            enhanceLeaderboard();
            new MutationObserver(enhanceLeaderboard).observe(top5, { childList: true });
            top5.addEventListener('keydown', event => {
                const item = event.target.closest('.top5-item');
                if (!item || !['Enter', ' '].includes(event.key)) return;
                event.preventDefault();
                item.click();
            });
        }

        const suggestions = document.getElementById('playerSearchSuggestions');
        if (suggestions) {
            search.addEventListener('keydown', event => {
                if (event.key !== 'ArrowDown' || suggestions.classList.contains('hidden')) return;
                const first = suggestions.querySelector('.player-suggestion');
                if (first) {
                    event.preventDefault();
                    first.focus();
                }
            });
            suggestions.addEventListener('keydown', event => {
                const items = [...suggestions.querySelectorAll('.player-suggestion')];
                const index = items.indexOf(event.target.closest('.player-suggestion'));
                if (index === -1) return;
                if (event.key === 'Escape') {
                    suggestions.classList.add('hidden');
                    search.focus();
                } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                    event.preventDefault();
                    const next = index + (event.key === 'ArrowDown' ? 1 : -1);
                    if (next < 0) search.focus();
                    else items[next % items.length].focus();
                }
            });
        }
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setupCharacterExperience, { once: true });
    else setupCharacterExperience();
})();
