/**
 * VidiAI - Frontend Application Client
 * Interacts with backend API endpoints for login, analysis, comparison, and historical stats.
 */

window.onerror = function(message, source, lineno, colno, error) {
    alert("JavaScript Error: " + message + " on line " + lineno);
    return false;
};

// Client Application State
const state = {
    user: null,
    theme: 'light', // 'dark' | 'light'
    activeCharts: {}, // Store Chart.js instances for cleanup
    history: [], // Populated from backend API
    activeVideoUrl: null,
    connectedAccounts: {
        youtube: null,
        instagram: null,
        linkedin: null
    },
    libraryVideos: [],
    selectedLibraryVideoIds: []
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

function initApp() {
    // Icons
    lucide.createIcons();
    
    // Bind Event Listeners
    document.getElementById('login-form').addEventListener('submit', handleLogin);
    document.getElementById('btn-guest-login').addEventListener('click', handleGuestLogin);
    document.getElementById('btn-logout').addEventListener('click', handleLogout);
    document.getElementById('theme-toggle').addEventListener('click', toggleTheme);
    document.getElementById('analysis-form').addEventListener('submit', handleSingleAnalysis);
    document.getElementById('btn-toggle-single-stats').addEventListener('click', toggleSingleStatsInput);
    document.getElementById('compare-form').addEventListener('submit', handleCompetitorComparison);
    document.getElementById('btn-reanalyze').addEventListener('click', resetSingleAnalyzer);
    document.getElementById('btn-recompare').addEventListener('click', resetCompetitorCompare);
    document.getElementById('btn-generate-scripts').addEventListener('click', handleScriptGeneration);
    document.getElementById('btn-add-compare-url').addEventListener('click', addCompareUrlInput);
    document.getElementById('btn-generate-combined-script').addEventListener('click', handleCombinedScriptGeneration);
    
    // Metrics Editor bindings
    document.getElementById('btn-edit-single-metrics').addEventListener('click', () => openMetricsModal('single'));
    document.getElementById('btn-edit-compare-metrics').addEventListener('click', () => openMetricsModal('compare'));
    document.getElementById('btn-close-metrics-modal').addEventListener('click', closeMetricsModal);
    document.getElementById('btn-cancel-metrics').addEventListener('click', closeMetricsModal);
    document.getElementById('btn-save-metrics').addEventListener('click', saveEditedMetrics);

    // Connected Library & OAuth bindings
    document.getElementById('btn-connect-yt').addEventListener('click', () => triggerOAuthFlow('youtube'));
    document.getElementById('btn-connect-ig').addEventListener('click', () => triggerOAuthFlow('instagram'));
    document.getElementById('btn-connect-li').addEventListener('click', () => triggerOAuthFlow('linkedin'));
    document.getElementById('btn-close-oauth').addEventListener('click', closeOAuthModal);
    document.getElementById('btn-cancel-oauth').addEventListener('click', closeOAuthModal);
    document.getElementById('btn-approve-oauth').addEventListener('click', approveOAuthConnection);
    document.getElementById('btn-compare-library').addEventListener('click', handleLibraryComparison);
    
    document.querySelectorAll('#combined-script-durations .btn-duration').forEach(btn => {
        btn.addEventListener('click', function() {
            document.querySelectorAll('#combined-script-durations .btn-duration').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
        });
    });
    
    // Navigation active highlights on click & smooth scroll
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const targetId = this.getAttribute('data-section');
            const targetElement = document.getElementById(targetId);
            if (targetElement) {
                targetElement.scrollIntoView({ behavior: 'smooth' });
            }
        });
    });

    // Chart Tabs Listener
    document.querySelectorAll('.btn-tab').forEach(tab => {
        tab.addEventListener('click', function() {
            const chartType = this.getAttribute('data-chart');
            // Toggle active tab button
            document.querySelectorAll('.btn-tab').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            
            // Toggle active chart wrapper
            document.getElementById('chart-retention-wrapper').classList.add('hidden');
            document.getElementById('chart-sentiment-wrapper').classList.add('hidden');
            document.getElementById('chart-engagement-time-wrapper').classList.add('hidden');
            
            document.getElementById(`chart-${chartType}-wrapper`).classList.remove('hidden');
        });
    });

    // Set up Vertical Scroll Observer to highlight active navigation
    setupScrollObserver();
}

// Setup Scroll Observer
function setupScrollObserver() {
    const sections = document.querySelectorAll('.scroll-section');
    const navLinks = document.querySelectorAll('.nav-link');
    const container = document.querySelector('.scroll-container');

    const observerOptions = {
        root: container,
        rootMargin: '-20% 0px -40% 0px',
        threshold: 0.2
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const id = entry.target.getAttribute('id');
                navLinks.forEach(link => {
                    if (link.getAttribute('data-section') === id) {
                        link.classList.add('active');
                    } else {
                        link.classList.remove('active');
                    }
                });
            }
        });
    }, observerOptions);

    sections.forEach(section => observer.observe(section));
}

// Fetch scan history list from server
function fetchHistory() {
    fetch('/api/history')
        .then(response => response.json())
        .then(data => {
            state.history = data;
            populateHistoryTable();
            renderHistoryCharts();
        })
        .catch(err => console.error("Error fetching scan history:", err));
}

// Login Handlers
function handleLogin(e) {
    e.preventDefault();
    const username = document.getElementById('username').value.trim() || "demo_creator";
    loginUser(username);
}

function handleGuestLogin() {
    loginUser("Guest Creator");
}

function loginUser(username) {
    fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username })
    })
    .then(r => r.json())
    .then(res => {
        if (res.success) {
            state.user = res.user;
            
            // Setup Profile UI
            document.getElementById('user-initial').textContent = res.user.charAt(0).toUpperCase();
            document.getElementById('user-display-name').textContent = res.user;
            
            // Transition overlay out
            const loginOverlay = document.getElementById('login-screen');
            loginOverlay.classList.add('login-hidden');
            
            // Show App
            const appContainer = document.getElementById('app-container');
            appContainer.classList.remove('app-hidden');
            
            setTimeout(() => {
                loginOverlay.style.display = 'none';
                
                // Load history and populate dashboards
                fetchHistory();
                syncConnectedAccounts();
                
                // Real-time polling for Chrome Extension data updates
                setInterval(fetchHistory, 5000);
            }, 500);
        }
    })
    .catch(err => console.error("Login verification failed:", err));
}

// Logout Handler
function handleLogout() {
    state.user = null;
    
    const loginOverlay = document.getElementById('login-screen');
    const appContainer = document.getElementById('app-container');
    
    loginOverlay.style.display = 'flex';
    setTimeout(() => {
        loginOverlay.classList.remove('login-hidden');
        appContainer.classList.add('app-hidden');
    }, 50);
}

// Theme Toggle Handler
function toggleTheme() {
    const isLight = document.body.classList.toggle('light-theme');
    state.theme = isLight ? 'light' : 'dark';
    
    // Update theme toggle buttons icon
    const moonIcon = document.querySelector('.icon-moon');
    const sunIcon = document.querySelector('.icon-sun');
    if (isLight) {
        moonIcon.style.display = 'none';
        sunIcon.style.display = 'block';
    } else {
        moonIcon.style.display = 'block';
        sunIcon.style.display = 'none';
    }
    
    // Re-draw all charts to match grid/text colors of active theme
    updateChartThemeColors();
}

// Get Theme-Specific Chart Colors
function getChartColors() {
    const isLight = state.theme === 'light';
    return {
        grid: isLight ? 'rgba(99, 102, 241, 0.08)' : 'rgba(139, 92, 246, 0.08)',
        text: isLight ? '#4b5563' : '#9ca3af',
        accent1: isLight ? '#6366f1' : '#8b5cf6', // Primary (purple/indigo)
        accent2: isLight ? '#0891b2' : '#06b6d4', // Secondary (cyan)
        accent3: isLight ? '#db2777' : '#ec4899', // Pink
        accent4: isLight ? '#059669' : '#10b981', // Green
        accent5: isLight ? '#d97706' : '#f59e0b', // Amber
        background: isLight ? '#ffffff' : '#0d0a23'
    };
}

// Update charts color systems on theme toggle
function updateChartThemeColors() {
    const colors = getChartColors();
    
    Object.values(state.activeCharts).forEach(chart => {
        if (!chart) return;
        
        if (chart.options.scales) {
            if (chart.options.scales.x) {
                chart.options.scales.x.grid.color = colors.grid;
                chart.options.scales.x.ticks.color = colors.text;
            }
            if (chart.options.scales.y) {
                chart.options.scales.y.grid.color = colors.grid;
                chart.options.scales.y.ticks.color = colors.text;
            }
        }
        
        if (chart.options.plugins && chart.options.plugins.legend) {
            chart.options.plugins.legend.labels.color = colors.text;
        }
        
        chart.update();
    });
}

// Single Video Analysis Submission
function handleSingleAnalysis(e) {
    e.preventDefault();
    const rawInput = document.getElementById('video-url').value.trim();
    if (!rawInput) return;

    // Parse URL and extract inline stats if present
    const parsedData = parseUrlAndExtractStats(rawInput);
    const url = parsedData.url;
    if (!url) return;

    // Read optional inline overrides
    const viewsOverride = document.getElementById('single-views-override').value.trim();
    const likesOverride = document.getElementById('single-likes-override').value.trim();
    const commentsOverride = document.getElementById('single-comments-override').value.trim();
    const sharesOverride = document.getElementById('single-shares-override').value.trim();
    
    let overrides = null;
    if (viewsOverride || likesOverride || commentsOverride || sharesOverride || parsedData.stats) {
        overrides = Object.assign({}, parsedData.stats, {
            views: viewsOverride || (parsedData.stats ? parsedData.stats.views : undefined),
            likes: likesOverride || (parsedData.stats ? parsedData.stats.likes : undefined),
            comments: commentsOverride || (parsedData.stats ? parsedData.stats.comments : undefined),
            shares: sharesOverride || (parsedData.stats ? parsedData.stats.shares : undefined)
        });
    }

    if (!overrides && !url.includes('youtube.com')) {
        openMetricsModal('pre-run-single');
    } else {
        submitSingleAnalysisFetch(url, overrides);
    }
}

// Perform the actual single analysis API request
function submitSingleAnalysisFetch(url, overrides) {
    // Reset Pipeline visuals
    updatePipelineUI(1);
    
    // Hide results & show loader
    document.getElementById('analysis-results').classList.add('hidden');
    const loader = document.getElementById('analysis-loader');
    loader.classList.remove('hidden');
    
    // Animate loaders
    const progressFill = document.getElementById('loader-progress');
    const title = document.getElementById('loader-title');
    const status = document.getElementById('loader-status');
    
    // Reset Check marks safely
    const checks = ['check-info', 'check-metrics', 'check-comments', 'check-transcripts', 'check-virality'];
    checks.forEach(id => {
        const el = document.getElementById(id);
        el.className = "check-item";
        const label = el.textContent.trim();
        el.innerHTML = `<i data-lucide="circle"></i> <span>${label}</span>`;
    });
    lucide.createIcons();
    
    let progress = 0;
    const interval = setInterval(() => {
        progress += 4;
        progressFill.style.width = `${progress}%`;
        
        if (progress === 16) {
            updatePipelineUI(2);
            title.textContent = "Connecting social node networks...";
            status.textContent = "Fetching raw payload statistics...";
            setCheckStatus('check-info', 'loading');
        } else if (progress === 36) {
            setCheckStatus('check-info', 'done');
            setCheckStatus('check-metrics', 'loading');
            status.textContent = "Evaluating view velocity metrics...";
        } else if (progress === 52) {
            updatePipelineUI(3);
            setCheckStatus('check-metrics', 'done');
            setCheckStatus('check-comments', 'loading');
            title.textContent = "Processing NLP comment sentiment...";
            status.textContent = "Analyzing audience mood matrices...";
        } else if (progress === 72) {
            setCheckStatus('check-comments', 'done');
            setCheckStatus('check-transcripts', 'loading');
            status.textContent = "Scanning description transcript keywords...";
        } else if (progress === 88) {
            updatePipelineUI(4);
            setCheckStatus('check-transcripts', 'done');
            setCheckStatus('check-virality', 'loading');
            title.textContent = "Predicting virality potential...";
            status.textContent = "Comparing against 50,000 top creator models...";
        } else if (progress >= 100) {
            clearInterval(interval);
            setCheckStatus('check-virality', 'done');
            updatePipelineUI(5);

            // Call server API for final analysis
            fetch('/api/analyze', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url, overrides })
            })
            .then(res => {
                if (!res.ok) {
                    return res.json().then(err => { throw new Error(err.error || "Server error"); });
                }
                return res.json();
            })
            .then(data => {
                setTimeout(() => {
                    loader.classList.add('hidden');
                    // Prepend locally & update
                    state.history.unshift(data);
                    displaySingleAnalysisResults(data);
                    populateHistoryTable();
                    renderHistoryCharts();
                }, 500);
            })
            .catch(err => {
                clearInterval(interval);
                loader.classList.add('hidden');
                console.error("API analysis failure:", err);
                alert("Analysis failed: " + err.message);
            });
        }
    }, 150);
}



function updatePipelineUI(activeStep) {
    for (let i = 1; i <= 5; i++) {
        const stepEl = document.getElementById(`step-${i}`);
        stepEl.className = "pipeline-step";
        if (i < activeStep) {
            stepEl.classList.add('completed');
        } else if (i === activeStep) {
            stepEl.classList.add('active');
        }
    }
}

function setCheckStatus(id, status) {
    const el = document.getElementById(id);
    el.className = `check-item ${status}`;
    const label = el.querySelector('span').textContent;
    
    let iconName = 'circle';
    if (status === 'loading') {
        iconName = 'loader-2';
    } else if (status === 'done') {
        iconName = 'check-circle-2';
    }
    
    el.innerHTML = `<i data-lucide="${iconName}"></i> <span>${label}</span>`;
    lucide.createIcons();
}

// Display Single Video Analysis Results
function displaySingleAnalysisResults(data) {
    const resultsPanel = document.getElementById('analysis-results');
    resultsPanel.classList.remove('hidden');
    
    // Track active video
    state.activeVideoUrl = data.url;
    
    // Populate script input and details if they exist
    document.getElementById('script-user-info').value = data.additionalInfo || '';
    if (data.scripts && data.scripts.length) {
        renderGeneratedScripts(data.scripts);
    } else {
        document.getElementById('script-results-container').classList.add('hidden');
        document.getElementById('generated-scripts-list').innerHTML = '';
    }
    
    // Core details
    document.getElementById('res-thumbnail').src = data.thumbnail || data.thumbs || 'https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?q=80&w=600&auto=format&fit=crop';
    document.getElementById('res-title').textContent = data.title;
    document.getElementById('res-channel').textContent = data.channel;
    document.getElementById('res-date').textContent = data.date;
    
    // Platform icon styling
    const badge = document.getElementById('res-platform-badge');
    const knownBrands = ['youtube', 'instagram', 'tiktok', 'linkedin', 'facebook', 'x', 'pinterest', 'twitch', 'reddit', 'vimeo', 'snapchat', 'threads', 'discord', 'telegram', 'whatsapp', 'spotify', 'github'];
    const isKnown = knownBrands.includes(data.platform);
    const iconClass = isKnown ? `fab fa-${data.platform === 'x' ? 'x-twitter' : data.platform}` : `fas fa-link`;
    badge.innerHTML = `<i class="${iconClass}"></i>`;
    badge.className = `platform-badge platform-${data.platform}`;
    
    // Metrics
    document.getElementById('stat-views').textContent = data.views || 'Verify';
    document.getElementById('stat-likes').textContent = data.likes || 'Verify';
    document.getElementById('stat-comments').textContent = data.comments || 'Verify';
    document.getElementById('stat-shares').textContent = data.shares || 'Verify';
    document.getElementById('stat-engagement').textContent = data.engagement || 'N/A';
    
    // Gauge score values
    document.getElementById('score-overall').textContent = data.scoreOverall || '--';
    document.getElementById('score-virality').textContent = data.scoreVirality || '--';
    
    // Animate circular ring fills
    const overallScoreNum = parseInt(data.scoreOverall) || 0;
    const viralityScoreNum = parseInt(data.scoreVirality) || 0;
    const offsetOverall = 264 - (264 * overallScoreNum / 100);
    const offsetVirality = 264 - (264 * viralityScoreNum / 100);
    document.getElementById('score-ring-overall').style.strokeDashoffset = offsetOverall;
    document.getElementById('score-ring-virality').style.strokeDashoffset = offsetVirality;
    
    // Diagnostics Insights text
    document.getElementById('insight-popular-desc').textContent = data.whyPopular;
    
    // Strengths list
    const strengthsList = document.getElementById('list-strengths');
    strengthsList.innerHTML = '';
    data.strengths.forEach(str => {
        const li = document.createElement('li');
        li.textContent = str;
        strengthsList.appendChild(li);
    });
    
    // Improvements list
    const improvementsList = document.getElementById('list-improvements');
    improvementsList.innerHTML = '';
    data.improvements.forEach(imp => {
        const li = document.createElement('li');
        li.textContent = imp;
        improvementsList.appendChild(li);
    });
    
    // Keywords badges
    const keywordsTags = document.getElementById('list-keywords');
    keywordsTags.innerHTML = '';
    data.keywords.forEach(kw => {
        const span = document.createElement('span');
        span.className = 'tag';
        span.textContent = `#${kw}`;
        keywordsTags.appendChild(span);
    });
    
    // Recommendations
    document.getElementById('val-recommendations').textContent = data.recommendations;
    document.getElementById('val-watchtime').textContent = data.watchTime;
    
    // Video Explanations & Summaries
    document.getElementById('res-summary-explains').textContent = data.summaryExplains || "Not available.";
    document.getElementById('res-summary-conveys').textContent = data.summaryConveys || "Not available.";
    
    // Render Dashboard charts (Retention line, Sentiment doughnut, Engagement timeline)
    renderSingleVideoCharts(data);
    
    // Scroll results panel smoothly into view
    resultsPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// Reset Analyzer Form
function resetSingleAnalyzer() {
    document.getElementById('analysis-form').reset();
    document.getElementById('analysis-results').classList.add('hidden');
    updatePipelineUI(1);
    
    document.getElementById('single-analysis').querySelector('.section-heading').scrollIntoView({ behavior: 'smooth' });
}

// Render Single Video Charts
function renderSingleVideoCharts(data) {
    const colors = getChartColors();
    
    if (state.activeCharts.retention) state.activeCharts.retention.destroy();
    if (state.activeCharts.sentiment) state.activeCharts.sentiment.destroy();
    if (state.activeCharts.engagementTime) state.activeCharts.engagementTime.destroy();
    
    const ctxRetention = document.getElementById('chart-retention').getContext('2d');
    const retentionData = [100, 85, 78, 72, 68, 65, 63, 62, 60, 58, 55, 52, 48];
    const labelsRetention = ['0:00', '0:30', '1:00', '1:30', '2:00', '2:30', '3:00', '3:30', '4:00', '4:30', '5:00', '5:30', '6:00'];
    
    state.activeCharts.retention = new Chart(ctxRetention, {
        type: 'line',
        data: {
            labels: labelsRetention,
            datasets: [{
                label: 'Audience Retention (%)',
                data: retentionData,
                borderColor: colors.accent1,
                backgroundColor: 'rgba(139, 92, 246, 0.05)',
                borderWidth: 2.5,
                fill: true,
                tension: 0.35,
                pointRadius: 2,
                pointHoverRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: {
                    grid: { color: colors.grid },
                    ticks: { color: colors.text }
                },
                y: {
                    min: 0,
                    max: 100,
                    grid: { color: colors.grid },
                    ticks: { color: colors.text, callback: value => value + '%' }
                }
            }
        }
    });

    const ctxSentiment = document.getElementById('chart-sentiment').getContext('2d');
    state.activeCharts.sentiment = new Chart(ctxSentiment, {
        type: 'doughnut',
        data: {
            labels: ['Positive', 'Neutral', 'Negative'],
            datasets: [{
                data: data.sentiment,
                backgroundColor: [colors.accent4, colors.accent5, '#ef4444'],
                borderWidth: 0,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: colors.text, font: { family: 'Outfit', weight: 600 } }
                }
            },
            cutout: '65%'
        }
    });

    const ctxTimeline = document.getElementById('chart-engagement-time').getContext('2d');
    const engagementTimelineData = [120, 240, 310, 480, 520, 490, 610, 780, 850, 920, 1100, 1200];
    const labelsTimeline = ['1h', '2h', '3h', '4h', '5h', '6h', '12h', '18h', '24h', '2d', '3d', '4d'];
    
    state.activeCharts.engagementTime = new Chart(ctxTimeline, {
        type: 'line',
        data: {
            labels: labelsTimeline,
            datasets: [{
                label: 'Clicks & Comments velocity',
                data: engagementTimelineData,
                borderColor: colors.accent2,
                backgroundColor: 'rgba(6, 182, 212, 0.1)',
                borderWidth: 2,
                fill: true,
                tension: 0.2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: {
                    grid: { color: colors.grid },
                    ticks: { color: colors.text }
                },
                y: {
                    grid: { color: colors.grid },
                    ticks: { color: colors.text }
                }
            }
        }
    });
}

// Submit bulk URLs for comparison
function handleCompetitorComparison(e) {
    e.preventDefault();
    
    // Read all input values and optional overrides
    const overrides = {};
    const groups = document.querySelectorAll('#compare-urls-container .compare-url-row-group');
    const urls = [];
    
    let needsPrompt = false;
    
    groups.forEach(group => {
        const urlInput = group.querySelector('.compare-url-input');
        if (urlInput) {
            const rawVal = urlInput.value.trim();
            if (rawVal) {
                // Parse URL and extract inline stats if present
                const parsedData = parseUrlAndExtractStats(rawVal);
                const url = parsedData.url;
                if (url) {
                    urls.push(url);
                    
                    const statsDiv = group.querySelector('.compare-row-stats-fields');
                    let likes = '';
                    
                    if (statsDiv) {
                        const likesInp = statsDiv.querySelector('.row-likes-input');
                        if (likesInp) likes = likesInp.value.trim();
                    }
                    
                    if (likes || parsedData.stats) {
                        overrides[url] = Object.assign({}, parsedData.stats, {
                            likes: likes || (parsedData.stats ? parsedData.stats.likes : undefined)
                        });
                    }
                }
            }
        }
    });
    
    if (urls.length < 2) {
        alert("Please enter at least 2 video links to compare.");
        return;
    }
    
    submitCompetitorComparisonFetch(urls, overrides);
}

// Perform the actual comparison API request
function submitCompetitorComparisonFetch(urls, overrides) {
    // Hide results & show loader
    document.getElementById('compare-results').classList.add('hidden');
    const loader = document.getElementById('compare-loader');
    loader.classList.remove('hidden');
    
    fetch('/api/compare-bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urls, overrides })
    })
    .then(res => {
        if (!res.ok) {
            return res.json().then(err => { throw new Error(err.error || "Server error"); });
        }
        return res.json();
    })
    .then(data => {
        setTimeout(() => {
            loader.classList.add('hidden');
            // Store the compared videos in state so we can reference them for script generation
            state.comparedVideos = data.videos;
            displayComparisonResults(data.videos);
        }, 2000);
    })
    .catch(err => {
        loader.classList.add('hidden');
        console.error("Comparison fetch failed:", err);
        alert("Comparison failed: " + err.message);
    });
}

// Display Comparison Results Leaderboard
function displayComparisonResults(videos) {
    const resultsPanel = document.getElementById('compare-results');
    resultsPanel.classList.remove('hidden');
    
    const leaderboardContainer = document.getElementById('bulk-compare-leaderboard');
    leaderboardContainer.innerHTML = '';
    
    videos.forEach((vid, index) => {
        const card = document.createElement('div');
        const isWinner = index === 0;
        card.className = `bulk-video-card glass-panel ${isWinner ? 'edge-primary' : ''}`;
        if (isWinner) {
            card.style.boxShadow = '0 0 20px rgba(175, 133, 109, 0.15)';
            card.style.borderColor = 'rgba(175, 133, 109, 0.4)';
        }
        
        // Match brand icons
        const knownBrands = ['youtube', 'instagram', 'tiktok', 'linkedin', 'facebook', 'x', 'pinterest', 'twitch', 'reddit', 'vimeo', 'snapchat', 'threads', 'discord', 'telegram', 'whatsapp', 'spotify', 'github'];
        const isKnown = knownBrands.includes(vid.platform);
        const iconClass = isKnown ? `fab fa-${vid.platform === 'x' ? 'x-twitter' : vid.platform}` : `fas fa-link`;
        
        card.innerHTML = `
            <div class="bulk-card-left">
                <span class="bulk-rank-badge ${isWinner ? 'rank-1' : ''}">#${index + 1}</span>
                <div class="bulk-checkbox-wrapper">
                    <label class="switch-control" title="Select this video to compile into your script">
                        <input type="checkbox" class="select-best-switch" data-index="${index}" checked>
                        <span class="switch-slider"></span>
                    </label>
                </div>
                <div class="bulk-card-thumb-container">
                    <img class="bulk-card-thumb" src="${vid.thumbnail || vid.thumbs || 'https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?q=80&w=600&auto=format&fit=crop'}" alt="Thumbnail">
                </div>
                <div class="bulk-card-meta">
                    <h5 class="bulk-card-title">${vid.title}</h5>
                    <p class="bulk-card-channel"><i class="${iconClass} platform-${vid.platform}"></i> ${vid.channel} • ${vid.platform.toUpperCase()}</p>
                </div>
            </div>
            <div class="bulk-card-right">
                <div class="bulk-card-metrics">
                    <div class="bulk-metric-item">
                        <span>Views</span>
                        <strong style="cursor: pointer; color: ${vid.views ? 'var(--text-primary)' : 'var(--color-primary)'};" onclick="${vid.views ? '' : `openMetricsModal('compare')`}">${vid.views || 'Verify'}</strong>
                    </div>
                    <div class="bulk-metric-item">
                        <span>Likes</span>
                        <strong style="cursor: pointer; color: ${vid.likes ? 'var(--text-primary)' : 'var(--color-primary)'};" onclick="${vid.likes ? '' : `openMetricsModal('compare')`}">${vid.likes || 'Verify'}</strong>
                    </div>
                    <div class="bulk-metric-item">
                        <span>Comments</span>
                        <strong style="cursor: pointer; color: ${vid.comments ? 'var(--text-primary)' : 'var(--color-primary)'};" onclick="${vid.comments ? '' : `openMetricsModal('compare')`}">${vid.comments || 'Verify'}</strong>
                    </div>
                    <div class="bulk-metric-item">
                        <span>Shares</span>
                        <strong style="cursor: pointer; color: ${vid.shares ? 'var(--text-primary)' : 'var(--color-primary)'};" onclick="${vid.shares ? '' : `openMetricsModal('compare')`}">${vid.shares || 'Verify'}</strong>
                    </div>
                    <div class="bulk-metric-item">
                        <span>Engagement</span>
                        <strong>${vid.engagement || 'N/A'}</strong>
                    </div>
                </div>
                <div class="bulk-score-badge ${isWinner ? 'winner-badge' : ''}">
                    ${vid.scoreOverall || '--'}${vid.scoreOverall && vid.scoreOverall !== '--' ? '/100' : ''}
                </div>
            </div>
        `;
        
        leaderboardContainer.appendChild(card);
    });
    
    // Add event listeners to switches to update the select count indicator
    updateSelectedVideosCount();
    document.querySelectorAll('.select-best-switch').forEach(sw => {
        sw.addEventListener('change', updateSelectedVideosCount);
    });
    
    // AI comparison verdict write-up
    const winner = videos[0];
    const runnerUp = videos[1];
    
    document.getElementById('comp-verdict-title').textContent = `Top Performer: ${winner.channel} Leads the Leaderboard (${winner.scoreOverall}/100)`;
    
    let reasonText = `Across all ${videos.length} analyzed links, "${winner.title}" achieved the highest overall score. This performance is driven by: ${winner.whyPopular || 'high platform audience resonance and save-to-like conversion metrics.'}`;
    if (runnerUp) {
        reasonText += ` The closest competitor is "${runnerUp.title}" by ${runnerUp.channel} with a score of ${runnerUp.scoreOverall}/100.`;
    }
    document.getElementById('comp-verdict-reason').textContent = reasonText;
    
    // Takeaways
    const takeawaysList = document.getElementById('comp-takeaways');
    takeawaysList.innerHTML = '';
    
    const commonTakeaways = [
        `Adopt ${winner.channel}'s hook structure: "${winner.title.substring(0, 40)}..." uses active B-roll and direct value propositions.`,
        `Target the following high-performing keywords: #${videos.flatMap(v => v.keywords).slice(0, 3).join(', #')}.`,
        `Improve retention curves by implementing visual zoom interrupts every 1.5 seconds, as seen in the top-performing competitor nodes.`
    ];
    
    commonTakeaways.forEach(tk => {
        const li = document.createElement('li');
        li.textContent = tk;
        takeawaysList.appendChild(li);
    });
    
    // Redraw metrics comparison chart
    renderCompetitorChart(videos);
    
    // Make combined script generator panel visible and scroll to results
    document.getElementById('combined-script-generator').classList.remove('hidden');
    resultsPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// Reset Competitor comparison forms
function resetCompetitorCompare() {
    document.getElementById('compare-form').reset();
    
    const container = document.getElementById('compare-urls-container');
    container.innerHTML = `
        <div class="compare-url-row-group">
            <div class="compare-url-row">
                <div class="compare-input-wrapper">
                    <span class="url-index-badge">#1</span>
                    <input type="text" class="compare-url-input" placeholder="Paste YouTube, TikTok, Instagram link..." required>
                </div>
                <button type="button" class="btn-remove-url hidden" title="Remove video" onclick="removeCompareUrlInput(this)">
                    <i data-lucide="trash-2" style="width: 16px; height: 16px;"></i>
                </button>
            </div>
        </div>
        <div class="compare-url-row-group">
            <div class="compare-url-row">
                <div class="compare-input-wrapper">
                    <span class="url-index-badge">#2</span>
                    <input type="text" class="compare-url-input" placeholder="Paste YouTube, TikTok, Instagram link..." required>
                </div>
                <button type="button" class="btn-remove-url hidden" title="Remove video" onclick="removeCompareUrlInput(this)">
                    <i data-lucide="trash-2" style="width: 16px; height: 16px;"></i>
                </button>
            </div>
        </div>
    `;
    lucide.createIcons();
    updateCompareRemoveButtons();
    
    document.getElementById('compare-results').classList.add('hidden');
    document.getElementById('combined-script-generator').classList.add('hidden');
    document.getElementById('combined-script-output-box').classList.add('hidden');
    document.getElementById('combined-script-focus').value = '';
    
    document.getElementById('competitor-comparison').querySelector('.section-heading').scrollIntoView({ behavior: 'smooth' });
}

// Grouped bar chart comparing competitors (Dynamic datasets list)
function renderCompetitorChart(videos) {
    const colors = getChartColors();
    
    if (state.activeCharts.competitor) state.activeCharts.competitor.destroy();
    const ctx = document.getElementById('chart-compare-bars').getContext('2d');
    
    // Curated accent colors for up to 10 datasets
    const accentColors = [
        colors.accent1,
        colors.accent2,
        colors.accent4,
        colors.accent5,
        '#60a5fa',
        '#34d399',
        '#fb7185',
        '#f59e0b',
        '#a78bfa',
        '#ec4899'
    ];
    
    const datasets = videos.map((vid, idx) => {
        const color = accentColors[idx % accentColors.length];
        return {
            label: vid.channel || `Creator #${idx+1}`,
            data: [
                vid.scoreOverall, 
                vid.scoreVirality, 
                parseFloat(vid.engagement) * 10, 
                vid.sentiment[0]
            ],
            backgroundColor: color,
            borderRadius: 4
        };
    });
    
    state.activeCharts.competitor = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Overall Score', 'Virality Potential', 'Engagement Rate (x10)', 'Positive Sentiment'],
            datasets: datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { labels: { color: colors.text } }
            },
            scales: {
                x: {
                    grid: { color: colors.grid },
                    ticks: { color: colors.text }
                },
                y: {
                    min: 0,
                    max: 100,
                    grid: { color: colors.grid },
                    ticks: { color: colors.text }
                }
            }
        }
    });
}

// Add input row to comparison URLs list
function addCompareUrlInput() {
    const container = document.getElementById('compare-urls-container');
    const rows = container.querySelectorAll('.compare-url-row');
    const nextIndex = rows.length + 1;
    
    const newGroup = document.createElement('div');
    newGroup.className = 'compare-url-row-group';
    newGroup.innerHTML = `
        <div class="compare-url-row">
            <div class="compare-input-wrapper">
                <span class="url-index-badge">#${nextIndex}</span>
                <input type="text" class="compare-url-input" placeholder="Paste YouTube, TikTok, Instagram link..." required>
            </div>
            <button type="button" class="btn-remove-url" title="Remove video" onclick="removeCompareUrlInput(this)">
                <i data-lucide="trash-2" style="width: 16px; height: 16px;"></i>
            </button>
        </div>
    `;
    
    container.appendChild(newGroup);
    lucide.createIcons();
    updateCompareRemoveButtons();
}

// Remove input row from comparison URLs list
window.removeCompareUrlInput = function(button) {
    const group = button.closest('.compare-url-row-group');
    if (group) {
        group.remove();
    } else {
        const row = button.closest('.compare-url-row');
        if (row) row.remove();
    }
    reindexCompareUrlBadges();
    updateCompareRemoveButtons();
};

// Re-index all badges (#1, #2, #3...) after inputs are added or removed
function reindexCompareUrlBadges() {
    const badges = document.querySelectorAll('#compare-urls-container .url-index-badge');
    badges.forEach((badge, idx) => {
        badge.textContent = `#${idx + 1}`;
    });
}

// Show/hide remove buttons depending on whether count is > 2
function updateCompareRemoveButtons() {
    const container = document.getElementById('compare-urls-container');
    const rows = container.querySelectorAll('.compare-url-row');
    const removeButtons = container.querySelectorAll('.btn-remove-url');
    
    if (rows.length > 2) {
        removeButtons.forEach(btn => btn.classList.remove('hidden'));
    } else {
        removeButtons.forEach(btn => btn.classList.add('hidden'));
    }
}

// Calculate how many videos are toggled for script compilation
function updateSelectedVideosCount() {
    const checkboxes = document.querySelectorAll('.select-best-switch');
    const checkedCount = Array.from(checkboxes).filter(cb => cb.checked).length;
    const btn = document.getElementById('btn-generate-combined-script');
    
    const labelSpan = btn.querySelector('span');
    if (labelSpan) {
        labelSpan.textContent = `Generate Combined Script (${checkedCount} Selected)`;
    }
}

// Call bulk combined script generation endpoint
function handleCombinedScriptGeneration() {
    const checkboxes = document.querySelectorAll('.select-best-switch');
    const selectedVideos = [];
    
    checkboxes.forEach(cb => {
        if (cb.checked) {
            const index = parseInt(cb.getAttribute('data-index'));
            if (state.comparedVideos && state.comparedVideos[index]) {
                selectedVideos.push(state.comparedVideos[index]);
            }
        }
    });
    
    if (selectedVideos.length === 0) {
        alert("Please select at least 1 video from the leaderboard to combine into a script.");
        return;
    }
    
    const activeDurationBtn = document.querySelector('#combined-script-durations .btn-duration.active');
    const duration = activeDurationBtn ? activeDurationBtn.getAttribute('data-duration') : "3 Min";
    const focus = document.getElementById('combined-script-focus').value.trim();
    
    const loader = document.getElementById('combined-script-loader');
    const outputBox = document.getElementById('combined-script-output-box');
    
    loader.classList.remove('hidden');
    outputBox.classList.add('hidden');
    
    fetch('/api/generate-combined-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            videos: selectedVideos,
            duration: duration,
            focus: focus
        })
    })
    .then(res => {
        if (!res.ok) {
            return res.json().then(err => { throw new Error(err.error || "Server error"); });
        }
        return res.json();
    })
    .then(data => {
        loader.classList.add('hidden');
        
        // Populate script output
        document.getElementById('combined-script-output-text').textContent = data.script;
        
        // Show copy check transition
        const copyBtn = document.getElementById('btn-copy-combined-script');
        copyBtn.onclick = function() {
            navigator.clipboard.writeText(data.script)
                .then(() => {
                    this.innerHTML = '<i data-lucide="check" style="width:14px; height:14px;"></i>';
                    this.style.borderColor = 'var(--accent-green)';
                    this.style.background = 'var(--accent-green)';
                    this.style.color = '#ffffff';
                    lucide.createIcons();
                    
                    setTimeout(() => {
                        this.innerHTML = '<i data-lucide="copy" style="width:14px; height:14px;"></i>';
                        this.style.borderColor = 'var(--border-color)';
                        this.style.background = 'rgba(255, 255, 255, 0.05)';
                        this.style.color = 'var(--text-secondary)';
                        lucide.createIcons();
                    }, 2000);
                });
        };
        
        outputBox.classList.remove('hidden');
        outputBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    })
    .catch(err => {
        loader.classList.add('hidden');
        console.error("Combined script generation failed:", err);
        alert("Script generation failed: " + err.message);
    });
}

// Populate Scanned History Table
function populateHistoryTable() {
    const tableBody = document.getElementById('history-table-body');
    tableBody.innerHTML = '';
    
    document.getElementById('total-scanned-count').textContent = state.history.length;
    
    state.history.forEach((video, index) => {
        const tr = document.createElement('tr');
        
        let scoreClass = 'score-green';
        if (video.scoreOverall < 80) scoreClass = 'score-yellow';
        
        const knownBrands = ['youtube', 'instagram', 'tiktok', 'linkedin', 'facebook', 'x', 'pinterest', 'twitch', 'reddit', 'vimeo', 'snapchat', 'threads', 'discord', 'telegram', 'whatsapp', 'spotify', 'github'];
        const isKnown = knownBrands.includes(video.platform);
        const iconClass = isKnown ? `fab fa-${video.platform === 'x' ? 'x-twitter' : video.platform}` : `fas fa-link`;
        
        tr.innerHTML = `
            <td>
                <div class="tbl-video-title">
                    <strong>${video.title}</strong>
                    <span>${video.channel}</span>
                </div>
            </td>
            <td>
                <span class="tbl-platform">
                    <i class="${iconClass} text-${getPlatformColorClass(video.platform)}"></i>
                    ${video.platform.toUpperCase()}
                </span>
            </td>
            <td>${video.engagement}</td>
            <td><span class="badge-table ${scoreClass}">${video.scoreOverall}</span></td>
            <td><span class="badge-table ${scoreClass}">${video.scoreVirality}</span></td>
            <td>${video.date}</td>
            <td><button class="btn btn-secondary btn-xs btn-load-history" data-index="${index}">View</button></td>
        `;
        
        // Hook view history trigger
        tr.querySelector('.btn-load-history').addEventListener('click', function() {
            const idx = this.getAttribute('data-index');
            const targetVideo = state.history[idx];
            
            const targetSection = document.getElementById('single-analysis');
            targetSection.scrollIntoView({ behavior: 'smooth' });
            
            displaySingleAnalysisResults(targetVideo);
        });
        
        tableBody.appendChild(tr);
    });
}

function getPlatformColorClass(platform) {
    switch (platform) {
        case 'youtube': return 'red';
        case 'instagram': return 'pink';
        case 'tiktok': return 'cyan';
        case 'linkedin': return 'linkedin';
        case 'facebook': return 'blue';
        case 'x': return 'x';
        default: return 'purple';
    }
}

// Render overall aggregated stats charts (Section 3)
function renderHistoryCharts() {
    const colors = getChartColors();
    
    if (state.activeCharts.overallPlatforms) state.activeCharts.overallPlatforms.destroy();
    if (state.activeCharts.overallDistribution) state.activeCharts.overallDistribution.destroy();
    
    // 1. Engagement by Platform (Bar Chart)
    const ctxPlatforms = document.getElementById('chart-overall-platforms').getContext('2d');
    
    // Calculate actual average from history if loaded, otherwise render standard distribution
    const rates = { youtube: [], instagram: [], tiktok: [], linkedin: [], facebook: [], x: [] };
    state.history.forEach(v => {
        if (rates[v.platform]) rates[v.platform].push(parseFloat(v.engagement));
    });
    
    const getAvg = (arr, def) => arr.length ? (arr.reduce((a,b)=>a+b,0)/arr.length).toFixed(1) : def;
    
    state.activeCharts.overallPlatforms = new Chart(ctxPlatforms, {
        type: 'bar',
        data: {
            labels: ['YouTube', 'Instagram', 'TikTok', 'LinkedIn', 'Facebook', 'X'],
            datasets: [{
                label: 'Average Engagement (%)',
                data: [
                    getAvg(rates.youtube, 6.4),
                    getAvg(rates.instagram, 8.8),
                    getAvg(rates.tiktok, 14.2),
                    getAvg(rates.linkedin, 7.5),
                    getAvg(rates.facebook, 4.2),
                    getAvg(rates.x, 9.8)
                ],
                backgroundColor: [
                    '#ef4444',
                    '#ec4899',
                    '#06b6d4',
                    '#0077b5',
                    '#3b82f6',
                    colors.accent1
                ],
                borderRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: {
                    grid: { color: colors.grid },
                    ticks: { color: colors.text }
                },
                y: {
                    grid: { color: colors.grid },
                    ticks: { color: colors.text, callback: val => val + '%' }
                }
            }
        }
    });

    // 2. Virality Distribution Density (Area Chart)
    const ctxDist = document.getElementById('chart-overall-distribution').getContext('2d');
    
    // Group history overall scores
    const groups = [0, 0, 0, 0, 0]; // Low, Med-Low, Avg, High, Peak
    state.history.forEach(v => {
        const s = v.scoreOverall;
        if (s < 40) groups[0]++;
        else if (s < 60) groups[1]++;
        else if (s < 75) groups[2]++;
        else if (s < 90) groups[3]++;
        else groups[4]++;
    });
    
    // Add default values if history is small for display representation
    if (state.history.length <= 3) {
        groups[1] += 2;
        groups[2] += 8;
        groups[3] += 4;
    }
    
    state.activeCharts.overallDistribution = new Chart(ctxDist, {
        type: 'line',
        data: {
            labels: ['Low (0-40)', 'Med-Low (40-60)', 'Average (60-75)', 'High (75-90)', 'Virality Peak (90-100)'],
            datasets: [{
                label: 'Videos Count Density',
                data: groups,
                borderColor: colors.accent1,
                backgroundColor: 'rgba(139, 92, 246, 0.1)',
                borderWidth: 2,
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: {
                    grid: { color: colors.grid },
                    ticks: { color: colors.text }
                },
                y: {
                    grid: { color: colors.grid },
                    ticks: { color: colors.text }
                }
            }
        }
    });
}

// AI Script Generation Handler
function handleScriptGeneration() {
    const url = state.activeVideoUrl;
    if (!url) {
        alert("Please analyze a video link first.");
        return;
    }
    
    const additionalInfo = document.getElementById('script-user-info').value.trim();
    
    const loader = document.getElementById('script-generator-loader');
    const resultsContainer = document.getElementById('script-results-container');
    
    loader.classList.remove('hidden');
    resultsContainer.classList.add('hidden');
    
    fetch('/api/generate-scripts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, additionalInfo })
    })
    .then(res => {
        if (!res.ok) {
            return res.json().then(err => { throw new Error(err.error || "Server error"); });
        }
        return res.json();
    })
    .then(data => {
        loader.classList.add('hidden');
        
        // Update local state history
        const localIndex = state.history.findIndex(v => v.url === url);
        if (localIndex !== -1) {
            state.history[localIndex] = data;
        }
        
        // Render generated scripts
        renderGeneratedScripts(data.scripts);
        
        // Re-populate history table to update visual indicators if any
        populateHistoryTable();
    })
    .catch(err => {
        loader.classList.add('hidden');
        console.error("Failed to generate scripts:", err);
        alert("Failed to generate scripts: " + err.message);
    });
}

// Render Scripts into Dashboard
function renderGeneratedScripts(scripts) {
    const listContainer = document.getElementById('generated-scripts-list');
    const resultsContainer = document.getElementById('script-results-container');
    
    listContainer.innerHTML = '';
    
    scripts.forEach(script => {
        const card = document.createElement('div');
        card.className = 'script-card';
        
        card.innerHTML = `
            <div class="script-card-header">
                <div class="script-card-title-area">
                    <span class="script-card-title">${script.type}</span>
                    <span class="script-card-desc">${script.description}</span>
                </div>
                <button type="button" class="btn-copy-script" title="Copy entire script to clipboard">
                    <i data-lucide="copy" style="width:14px; height:14px;"></i>
                </button>
            </div>
            
            <div class="script-section hook">
                <div class="script-section-label">
                    <i data-lucide="zap" style="width:12px; height:12px;"></i> Hook (0-5s)
                </div>
                <div class="script-section-text">${script.hook}</div>
            </div>
            
            <div class="script-section body">
                <div class="script-section-label">
                    <i data-lucide="play" style="width:12px; height:12px;"></i> Body (5-50s)
                </div>
                <div class="script-section-text">${script.body}</div>
            </div>
            
            <div class="script-section cta">
                <div class="script-section-label">
                    <i data-lucide="arrow-right-circle" style="width:12px; height:12px;"></i> CTA (50-60s)
                </div>
                <div class="script-section-text">${script.cta}</div>
            </div>
        `;
        
        // Copy event listener
        const copyText = `--- ${script.type} ---\nHook:\n${script.hook}\n\nBody:\n${script.body}\n\nCTA:\n${script.cta}`;
        card.querySelector('.btn-copy-script').addEventListener('click', function() {
            navigator.clipboard.writeText(copyText)
                .then(() => {
                    const icon = this.querySelector('i');
                    this.innerHTML = '<i data-lucide="check" style="width:14px; height:14px;"></i>';
                    this.style.borderColor = 'var(--accent-green)';
                    this.style.background = 'var(--accent-green)';
                    this.style.color = '#ffffff';
                    lucide.createIcons();
                    
                    setTimeout(() => {
                        this.innerHTML = '<i data-lucide="copy" style="width:14px; height:14px;"></i>';
                        this.style.borderColor = 'var(--border-color)';
                        this.style.background = 'rgba(255, 255, 255, 0.05)';
                        this.style.color = 'var(--text-secondary)';
                        lucide.createIcons();
                    }, 2000);
                })
                .catch(err => console.error("Clipboard copy failure:", err));
        });
        
        listContainer.appendChild(card);
    });
    
    lucide.createIcons();
    resultsContainer.classList.remove('hidden');
    
    // Smooth scroll to the results
    resultsContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// State tracking for what modal is editing
state.editingMode = null; // 'single' | 'compare'

// Deterministic pseudo-random seed generator helper
function seedRandom(seed) {
    const x = Math.sin(seed++) * 10000;
    return x - Math.floor(x);
}

// Open the custom Metrics Editor Modal
function openMetricsModal(mode) {
    state.editingMode = mode;
    const container = document.getElementById('metrics-editor-form-container');
    container.innerHTML = '';
    
    // Set custom verification header title
    const headerTitle = document.querySelector('#metrics-editor-modal h3');
    if (headerTitle) {
        headerTitle.innerHTML = '<i data-lucide="edit-3" class="text-primary" style="width:20px; height:20px;"></i> Edit Video Metrics';
    }
    
    // Prepend dynamic notice banner if pre-run
    if (mode.startsWith('pre-run')) {
        if (headerTitle) {
            headerTitle.innerHTML = '<i data-lucide="shield-alert" class="text-amber" style="width:20px; height:20px;"></i> Verify Platform Metrics';
        }
        
        const banner = document.createElement('div');
        banner.style.background = 'rgba(217, 119, 6, 0.15)';
        banner.style.border = '1px solid rgba(217, 119, 6, 0.25)';
        banner.style.borderRadius = '8px';
        banner.style.padding = '0.75rem';
        banner.style.fontSize = '0.8rem';
        banner.style.color = 'var(--text-primary)';
        banner.style.marginBottom = '1.25rem';
        banner.style.lineHeight = '1.45';
        banner.innerHTML = `
            <strong>⚠️ Live Metrics Notice:</strong> Platform API limits block automated scraping of likes, comments, or views for some of these links. Please verify or input the actual counts below from your video to ensure your comparison report is 100% correct.
        `;
        container.appendChild(banner);
    }
    
    const saveBtn = document.getElementById('btn-save-metrics');
    if (mode.startsWith('pre-run')) {
        saveBtn.textContent = 'Confirm & Run';
    } else {
        saveBtn.textContent = 'Save Changes';
    }
    
    let targetVideos = [];
    if (mode === 'single') {
        const video = state.history.find(v => v.url === state.activeVideoUrl);
        if (video) targetVideos.push(video);
    } else if (mode === 'compare') {
        if (state.comparedVideos && state.comparedVideos.length) {
            targetVideos = [...state.comparedVideos];
        }
    } else if (mode === 'pre-run-single') {
        const rawInput = document.getElementById('video-url').value.trim();
        const parsed = parseUrlAndExtractStats(rawInput);
        
        const viewsInp = document.getElementById('single-views-override').value.trim();
        const likesInp = document.getElementById('single-likes-override').value.trim();
        const commentsInp = document.getElementById('single-comments-override').value.trim();
        const sharesInp = document.getElementById('single-shares-override').value.trim();
        
        targetVideos.push({
            url: parsed.url,
            title: parsed.url.length > 60 ? parsed.url.substring(0, 60) + '...' : parsed.url,
            channel: '@creator',
            views: viewsInp || (parsed.stats ? parsed.stats.views : ''),
            likes: likesInp || (parsed.stats ? parsed.stats.likes : ''),
            comments: commentsInp || (parsed.stats ? parsed.stats.comments : ''),
            shares: sharesInp || (parsed.stats ? parsed.stats.shares : '')
        });
    } else if (mode === 'pre-run-compare') {
        const groups = document.querySelectorAll('#compare-urls-container .compare-url-row-group');
        groups.forEach((group, idx) => {
            const urlInput = group.querySelector('.compare-url-input');
            if (urlInput) {
                const rawInput = urlInput.value.trim();
                const parsed = parseUrlAndExtractStats(rawInput);
                if (parsed.url) {
                    const statsDiv = group.querySelector('.compare-row-stats-fields');
                    let views = parsed.stats ? parsed.stats.views : '';
                    let likes = parsed.stats ? parsed.stats.likes : '';
                    let comments = parsed.stats ? parsed.stats.comments : '';
                    let shares = parsed.stats ? parsed.stats.shares : '';
                    
                    if (statsDiv) {
                        const v = statsDiv.querySelector('.row-views-input').value.trim();
                        const l = statsDiv.querySelector('.row-likes-input').value.trim();
                        const c = statsDiv.querySelector('.row-comments-input').value.trim();
                        const s = statsDiv.querySelector('.row-shares-input').value.trim();
                        if (v) views = v;
                        if (l) likes = l;
                        if (c) comments = c;
                        if (s) shares = s;
                    }
                    
                    targetVideos.push({
                        url: parsed.url,
                        title: parsed.url.length > 60 ? parsed.url.substring(0, 60) + '...' : parsed.url,
                        channel: `@creator_${idx+1}`,
                        views,
                        likes,
                        comments,
                        shares
                    });
                }
            }
        });
    }
    
    if (targetVideos.length === 0) {
        alert("No active video data found to edit.");
        return;
    }
    
    targetVideos.forEach((vid, idx) => {
        const row = document.createElement('div');
        row.className = 'metrics-edit-row';
        row.innerHTML = `
            <div class="metrics-edit-title-header" title="${vid.url}">
                #${idx + 1}: ${vid.title}
            </div>
            <input type="hidden" class="edit-video-url" value="${vid.url}">
            <div class="metrics-edit-inputs-grid">
                <div class="metrics-edit-field">
                    <label>Views</label>
                    <input type="text" class="edit-views-input" value="${vid.views || ''}" placeholder="e.g. 1.2M">
                </div>
                <div class="metrics-edit-field">
                    <label>Likes</label>
                    <input type="text" class="edit-likes-input" value="${vid.likes || ''}" placeholder="e.g. 85K">
                </div>
                <div class="metrics-edit-field">
                    <label>Comments</label>
                    <input type="text" class="edit-comments-input" value="${vid.comments || ''}" placeholder="e.g. 4K">
                </div>
                <div class="metrics-edit-field">
                    <label>Shares</label>
                    <input type="text" class="edit-shares-input" value="${vid.shares || ''}" placeholder="e.g. 12K">
                </div>
            </div>
        `;
        container.appendChild(row);
    });
    
    document.getElementById('metrics-editor-modal').classList.remove('hidden');
    lucide.createIcons();
}

// Close the Metrics Editor Modal
function closeMetricsModal() {
    document.getElementById('metrics-editor-modal').classList.add('hidden');
    state.editingMode = null;
}

// Save the edited metrics by making POST calls to backend
function saveEditedMetrics() {
    const rows = document.querySelectorAll('#metrics-editor-form-container .metrics-edit-row');
    
    if (state.editingMode === 'pre-run-single' || state.editingMode === 'post-run-single') {
        const row = rows[0];
        const url = row.querySelector('.edit-video-url').value;
        const views = row.querySelector('.edit-views-input').value.trim();
        const likes = row.querySelector('.edit-likes-input').value.trim();
        const comments = row.querySelector('.edit-comments-input').value.trim();
        const shares = row.querySelector('.edit-shares-input').value.trim();
        
        const overrides = { views, likes, comments, shares };
        closeMetricsModal();
        submitSingleAnalysisFetch(url, overrides);
        return;
    }
    
    if (state.editingMode === 'pre-run-compare' || state.editingMode === 'post-run-compare') {
        const overrides = {};
        const urls = [];
        rows.forEach(row => {
            const url = row.querySelector('.edit-video-url').value;
            urls.push(url);
            const views = row.querySelector('.edit-views-input').value.trim();
            const likes = row.querySelector('.edit-likes-input').value.trim();
            const comments = row.querySelector('.edit-comments-input').value.trim();
            const shares = row.querySelector('.edit-shares-input').value.trim();
            
            overrides[url] = { views, likes, comments, shares };
        });
        
        // Merge verified videos overrides from tempVideos
        if (state.tempVideos) {
            state.tempVideos.forEach(vid => {
                if (vid.views !== null && vid.likes !== null && !overrides[vid.url]) {
                    urls.push(vid.url);
                    overrides[vid.url] = {
                        views: vid.views,
                        likes: vid.likes,
                        comments: vid.comments,
                        shares: vid.shares
                    };
                }
            });
        }
        
        closeMetricsModal();
        submitCompetitorComparisonFetch(urls, overrides);
        return;
    }
    
    const updatePromises = [];
    rows.forEach(row => {
        const url = row.querySelector('.edit-video-url').value;
        const views = row.querySelector('.edit-views-input').value.trim();
        const likes = row.querySelector('.edit-likes-input').value.trim();
        const comments = row.querySelector('.edit-comments-input').value.trim();
        const shares = row.querySelector('.edit-shares-input').value.trim();
        
        const promise = fetch('/api/update-metrics', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url, views, likes, comments, shares })
        })
        .then(res => {
            if (!res.ok) {
                return res.json().then(err => { throw new Error(err.error || "Server error"); });
            }
            return res.json();
        });
        
        updatePromises.push(promise);
    });
    
    Promise.all(updatePromises)
    .then(results => {
        // Close modal
        closeMetricsModal();
        
        if (state.editingMode === 'single') {
            const updatedVideo = results[0].video;
            
            // Update local history
            const histIdx = state.history.findIndex(v => v.url === updatedVideo.url);
            if (histIdx !== -1) {
                state.history[histIdx] = updatedVideo;
            }
            
            displaySingleAnalysisResults(updatedVideo);
            populateHistoryTable();
            renderHistoryCharts();
        } else {
            // Update comparedVideos list in state
            const updatedVideos = results.map(r => r.video);
            state.comparedVideos = updatedVideos;
            
            // Re-sort them by overall score in descending order
            state.comparedVideos.sort((a, b) => b.scoreOverall - a.scoreOverall);
            
            displayComparisonResults(state.comparedVideos);
        }
    })
    .catch(err => {
        console.error("Failed to update metrics:", err);
        alert("Failed to save changes: " + err.message);
    });
}

// Toggle single stats input block
function toggleSingleStatsInput() {
    const fields = document.getElementById('single-stats-fields');
    fields.classList.toggle('hidden');
}

// Toggle stats inputs for comparison rows
window.toggleRowStatsInput = function(button) {
    const row = button.closest('.compare-url-row');
    if (row) {
        const statsFields = row.nextElementSibling;
        if (statsFields && statsFields.classList.contains('compare-row-stats-fields')) {
            statsFields.classList.toggle('hidden');
        }
    }
};

// Parse URL and extract shorthand metrics from trailing text
function parseUrlAndExtractStats(rawUrlInput) {
    const trimmed = rawUrlInput.trim();
    if (!trimmed) {
        return { url: '', stats: null };
    }
    
    const parts = trimmed.split(/\s+/);
    const url = parts[0];
    
    let stats = null;
    if (parts.length > 1) {
        const text = parts.slice(1).join(' ').toLowerCase();
        const matches = text.match(/([0-9.]+[kmb]?)/g);
        if (matches && matches.length > 0) {
            stats = {};
            
            const likesMatch = text.match(/([0-9.]+[kmb]?)\s*like/);
            if (likesMatch) {
                stats.likes = likesMatch[1].toUpperCase();
            }
            
            const viewsMatch = text.match(/([0-9.]+[kmb]?)\s*view/);
            if (viewsMatch) {
                stats.views = viewsMatch[1].toUpperCase();
            }
            
            const commentsMatch = text.match(/([0-9.]+[kmb]?)\s*comment/);
            if (commentsMatch) {
                stats.comments = commentsMatch[1].toUpperCase();
            }

            const sharesMatch = text.match(/([0-9.]+[kmb]?)\s*share/);
            if (sharesMatch) {
                stats.shares = sharesMatch[1].toUpperCase();
            }
            
            if (matches.length === 1 && !stats.views && !stats.likes) {
                stats.views = matches[0].toUpperCase();
            } else if (matches.length >= 2) {
                if (!stats.likes) {
                    const firstNum = matches[0].toUpperCase();
                    const secondNum = matches[1].toUpperCase();
                    const val1 = parseNumericValue(firstNum);
                    const val2 = parseNumericValue(secondNum);
                    if (val1 !== null && val2 !== null) {
                        if (val1 >= val2) {
                            stats.views = firstNum;
                            stats.likes = secondNum;
                        } else {
                            stats.views = secondNum;
                            stats.likes = firstNum;
                        }
                    } else {
                        stats.views = firstNum;
                        stats.likes = secondNum;
                    }
                } else if (!stats.views) {
                    const other = matches.find(m => m.toUpperCase() !== stats.likes);
                    if (other) {
                        stats.views = other.toUpperCase();
                    }
                }
            }
        }
    }
    
    return { url, stats };
}

// Convert shorthand metric strings to integers
function parseNumericValue(str) {
    if (!str) return null;
    const clean = str.toUpperCase().trim();
    if (clean.endsWith('B')) return parseFloat(clean.slice(0, -1)) * 1000000000;
    if (clean.endsWith('M')) return parseFloat(clean.slice(0, -1)) * 1000000;
    if (clean.endsWith('K')) return parseFloat(clean.slice(0, -1)) * 1000;
    return parseInt(clean.replace(/,/g, '').replace(/ /g, '')) || 0;
}

// Open the custom Metrics Editor Modal for unverified videos (where scraping returned null or is incomplete)
function openMetricsModalForUnverifiedVideos(videos, mode) {
    state.editingMode = mode === 'single' ? 'post-run-single' : 'post-run-compare';
    state.tempVideos = videos;
    
    const container = document.getElementById('metrics-editor-form-container');
    container.innerHTML = '';
    
    // Set custom verification header title
    const headerTitle = document.querySelector('#metrics-editor-modal h3');
    if (headerTitle) {
        headerTitle.innerHTML = '<i data-lucide="shield-alert" class="text-amber" style="width:20px; height:20px;"></i> Verify Platform Metrics';
    }
    
    // Prepend dynamic notice banner
    const banner = document.createElement('div');
    banner.style.background = 'rgba(217, 119, 6, 0.15)';
    banner.style.border = '1px solid rgba(217, 119, 6, 0.25)';
    banner.style.borderRadius = '8px';
    banner.style.padding = '0.75rem';
    banner.style.fontSize = '0.8rem';
    banner.style.color = 'var(--text-primary)';
    banner.style.marginBottom = '1.25rem';
    banner.style.lineHeight = '1.45';
    banner.innerHTML = `
        <strong>⚠️ Live Metrics Notice:</strong> Platform API limits block automated scraping of likes, comments, or views for some of these links. Please verify or input the actual counts below from your video to ensure your comparison report is 100% correct.
    `;
    container.appendChild(banner);
    
    const saveBtn = document.getElementById('btn-save-metrics');
    saveBtn.textContent = 'Confirm & View Results';
    
    videos.forEach((vid, idx) => {
        const isUnverified = vid.views === null || vid.likes === null || vid.comments === null || vid.shares === null;
        if (!isUnverified) return; // Skip if already verified/scraped!
        
        const row = document.createElement('div');
        row.className = 'metrics-edit-row';
        row.innerHTML = `
            <div style="display:flex; align-items:center; gap:0.75rem; margin-bottom:0.75rem; background:rgba(175, 133, 109, 0.05); padding:0.5rem; border-radius:6px; border:1px solid rgba(175, 133, 109, 0.1);">
                <img src="${vid.thumbnail || 'https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?q=80&w=600&auto=format&fit=crop'}" style="width:40px; height:40px; object-fit:cover; border-radius:4px;">
                <div style="overflow:hidden;">
                    <div style="font-weight:600; font-size:0.85rem; color:var(--text-primary); line-height:1.2; text-overflow:ellipsis; white-space:nowrap; overflow:hidden;">${vid.title}</div>
                    <div style="font-size:0.7rem; color:var(--text-secondary); margin-top:0.15rem;">${vid.platform.toUpperCase()} • Live verification required</div>
                </div>
            </div>
            <input type="hidden" class="edit-video-url" value="${vid.url}">
            <div class="metrics-edit-inputs-grid">
                <div class="metrics-edit-field">
                    <label>Views</label>
                    <input type="text" class="edit-views-input" value="${vid.views || ''}" placeholder="e.g. 5.2K">
                </div>
                <div class="metrics-edit-field">
                    <label>Likes</label>
                    <input type="text" class="edit-likes-input" value="${vid.likes || ''}" placeholder="e.g. 240">
                </div>
                <div class="metrics-edit-field">
                    <label>Comments</label>
                    <input type="text" class="edit-comments-input" value="${vid.comments || ''}" placeholder="e.g. 15">
                </div>
                <div class="metrics-edit-field">
                    <label>Shares</label>
                    <input type="text" class="edit-shares-input" value="${vid.shares || ''}" placeholder="e.g. 10">
                </div>
            </div>
        `;
        container.appendChild(row);
    });
    
    document.getElementById('metrics-editor-modal').classList.remove('hidden');
    lucide.createIcons();
}

function detectPlatform(url) {
    const lower = url.toLowerCase();
    if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'youtube';
    if (lower.includes('instagram.com')) return 'instagram';
    if (lower.includes('tiktok.com')) return 'tiktok';
    if (lower.includes('linkedin.com')) return 'linkedin';
    if (lower.includes('facebook.com')) return 'facebook';
    if (lower.includes('x.com') || lower.includes('twitter.com')) return 'x';
    return 'generic';
}

// ==================== CONNECTED SOCIAL CHANNELS & OAUTH ====================

let oauthPlatform = null;

const oauthMockData = {
    youtube: {
        title: "Connect YouTube Channel",
        icon: '<i class="fab fa-youtube" style="color: #FF0000;"></i>',
        profiles: [
            { username: "@GrowthEngine", display: "GrowthEngine AI (@GrowthEngine)" },
            { username: "@VlogBuilders", display: "Vlog Builders (@VlogBuilders)" },
            { username: "@TechInnovator", display: "Tech Innovator (@TechInnovator)" }
        ]
    },
    instagram: {
        title: "Connect Instagram Profile",
        icon: '<i class="fab fa-instagram" style="color: #E1306C;"></i>',
        profiles: [
            { username: "@coder.aesthetic", display: "Coder Aesthetic (@coder.aesthetic)" },
            { username: "@design.glow", display: "Design Glow (@design.glow)" },
            { username: "@saas.journey", display: "SaaS Journey (@saas.journey)" }
        ]
    },
    linkedin: {
        title: "Connect LinkedIn Account",
        icon: '<i class="fab fa-linkedin" style="color: #0077B5;"></i>',
        profiles: [
            { username: "Jane Doe (Founder)", display: "Jane Doe (Founder) - SaaS LLC" },
            { username: "John CEO", display: "John CEO - AI Builders" },
            { username: "SaaS CTO", display: "SaaS CTO - Solopreneurs Ltd" }
        ]
    }
};

function triggerOAuthFlow(platform) {
    const active = state.connectedAccounts[platform];
    if (active) {
        if (confirm(`Are you sure you want to disconnect your ${platform.toUpperCase()} channel?`)) {
            fetch('/api/connect-account', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ platform, disconnect: true })
            })
            .then(r => r.json())
            .then(res => {
                if (res.success) {
                    state.connectedAccounts = res.connectedAccounts;
                    updateConnectionStatuses();
                    loadUserVideos();
                }
            })
            .catch(err => console.error("Error disconnecting account:", err));
        }
    } else {
        oauthPlatform = platform;
        const data = oauthMockData[platform];
        document.getElementById('oauth-title').textContent = data.title;
        document.getElementById('oauth-prompt-header').textContent = data.title;
        document.getElementById('oauth-platform-icon').innerHTML = data.icon;
        
        const select = document.getElementById('oauth-account-select');
        select.innerHTML = '';
        data.profiles.forEach(p => {
            const opt = document.createElement('option');
            opt.value = p.username;
            opt.textContent = p.display;
            select.appendChild(opt);
        });
        
        document.getElementById('oauth-modal').classList.remove('hidden');
        lucide.createIcons();
    }
}

function closeOAuthModal() {
    document.getElementById('oauth-modal').classList.add('hidden');
    oauthPlatform = null;
}

function approveOAuthConnection() {
    if (!oauthPlatform) return;
    
    const select = document.getElementById('oauth-account-select');
    const username = select.value;
    const avatar = username.replace('@', '').charAt(0).toUpperCase();
    
    fetch('/api/connect-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform: oauthPlatform, username, avatar })
    })
    .then(r => r.json())
    .then(res => {
        if (res.success) {
            state.connectedAccounts = res.connectedAccounts;
            updateConnectionStatuses();
            loadUserVideos();
            closeOAuthModal();
        }
    })
    .catch(err => console.error("OAuth connection failed:", err));
}

function syncConnectedAccounts() {
    fetch('/api/connected-accounts')
    .then(r => r.json())
    .then(data => {
        state.connectedAccounts = data;
        updateConnectionStatuses();
        loadUserVideos();
    })
    .catch(err => console.error("Failed to sync connected accounts:", err));
}

function updateConnectionStatuses() {
    const platforms = ['youtube', 'instagram', 'linkedin'];
    platforms.forEach(p => {
        const acc = state.connectedAccounts[p];
        const statusText = document.getElementById(`${p}-status-text`);
        const btn = document.getElementById(`btn-connect-${p}`);
        
        if (acc) {
            statusText.innerHTML = `<span style="color:var(--accent-primary); font-weight:700;"><i data-lucide="check-circle-2" style="width:12px; height:12px; display:inline-block; margin-right:4px;"></i> Connected: ${acc.username}</span>`;
            btn.innerHTML = `<i data-lucide="unlink"></i> Disconnect`;
            btn.classList.replace('btn-secondary', 'btn-primary');
        } else {
            statusText.textContent = "Not Connected";
            btn.innerHTML = `<i data-lucide="link"></i> Connect Account`;
            btn.classList.replace('btn-primary', 'btn-secondary');
        }
    });
    lucide.createIcons();
}

function loadUserVideos() {
    fetch('/api/user-videos')
    .then(r => r.json())
    .then(videos => {
        state.libraryVideos = videos;
        state.selectedLibraryVideoIds = [];
        renderLibraryGrid();
    })
    .catch(err => console.error("Failed to load user videos:", err));
}

function renderLibraryGrid() {
    const grid = document.getElementById('library-grid');
    const emptyState = document.getElementById('library-empty-state');
    const badge = document.getElementById('library-count-badge');
    const compareBar = document.getElementById('library-compare-bar');
    
    // Clear selection state
    badge.textContent = '0 Videos Selected';
    compareBar.classList.add('hidden');
    
    if (state.libraryVideos.length === 0) {
        grid.classList.add('hidden');
        emptyState.classList.remove('hidden');
        return;
    }
    
    grid.classList.remove('hidden');
    emptyState.classList.add('hidden');
    
    grid.innerHTML = '';
    state.libraryVideos.forEach(vid => {
        const card = document.createElement('div');
        card.className = 'library-card glass-panel';
        card.setAttribute('data-id', vid.id);
        card.style.cssText = 'position:relative; border-radius:12px; overflow:hidden; border:1px solid var(--border-color); cursor:pointer;';
        
        card.innerHTML = `
            <div style="position:absolute; top:10px; right:10px; z-index:10; background:rgba(0,0,0,0.5); border-radius:50%; width:28px; height:28px; display:flex; align-items:center; justify-content:center; backdrop-filter:blur(4px);">
                <input type="checkbox" class="library-video-checkbox" data-id="${vid.id}" style="width:16px; height:16px; accent-color:var(--accent-primary); cursor:pointer;">
            </div>
            <div style="height:140px; background:url('${vid.platform === 'youtube' ? 'https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?q=80&w=600&auto=format&fit=crop' : (vid.platform === 'instagram' ? 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?q=80&w=600&auto=format&fit=crop' : 'https://images.unsplash.com/photo-1557804506-669a67965ba0?q=80&w=600&auto=format&fit=crop')}') center/cover no-repeat; position:relative;">
                <span class="badge" style="position:absolute; bottom:10px; left:10px; font-size:0.75rem; text-transform:uppercase; background:rgba(0,0,0,0.7); backdrop-filter:blur(4px); border:none; padding: 0.25rem 0.5rem; color: #fff;">
                    ${vid.platform}
                </span>
            </div>
            <div style="padding:1rem; display:flex; flex-direction:column; gap:0.5rem;">
                <h4 style="margin:0; font-size:0.85rem; font-weight:700; line-height:1.4; color:var(--text-primary); text-overflow:ellipsis; overflow:hidden; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; height:2.5rem;">
                    ${vid.title}
                </h4>
                <p style="margin:0; font-size:0.75rem; color:var(--text-secondary); font-weight:500;">
                    ${vid.channel}
                </p>
                <div style="display:grid; grid-template-columns:repeat(2, 1fr); gap:0.5rem; margin-top:0.5rem; border-top:1px dashed var(--border-color); padding-top:0.5rem;">
                    <div style="display:flex; align-items:center; gap:0.25rem; font-size:0.75rem; color:var(--text-secondary);">
                        <i data-lucide="eye" style="width:12px; height:12px;"></i>
                        <span>${vid.views}</span>
                    </div>
                    <div style="display:flex; align-items:center; gap:0.25rem; font-size:0.75rem; color:var(--text-secondary);">
                        <i data-lucide="heart" style="width:12px; height:12px;"></i>
                        <span>${vid.likes}</span>
                    </div>
                </div>
            </div>
        `;
        
        // Handle card click (toggling checkbox)
        card.addEventListener('click', function(e) {
            if (e.target.tagName === 'INPUT') return; // let checkbox handle it
            const checkbox = this.querySelector('.library-video-checkbox');
            checkbox.checked = !checkbox.checked;
            handleVideoSelectToggle(checkbox);
        });
        
        // Handle checkbox direct toggle
        card.querySelector('.library-video-checkbox').addEventListener('change', function() {
            handleVideoSelectToggle(this);
        });
        
        grid.appendChild(card);
    });
    lucide.createIcons();
}

function handleVideoSelectToggle(checkbox) {
    const vidId = checkbox.getAttribute('data-id');
    const card = document.querySelector(`.library-card[data-id="${vidId}"]`);
    
    if (checkbox.checked) {
        if (state.selectedLibraryVideoIds.length >= 4) {
            checkbox.checked = false;
            alert("You can select a maximum of 4 videos for comparison.");
            return;
        }
        state.selectedLibraryVideoIds.push(vidId);
        if (card) card.classList.add('selected');
    } else {
        state.selectedLibraryVideoIds = state.selectedLibraryVideoIds.filter(id => id !== vidId);
        if (card) card.classList.remove('selected');
    }
    
    updateCompareBarStatus();
}

function updateCompareBarStatus() {
    const badge = document.getElementById('library-count-badge');
    const compareBar = document.getElementById('library-compare-bar');
    const compareBarText = document.getElementById('compare-bar-text');
    const count = state.selectedLibraryVideoIds.length;
    
    badge.textContent = `${count} Video${count !== 1 ? 's' : ''} Selected`;
    
    if (count > 0) {
        compareBar.classList.remove('hidden');
        compareBarText.textContent = `${count} Video${count !== 1 ? 's' : ''} Selected`;
        
        const btn = document.getElementById('btn-compare-library');
        if (count >= 2 && count <= 4) {
            btn.removeAttribute('disabled');
            btn.style.opacity = '1';
        } else {
            btn.setAttribute('disabled', 'true');
            btn.style.opacity = '0.5';
        }
    } else {
        compareBar.classList.add('hidden');
    }
}

function handleLibraryComparison() {
    const count = state.selectedLibraryVideoIds.length;
    if (count < 2 || count > 4) {
        alert("Please select between 2 and 4 videos to compare.");
        return;
    }
    
    const selectedVideos = state.libraryVideos.filter(vid => state.selectedLibraryVideoIds.includes(vid.id));
    const urls = selectedVideos.map(vid => vid.url);
    
    // Inject mock overrides so they resolve exactly matching their library metrics
    const overrides = {};
    selectedVideos.forEach(vid => {
        overrides[vid.url] = {
            views: vid.views,
            likes: vid.likes,
            comments: vid.comments,
            shares: vid.shares
        };
    });
    
    // Hide competitor comparison inputs and results to reset
    document.getElementById('compare-results').classList.add('hidden');
    const loader = document.getElementById('compare-loader');
    loader.classList.remove('hidden');
    
    // Trigger bulk comparison fetch
    fetch('/api/compare-bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urls, overrides })
    })
    .then(res => {
        if (!res.ok) return res.json().then(err => { throw new Error(err.error || "Server error"); });
        return res.json();
    })
    .then(data => {
        setTimeout(() => {
            loader.classList.add('hidden');
            state.comparedVideos = data.videos;
            displayComparisonResults(data.videos);
            
            // Navigate/Scroll smoothly to competitor comparison section
            const compSection = document.getElementById('competitor-comparison');
            if (compSection) {
                compSection.scrollIntoView({ behavior: 'smooth' });
            }
        }, 1500);
    })
    .catch(err => {
        loader.classList.add('hidden');
        console.error("Comparison fetch failed:", err);
        alert("Comparison failed: " + err.message);
    });
}
