/**
 * ============================================================================
 * 2. PROCEDURAL WEB AUDIO ENGINE (Christmas Music + Independent SFX & Music Gains)
 * ============================================================================
 */
class WinterRushAudio {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.musicGain = null;
        this.sfxGain = null;

        this.isMuted = false;
        this.musicVolume = 0.65;
        this.sfxVolume = 0.85;

        this.stepIndex = 0;
        this.lastBellTime = 0;

        // Procedural Christmas Music Sequencer
        this.musicPlaying = false;
        this.musicPaused = false;
        this.musicTimer = null;
        this.beatStep = 0;
    }

    init() {
        if (!this.ctx) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioContext();

            this.masterGain = this.ctx.createGain();
            this.musicGain = this.ctx.createGain();
            this.sfxGain = this.ctx.createGain();

            this.musicGain.connect(this.masterGain);
            this.sfxGain.connect(this.masterGain);
            this.masterGain.connect(this.ctx.destination);

            this._applyVolumes();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    _applyVolumes() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const master = this.isMuted ? 0 : 1;
        this.masterGain.gain.setTargetAtTime(master, now, 0.02);
        const musicTarget = this.musicPaused ? this.musicVolume * 0.18 : this.musicVolume * 0.36;
        this.musicGain.gain.setTargetAtTime(musicTarget, now, 0.06);
        this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.02);
    }

    setMusicVolume(vol) {
        this.musicVolume = Math.max(0, Math.min(1, vol));
        this._applyVolumes();
    }

    setSfxVolume(vol) {
        this.sfxVolume = Math.max(0, Math.min(1, vol));
        this._applyVolumes();
    }

    setMuted(muted) {
        this.isMuted = !!muted;
        this._applyVolumes();
        return this.isMuted;
    }

    toggleMute() {
        return this.setMuted(!this.isMuted);
    }

    // ------------------------------------------------------------------------
    // Festive Procedural Christmas Background Music Sequencer
    // ------------------------------------------------------------------------
    startMusic() {
        this.init();
        this.musicPaused = false;
        this._applyVolumes();
        if (this.musicPlaying) return;
        this.musicPlaying = true;
        this.beatStep = 0;

        // Original cheerful 32-step winter celesta & sleigh-chime loop (C -> G -> Am -> F -> C -> F -> G -> C)
        const melodyNotes = [
            // Bar 1 (C)
            523.25, 0, 659.25, 783.99, 1046.50, 0, 783.99, 659.25,
            // Bar 2 (G)
            587.33, 0, 783.99, 987.77, 783.99, 0, 587.33, 0,
            // Bar 3 (Am -> F)
            440.00, 523.25, 659.25, 880.00, 698.46, 0, 880.00, 1046.50,
            // Bar 4 (G7 -> C)
            783.99, 659.25, 587.33, 659.25, 523.25, 0, 783.99, 0
        ];
        const bassRoots = [
            130.81, 130.81, 196.00, 196.00,
            110.00, 87.31, 98.00, 130.81
        ];

        const stepDurationMs = 235; // ~127 BPM eighth notes
        const scheduleStep = () => {
            if (!this.musicPlaying) return;
            if (this.ctx && this.ctx.state === 'running' && !this.isMuted && this.musicVolume > 0.01) {
                const now = this.ctx.currentTime;
                const step = this.beatStep % melodyNotes.length;
                const note = melodyNotes[step];

                // Celesta / Music Box lead
                if (note > 0) {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(note, now);
                    gain.gain.setValueAtTime(0.001, now);
                    gain.gain.linearRampToValueAtTime(0.22, now + 0.015);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
                    osc.connect(gain);
                    gain.connect(this.musicGain);
                    osc.start(now);
                    osc.stop(now + 0.34);

                    // Subtle octave bell shimmer on downbeats
                    if (step % 4 === 0) {
                        const bell = this.ctx.createOscillator();
                        const bGain = this.ctx.createGain();
                        bell.type = 'sine';
                        bell.frequency.setValueAtTime(note * 2, now);
                        bGain.gain.setValueAtTime(0.001, now);
                        bGain.gain.linearRampToValueAtTime(0.07, now + 0.01);
                        bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
                        bell.connect(bGain);
                        bGain.connect(this.musicGain);
                        bell.start(now);
                        bell.stop(now + 0.25);
                    }
                }

                // Warm bass pulse every 4 steps
                if (step % 4 === 0) {
                    const bassFreq = bassRoots[Math.floor(step / 4) % bassRoots.length];
                    const bass = this.ctx.createOscillator();
                    const bassGain = this.ctx.createGain();
                    bass.type = 'sine';
                    bass.frequency.setValueAtTime(bassFreq, now);
                    bassGain.gain.setValueAtTime(0.001, now);
                    bassGain.gain.linearRampToValueAtTime(0.26, now + 0.04);
                    bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
                    bass.connect(bassGain);
                    bassGain.connect(this.musicGain);
                    bass.start(now);
                    bass.stop(now + 0.88);
                }
            }
            this.beatStep++;
            this.musicTimer = setTimeout(scheduleStep, stepDurationMs);
        };

        scheduleStep();
    }

    pauseMusic(paused) {
        this.musicPaused = !!paused;
        this._applyVolumes();
    }

    stopMusic() {
        this.musicPlaying = false;
        if (this.musicTimer) {
            clearTimeout(this.musicTimer);
            this.musicTimer = null;
        }
    }

    // ------------------------------------------------------------------------
    // Sound Effects (routed through this.sfxGain)
    // ------------------------------------------------------------------------
    _canPlaySfx() {
        return !this.isMuted && this.ctx && this.sfxVolume > 0.01;
    }

    playButtonClick() {
        if (!this._canPlaySfx()) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(680, now);
        osc.frequency.exponentialRampToValueAtTime(980, now + 0.055);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.07);
    }

    playSnowStep() {
        if (!this._canPlaySfx()) return;
        this.stepIndex++;
        const now = this.ctx.currentTime;

        const duration = 0.055;
        const bufferSize = Math.floor(this.ctx.sampleRate * duration);
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            const env = Math.pow(1 - i / bufferSize, 1.8);
            data[i] = (Math.random() * 2 - 1) * env;
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.value = 1.8;
        filter.frequency.setValueAtTime(1100 + (this.stepIndex % 2) * 240, now);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain);
        noise.start(now);
    }

    playHatBellJingle(intensity = 1.0) {
        if (!this._canPlaySfx()) return;
        const now = this.ctx.currentTime;
        if (now - this.lastBellTime < 0.16) return;
        this.lastBellTime = now;

        const partials = [2793.83, 3322.44, 4186.01];
        partials.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq + (Math.random() * 24 - 12), now + idx * 0.008);

            const vol = 0.015 * Math.min(1.4, intensity);
            gain.gain.setValueAtTime(vol, now + idx * 0.008);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13 + idx * 0.01);

            osc.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(now + idx * 0.008);
            osc.stop(now + 0.15 + idx * 0.01);
        });
    }

    playCandyStreakChime(streakCount) {
        if (!this._canPlaySfx()) return;
        const now = this.ctx.currentTime;
        const scale = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50, 1174.66, 1318.51, 1567.98];
        const baseNote = scale[Math.min(scale.length - 1, streakCount % scale.length)];
        const octaveUp = baseNote * 2;

        [baseNote, octaveUp].forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = i === 0 ? 'triangle' : 'sine';
            osc.frequency.setValueAtTime(freq, now + i * 0.035);

            gain.gain.setValueAtTime(0.11, now + i * 0.035);
            gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.035 + 0.28);

            osc.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(now + i * 0.035);
            osc.stop(now + i * 0.035 + 0.3);
        });
    }

    playGiftFanfare() {
        if (!this._canPlaySfx()) return;
        const now = this.ctx.currentTime;
        const fanfare = [523.25, 659.25, 783.99, 1046.50, 1318.51];
        fanfare.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            const t = now + idx * 0.055;
            osc.frequency.setValueAtTime(freq, t);

            gain.gain.setValueAtTime(0.001, t);
            gain.gain.linearRampToValueAtTime(0.13, t + 0.025);
            gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.65);

            osc.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(t);
            osc.stop(t + 0.68);
        });
    }

    playSnowballApproachRumble() {
        if (!this._canPlaySfx()) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(68, now);
        osc.frequency.linearRampToValueAtTime(46, now + 0.45);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.14, now + 0.12);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.5);
    }

    playMoveWhoosh(pitch = 1.0) {
        if (!this._canPlaySfx()) return;
        const now = this.ctx.currentTime;
        const dur = 0.14;
        const bufSize = Math.floor(this.ctx.sampleRate * dur);
        const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

        const src = this.ctx.createBufferSource();
        src.buffer = buf;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.value = 2.2;
        filter.frequency.setValueAtTime(320 * pitch, now);
        filter.frequency.exponentialRampToValueAtTime(980 * pitch, now + dur);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.12, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain);
        src.start(now);
    }

    playJump() {
        if (!this._canPlaySfx()) return;
        this.playMoveWhoosh(1.38);
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(480, now + 0.14);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.16);
    }

    playSlide() {
        if (!this._canPlaySfx()) return;
        this.playMoveWhoosh(0.75);
    }

    playSnowballShatter() {
        if (!this._canPlaySfx()) return;
        const now = this.ctx.currentTime;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(28, now + 0.48);

        gain.gain.setValueAtTime(0.38, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.52);

        const dur = 0.38;
        const bufSize = Math.floor(this.ctx.sampleRate * dur);
        const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.32));
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(850, now);

        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(0.28, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

        src.connect(filter);
        filter.connect(nGain);
        nGain.connect(this.sfxGain);
        src.start(now);
    }

    playGameOverStinger() {
        if (!this._canPlaySfx()) return;
        const now = this.ctx.currentTime;
        const notes = [392.0, 349.23, 329.63, 261.63]; // G4 F4 E4 C4
        notes.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            const t = now + idx * 0.14;
            osc.frequency.setValueAtTime(freq, t);
            gain.gain.setValueAtTime(0.001, t);
            gain.gain.linearRampToValueAtTime(0.11, t + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
            osc.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(t);
            osc.stop(t + 0.4);
        });
    }
}
