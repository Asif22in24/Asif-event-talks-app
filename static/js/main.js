document.addEventListener('DOMContentLoaded', () => {
    // App State
    let releases = [];
    const selectedUpdates = new Map();
    let currentSearch = '';
    let selectedCategories = new Set(['all']);
    let lastFetched = null;
    let selectedHighlightText = '';

    // DOM Elements
    const feedContainer = document.getElementById('feed-container');
    const searchInput = document.getElementById('search-input');
    const categoryChips = document.querySelectorAll('.filter-chip');
    const refreshBtn = document.getElementById('refresh-btn');
    const refreshIcon = refreshBtn.querySelector('.refresh-icon');
    const spinnerIcon = refreshBtn.querySelector('.spinner-icon');
    const lastFetchedTime = document.getElementById('last-fetched-time');
    const resultsCount = document.getElementById('results-count');
    
    // States
    const loadingState = document.getElementById('loading-state');
    const errorState = document.getElementById('error-state');
    const errorMessage = document.getElementById('error-message');
    const retryBtn = document.getElementById('retry-btn');
    const emptyState = document.getElementById('empty-state');
    
    // Selection Banner
    const selectionBanner = document.getElementById('selection-banner');
    const selectionCount = document.getElementById('selection-count');
    const clearSelectionBtn = document.getElementById('clear-selection-btn');
    const tweetSelectedBtn = document.getElementById('tweet-selected-btn');
    
    // Composer Modal
    const composerModal = document.getElementById('composer-modal');
    const tweetTextarea = document.getElementById('tweet-textarea');
    const closeModalBtn = document.getElementById('close-modal-btn');
    const cancelTweetBtn = document.getElementById('cancel-tweet-btn');
    const publishTweetBtn = document.getElementById('publish-tweet-btn');
    const templateBtns = document.querySelectorAll('.template-btn');
    
    // Character Counter
    const charCounter = document.getElementById('char-counter');
    const charCurrent = document.getElementById('char-current');
    const charProgress = document.getElementById('char-progress');
    const MAX_TWEET_LENGTH = 280;
    
    // Highlight Tooltip
    const highlightTooltip = document.getElementById('highlight-tooltip');
    const tweetHighlightBtn = document.getElementById('tweet-highlight-btn');

    // Circular Progress Settings
    const circleRadius = 9;
    const circleCircumference = 2 * Math.PI * circleRadius;
    charProgress.style.strokeDasharray = `${circleCircumference} ${circleCircumference}`;
    charProgress.style.strokeDashoffset = circleCircumference;

    // Normalise Categories
    function normalizeCategory(categoryStr) {
        const cat = categoryStr.trim().toLowerCase();
        if (cat.includes('feature')) return 'Feature';
        if (cat.includes('change') || cat.includes('modify') || cat.includes('update')) return 'Changed';
        if (cat.includes('deprecat')) return 'Deprecated';
        if (cat.includes('security') || cat.includes('vuln') || cat.includes('fix')) return 'Security';
        if (cat.includes('notice') || cat.includes('announce')) return 'Notice';
        return 'Notice'; // fallback
    }

    // Helper to extract individual updates from raw HTML content
    function parseReleaseContent(htmlContent, dateStr, link) {
        const parser = new DOMParser();
        const doc = parser.parseFromString(htmlContent, 'text/html');
        const updates = [];
        
        let currentCategory = 'Notice';
        let currentHTML = [];
        let currentText = '';
        
        const children = Array.from(doc.body.children);
        
        // If there are no block elements, just take body content
        if (children.length === 0) {
            const text = doc.body.textContent.trim();
            if (text) {
                updates.push({
                    id: `up-${hashString(dateStr)}-0`,
                    category: 'Notice',
                    html: doc.body.innerHTML,
                    text: text,
                    date: dateStr,
                    link: link
                });
            }
            return updates;
        }

        let itemIndex = 0;
        children.forEach((child) => {
            const isHeading = ['H3', 'H4', 'H2'].includes(child.tagName);
            
            if (isHeading) {
                if (currentHTML.length > 0) {
                    updates.push({
                        id: `up-${hashString(dateStr)}-${itemIndex++}`,
                        category: normalizeCategory(currentCategory),
                        html: currentHTML.join('\n'),
                        text: currentText.trim(),
                        date: dateStr,
                        link: link
                    });
                    currentHTML = [];
                    currentText = '';
                }
                currentCategory = child.textContent.trim();
            } else {
                currentHTML.push(child.outerHTML);
                currentText += ' ' + child.textContent;
            }
        });
        
        if (currentHTML.length > 0) {
            updates.push({
                id: `up-${hashString(dateStr)}-${itemIndex++}`,
                category: normalizeCategory(currentCategory),
                html: currentHTML.join('\n'),
                text: currentText.trim(),
                date: dateStr,
                link: link
            });
        }
        
        if (updates.length === 0 && doc.body.innerHTML.trim()) {
            updates.push({
                id: `up-${hashString(dateStr)}-0`,
                category: 'Notice',
                html: doc.body.innerHTML,
                text: doc.body.textContent.trim(),
                date: dateStr,
                link: link
            });
        }
        
        return updates;
    }

    // Hash code helper for unique element IDs
    function hashString(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            hash = (hash << 5) - hash + str.charCodeAt(i);
            hash |= 0;
        }
        return Math.abs(hash).toString(16);
    }

    // Fetch releases from API
    async function fetchReleases(force = false) {
        showState('loading');
        selectedUpdates.clear();
        updateSelectionBanner();
        
        try {
            const response = await fetch(`/api/releases?refresh=${force}`);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const result = await response.json();
            
            if (result.status === 'success') {
                releases = result.releases.map(entry => {
                    return {
                        ...entry,
                        parsedUpdates: parseReleaseContent(entry.content, entry.title, entry.link)
                    };
                });
                lastFetched = result.last_fetched;
                updateLastFetchedDisplay();
                renderFeed();
                showState('feed');
            } else {
                throw new Error(result.message || 'Unknown error occurred');
            }
        } catch (error) {
            console.error('Fetch error:', error);
            showState('error', error.message);
        }
    }

    // Set UI States (loading, feed, error, empty)
    function showState(state, errorMsg = '') {
        loadingState.classList.add('hidden');
        feedContainer.classList.add('hidden');
        errorState.classList.add('hidden');
        emptyState.classList.add('hidden');
        
        refreshIcon.classList.remove('hidden');
        spinnerIcon.classList.add('hidden');
        refreshBtn.disabled = false;

        if (state === 'loading') {
            loadingState.classList.remove('hidden');
            refreshIcon.classList.add('hidden');
            spinnerIcon.classList.remove('hidden');
            refreshBtn.disabled = true;
        } else if (state === 'feed') {
            feedContainer.classList.remove('hidden');
        } else if (state === 'error') {
            errorState.classList.remove('hidden');
            errorMessage.textContent = errorMsg;
        } else if (state === 'empty') {
            emptyState.classList.remove('hidden');
        }
    }

    // Update last fetched timestamp display
    function updateLastFetchedDisplay() {
        if (!lastFetched) {
            lastFetchedTime.textContent = 'Never';
            return;
        }
        const date = new Date(lastFetched);
        lastFetchedTime.textContent = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    }

    // Render the feed cards
    function renderFeed() {
        feedContainer.innerHTML = '';
        
        let totalItemsRendered = 0;

        releases.forEach(release => {
            // Filter the parsed updates in this release date
            const filteredUpdates = release.parsedUpdates.filter(update => {
                // Category Filter
                const categoryMatch = selectedCategories.has('all') || selectedCategories.has(update.category);
                
                // Search query
                const searchMatch = !currentSearch || 
                    update.text.toLowerCase().includes(currentSearch.toLowerCase()) || 
                    update.category.toLowerCase().includes(currentSearch.toLowerCase()) ||
                    release.title.toLowerCase().includes(currentSearch.toLowerCase());
                
                return categoryMatch && searchMatch;
            });

            if (filteredUpdates.length === 0) return;

            // Create Card
            const card = document.createElement('div');
            card.className = 'release-card';
            
            // Card Header
            const header = document.createElement('div');
            header.className = 'release-header';
            header.innerHTML = `
                <h3 class="release-date">${escapeHTML(release.title)}</h3>
                <a href="${escapeHTML(release.link)}" target="_blank" class="release-link" title="View official release notes">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line>
                    </svg>
                </a>
            `;
            card.appendChild(header);

            // Card Body (list of updates)
            const body = document.createElement('div');
            body.className = 'release-body';

            filteredUpdates.forEach(update => {
                totalItemsRendered++;
                const isSelected = selectedUpdates.has(update.id);
                
                const updateEl = document.createElement('div');
                updateEl.className = `update-item ${isSelected ? 'selected' : ''}`;
                updateEl.dataset.id = update.id;
                
                // Selection checkbox column
                const selectCol = document.createElement('div');
                selectCol.className = 'selection-col';
                selectCol.innerHTML = `<span class="custom-checkbox"></span>`;
                
                // Handle selecting update
                selectCol.addEventListener('click', (e) => {
                    e.stopPropagation();
                    toggleSelectUpdate(update);
                });

                // Content Column
                const contentCol = document.createElement('div');
                contentCol.className = 'content-col';
                
                // Category Pill
                const catLower = update.category.toLowerCase();
                contentCol.innerHTML = `
                    <div class="category-header">
                        <span class="category-pill ${catLower}">${escapeHTML(update.category)}</span>
                    </div>
                    <div class="update-description">${update.html}</div>
                `;

                // Actions Column
                const actionsCol = document.createElement('div');
                actionsCol.className = 'actions-col';
                actionsCol.innerHTML = `
                    <button class="icon-btn tweet-single-btn" title="Tweet this update">
                        <svg viewBox="0 0 24 24" fill="currentColor">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                        </svg>
                    </button>
                `;
                
                actionsCol.querySelector('.tweet-single-btn').addEventListener('click', (e) => {
                    e.stopPropagation();
                    openComposer([update]);
                });

                updateEl.appendChild(selectCol);
                updateEl.appendChild(contentCol);
                updateEl.appendChild(actionsCol);
                
                body.appendChild(updateEl);
            });

            card.appendChild(body);
            feedContainer.appendChild(card);
        });

        resultsCount.textContent = `${totalItemsRendered} update${totalItemsRendered !== 1 ? 's' : ''} found`;
        
        if (totalItemsRendered === 0) {
            showState('empty');
        } else {
            showState('feed');
        }
    }

    // Toggle specific update selection
    function toggleSelectUpdate(update) {
        const updateEl = document.querySelector(`.update-item[data-id="${update.id}"]`);
        
        if (selectedUpdates.has(update.id)) {
            selectedUpdates.delete(update.id);
            if (updateEl) updateEl.classList.remove('selected');
        } else {
            selectedUpdates.set(update.id, update);
            if (updateEl) updateEl.classList.add('selected');
        }
        
        updateSelectionBanner();
    }

    // Update the floating/header banner for multiple selections
    function updateSelectionBanner() {
        const count = selectedUpdates.size;
        if (count > 0) {
            selectionCount.textContent = `${count} update${count !== 1 ? 's' : ''} selected`;
            selectionBanner.classList.remove('hidden');
        } else {
            selectionBanner.classList.add('hidden');
        }
    }

    // Clear all checked items
    function clearAllSelection() {
        selectedUpdates.clear();
        document.querySelectorAll('.update-item.selected').forEach(el => el.classList.remove('selected'));
        updateSelectionBanner();
    }

    // Escape HTML strings for safety
    function escapeHTML(str) {
        if (!str) return '';
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    // Search input handler
    let searchDebounceTimeout;
    searchInput.addEventListener('input', (e) => {
        clearTimeout(searchDebounceTimeout);
        searchDebounceTimeout = setTimeout(() => {
            currentSearch = e.target.value;
            renderFeed();
        }, 300);
    });

    // Category Filter Chips handler
    categoryChips.forEach(chip => {
        chip.addEventListener('click', (e) => {
            e.preventDefault();
            const category = chip.dataset.category;
            
            if (category === 'all') {
                selectedCategories.clear();
                selectedCategories.add('all');
                categoryChips.forEach(c => c.classList.remove('active'));
                chip.classList.add('active');
            } else {
                selectedCategories.delete('all');
                document.querySelector('.filter-chip[data-category="all"]').classList.remove('active');
                
                if (selectedCategories.has(category)) {
                    selectedCategories.delete(category);
                    chip.classList.remove('active');
                } else {
                    selectedCategories.add(category);
                    chip.classList.add('active');
                }
                
                // If nothing is selected, revert to 'all'
                if (selectedCategories.size === 0) {
                    selectedCategories.add('all');
                    document.querySelector('.filter-chip[data-category="all"]').classList.add('active');
                }
            }
            
            renderFeed();
        });
    });

    // Refresh buttons
    refreshBtn.addEventListener('click', () => fetchReleases(true));
    retryBtn.addEventListener('click', () => fetchReleases(true));

    // Floating selection handler for mouse text highlights
    document.addEventListener('mouseup', handleTextHighlight);
    document.addEventListener('selectionchange', handleTextHighlight);

    function handleTextHighlight() {
        const selection = window.getSelection();
        const selectedText = selection.toString().trim();
        
        if (!selectedText) {
            highlightTooltip.classList.add('hidden');
            return;
        }

        // Check if the selection is inside an update-description
        let node = selection.anchorNode;
        let isInsideUpdate = false;
        while (node && node !== document.body) {
            if (node.classList && node.classList.contains('update-description')) {
                isInsideUpdate = true;
                break;
            }
            node = node.parentNode;
        }

        if (!isInsideUpdate) {
            highlightTooltip.classList.add('hidden');
            return;
        }

        selectedHighlightText = selectedText;

        // Position the tooltip
        const range = selection.getRangeAt(0);
        const rect = range.getBoundingClientRect();
        
        highlightTooltip.style.top = `${rect.top + window.scrollY}px`;
        highlightTooltip.style.left = `${rect.left + rect.width / 2 + window.scrollX}px`;
        highlightTooltip.classList.remove('hidden');
    }

    // Tooltip tweet button action
    tweetHighlightBtn.addEventListener('mousedown', (e) => {
        e.preventDefault(); // Prevent clearing selection
        e.stopPropagation();
        
        if (selectedHighlightText) {
            // Find parent release metadata if possible
            let parentNode = window.getSelection().anchorNode;
            let date = '';
            let link = 'https://docs.cloud.google.com/bigquery/docs/release-notes';
            while (parentNode && parentNode !== document.body) {
                if (parentNode.classList && parentNode.classList.contains('release-card')) {
                    const dateEl = parentNode.querySelector('.release-date');
                    const linkEl = parentNode.querySelector('.release-link');
                    if (dateEl) date = dateEl.textContent;
                    if (linkEl) link = linkEl.getAttribute('href');
                    break;
                }
                parentNode = parentNode.parentNode;
            }
            
            openComposer([{
                text: selectedHighlightText,
                date: date,
                link: link
            }]);
        }
        highlightTooltip.classList.add('hidden');
        window.getSelection().removeAllRanges();
    });

    // Selection banner button action
    tweetSelectedBtn.addEventListener('click', () => {
        if (selectedUpdates.size > 0) {
            openComposer(Array.from(selectedUpdates.values()));
        }
    });

    clearSelectionBtn.addEventListener('click', clearAllSelection);

    // COMPOSER LOGIC
    let activeUpdatesSource = [];
    let currentTemplate = 'bullet';

    function openComposer(updates) {
        activeUpdatesSource = updates;
        composerModal.classList.add('active');
        applyTemplate();
        tweetTextarea.focus();
    }

    function applyTemplate() {
        if (activeUpdatesSource.length === 0) return;

        let tweetText = '';
        const sourceLink = activeUpdatesSource[0].link || 'https://docs.cloud.google.com/bigquery/docs/release-notes';
        
        if (currentTemplate === 'bullet') {
            // List format
            if (activeUpdatesSource.length === 1) {
                const item = activeUpdatesSource[0];
                const contentSnippet = truncateText(item.text, 160);
                const prefix = item.date ? `BigQuery Update (${item.date}):\n` : `BigQuery Update:\n`;
                tweetText = `${prefix}• ${contentSnippet}\n\nDetails: ${sourceLink}`;
            } else {
                let bullets = `BigQuery Updates:\n`;
                activeUpdatesSource.forEach((item, index) => {
                    bullets += `• ${truncateText(item.text, 60)}\n`;
                });
                tweetText = `${bullets}\nDetails: ${sourceLink}`;
            }
        } else if (currentTemplate === 'wow') {
            // Exciting format
            if (activeUpdatesSource.length === 1) {
                const item = activeUpdatesSource[0];
                const cleanText = truncateText(item.text, 150);
                tweetText = `🔥 Hot off the press! New BigQuery capability announced:\n\n"${cleanText}"\n\nRead more here: ${sourceLink} #GCP`;
            } else {
                tweetText = `🚀 Several new updates landed for BigQuery! Here is what's new:\n\n${activeUpdatesSource.map(u => `- ${truncateText(u.text, 50)}`).join('\n')}\n\nCheck out the full notes: ${sourceLink} #GoogleCloud`;
            }
        } else if (currentTemplate === 'simple') {
            // Simple link
            if (activeUpdatesSource.length === 1) {
                const item = activeUpdatesSource[0];
                tweetText = `Check out this BigQuery Release Update (${item.date || 'GCP'}): ${sourceLink}`;
            } else {
                tweetText = `Latest Google Cloud BigQuery updates are live. Read the release notes: ${sourceLink} #BigQuery`;
            }
        }

        tweetTextarea.value = tweetText;
        updateCharCount();
    }

    function truncateText(text, limit) {
        if (text.length <= limit) return text;
        return text.substring(0, limit - 3) + '...';
    }

    // Track textarea content changes
    tweetTextarea.addEventListener('input', updateCharCount);

    function updateCharCount() {
        const text = tweetTextarea.value;
        const length = text.length;
        
        charCurrent.textContent = length;
        
        // Progress Circle Update
        const percentage = Math.min(length / MAX_TWEET_LENGTH, 1);
        const offset = circleCircumference - (percentage * circleCircumference);
        charProgress.style.strokeDashoffset = offset;
        
        // Colors warning / limits
        charCounter.classList.remove('warning', 'danger');
        publishTweetBtn.disabled = false;
        
        if (length > MAX_TWEET_LENGTH) {
            charCounter.classList.add('danger');
            publishTweetBtn.disabled = true;
            charProgress.style.stroke = 'var(--color-deprecated)';
        } else if (length > MAX_TWEET_LENGTH - 30) {
            charCounter.classList.add('warning');
            charProgress.style.stroke = 'var(--color-changed)';
        } else {
            charProgress.style.stroke = 'var(--accent-blue)';
        }
    }

    // Modal template selections
    templateBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            templateBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentTemplate = btn.dataset.template;
            applyTemplate();
        });
    });

    // Close Modal actions
    function closeModal() {
        composerModal.classList.remove('active');
    }

    closeModalBtn.addEventListener('click', closeModal);
    cancelTweetBtn.addEventListener('click', closeModal);
    
    // Clicking outside modal content closes it
    composerModal.addEventListener('click', (e) => {
        if (e.target === composerModal) closeModal();
    });

    // Send tweet (opens web intent)
    publishTweetBtn.addEventListener('click', () => {
        const text = tweetTextarea.value;
        const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(twitterIntentUrl, '_blank');
        closeModal();
        clearAllSelection();
    });

    // Init App
    fetchReleases();
});
