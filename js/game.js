/**
 * ============================================================================
 * 6. SANTA ADVENTURE: WINTER RUSH — MAIN GAME CONTROLLER
 * ============================================================================
 */
(function () {
    const LANES = [-2.9, 0, 2.9];
    const HIGH_SCORE_KEY = 'santa_winter_rush_highscore_v2';
    const STATS_KEY = 'santa_winter_rush_stats_v1';
    const SETTINGS_KEY = 'santa_winter_rush_settings_v1';
    const INPUT_BUFFER_MS = 150;

    // ------------------------------------------------------------------------
    // Persistent Settings & Stats
    // ------------------------------------------------------------------------
    const defaultSettings = {
        musicVol: 65,
        sfxVol: 85,
        muted: false,
        quality: 'auto', // 'auto' | 'high' | 'medium' | 'low'
        camSensitivity: 'normal', // 'low' | 'normal' | 'high'
        swipeSensitivity: 'normal', // 'high' (18px) | 'normal' (25px) | 'low' (36px)
        shadows: true,
        reducedSnow: false
    };

    function loadSettings() {
        try {
            const raw = localStorage.getItem(SETTINGS_KEY);
            return raw ? { ...defaultSettings, ...JSON.parse(raw) } : { ...defaultSettings };
        } catch (e) {
            return { ...defaultSettings };
        }
    }

    function saveSettings() {
        try {
            localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
        } catch (e) {}
    }

    const defaultStats = {
        totalRuns: 0,
        totalGifts: 0,
        totalCandies: 0,
        bestCombo: 0,
        topScores: []
    };

    function loadStats() {
        try {
            const raw = localStorage.getItem(STATS_KEY);
            return raw ? { ...defaultStats, ...JSON.parse(raw) } : { ...defaultStats };
        } catch (e) {
            return { ...defaultStats };
        }
    }

    function saveStats() {
        try {
            localStorage.setItem(STATS_KEY, JSON.stringify(stats));
        } catch (e) {}
    }

    const settings = loadSettings();
    const stats = loadStats();

    // ------------------------------------------------------------------------
    // Game State
    // ------------------------------------------------------------------------
    const state = {
        mode: 'START', // 'START' | 'PLAYING' | 'PAUSED' | 'GAMEOVER'
        score: 0,
        highScore: parseInt(localStorage.getItem(HIGH_SCORE_KEY) || '0', 10),
        candies: 0,
        gifts: 0,
        comboStreak: 0,
        bestRunCombo: 0,
        multiplier: 1.0,
        distance: 0,
        speed: 23,
        baseSpeed: 23,
        maxSpeed: 52,
        currentLane: 1,
        targetX: 0,
        isJumping: false,
        jumpVel: 0,
        posY: 0,
        isSliding: false,
        slideTimer: 0,
        squashY: 1.0,
        squashXZ: 1.0,
        hatAngleZ: 0,
        hatVelZ: 0,
        hatAngleX: 0,
        hatVelX: 0,
        prevHatSign: 1,
        runCycle: 0,
        lastStepSin: 0,
        bootSprayTimer: 0,
        cameraShake: 0,
        collectCelebrateTimer: 0,
        waveCounter: 0,
        nextWaveTimer: 0.4,
        lastHazardLane: 1,
        baseFov: 58,
        // Server-managed session tracking
        activeSession: null,
        runElapsedSec: 0,
        maxRunMultiplier: 1.0,
        runEvents: [],
        nextDistMilestone: 250
    };

    const inputBuffer = [];
    function queueInput(action) {
        inputBuffer.push({ action, timestamp: performance.now() });
    }

    // ------------------------------------------------------------------------
    // DOM Elements
    // ------------------------------------------------------------------------
    const canvas = document.getElementById('game-canvas');
    const hudContainer = document.getElementById('hud-container');
    const hudScore = document.getElementById('hud-score');
    const hudBest = document.getElementById('hud-best');
    const hudDistance = document.getElementById('hud-distance');
    const hudCandies = document.getElementById('hud-candies');
    const hudGifts = document.getElementById('hud-gifts');
    const hudMultiplierPill = document.getElementById('hud-multiplier-pill');
    const hudMultiplier = document.getElementById('hud-multiplier');

    const startScreen = document.getElementById('start-screen');
    const startHighscore = document.getElementById('start-highscore');
    const statRuns = document.getElementById('stat-runs');
    const statGifts = document.getElementById('stat-gifts');
    const statCombo = document.getElementById('stat-combo');

    const pauseScreen = document.getElementById('pause-screen');
    const pauseScore = document.getElementById('pause-score');
    const pauseCandies = document.getElementById('pause-candies');
    const pauseGifts = document.getElementById('pause-gifts');
    const pauseDistance = document.getElementById('pause-distance');

    const gameoverScreen = document.getElementById('gameover-screen');
    const finalScoreEl = document.getElementById('final-score');
    const finalCandiesEl = document.getElementById('final-candies');
    const finalGiftsEl = document.getElementById('final-gifts');
    const finalDistanceEl = document.getElementById('final-distance');
    const gameoverHighscoreEl = document.getElementById('gameover-highscore');
    const newRecordBadge = document.getElementById('new-record-badge');
    const bestScorePill = document.getElementById('best-score-pill');
    const bestTrophyIcon = document.getElementById('best-trophy-icon');
    const bestCrownIcon = document.getElementById('best-crown-icon');
    const leaderboardList = document.getElementById('leaderboard-list');

    const settingsModal = document.getElementById('settings-modal');
    const howtoModal = document.getElementById('howto-modal');
    const authModal = document.getElementById('auth-modal');
    const hubModal = document.getElementById('hub-modal');
    const topAccountBar = document.getElementById('top-account-bar');
    const toastLayer = document.getElementById('toast-layer');

    // Settings controls
    const musicSlider = document.getElementById('setting-music-vol');
    const sfxSlider = document.getElementById('setting-sfx-vol');
    const musicValLabel = document.getElementById('setting-music-val');
    const sfxValLabel = document.getElementById('setting-sfx-val');
    const qualitySelect = document.getElementById('setting-quality');
    const camSensSelect = document.getElementById('setting-cam-sens');
    const swipeSensSelect = document.getElementById('setting-swipe-sens');
    const shadowsToggle = document.getElementById('setting-shadows');
    const reducedSnowToggle = document.getElementById('setting-reduced-snow');

    const muteBtn = document.getElementById('mute-btn');
    const iconSoundOn = document.getElementById('icon-sound-on');
    const iconSoundOff = document.getElementById('icon-sound-off');

    const fullscreenBtn = document.getElementById('fullscreen-btn');
    const iconFsEnter = document.getElementById('icon-fs-enter');
    const iconFsExit = document.getElementById('icon-fs-exit');
    const fullscreenBtnLabel = document.getElementById('fullscreen-btn-label');
    const rotateOverlay = document.getElementById('rotate-overlay');

    // ------------------------------------------------------------------------
    // Audio Setup & Mobile Unlock
    // ------------------------------------------------------------------------
    if (window.winterLoader) {
        window.winterLoader.registerTask('pbr_textures', 'Preparing the winter world', 15);
        window.winterLoader.registerTask('audio_engine', 'Loading sounds', 10);
    }
    const audio = new WinterRushAudio();
    audio.setMusicVolume(settings.musicVol / 100);
    audio.setSfxVolume(settings.sfxVol / 100);
    audio.setMuted(settings.muted);
    window.winterLoader?.completeTask('audio_engine');

    function syncMuteIcons() {
        iconSoundOn.classList.toggle('hidden', audio.isMuted);
        iconSoundOff.classList.toggle('hidden', !audio.isMuted);
    }
    syncMuteIcons();

    function unlockMobileAudio() {
        try {
            audio.init();
            if (audio.ctx && audio.ctx.state === 'running') {
                window.removeEventListener('touchstart', unlockMobileAudio);
                window.removeEventListener('pointerdown', unlockMobileAudio);
                window.removeEventListener('click', unlockMobileAudio);
            }
        } catch (err) {}
    }
    window.addEventListener('touchstart', unlockMobileAudio, { passive: true });
    window.addEventListener('pointerdown', unlockMobileAudio, { passive: true });
    window.addEventListener('click', unlockMobileAudio, { passive: true });

    // ------------------------------------------------------------------------
    // Three.js Scene, Camera & Renderer Setup
    // ------------------------------------------------------------------------
    const scene = new THREE.Scene();
    const isMobileDevice = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;

    function computeAdaptiveFOV(aspect) {
        if (aspect >= 1.0) return 58;
        return THREE.MathUtils.clamp(58 + (1.0 - aspect) * 44, 58, 82);
    }

    const initialAspect = window.innerWidth / Math.max(window.innerHeight, 1);
    state.baseFov = computeAdaptiveFOV(initialAspect);
    const camera = new THREE.PerspectiveCamera(state.baseFov, initialAspect, 0.1, 240);
    camera.position.set(0, 5.25, 10.2);

    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({
            canvas,
            antialias: !isMobileDevice,
            powerPreference: 'high-performance'
        });
    } catch (err) {
        const startEl = document.getElementById('start-screen');
        if (startEl) {
            startEl.innerHTML = `
                <div class="glass-panel rounded-3xl p-6 max-w-sm m-auto text-center text-white">
                    <h2 class="text-lg font-extrabold text-amber-300 mb-2">WebGL Unavailable</h2>
                    <p class="text-xs text-slate-300">Your browser or device does not currently support 3D WebGL rendering. Please enable hardware acceleration or try a modern browser.</p>
                </div>
            `;
        }
        return;
    }
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = settings.shadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    // Shared PBR Materials
    const snowMaps = PBRTextureFactory.createGlisteningSnowMaps();
    const velvetMaps = PBRTextureFactory.createVelvetFabricMaps();
    const sherpaBump = PBRTextureFactory.createSherpaFurBump();
    const candyStripeTex = PBRTextureFactory.createCandyStripeTexture();

    const sharedMaterials = {
        velvetMaps,
        sherpaBump,
        matRunwaySnow: new THREE.MeshStandardMaterial({
            map: snowMaps.map,
            bumpMap: snowMaps.bumpMap,
            bumpScale: 0.04,
            roughnessMap: snowMaps.roughnessMap,
            roughness: 0.65,
            metalness: 0.08
        }),
        matSideSnow: new THREE.MeshStandardMaterial({
            color: 0xdbeafe,
            bumpMap: sherpaBump,
            bumpScale: 0.05,
            roughness: 0.88
        }),
        matGoldMetallic: new THREE.MeshStandardMaterial({
            color: 0xfbbf24,
            roughness: 0.22,
            metalness: 0.9,
            emissive: 0x78350f,
            emissiveIntensity: 0.28
        }),
        matCandyGloss: new THREE.MeshPhysicalMaterial({
            map: candyStripeTex,
            roughness: 0.16,
            metalness: 0.05,
            clearcoat: 0.9,
            clearcoatRoughness: 0.1
        }),
        matSherpaFur: new THREE.MeshStandardMaterial({
            color: 0xffffff,
            bumpMap: sherpaBump,
            bumpScale: 0.045,
            roughness: 0.92
        })
    };

    const env = new WinterEnvironment(scene, sharedMaterials, isMobileDevice);
    const santa = createDetailedSanta(sharedMaterials);
    scene.add(santa.root);
    const entities = new EntityManager(scene, sharedMaterials, LANES);
    window.winterLoader?.completeTask('pbr_textures');

    // ------------------------------------------------------------------------
    // Graphics Quality & Adaptive Performance
    // ------------------------------------------------------------------------
    const perfMonitor = { frames: 0, elapsed: 0, tier: 0 };

    function applyGraphicsSettings() {
        renderer.shadowMap.enabled = settings.shadows;
        env.moonLight.castShadow = settings.shadows;

        let snowRatio = settings.reducedSnow ? 0.35 : 1.0;
        let maxDpr = 2;

        if (settings.quality === 'low') {
            snowRatio = Math.min(snowRatio, 0.35);
            maxDpr = 1;
            env.moonLight.shadow.mapSize.set(512, 512);
        } else if (settings.quality === 'medium') {
            snowRatio = Math.min(snowRatio, 0.65);
            maxDpr = 1.5;
            env.moonLight.shadow.mapSize.set(512, 512);
        } else if (settings.quality === 'high') {
            maxDpr = 2;
            env.moonLight.shadow.mapSize.set(1024, 1024);
        } else {
            // Auto
            maxDpr = perfMonitor.tier >= 2 ? 1 : 2;
        }

        if (env.moonLight.shadow.map) {
            env.moonLight.shadow.map.dispose();
            env.moonLight.shadow.map = null;
        }
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
        env.setSnowDensity(snowRatio);
    }

    function updateAdaptivePerformance(dt) {
        if (settings.quality !== 'auto') return;
        perfMonitor.frames++;
        perfMonitor.elapsed += dt;
        if (perfMonitor.elapsed < 1.2) return;

        const fps = perfMonitor.frames / perfMonitor.elapsed;
        perfMonitor.frames = 0;
        perfMonitor.elapsed = 0;

        if (fps < 48 && perfMonitor.tier === 0) {
            perfMonitor.tier = 1;
            env.setSnowDensity(settings.reducedSnow ? 0.3 : 0.55);
            env.moonLight.shadow.mapSize.set(512, 512);
            if (env.moonLight.shadow.map) {
                env.moonLight.shadow.map.dispose();
                env.moonLight.shadow.map = null;
            }
        } else if (fps < 40 && perfMonitor.tier === 1) {
            perfMonitor.tier = 2;
            env.setSnowDensity(0.3);
            renderer.setPixelRatio(1);
        }
    }

    // ------------------------------------------------------------------------
    // UI Helpers & Stats Rendering
    // ------------------------------------------------------------------------
    function refreshStartStats() {
        startHighscore.textContent = state.highScore.toLocaleString();
        statRuns.textContent = stats.totalRuns.toLocaleString();
        statGifts.textContent = stats.totalGifts.toLocaleString();
        statCombo.textContent = `${stats.bestCombo}x`;
    }

    function renderLeaderboard(currentScore) {
        if (!leaderboardList) return;
        const scores = stats.topScores || [];
        if (scores.length === 0) {
            leaderboardList.innerHTML = '<div class="text-xs text-slate-400 py-1">Complete runs to record your top scores.</div>';
            return;
        }
        leaderboardList.innerHTML = scores
            .slice(0, 3)
            .map((entry, idx) => {
                const isCurrent = entry.score === currentScore && idx === 0;
                return `
                    <div class="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg ${isCurrent ? 'bg-amber-400/15 text-amber-200 border border-amber-300/25' : 'bg-white/5 text-slate-300'}">
                        <span class="font-bold">#${idx + 1}</span>
                        <span class="font-extrabold tabular-nums">${entry.score.toLocaleString()}</span>
                        <span class="text-[10px] text-slate-400">${entry.gifts || 0} gifts</span>
                    </div>
                `;
            })
            .join('');
    }

    function showFloatingToast(text, colorClass = 'text-amber-300') {
        const el = document.createElement('div');
        el.className = `cheer-toast absolute top-1/3 left-1/2 font-extrabold text-xl sm:text-2xl ${colorClass} drop-shadow-[0_4px_14px_rgba(0,0,0,0.9)] whitespace-nowrap`;
        el.textContent = text;
        toastLayer.appendChild(el);
        setTimeout(() => el.remove(), 1350);
    }

    function bumpElement(el) {
        el.classList.remove('hud-bump');
        void el.offsetWidth;
        el.classList.add('hud-bump');
    }

    const lastHud = { score: -1, best: -1, dist: -1, candies: -1, gifts: -1, mult: -1 };

    function updateHUD(force = false) {
        const s = Math.floor(state.score);
        const d = Math.floor(state.distance);
        if (force || s !== lastHud.score) {
            lastHud.score = s;
            hudScore.textContent = s.toLocaleString();
        }
        if (force || state.highScore !== lastHud.best) {
            lastHud.best = state.highScore;
            hudBest.textContent = state.highScore.toLocaleString();
        }
        if (force || d !== lastHud.dist) {
            lastHud.dist = d;
            hudDistance.textContent = `${d}m`;
        }
        if (force || state.candies !== lastHud.candies) {
            lastHud.candies = state.candies;
            hudCandies.textContent = state.candies.toLocaleString();
        }
        if (force || state.gifts !== lastHud.gifts) {
            lastHud.gifts = state.gifts;
            hudGifts.textContent = state.gifts.toLocaleString();
        }
        if (force || state.multiplier !== lastHud.mult) {
            lastHud.mult = state.multiplier;
            hudMultiplier.textContent = `${state.multiplier.toFixed(1)}x`;
            const hasMult = state.multiplier > 1.0;
            hudMultiplierPill.classList.toggle('border-amber-300/50', hasMult);
            hudMultiplierPill.classList.toggle('bg-amber-500/20', hasMult);
        }
    }

    // ------------------------------------------------------------------------
    // Wave Spawner (Smart Pacing & Calculated Escape Windows)
    // ------------------------------------------------------------------------
    function spawnSequentialWave() {
        state.waveCounter++;
        const spawnZ = -132;

        const candidateLanes = [0, 1, 2].filter(l => l !== state.lastHazardLane);
        const hazardLane = candidateLanes[Math.floor(Math.random() * candidateLanes.length)];
        state.lastHazardLane = hazardLane;

        const rollSpeed = 9.5 + (state.speed - state.baseSpeed) * 0.38;
        entities.spawnGiantSnowball(hazardLane, spawnZ, rollSpeed);
        audio.playSnowballApproachRumble();

        const isRiskReward = Math.random() < 0.55;
        const candyLane = isRiskReward ? hazardLane : [0, 1, 2].find(l => l !== hazardLane);
        const candyStartZ = isRiskReward ? spawnZ + 14 : spawnZ + 4;
        for (let i = 0; i < 3; i++) {
            entities.spawnCandy(candyLane, candyStartZ - i * 2.5, 1.1);
        }

        if (state.waveCounter % 3 === 0) {
            const safeLanes = [0, 1, 2].filter(l => l !== hazardLane);
            const childLane = safeLanes[Math.floor(Math.random() * safeLanes.length)];
            entities.spawnChildInGiftZone(childLane, spawnZ - 6);
        }

        const closingSpeed = state.speed + rollSpeed;
        const minSafeDistance = closingSpeed * 0.72;
        state.nextWaveTimer = Math.max(0.68, minSafeDistance / state.speed);
    }

    // ------------------------------------------------------------------------
    // Game Lifecycle: Start, Pause, Resume, Return to Menu, Game Over
    // ------------------------------------------------------------------------
    function startNewGame() {
        audio.init();
        audio.playMoveWhoosh(1.25);
        audio.startMusic();

        entities.clearAll();
        env.populateInitialScenery();
        inputBuffer.length = 0;

        state.mode = 'PLAYING';
        state.score = 0;
        state.candies = 0;
        state.gifts = 0;
        state.comboStreak = 0;
        state.bestRunCombo = 0;
        state.multiplier = 1.0;
        state.distance = 0;
        state.speed = state.baseSpeed;
        state.currentLane = 1;
        state.targetX = LANES[1];
        state.isJumping = false;
        state.jumpVel = 0;
        state.posY = 0;
        state.isSliding = false;
        state.slideTimer = 0;
        state.squashY = 1.0;
        state.squashXZ = 1.0;
        state.hatAngleZ = 0;
        state.hatVelZ = 0;
        state.cameraShake = 0;
        state.collectCelebrateTimer = 0;
        state.waveCounter = 0;
        state.nextWaveTimer = 0.45;
        state.activeSession = null;
        state.runElapsedSec = 0;
        state.maxRunMultiplier = 1.0;
        state.runEvents = [];
        state.nextDistMilestone = 250;

        if (window.santaApi) {
            window.santaApi.startGameSession()
                .then(sess => {
                    if (state.mode === 'PLAYING' || state.mode === 'PAUSED') {
                        state.activeSession = sess;
                    }
                })
                .catch(() => {
                    // Graceful fallback to local/guest play when backend is unavailable
                });
        }

        santa.root.position.set(0, 0, 0);
        santa.root.rotation.y = 0; // Starts facing player, then turns 180 deg to face the rolling snowballs
        santa.squashGroup.scale.set(1, 1, 1);
        santa.bodyGroup.rotation.set(0, 0, 0);

        updateHUD(true);
        startScreen.classList.add('hidden');
        pauseScreen.classList.add('hidden');
        gameoverScreen.classList.add('hidden');
        settingsModal.classList.add('hidden');
        howtoModal.classList.add('hidden');
        if (authModal) authModal.classList.add('hidden');
        if (topAccountBar) topAccountBar.classList.add('hidden');
        hudContainer.classList.remove('hidden');
    }

    function pauseGame() {
        if (state.mode !== 'PLAYING') return;
        state.mode = 'PAUSED';
        audio.playButtonClick();
        audio.pauseMusic(true);

        pauseScore.textContent = Math.floor(state.score).toLocaleString();
        pauseCandies.textContent = state.candies.toLocaleString();
        pauseGifts.textContent = state.gifts.toLocaleString();
        pauseDistance.textContent = `${Math.floor(state.distance)}m`;

        pauseScreen.classList.remove('hidden');
    }

    function resumeGame() {
        if (state.mode !== 'PAUSED') return;
        audio.playButtonClick();
        audio.pauseMusic(false);
        inputBuffer.length = 0;
        pauseScreen.classList.add('hidden');
        settingsModal.classList.add('hidden');
        state.mode = 'PLAYING';
    }

    function returnToMainMenu() {
        audio.playButtonClick();
        audio.stopMusic();
        entities.clearAll();
        env.populateInitialScenery();
        inputBuffer.length = 0;

        state.mode = 'START';
        state.posY = 0;
        state.isJumping = false;
        state.isSliding = false;
        santa.root.position.set(0, 0, 0);
        santa.root.rotation.y = 0; // Face player on Main Menu
        santa.squashGroup.scale.set(1, 1, 1);
        santa.bodyGroup.rotation.set(0, 0, 0);

        refreshStartStats();
        hudContainer.classList.add('hidden');
        pauseScreen.classList.add('hidden');
        gameoverScreen.classList.add('hidden');
        settingsModal.classList.add('hidden');
        howtoModal.classList.add('hidden');
        if (topAccountBar) topAccountBar.classList.remove('hidden');
        startScreen.classList.remove('hidden');
    }

    function triggerGameOver() {
        state.mode = 'GAMEOVER';
        state.cameraShake = 0.72;
        audio.pauseMusic(true);
        audio.playSnowballShatter();
        setTimeout(() => audio.playGameOverStinger(), 220);

        entities.spawnParticles(
            santa.root.position.x,
            santa.root.position.y + 1.1,
            santa.root.position.z,
            0xffffff,
            42,
            1.65,
            0.13
        );

        const finalScore = Math.floor(state.score);
        let isNewRecord = false;
        if (finalScore > state.highScore) {
            state.highScore = finalScore;
            localStorage.setItem(HIGH_SCORE_KEY, String(state.highScore));
            isNewRecord = true;
        }

        // Update persistent stats & leaderboard
        stats.totalRuns++;
        stats.totalGifts += state.gifts;
        stats.totalCandies += state.candies;
        if (state.bestRunCombo > stats.bestCombo) {
            stats.bestCombo = state.bestRunCombo;
        }
        stats.topScores.push({ score: finalScore, gifts: state.gifts, date: Date.now() });
        stats.topScores.sort((a, b) => b.score - a.score);
        stats.topScores = stats.topScores.slice(0, 5);
        saveStats();
        refreshStartStats();

        finalScoreEl.textContent = finalScore.toLocaleString();
        finalCandiesEl.textContent = state.candies.toLocaleString();
        finalGiftsEl.textContent = state.gifts.toLocaleString();
        finalDistanceEl.textContent = `${Math.floor(state.distance)}m`;
        gameoverHighscoreEl.textContent = state.highScore.toLocaleString();

        newRecordBadge.classList.toggle('hidden', !isNewRecord);
        bestCrownIcon.classList.toggle('hidden', !isNewRecord);
        bestTrophyIcon.classList.toggle('hidden', isNewRecord);
        bestScorePill.classList.toggle('border-amber-300/60', isNewRecord);
        bestScorePill.classList.toggle('bg-amber-400/20', isNewRecord);
        renderLeaderboard(finalScore);

        hudContainer.classList.add('hidden');
        if (topAccountBar) topAccountBar.classList.remove('hidden');

        // Submit verified run to backend if session was issued, otherwise preserve local progress
        const runPayload = {
            score: finalScore,
            candies: state.candies,
            gifts: state.gifts,
            distance: Number(state.distance.toFixed(2)),
            duration: Number(Math.max(0.6, state.runElapsedSec).toFixed(2)),
            maxMultiplier: state.maxRunMultiplier,
            maxCombo: state.bestRunCombo,
            events: state.runEvents.slice(0, 100)
        };

        if (window.santaApi && state.activeSession) {
            window.santaApi.finishGameSession({
                sessionId: state.activeSession.sessionId,
                sessionToken: state.activeSession.sessionToken,
                ...runPayload
            }).then(res => {
                if (res?.unlockedAchievements?.length) {
                    res.unlockedAchievements.forEach((ach, idx) => {
                        setTimeout(() => showFloatingToast(`${ach.icon} ${ach.name}`, 'text-emerald-300'), idx * 700);
                    });
                }
                if (window.santaAuth) window.santaAuth.refresh();
            }).catch(() => {
                window.santaApi.queueFailedRun(runPayload);
            });
        }

        setTimeout(() => {
            if (state.mode === 'GAMEOVER') {
                gameoverScreen.classList.remove('hidden');
            }
        }, 380);
    }

    // ------------------------------------------------------------------------
    // Input Handling (Keyboard + Touch/Swipe)
    // ------------------------------------------------------------------------
    function executeBufferedInputs() {
        const now = performance.now();
        while (inputBuffer.length > 0 && now - inputBuffer[0].timestamp > INPUT_BUFFER_MS) {
            inputBuffer.shift();
        }
        if (inputBuffer.length === 0) return;

        const next = inputBuffer[0];
        if (next.action === 'LEFT') {
            if (state.currentLane > 0) {
                state.currentLane--;
                state.targetX = LANES[state.currentLane];
                state.hatVelZ += 7.5;
                audio.playMoveWhoosh(1.08);
            }
            inputBuffer.shift();
        } else if (next.action === 'RIGHT') {
            if (state.currentLane < 2) {
                state.currentLane++;
                state.targetX = LANES[state.currentLane];
                state.hatVelZ -= 7.5;
                audio.playMoveWhoosh(1.08);
            }
            inputBuffer.shift();
        } else if (next.action === 'JUMP') {
            if (!state.isJumping) {
                state.isJumping = true;
                state.isSliding = false;
                state.jumpVel = 15.8;
                state.squashY = 1.26;
                state.squashXZ = 0.84;
                state.hatVelX -= 8.0;
                audio.playJump();
                inputBuffer.shift();
            }
        } else if (next.action === 'SLIDE') {
            if (state.isJumping) {
                state.jumpVel = -26;
            }
            state.isSliding = true;
            state.slideTimer = 0.65;
            state.squashY = 0.72;
            state.squashXZ = 1.22;
            audio.playSlide();
            inputBuffer.shift();
        }
    }

    function isAnyModalOpen() {
        return !settingsModal.classList.contains('hidden') ||
            !howtoModal.classList.contains('hidden') ||
            (authModal && !authModal.classList.contains('hidden')) ||
            (hubModal && !hubModal.classList.contains('hidden'));
    }

    window.addEventListener('keydown', (e) => {
        const tag = e.target?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

        if (e.code === 'Escape' || e.code === 'KeyP') {
            if (isAnyModalOpen()) {
                settingsModal.classList.add('hidden');
                howtoModal.classList.add('hidden');
                if (authModal) authModal.classList.add('hidden');
                return;
            }
            if (state.mode === 'PLAYING') {
                pauseGame();
                return;
            } else if (state.mode === 'PAUSED') {
                resumeGame();
                return;
            }
        }

        if (isAnyModalOpen()) return;

        if ((state.mode === 'START' || state.mode === 'GAMEOVER') && (e.code === 'Space' || e.code === 'Enter')) {
            e.preventDefault();
            startNewGame();
            return;
        }
        if (state.mode !== 'PLAYING') return;

        switch (e.code) {
            case 'ArrowLeft':
            case 'KeyA':
                queueInput('LEFT');
                break;
            case 'ArrowRight':
            case 'KeyD':
                queueInput('RIGHT');
                break;
            case 'ArrowUp':
            case 'KeyW':
            case 'Space':
                e.preventDefault();
                queueInput('JUMP');
                break;
            case 'ArrowDown':
            case 'KeyS':
                queueInput('SLIDE');
                break;
        }
    });

    // Mobile Touch Swipe Detection
    let touchStartX = 0;
    let touchStartY = 0;
    let touchConsumed = false;

    function getSwipeThreshold() {
        if (settings.swipeSensitivity === 'high') return 18;
        if (settings.swipeSensitivity === 'low') return 36;
        return 25;
    }

    canvas.addEventListener('touchstart', (e) => {
        unlockMobileAudio();
        if (e.touches.length > 0) {
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
            touchConsumed = false;
        }
    }, { passive: true });

    canvas.addEventListener('touchmove', (e) => {
        if (e.cancelable) e.preventDefault();
        if (state.mode !== 'PLAYING' || touchConsumed || e.touches.length === 0) return;
        const dx = e.touches[0].clientX - touchStartX;
        const dy = e.touches[0].clientY - touchStartY;
        if (Math.max(Math.abs(dx), Math.abs(dy)) >= getSwipeThreshold()) {
            touchConsumed = true;
            if (Math.abs(dx) > Math.abs(dy)) {
                queueInput(dx < 0 ? 'LEFT' : 'RIGHT');
            } else {
                queueInput(dy < 0 ? 'JUMP' : 'SLIDE');
            }
        }
    }, { passive: false });

    // ------------------------------------------------------------------------
    // UI Button & Settings Event Bindings
    // ------------------------------------------------------------------------
    document.getElementById('play-btn').addEventListener('click', startNewGame);
    document.getElementById('restart-btn').addEventListener('click', startNewGame);
    document.getElementById('pause-btn').addEventListener('click', pauseGame);
    document.getElementById('resume-btn').addEventListener('click', resumeGame);
    document.getElementById('pause-restart-btn').addEventListener('click', startNewGame);
    document.getElementById('pause-menu-btn').addEventListener('click', returnToMainMenu);
    document.getElementById('gameover-menu-btn').addEventListener('click', returnToMainMenu);

    document.getElementById('open-settings-btn').addEventListener('click', () => {
        audio.init();
        audio.playButtonClick();
        settingsModal.classList.remove('hidden');
    });
    document.getElementById('pause-settings-btn').addEventListener('click', () => {
        audio.playButtonClick();
        settingsModal.classList.remove('hidden');
    });
    document.getElementById('close-settings-btn').addEventListener('click', () => {
        audio.playButtonClick();
        settingsModal.classList.add('hidden');
    });

    document.getElementById('open-howto-btn').addEventListener('click', () => {
        audio.init();
        audio.playButtonClick();
        howtoModal.classList.remove('hidden');
    });
    document.getElementById('close-howto-btn').addEventListener('click', () => {
        audio.playButtonClick();
        howtoModal.classList.add('hidden');
    });

    muteBtn.addEventListener('click', () => {
        audio.init();
        const muted = audio.toggleMute();
        settings.muted = muted;
        saveSettings();
        syncMuteIcons();
    });

    // Populate Settings UI from persisted state
    function syncSettingsUI() {
        musicSlider.value = settings.musicVol;
        sfxSlider.value = settings.sfxVol;
        musicValLabel.textContent = `${settings.musicVol}%`;
        sfxValLabel.textContent = `${settings.sfxVol}%`;
        qualitySelect.value = settings.quality;
        camSensSelect.value = settings.camSensitivity;
        swipeSensSelect.value = settings.swipeSensitivity;
        shadowsToggle.checked = settings.shadows;
        reducedSnowToggle.checked = settings.reducedSnow;
    }
    syncSettingsUI();

    musicSlider.addEventListener('input', (e) => {
        settings.musicVol = parseInt(e.target.value, 10);
        musicValLabel.textContent = `${settings.musicVol}%`;
        audio.setMusicVolume(settings.musicVol / 100);
        saveSettings();
    });
    sfxSlider.addEventListener('input', (e) => {
        settings.sfxVol = parseInt(e.target.value, 10);
        sfxValLabel.textContent = `${settings.sfxVol}%`;
        audio.setSfxVolume(settings.sfxVol / 100);
        saveSettings();
    });
    qualitySelect.addEventListener('change', (e) => {
        settings.quality = e.target.value;
        saveSettings();
        applyGraphicsSettings();
    });
    camSensSelect.addEventListener('change', (e) => {
        settings.camSensitivity = e.target.value;
        saveSettings();
    });
    swipeSensSelect.addEventListener('change', (e) => {
        settings.swipeSensitivity = e.target.value;
        saveSettings();
    });
    shadowsToggle.addEventListener('change', (e) => {
        settings.shadows = e.target.checked;
        saveSettings();
        applyGraphicsSettings();
    });
    reducedSnowToggle.addEventListener('change', (e) => {
        settings.reducedSnow = e.target.checked;
        saveSettings();
        applyGraphicsSettings();
    });

    // ------------------------------------------------------------------------
    // Fullscreen (Default on First Gesture) & Mobile Landscape-Only Guard
    // ------------------------------------------------------------------------
    let userExitedFullscreen = false;

    function getFullscreenElement() {
        return document.fullscreenElement || document.webkitFullscreenElement || null;
    }

    function enterFullscreen() {
        if (getFullscreenElement()) return;
        const el = document.documentElement;
        const req = el.requestFullscreen || el.webkitRequestFullscreen;
        if (typeof req === 'function') {
            Promise.resolve(req.call(el)).then(() => {
                if (isMobileDevice && screen.orientation && typeof screen.orientation.lock === 'function') {
                    screen.orientation.lock('landscape').catch(() => {});
                }
            }).catch(() => {});
        }
    }

    function exitFullscreen() {
        if (!getFullscreenElement()) return;
        const ex = document.exitFullscreen || document.webkitExitFullscreen;
        if (typeof ex === 'function') {
            Promise.resolve(ex.call(document)).catch(() => {});
        }
    }

    function syncFullscreenUI() {
        const isFs = Boolean(getFullscreenElement());
        if (iconFsEnter) iconFsEnter.classList.toggle('hidden', isFs);
        if (iconFsExit) iconFsExit.classList.toggle('hidden', !isFs);
        if (fullscreenBtnLabel) fullscreenBtnLabel.textContent = isFs ? 'EXIT' : 'FULL';
    }

    if (fullscreenBtn) {
        fullscreenBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            audio.init();
            audio.playButtonClick();
            if (getFullscreenElement()) {
                userExitedFullscreen = true;
                exitFullscreen();
            } else {
                userExitedFullscreen = false;
                enterFullscreen();
            }
        });
    }

    document.addEventListener('fullscreenchange', syncFullscreenUI);
    document.addEventListener('webkitfullscreenchange', syncFullscreenUI);

    function autoEnterDefaultFullscreen() {
        if (!userExitedFullscreen && !getFullscreenElement()) {
            enterFullscreen();
        }
    }

    window.addEventListener('pointerdown', autoEnterDefaultFullscreen, { once: true, passive: true });

    function updateOrientationLock() {
        if (!rotateOverlay) return;
        const isPortraitMobile = isMobileDevice && window.innerHeight > window.innerWidth;
        rotateOverlay.classList.toggle('hidden', !isPortraitMobile);
        if (isPortraitMobile && state.mode === 'PLAYING') {
            pauseGame();
        }
    }

    function handleViewportResize() {
        const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
        state.baseFov = computeAdaptiveFOV(aspect);
        camera.aspect = aspect;
        camera.fov = state.baseFov;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
        updateOrientationLock();
    }

    window.addEventListener('resize', handleViewportResize);
    window.addEventListener('orientationchange', () => setTimeout(handleViewportResize, 120));
    updateOrientationLock();
    canvas.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });

    // Auto-pause & suspend audio if app/tab becomes inactive (mobile/Capacitor ready)
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            if (state.mode === 'PLAYING') pauseGame();
            if (audio.ctx && audio.ctx.state === 'running') {
                audio.ctx.suspend().catch(() => {});
            }
        } else if (audio.ctx && audio.ctx.state === 'suspended' && !audio.isMuted) {
            audio.ctx.resume().catch(() => {});
        }
    });
    window.addEventListener('pagehide', () => {
        if (state.mode === 'PLAYING') pauseGame();
    });

    // ------------------------------------------------------------------------
    // Main Simulation Loop
    // ------------------------------------------------------------------------
    env.populateInitialScenery();
    applyGraphicsSettings();
    refreshStartStats();

    const clock = new THREE.Clock();

    function animate() {
        requestAnimationFrame(animate);
        const rawDt = Math.min(clock.getDelta(), 0.05);
        const isPaused = state.mode === 'PAUSED';
        const dt = isPaused ? 0 : rawDt;
        const time = clock.elapsedTime;

        if (!isPaused) {
            updateAdaptivePerformance(dt);
            env.update(dt, time, state.speed, santa.root.position.x, state.mode === 'PLAYING');
        }

        // START SCREEN: LIVE 3D ORBITAL SHOWCASE (Santa faces the player)
        if (state.mode === 'START') {
            santa.root.rotation.y = 0;
            santa.root.position.set(0, 0, 0);
            santa.updateAnimation({
                mode: 'START',
                dt,
                time,
                runCycle: state.runCycle,
                lateralVel: 0,
                isJumping: false,
                jumpVel: 0,
                isSliding: false,
                celebrateTimer: 0
            });
            santa.hatTipPivot.rotation.z = Math.sin(time * 2.0) * 0.12;

            const orbitAngle = Math.sin(time * 0.42) * 0.68;
            const radius = 8.4;
            camera.position.x = Math.sin(orbitAngle) * radius;
            camera.position.z = Math.cos(orbitAngle) * radius;
            camera.position.y = 3.8 + Math.sin(time * 0.7) * 0.25;
            camera.lookAt(0, 1.45, -1.5);
        }

        // GAME OVER: Collision Stumble Reaction
        if (state.mode === 'GAMEOVER') {
            santa.updateAnimation({
                mode: 'GAMEOVER',
                dt: rawDt,
                time,
                runCycle: state.runCycle,
                lateralVel: 0,
                isJumping: false,
                jumpVel: 0,
                isSliding: false,
                celebrateTimer: 0
            });
            santa.hatTipPivot.rotation.z += Math.sin(time * 12) * 0.06;
        }

        // ACTIVE GAMEPLAY LOOP
        if (state.mode === 'PLAYING') {
            executeBufferedInputs();

            // Smoothly turn Santa 180 deg when run starts so he faces the rolling snowballs (-Z)
            if (santa.root.rotation.y < Math.PI) {
                santa.root.rotation.y = Math.min(Math.PI, santa.root.rotation.y + dt * 9.5);
            }

            state.runElapsedSec += dt;
            state.distance += state.speed * dt;
            if (state.distance >= state.nextDistMilestone) {
                state.runEvents.push({ t: Number(state.runElapsedSec.toFixed(2)), type: 'distance_milestone', val: state.nextDistMilestone });
                state.nextDistMilestone += 250;
            }
            state.speed = Math.min(state.maxSpeed, state.baseSpeed + state.distance * 0.01);
            state.score += state.speed * dt * 0.6 * state.multiplier;

            const prevX = santa.root.position.x;
            const stiffness = 18;
            santa.root.position.x += (state.targetX - santa.root.position.x) * Math.min(1, dt * stiffness);
            const lateralVel = (santa.root.position.x - prevX) / Math.max(dt, 0.001);

            if (state.isJumping) {
                state.posY += state.jumpVel * dt;
                state.jumpVel -= 42 * dt;
                if (state.posY <= 0) {
                    state.posY = 0;
                    state.isJumping = false;
                    state.jumpVel = 0;
                    state.squashY = 0.76;
                    state.squashXZ = 1.2;
                    state.hatVelX += 7.5;
                    audio.playSnowStep();
                    entities.spawnParticles(santa.root.position.x, 0.1, 0, 0xffffff, 8, 0.5, 0.08);
                }
            }
            santa.root.position.y = state.posY;

            state.squashY += (1.0 - state.squashY) * Math.min(1, dt * 14);
            state.squashXZ += (1.0 - state.squashXZ) * Math.min(1, dt * 14);
            santa.squashGroup.scale.set(state.squashXZ, state.squashY, state.squashXZ);

            if (state.isSliding) {
                state.slideTimer -= dt;
                if (state.slideTimer <= 0) {
                    state.isSliding = false;
                    santa.bodyGroup.rotation.x = 0;
                }
            }

            if (state.collectCelebrateTimer > 0) {
                state.collectCelebrateTimer = Math.max(0, state.collectCelebrateTimer - dt);
            }

            const cycleRate = 10.5 + (state.speed - state.baseSpeed) * 0.22;
            state.runCycle += dt * cycleRate;
            const stepSin = Math.sin(state.runCycle);

            if (!state.isJumping && !state.isSliding) {
                if ((state.lastStepSin < 0 && stepSin >= 0) || (state.lastStepSin > 0 && stepSin <= 0)) {
                    audio.playSnowStep();
                }
                state.bootSprayTimer += dt;
                if (state.bootSprayTimer > 0.065) {
                    state.bootSprayTimer = 0;
                    entities.spawnParticles(
                        santa.root.position.x + (Math.random() - 0.5) * 0.5,
                        0.12,
                        0.25,
                        0xf1f5f9,
                        2,
                        0.35,
                        0.07
                    );
                }
            }
            state.lastStepSin = stepSin;

            santa.updateAnimation({
                mode: 'PLAYING',
                dt,
                time,
                runCycle: state.runCycle,
                lateralVel,
                isJumping: state.isJumping,
                jumpVel: state.jumpVel,
                isSliding: state.isSliding,
                celebrateTimer: state.collectCelebrateTimer
            });

            // Soft-Body Hat Spring Simulation + Golden Bell Audio Trigger
            const hatTargetZ = THREE.MathUtils.clamp(-lateralVel * 0.04 + Math.sin(state.runCycle * 0.5) * 0.22, -0.65, 0.65);
            const hatForceZ = (hatTargetZ - state.hatAngleZ) * 48 - state.hatVelZ * 6.5;
            state.hatVelZ += hatForceZ * dt;
            state.hatAngleZ += state.hatVelZ * dt;

            const hatForceX = (0.18 - state.hatAngleX) * 42 - state.hatVelX * 6.0;
            state.hatVelX += hatForceX * dt;
            state.hatAngleX += state.hatVelX * dt;

            santa.hatTipPivot.rotation.z = state.hatAngleZ;
            santa.hatTipPivot.rotation.x = state.hatAngleX;

            const currentHatSign = Math.sign(state.hatVelZ);
            if (currentHatSign !== state.prevHatSign && Math.abs(state.hatAngleZ) > 0.18) {
                audio.playHatBellJingle(Math.abs(state.hatAngleZ) * 3.2);
            }
            state.prevHatSign = currentHatSign;

            // Wave Spawner
            state.nextWaveTimer -= dt;
            if (state.nextWaveTimer <= 0) {
                spawnSequentialWave();
            }

            // Update Giant Rolling Snowballs
            const hazards = entities.hazards;
            for (let i = hazards.length - 1; i >= 0; i--) {
                const h = hazards[i];
                const totalAdvance = (state.speed + h.rollSpeed) * dt;
                h.mesh.position.z += totalAdvance;
                h.mesh.rotation.x += totalAdvance / h.radius;
                h.bouncePhase += dt * 11;
                h.mesh.position.y = h.radius + Math.abs(Math.sin(h.bouncePhase)) * 0.14;

                h.trailTimer += dt;
                if (h.trailTimer > 0.085) {
                    h.trailTimer = 0;
                    entities.spawnParticles(
                        h.mesh.position.x + (Math.random() - 0.5) * 1.1,
                        0.18,
                        h.mesh.position.z - h.radius * 0.75,
                        0xe2e8f0,
                        2,
                        0.38,
                        0.08
                    );
                }

                const dz = Math.abs(h.mesh.position.z - santa.root.position.z);
                const dx = Math.abs(h.mesh.position.x - santa.root.position.x);
                const snowballTopY = h.radius * 1.82;

                if (dz < h.radius * 0.82 && dx < 1.08 && santa.root.position.y < snowballTopY - 0.2) {
                    triggerGameOver();
                    break;
                }

                if (h.mesh.position.z > 18) {
                    scene.remove(h.mesh);
                    hazards.splice(i, 1);
                }
            }

            // Update Candies
            const collectibles = entities.collectibles;
            for (let i = collectibles.length - 1; i >= 0; i--) {
                const c = collectibles[i];
                c.mesh.position.z += state.speed * dt;
                c.mesh.rotation.y += dt * 3.6;
                c.mesh.position.y = c.baseY + Math.sin(time * 4.8 + c.phase) * 0.15;

                const dz = Math.abs(c.mesh.position.z - santa.root.position.z);
                const dx = Math.abs(c.mesh.position.x - santa.root.position.x);
                const dy = Math.abs(c.mesh.position.y - (santa.root.position.y + 1.0));

                if (!c.collected && dz < 1.25 && dx < 1.15 && dy < 1.35) {
                    c.collected = true;
                    state.candies++;
                    state.comboStreak++;
                    if (state.comboStreak > state.bestRunCombo) {
                        state.bestRunCombo = state.comboStreak;
                    }
                    state.multiplier = Math.min(5.0, 1.0 + Math.floor(state.comboStreak / 3) * 0.5);
                    if (state.multiplier > state.maxRunMultiplier) {
                        state.maxRunMultiplier = state.multiplier;
                    }
                    if (state.candies % 10 === 0) {
                        state.runEvents.push({ t: Number(state.runElapsedSec.toFixed(2)), type: 'candy_milestone', val: state.candies });
                    }
                    state.score += 50 * state.multiplier;

                    audio.playCandyStreakChime(state.comboStreak);
                    state.collectCelebrateTimer = 0.25;
                    state.squashY = 1.14;
                    state.squashXZ = 0.92;
                    entities.spawnParticles(c.mesh.position.x, c.mesh.position.y, c.mesh.position.z, 0xfbbf24, 14, 0.85, 0.09);
                    bumpElement(hudCandies);
                    scene.remove(c.mesh);
                    collectibles.splice(i, 1);
                    continue;
                }

                if (c.mesh.position.z > 16) {
                    if (!c.collected) {
                        state.comboStreak = 0;
                        state.multiplier = 1.0;
                    }
                    scene.remove(c.mesh);
                    collectibles.splice(i, 1);
                }
            }

            // Update Children in Glowing Golden Gift Zones
            const childrenZones = entities.childrenZones;
            for (let i = childrenZones.length - 1; i >= 0; i--) {
                const cz = childrenZones[i];
                cz.group.position.z += state.speed * dt;
                cz.outerRing.rotation.z += dt * 1.9;

                if (!cz.gifted) {
                    cz.child.rotation.z = Math.sin(time * 7.5) * 0.08;
                    const dz = cz.group.position.z - santa.root.position.z;
                    const dx = Math.abs(cz.group.position.x - santa.root.position.x);

                    if (dz > -4.6 && dz < 2.1 && dx < 2.25) {
                        cz.gifted = true;
                        state.gifts++;
                        state.collectCelebrateTimer = 0.35;
                        state.multiplier = Math.min(5.0, state.multiplier + 0.5);
                        if (state.multiplier > state.maxRunMultiplier) {
                            state.maxRunMultiplier = state.multiplier;
                        }
                        state.runEvents.push({ t: Number(state.runElapsedSec.toFixed(2)), type: 'gift', val: state.gifts });
                        const bonus = Math.round(250 * state.multiplier);
                        state.score += bonus;

                        audio.playGiftFanfare();
                        showFloatingToast(`+${bonus}`, 'text-amber-300');
                        bumpElement(hudGifts);

                        entities.launchSpinningGiftBox(
                            santa.root.position.x,
                            santa.root.position.y + 1.4,
                            santa.root.position.z,
                            cz.group
                        );
                        entities.spawnParticles(cz.group.position.x, 1.3, cz.group.position.z, 0xfef08a, 24, 1.05, 0.1);
                    }
                } else {
                    cz.jumpPhase += dt * 12.5;
                    cz.child.position.y = Math.abs(Math.sin(cz.jumpPhase)) * 0.78;
                    cz.child.rotation.y += dt * 5.2;
                }

                if (cz.group.position.z > 18) {
                    entities.releaseChildZone(cz);
                    childrenZones.splice(i, 1);
                }
            }

            updateHUD(true);
        }

        if (!isPaused) {
            entities.updateParticlesAndGifts(dt);
            entities.updateElfGestures(time);
        }

        // Active Camera Follow, Speed-based FOV & Impact Shake
        if (state.mode === 'PLAYING' || state.mode === 'GAMEOVER') {
            const camFollowFactor = settings.camSensitivity === 'high' ? 0.68 : (settings.camSensitivity === 'low' ? 0.36 : 0.52);
            const targetCamX = santa.root.position.x * camFollowFactor;
            const targetCamY = 5.25 + santa.root.position.y * 0.34;
            camera.position.x += (targetCamX - camera.position.x) * Math.min(1, rawDt * 9);
            camera.position.y += (targetCamY - camera.position.y) * Math.min(1, rawDt * 9);
            camera.position.z += (10.2 - camera.position.z) * Math.min(1, rawDt * 6);

            // Subtle speed-based FOV boost (up to +5 deg)
            const speedRatio = (state.speed - state.baseSpeed) / (state.maxSpeed - state.baseSpeed);
            const targetFov = state.baseFov + speedRatio * 5.0;
            if (Math.abs(camera.fov - targetFov) > 0.05) {
                camera.fov += (targetFov - camera.fov) * Math.min(1, rawDt * 4);
                camera.updateProjectionMatrix();
            }

            if (state.cameraShake > 0 && !isPaused) {
                camera.position.x += (Math.random() - 0.5) * state.cameraShake;
                camera.position.y += (Math.random() - 0.5) * state.cameraShake;
                state.cameraShake = Math.max(0, state.cameraShake - rawDt * 1.7);
            }

            camera.lookAt(santa.root.position.x * 0.28, 1.75, -12);
        }

        renderer.render(scene, camera);
    }

    window.addEventListener('santa-auth-updated', (e) => {
        const costume = e.detail?.statistics?.selected_costume || 'classic';
        santa.setCostume(costume);
    });
    window.addEventListener('santa-costume-changed', (e) => {
        santa.setCostume(e.detail?.costumeId || 'classic');
    });

    let animationLoopStarted = false;
    function startAnimationOnce() {
        if (animationLoopStarted) return;
        animationLoopStarted = true;
        animate();
    }

    // Render one initial frame to warm shaders behind the loader, then start loop once ready
    renderer.render(scene, camera);
    if (window.winterLoader) {
        if (window.winterLoader.isSlowConnection()) {
            env.setSnowDensity(0.5);
        }
        window.winterLoader.onReady(startAnimationOnce);
    } else {
        window.addEventListener('load', startAnimationOnce);
    }
})();
