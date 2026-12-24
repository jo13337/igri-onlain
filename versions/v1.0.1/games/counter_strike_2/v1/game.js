/**
 * ============================================================================
 * COUNTER-STRIKE 2 WEB REMAKE — PHOTO-TO-3D STUDIO + AC-130 + DE_DUST2
 * ============================================================================
 */

// --- 1. ПРОДВИНУТЫЙ ЗВУКОВОЙ ДВИЖОК (Web Audio API + ЗАТВОР КАМЕРЫ + AC-130) ---
class SoundEngine {
    constructor() {
        this.ctx = null;
        this.phonkStep = 0;
        this.phonkTimer = 0;
    }

    init() {
        try {
            if (!this.ctx) {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (AudioCtx) this.ctx = new AudioCtx();
            }
            if (this.ctx && this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
        } catch (err) {
            console.warn('Web Audio недоступен:', err);
        }
    }

    createNoiseBuffer(duration = 0.4) {
        const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        return buffer;
    }

    // Реалистичный звук механического затвора фотокамеры («Чик-клац!»)
    playCameraShutter() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;

        [0, 0.065].forEach((offset, idx) => {
            const click = this.ctx.createOscillator();
            click.type = 'triangle';
            click.frequency.setValueAtTime(idx === 0 ? 2200 : 1650, now + offset);
            click.frequency.exponentialRampToValueAtTime(380, now + offset + 0.035);

            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.45, now + offset);
            gain.gain.exponentialRampToValueAtTime(0.002, now + offset + 0.04);

            click.connect(gain);
            gain.connect(this.ctx.destination);
            click.start(now + offset);
            click.stop(now + offset + 0.045);
        });

        const sweep = this.ctx.createOscillator();
        sweep.type = 'sine';
        sweep.frequency.setValueAtTime(640, now + 0.12);
        sweep.frequency.exponentialRampToValueAtTime(1480, now + 0.28);
        const sGain = this.ctx.createGain();
        sGain.gain.setValueAtTime(0.14, now + 0.12);
        sGain.gain.exponentialRampToValueAtTime(0.002, now + 0.29);
        sweep.connect(sGain);
        sGain.connect(this.ctx.destination);
        sweep.start(now + 0.12);
        sweep.stop(now + 0.30);
    }

    // Громкий хруст от «ХРУМОК»
    playKhrumkiCrunch() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const crunchOffsets = [0, 0.14, 0.29, 0.46];
        crunchOffsets.forEach((off, idx) => {
            const dur = 0.11;
            const noise = this.ctx.createBufferSource();
            noise.buffer = this.createNoiseBuffer(dur);

            const filter = this.ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(1450 + idx * 240, now + off);
            filter.Q.value = 1.8;

            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.01, now + off);
            gain.gain.linearRampToValueAtTime(0.55, now + off + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.005, now + off + dur);

            noise.connect(filter);
            filter.connect(gain);
            gain.connect(this.ctx.destination);
            noise.start(now + off);
        });
    }

    // Открытие жестяной банки «ГАЗЯВА» (пшш-клац!)
    playGazyavaFizz() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;

        const clack = this.ctx.createOscillator();
        clack.type = 'triangle';
        clack.frequency.setValueAtTime(1950, now);
        clack.frequency.exponentialRampToValueAtTime(620, now + 0.055);
        const clackGain = this.ctx.createGain();
        clackGain.gain.setValueAtTime(0.45, now);
        clackGain.gain.exponentialRampToValueAtTime(0.003, now + 0.06);
        clack.connect(clackGain);
        clackGain.connect(this.ctx.destination);
        clack.start(now);
        clack.stop(now + 0.065);

        const hiss = this.ctx.createBufferSource();
        hiss.buffer = this.createNoiseBuffer(0.95);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(3200, now + 0.04);

        const hissGain = this.ctx.createGain();
        hissGain.gain.setValueAtTime(0.01, now + 0.04);
        hissGain.gain.linearRampToValueAtTime(0.42, now + 0.12);
        hissGain.gain.exponentialRampToValueAtTime(0.004, now + 0.95);

        hiss.connect(filter);
        filter.connect(hissGain);
        hissGain.connect(this.ctx.destination);
        hiss.start(now + 0.04);

        const gulp = this.ctx.createOscillator();
        gulp.type = 'sine';
        gulp.frequency.setValueAtTime(280, now + 0.35);
        gulp.frequency.exponentialRampToValueAtTime(780, now + 0.62);
        const gulpGain = this.ctx.createGain();
        gulpGain.gain.setValueAtTime(0.25, now + 0.35);
        gulpGain.gain.exponentialRampToValueAtTime(0.003, now + 0.65);
        gulp.connect(gulpGain);
        gulpGain.connect(this.ctx.destination);
        gulp.start(now + 0.35);
        gulp.stop(now + 0.66);
    }

    // Звук активации секретного борта AC-130 («AC-130 ABOVE!»)
    playAC130Alert() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq, now + i * 0.08);
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.value = 1400;
            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.18, now + i * 0.08);
            gain.gain.exponentialRampToValueAtTime(0.002, now + i * 0.08 + 0.25);
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now + i * 0.08);
            osc.stop(now + i * 0.08 + 0.26);
        });
    }

    // Звуки трёх калибров AC-130: 25mm GAU-12, 40mm Bofors, 105mm Howitzer
    playAC130Fire(caliber) {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        if (caliber === 1) {
            const noise = this.ctx.createBufferSource();
            noise.buffer = this.createNoiseBuffer(0.09);
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.value = 680;
            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.45, now);
            gain.gain.exponentialRampToValueAtTime(0.005, now + 0.09);
            noise.connect(filter);
            filter.connect(gain);
            gain.connect(this.ctx.destination);
            noise.start(now);

            const osc = this.ctx.createOscillator();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(140, now);
            osc.frequency.exponentialRampToValueAtTime(52, now + 0.08);
            const oGain = this.ctx.createGain();
            oGain.gain.setValueAtTime(0.38, now);
            oGain.gain.exponentialRampToValueAtTime(0.005, now + 0.085);
            osc.connect(oGain);
            oGain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.09);
        } else if (caliber === 2) {
            const osc = this.ctx.createOscillator();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(190, now);
            osc.frequency.exponentialRampToValueAtTime(36, now + 0.28);
            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.75, now);
            gain.gain.exponentialRampToValueAtTime(0.004, now + 0.30);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.31);

            const noise = this.ctx.createBufferSource();
            noise.buffer = this.createNoiseBuffer(0.24);
            const nGain = this.ctx.createGain();
            nGain.gain.setValueAtTime(0.48, now);
            nGain.gain.exponentialRampToValueAtTime(0.005, now + 0.24);
            noise.connect(nGain);
            nGain.connect(this.ctx.destination);
            noise.start(now);
        } else {
            const sub = this.ctx.createOscillator();
            sub.type = 'sine';
            sub.frequency.setValueAtTime(115, now);
            sub.frequency.exponentialRampToValueAtTime(19, now + 0.95);
            const sGain = this.ctx.createGain();
            sGain.gain.setValueAtTime(1.0, now);
            sGain.gain.exponentialRampToValueAtTime(0.003, now + 1.0);
            sub.connect(sGain);
            sGain.connect(this.ctx.destination);
            sub.start(now);
            sub.stop(now + 1.02);

            const noise = this.ctx.createBufferSource();
            noise.buffer = this.createNoiseBuffer(0.85);
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(480, now);
            filter.frequency.exponentialRampToValueAtTime(65, now + 0.85);
            const nGain = this.ctx.createGain();
            nGain.gain.setValueAtTime(0.88, now);
            nGain.gain.exponentialRampToValueAtTime(0.004, now + 0.85);
            noise.connect(filter);
            filter.connect(nGain);
            nGain.connect(this.ctx.destination);
            noise.start(now);
        }
    }

    // Дизельное тарахтение + TikTok Phonk для трактора БЕЛАРУС
    playTractorPhonkPulse(speedRatio = 0.5, isDrifting = false, distance = 0) {
        if (!this.ctx) return;
        const volScale = Math.max(0.04, 1 - distance / 85);
        const now = this.ctx.currentTime;

        const diesel = this.ctx.createOscillator();
        diesel.type = 'sawtooth';
        const baseFreq = 38 + speedRatio * 48 + (isDrifting ? 18 : 0);
        diesel.frequency.setValueAtTime(baseFreq, now);
        diesel.frequency.exponentialRampToValueAtTime(baseFreq * 0.78, now + 0.11);

        const dFilter = this.ctx.createBiquadFilter();
        dFilter.type = 'lowpass';
        dFilter.frequency.value = 180 + speedRatio * 220;

        const dGain = this.ctx.createGain();
        dGain.gain.setValueAtTime(0.22 * volScale, now);
        dGain.gain.exponentialRampToValueAtTime(0.004, now + 0.12);

        diesel.connect(dFilter);
        dFilter.connect(dGain);
        dGain.connect(this.ctx.destination);
        diesel.start(now);
        diesel.stop(now + 0.125);

        const cowbellNotes = [587.33, 587.33, 698.46, 587.33, 880.0, 783.99, 698.46, 523.25];
        const note = cowbellNotes[this.phonkStep % cowbellNotes.length];
        this.phonkStep++;

        if (speedRatio > 0.22 || isDrifting) {
            const cb = this.ctx.createOscillator();
            cb.type = 'square';
            cb.frequency.setValueAtTime(note, now);
            const cbFilter = this.ctx.createBiquadFilter();
            cbFilter.type = 'bandpass';
            cbFilter.frequency.value = 920;
            cbFilter.Q.value = 2.6;

            const cbGain = this.ctx.createGain();
            cbGain.gain.setValueAtTime((isDrifting ? 0.18 : 0.10) * volScale, now);
            cbGain.gain.exponentialRampToValueAtTime(0.002, now + 0.11);

            cb.connect(cbFilter);
            cbFilter.connect(cbGain);
            cbGain.connect(this.ctx.destination);
            cb.start(now);
            cb.stop(now + 0.115);
        }

        if (isDrifting) {
            const screech = this.ctx.createBufferSource();
            screech.buffer = this.createNoiseBuffer(0.11);
            const sFilter = this.ctx.createBiquadFilter();
            sFilter.type = 'bandpass';
            sFilter.frequency.value = 1650;
            sFilter.Q.value = 4.0;
            const sGain = this.ctx.createGain();
            sGain.gain.setValueAtTime(0.16 * volScale, now);
            sGain.gain.exponentialRampToValueAtTime(0.003, now + 0.11);
            screech.connect(sFilter);
            sFilter.connect(sGain);
            sGain.connect(this.ctx.destination);
            screech.start(now);
        }
    }

    playShoot(weaponId, distance = 0) {
        if (!this.ctx) return;
        const volumeScale = Math.max(0.04, 1 - distance / 120);
        const now = this.ctx.currentTime;

        if (weaponId === 'knife') {
            const noise = this.ctx.createBufferSource();
            noise.buffer = this.createNoiseBuffer(0.14);
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(1100, now);
            filter.frequency.exponentialRampToValueAtTime(2800, now + 0.12);

            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.24 * volumeScale, now);
            gain.gain.exponentialRampToValueAtTime(0.005, now + 0.14);

            noise.connect(filter);
            filter.connect(gain);
            gain.connect(this.ctx.destination);
            noise.start(now);
            return;
        }

        const configs = {
            pistol: { dur: 0.18, freq: 1800, punch: 240, gain: 0.36, silenced: true },
            deagle: { dur: 0.34, freq: 950,  punch: 155, gain: 0.78, silenced: false },
            ak47:   { dur: 0.35, freq: 880,  punch: 135, gain: 0.80, silenced: false },
            m4a1s:  { dur: 0.20, freq: 1950, punch: 210, gain: 0.40, silenced: true },
            awp:    { dur: 0.85, freq: 620,  punch: 88,  gain: 0.98, silenced: false }
        };
        const cfg = configs[weaponId] || configs.pistol;

        const noise = this.ctx.createBufferSource();
        noise.buffer = this.createNoiseBuffer(cfg.dur);
        const filter = this.ctx.createBiquadFilter();
        filter.type = cfg.silenced ? 'bandpass' : 'lowpass';
        filter.frequency.setValueAtTime(cfg.freq * 2.0, now);
        filter.frequency.exponentialRampToValueAtTime(cfg.silenced ? 650 : 160, now + cfg.dur);

        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(cfg.gain * volumeScale, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.004, now + cfg.dur);

        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(this.ctx.destination);
        noise.start(now);

        const osc = this.ctx.createOscillator();
        osc.type = cfg.silenced ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(cfg.punch, now);
        osc.frequency.exponentialRampToValueAtTime(34, now + cfg.dur * 0.55);

        const oscGain = this.ctx.createGain();
        oscGain.gain.setValueAtTime(cfg.gain * 0.85 * volumeScale, now);
        oscGain.gain.exponentialRampToValueAtTime(0.004, now + cfg.dur * 0.6);

        osc.connect(oscGain);
        oscGain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + cfg.dur * 0.65);
    }

    playExplosion(distance = 0) {
        if (!this.ctx) return;
        const volumeScale = Math.max(0.08, 1 - distance / 140);
        const now = this.ctx.currentTime;

        const noise = this.ctx.createBufferSource();
        noise.buffer = this.createNoiseBuffer(1.1);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(520, now);
        filter.frequency.exponentialRampToValueAtTime(55, now + 1.05);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(1.0 * volumeScale, now);
        gain.gain.exponentialRampToValueAtTime(0.004, now + 1.1);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        noise.start(now);

        const sub = this.ctx.createOscillator();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(95, now);
        sub.frequency.exponentialRampToValueAtTime(22, now + 0.75);
        const subGain = this.ctx.createGain();
        subGain.gain.setValueAtTime(0.95 * volumeScale, now);
        subGain.gain.exponentialRampToValueAtTime(0.004, now + 0.78);
        sub.connect(subGain);
        subGain.connect(this.ctx.destination);
        sub.start(now);
        sub.stop(now + 0.8);
    }

    playSmokeHiss(distance = 0) {
        if (!this.ctx) return;
        const volumeScale = Math.max(0.05, 1 - distance / 90);
        const now = this.ctx.currentTime;
        const noise = this.ctx.createBufferSource();
        noise.buffer = this.createNoiseBuffer(1.6);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(2400, now);
        filter.Q.value = 1.5;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.01, now);
        gain.gain.linearRampToValueAtTime(0.28 * volumeScale, now + 0.25);
        gain.gain.exponentialRampToValueAtTime(0.005, now + 1.6);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        noise.start(now);
    }

    playBombBeep(distance = 0, isDefuse = false) {
        if (!this.ctx) return;
        const volumeScale = Math.max(0.1, 1 - distance / 95);
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(isDefuse ? 1320 : 2850, now);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.22 * volumeScale, now);
        gain.gain.exponentialRampToValueAtTime(0.002, now + 0.085);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.09);
    }

    playReload() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        [0, 0.45].forEach((offset, idx) => {
            const osc = this.ctx.createOscillator();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(idx === 0 ? 580 : 880, now + offset);
            osc.frequency.exponentialRampToValueAtTime(240, now + offset + 0.08);

            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.18, now + offset);
            gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.09);

            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now + offset);
            osc.stop(now + offset + 0.1);
        });
    }

    playHit(isHeadshot = false) {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        osc.type = isHeadshot ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(isHeadshot ? 1680 : 440, now);
        osc.frequency.exponentialRampToValueAtTime(isHeadshot ? 2350 : 190, now + 0.12);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(isHeadshot ? 0.38 : 0.22, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.14);
    }

    playFootstep() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const noise = this.ctx.createBufferSource();
        noise.buffer = this.createNoiseBuffer(0.07);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 340;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        noise.start(now);
    }

    playBuy() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(720, now);
        osc.frequency.setValueAtTime(1080, now + 0.06);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.17);
    }

    playRadioStart() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        [440, 554, 659].forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq, now + i * 0.11);
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.value = 1150;
            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.11, now + i * 0.11);
            gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.09);
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now + i * 0.11);
            osc.stop(now + i * 0.11 + 0.1);
        });
    }

    playChickenCluck(distance = 0) {
        if (!this.ctx) return;
        const volumeScale = Math.max(0.04, 1 - distance / 55);
        const now = this.ctx.currentTime;
        [0, 0.09].forEach((offset, idx) => {
            const osc = this.ctx.createOscillator();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(idx === 0 ? 640 : 860, now + offset);
            osc.frequency.exponentialRampToValueAtTime(340, now + offset + 0.07);
            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.14 * volumeScale, now + offset);
            gain.gain.exponentialRampToValueAtTime(0.002, now + offset + 0.075);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now + offset);
            osc.stop(now + offset + 0.08);
        });
    }
}

const sound = new SoundEngine();

// --- 2. ХАРАКТЕРИСТИКИ ОРУЖИЯ, ФОТОКАМЕРЫ, СНЕКОВ И БОМБЫ C4 ---
const WEAPONS = {
    knife: {
        id: 'knife',
        name: 'Керамбит / Нож',
        slot: 3,
        damage: 55,
        fireRate: 0.42,
        range: 3.6,
        clipSize: Infinity,
        reserveMax: Infinity,
        reloadTime: 0,
        spread: 0.001,
        recoil: 0.01,
        auto: true,
        color: 0xb0bac5
    },
    pistol: {
        id: 'pistol',
        name: 'USP-S',
        slot: 2,
        damage: 34,
        fireRate: 0.20,
        range: 135,
        clipSize: 12,
        reserveMax: 48,
        reloadTime: 1.4,
        spread: 0.012,
        recoil: 0.020,
        auto: false,
        color: 0x2b3038
    },
    deagle: {
        id: 'deagle',
        name: 'Desert Eagle',
        slot: 2,
        damage: 54,
        fireRate: 0.34,
        range: 145,
        clipSize: 7,
        reserveMax: 35,
        reloadTime: 1.55,
        spread: 0.015,
        recoil: 0.048,
        auto: false,
        color: 0xcbd5e1
    },
    ak47: {
        id: 'ak47',
        name: 'АК-47',
        slot: 1,
        damage: 38,
        fireRate: 0.105,
        range: 180,
        clipSize: 30,
        reserveMax: 90,
        reloadTime: 1.8,
        spread: 0.018,
        recoil: 0.032,
        auto: true,
        color: 0x6e4326
    },
    m4a1s: {
        id: 'm4a1s',
        name: 'M4A1-S',
        slot: 1,
        damage: 33,
        fireRate: 0.092,
        range: 180,
        clipSize: 25,
        reserveMax: 75,
        reloadTime: 1.7,
        spread: 0.011,
        recoil: 0.022,
        auto: true,
        color: 0x1e242b
    },
    awp: {
        id: 'awp',
        name: 'AWP Magnum',
        slot: 1,
        damage: 118,
        fireRate: 1.25,
        range: 260,
        clipSize: 10,
        reserveMax: 30,
        reloadTime: 2.2,
        spread: 0.001,
        recoil: 0.075,
        auto: false,
        color: 0x3b5234
    },
    hegrenade: {
        id: 'hegrenade',
        name: 'Осколочная HE',
        slot: 4,
        isGrenade: true,
        color: 0x4d5d43
    },
    smokegrenade: {
        id: 'smokegrenade',
        name: 'Дымовая Smoke',
        slot: 4,
        isGrenade: true,
        color: 0x94a3b8
    },
    c4: {
        id: 'c4',
        name: 'Взрывчатка C4',
        slot: 5,
        isBomb: true,
        color: 0x7c2d12
    },
    khrumki: {
        id: 'khrumki',
        name: '🥨 ХРУМКИ',
        slot: 6,
        isConsumable: true,
        color: 0xf97316
    },
    gazyava: {
        id: 'gazyava',
        name: '🥤 ГАЗЯВА',
        slot: 6,
        isConsumable: true,
        color: 0x10b981
    },
    photocam: {
        id: 'photocam',
        name: '📸 LIDAR-Камера',
        slot: 7,
        isCamera: true,
        color: 0x0284c7
    }
};

// --- КАТАЛОГ СКИНОВ ДЛЯ АППРЕЙДЕРА ---
const SKIN_CATALOG = {
    ak47: [
        { id: 'ak_slate', name: 'Аспид', rarity: 'Mil-Spec', baseValue: 550, color: 0x334155, accent: 0x64748b },
        { id: 'ak_redline', name: 'Красная линия', rarity: 'Classified', baseValue: 1450, color: 0x18181b, accent: 0xef4444 },
        { id: 'ak_empress', name: 'Императрица', rarity: 'Covert', baseValue: 2400, color: 0x4c1d95, accent: 0xfbbf24 },
        { id: 'ak_vulcan', name: 'Вулкан', rarity: 'Covert', baseValue: 2950, color: 0xf8fafc, accent: 0x2563eb },
        { id: 'ak_wildlotus', name: 'Дикий лотос', rarity: 'Covert', baseValue: 4200, color: 0x14532d, accent: 0xf43f5e }
    ],
    m4a1s: [
        { id: 'm4_nightmare', name: 'Кошмар', rarity: 'Restricted', baseValue: 950, color: 0x1e1b4b, accent: 0xc084fc },
        { id: 'm4_hyperbeast', name: 'Гиперзверь', rarity: 'Covert', baseValue: 2100, color: 0x0f172a, accent: 0xec4899 },
        { id: 'm4_printstream', name: 'Поток информации', rarity: 'Covert', baseValue: 3100, color: 0xf1f5f9, accent: 0x475569 },
        { id: 'm4_fade', name: 'Градиент', rarity: 'Covert', baseValue: 4000, color: 0xf97316, accent: 0xd946ef }
    ],
    awp: [
        { id: 'awp_atheris', name: 'Атерис', rarity: 'Restricted', baseValue: 1100, color: 0x111827, accent: 0x22c55e },
        { id: 'awp_asiimov', name: 'Азимов', rarity: 'Covert', baseValue: 2600, color: 0xf8fafc, accent: 0xf97316 },
        { id: 'awp_dragonlore', name: 'История о драконе', rarity: 'Covert', baseValue: 4600, color: 0xca8a04, accent: 0x15803d },
        { id: 'awp_gungnir', name: 'Гунгнир', rarity: 'Covert', baseValue: 5200, color: 0x1d4ed8, accent: 0x38bdf8 }
    ],
    deagle: [
        { id: 'deagle_oxide', name: 'Окись железа', rarity: 'Mil-Spec', baseValue: 450, color: 0x7c2d12, accent: 0xd97706 },
        { id: 'deagle_printstream', name: 'Поток информации', rarity: 'Covert', baseValue: 1850, color: 0xe2e8f0, accent: 0x0f172a },
        { id: 'deagle_blaze', name: 'Пламя', rarity: 'Classified', baseValue: 2700, color: 0x111827, accent: 0xf97316 }
    ],
    pistol: [
        { id: 'usp_cortex', name: 'Кортекс', rarity: 'Classified', baseValue: 900, color: 0x1e293b, accent: 0xf43f5e },
        { id: 'usp_killconfirmed', name: 'Подтверждённое убийство', rarity: 'Covert', baseValue: 2200, color: 0x991b1b, accent: 0xfbbf24 },
        { id: 'usp_neo', name: 'Нео-нуар', rarity: 'Covert', baseValue: 2650, color: 0x312e81, accent: 0x38bdf8 }
    ],
    knife: [
        { id: 'knife_bluegem', name: 'Blue Gem (Керамбит)', rarity: 'Exceedingly Rare', baseValue: 3500, color: 0x0284c7, accent: 0x7dd3fc },
        { id: 'knife_doppler', name: 'Волны Сапфир', rarity: 'Exceedingly Rare', baseValue: 4400, color: 0x1e40af, accent: 0x22d3ee },
        { id: 'knife_gold', name: 'Золотой слиток', rarity: 'Exceedingly Rare', baseValue: 5500, color: 0xf59e0b, accent: 0xfef08a }
    ]
};

const upgraderState = {
    selectedWeapon: 'ak47',
    selectedSkinId: 'ak_empress',
    bet: 500,
    isSpinning: false,
    ownedSkins: [],
    equippedSkins: {},
    isMenuOpen: false
};

// --- 3. ДЕТАЛИЗИРОВАННЫЕ PBR-ТЕКСТУРЫ SOURCE 2 ---
function createProceduralTexture(type) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    if (type === 'sand') {
        const grad = ctx.createLinearGradient(0, 0, 512, 512);
        grad.addColorStop(0, '#dfc392');
        grad.addColorStop(1, '#d3b37d');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 512, 512);

        ctx.strokeStyle = 'rgba(155, 122, 74, 0.14)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 512; i += 64) {
            ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
        }
        for (let i = 0; i < 14000; i++) {
            const x = Math.random() * 512;
            const y = Math.random() * 512;
            ctx.fillStyle = Math.random() > 0.5 ? 'rgba(165, 130, 80, 0.25)' : 'rgba(250, 232, 198, 0.25)';
            ctx.fillRect(x, y, 2, 2);
        }
    } else if (type === 'wall') {
        ctx.fillStyle = '#d4b888';
        ctx.fillRect(0, 0, 512, 512);

        ctx.strokeStyle = 'rgba(120, 92, 58, 0.32)';
        ctx.lineWidth = 3;
        for (let y = 0; y < 512; y += 64) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
            const offset = (y / 64) % 2 === 0 ? 0 : 64;
            for (let x = offset; x < 512; x += 128) {
                ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 64); ctx.stroke();
            }
        }
        ctx.fillStyle = 'rgba(138, 108, 72, 0.35)';
        ctx.fillRect(0, 390, 512, 122);
        ctx.fillStyle = 'rgba(255, 245, 225, 0.2)';
        ctx.fillRect(0, 0, 512, 24);
    } else if (type === 'crate') {
        ctx.fillStyle = '#92673a';
        ctx.fillRect(0, 0, 512, 512);
        ctx.strokeStyle = '#472d14';
        ctx.lineWidth = 24;
        ctx.strokeRect(12, 12, 488, 488);
        ctx.beginPath(); ctx.moveTo(24, 24); ctx.lineTo(488, 488); ctx.stroke();

        ctx.lineWidth = 3;
        for (let y = 80; y < 480; y += 72) {
            ctx.beginPath(); ctx.moveTo(24, y); ctx.lineTo(488, y); ctx.stroke();
        }
        ctx.fillStyle = 'rgba(245, 158, 11, 0.75)';
        ctx.fillRect(36, 236, 440, 28);
    } else if (type === 'door') {
        ctx.fillStyle = '#5c4126';
        ctx.fillRect(0, 0, 512, 512);
        ctx.strokeStyle = '#2d1d0e';
        ctx.lineWidth = 18;
        ctx.strokeRect(9, 9, 494, 494);

        ctx.fillStyle = '#334155';
        ctx.fillRect(0, 84, 512, 32);
        ctx.fillRect(0, 396, 512, 32);
        for (let x = 44; x < 480; x += 88) {
            ctx.fillStyle = '#94a3b8';
            ctx.beginPath();
            ctx.arc(x, 100, 7, 0, Math.PI * 2);
            ctx.arc(x, 412, 7, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (type === 'tunnel') {
        ctx.fillStyle = '#85735c';
        ctx.fillRect(0, 0, 512, 512);
        ctx.strokeStyle = 'rgba(42, 34, 26, 0.5)';
        ctx.lineWidth = 4;
        for (let y = 0; y < 512; y += 64) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
        }
    } else if (type === 'khrumki') {
        const grad = ctx.createLinearGradient(0, 0, 512, 512);
        grad.addColorStop(0, '#f59e0b');
        grad.addColorStop(0.5, '#ea580c');
        grad.addColorStop(1, '#dc2626');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 512, 512);

        ctx.fillStyle = '#7c2d12';
        ctx.fillRect(0, 0, 512, 48);
        ctx.fillRect(0, 464, 512, 48);

        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(256, 250, 155, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(256, 235);
        ctx.rotate(-0.08);
        ctx.fillStyle = '#b91c1c';
        ctx.font = '900 84px "Inter", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 6;
        ctx.strokeText('ХРУМКИ', 0, 0);
        ctx.fillText('ХРУМКИ', 0, 0);
        ctx.restore();
    } else if (type === 'gazyava') {
        const grad = ctx.createLinearGradient(0, 0, 512, 512);
        grad.addColorStop(0, '#059669');
        grad.addColorStop(0.5, '#10b981');
        grad.addColorStop(1, '#06b6d4');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 512, 512);

        for (let i = 0; i < 65; i++) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(Math.random() * 512, Math.random() * 512, 6 + Math.random() * 18, 0, Math.PI * 2);
            ctx.stroke();
        }

        ctx.save();
        ctx.translate(256, 256);
        ctx.rotate(-0.18);
        ctx.fillStyle = '#064e3b';
        ctx.fillRect(-280, -68, 560, 136);
        ctx.fillStyle = '#a7f3d0';
        ctx.font = '900 80px "Inter", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('ГАЗЯВА', 0, 0);
        ctx.restore();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
}

function createSignTexture(text, bgColor = '#1e293b', textColor = '#fbbf24') {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = textColor;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 112);

    ctx.fillStyle = textColor;
    ctx.font = 'bold 48px "Rajdhani", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 66);

    return new THREE.CanvasTexture(canvas);
}

// --- 4. СОСТОЯНИЕ ИГРЫ, ФОТО-В-3D СТУДИИ, AC-130 И ТРАКТОРА ---
let scene, camera, renderer, dirLight, hemiLight;
let weaponGroup, muzzleFlashMesh, muzzleLight;
let mapWorldGroup = null;
let mapColliders = [];
let radarWalls = [];
let bots = [];
let chickens = [];
let mapPickups = [];
let tracers = [];
let decals = [];
let driftParticles = [];
let dustParticles;
let discoLights = [];
let plantedBomb = null;
let dioramaGroup = null;
let skyDomeMesh = null;
let viewModelMaterials = { bodyMat: null, accentMat: null };
let khrumkiTex = null;
let gazyavaTex = null;
let tractor = null;

// --- ЛЕТАЮЩИЙ AC-130 «ANGEL OF DEATH» + ДИНАМИЧЕСКАЯ ПАНЕЛЬ ОРУДИЙ ---
let ac130 = null;
let secretCodeBuffer = '';
const ac130State = {
    orbitAngle: 0.4,
    orbitRadius: 48,
    altitude: 54,
    angularSpeed: 0.14,
    flareTimer: 0,
    playerInside: false,
    usingConsole: false,
    localPos: new THREE.Vector3(0, 1.65, 2.2),
    selectedCaliber: 1, // 1: 25mm GAU-12, 2: 40mm Bofors, 3: 105mm M102
    flirMode: 0, // 0: White-Hot, 1: Black-Hot, 2: Night-Green
    zoomed: false,
    gunnerYaw: 0,
    gunnerPitch: -0.78,
    heat25mm: 0,
    overheated25mm: false,
    reload40mm: 0,
    reload105mm: 0,
    lastFireTime: 0,
    consoleScreenCanvas: null,
    consoleScreenCtx: null,
    consoleScreenTex: null,
    consoleButtons: {},
    consoleInteractMeshes: [],
    consoleScreenUpdateTimer: 0,
    parachuting: false
};

// Состояние Фотокамеры и 3D-Студии реконструкции
const photoStudioState = {
    isOpen: false,
    photos: [],
    selectedPhotoId: null,
    activeCustomMapName: null
};

const BASE_WEAPON_POS = { x: 0.26, y: -0.21, z: -0.42 };

const adminCheats = {
    godMode: false,
    infiniteAmmo: false,
    noclip: false,
    aimbot: false,
    wallhack: false,
    infiniteMoney: false,
    moonGravity: false,
    superSpeed: false,
    bigHeads: false,
    discoMode: false,
    botStop: false,
    danceBots: false,
    tractorAutopilot: false
};

const gameState = {
    isPlaying: false,
    isBuyMenuOpen: false,
    isAdminMenuOpen: false,
    playerTeam: 'CT',
    difficulty: 'easy',
    botsPerTeam: 5,
    graphicsQuality: 'high',
    sensitivity: 1.0,
    ctScore: 0,
    tScore: 0,
    roundNum: 1,
    roundTime: 115,
    roundEnding: false,
    inBuyZone: true,
    buyTimer: 35
};

const player = {
    alive: true,
    hp: 100,
    armor: 0,
    money: 800,
    pos: new THREE.Vector3(6, 1.72, -52),
    vel: new THREE.Vector3(),
    yaw: Math.PI,
    pitch: 0,
    roll: 0,
    onGround: false,
    crouching: false,
    scoped: false,
    drivingTractor: false,
    currentSlot: 2,
    inventory: {
        1: null,
        2: { ...WEAPONS.pistol, clip: 12, reserve: 48 },
        3: { ...WEAPONS.knife, clip: Infinity, reserve: Infinity },
        4: null,
        5: null,
        6: { ...WEAPONS.khrumki, clip: 1, reserve: 0 },
        7: { ...WEAPONS.photocam, clip: Infinity, reserve: Infinity }
    },
    grenades: {
        he: 0,
        smoke: 0
    },
    snacks: {
        khrumki: 1,
        gazyava: 1
    },
    buffs: {
        crunchPowerTimer: 0,
        gazyavaTurboTimer: 0
    },
    lastShotTime: 0,
    lastConsumeTime: 0,
    consumeAnimProgress: 0,
    isReloading: false,
    reloadEndTime: 0,
    recoilPitch: 0,
    weaponKickZ: 0,
    weaponKickRotX: 0,
    knifeSlashProgress: 0,
    inspectProgress: 0,
    swayX: 0,
    swayY: 0,
    bobTimer: 0,
    stepTimer: 0,
    c4ActionProgress: 0
};

let activeGrenades = [];
let activeSmokes = [];
const keys = {};
let mouseDownLeft = false;

// --- 5. ИНИЦИАЛИЗАЦИЯ СЦЕНЫ SOURCE 2 ---
function initThree() {
    try {
        if (renderer && scene && camera) return;

        scene = new THREE.Scene();
        scene.background = new THREE.Color(0xdcc398);
        scene.fog = new THREE.FogExp2(0xdcc398, 0.0052);

        const width = Math.max(1, window.innerWidth);
        const height = Math.max(1, window.innerHeight);

        camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 450);
        camera.rotation.order = 'YXZ';

        renderer = new THREE.WebGLRenderer({
            antialias: true,
            preserveDrawingBuffer: true,
            powerPreference: 'high-performance'
        });
        renderer.setSize(width, height);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        const container = document.getElementById('game-container') || document.body;
        container.prepend(renderer.domElement);

        // Обзорный ракурс камеры над картой de_dust2 на стартовом экране
        camera.position.set(0, 15, -48);
        camera.lookAt(0, 1.5, 8);

        hemiLight = new THREE.HemisphereLight(0xfff8eb, 0x9b7c52, 0.85);
        scene.add(hemiLight);

        dirLight = new THREE.DirectionalLight(0xfff0d4, 1.15);
        dirLight.position.set(58, 92, 42);
        dirLight.castShadow = true;
        dirLight.shadow.mapSize.width = 2048;
        dirLight.shadow.mapSize.height = 2048;
        dirLight.shadow.camera.near = 10;
        dirLight.shadow.camera.far = 230;
        dirLight.shadow.bias = -0.0005;
        const d = 82;
        dirLight.shadow.camera.left = -d;
        dirLight.shadow.camera.right = d;
        dirLight.shadow.camera.top = d;
        dirLight.shadow.camera.bottom = -d;
        scene.add(dirLight);

        khrumkiTex = createProceduralTexture('khrumki');
        gazyavaTex = createProceduralTexture('gazyava');

        mapWorldGroup = new THREE.Group();
        scene.add(mapWorldGroup);

        applyGraphicsQuality();
        buildDust2Map();
        buildAmbientDustParticles();
        buildDiscoLights();
        buildBelarusTractor();
        buildAC130Gunship();
        buildViewModel();
        scene.add(camera);

        window.removeEventListener('resize', onWindowResize);
        window.addEventListener('resize', onWindowResize);
    } catch (err) {
        console.error('Ошибка инициализации WebGL:', err);
        showToast('Ошибка инициализации 3D-рендерера WebGL.');
    }
}

function clearMapWorld() {
    if (!mapWorldGroup) {
        mapWorldGroup = new THREE.Group();
        scene.add(mapWorldGroup);
    }
    while (mapWorldGroup.children.length > 0) {
        mapWorldGroup.remove(mapWorldGroup.children[0]);
    }
    if (skyDomeMesh) {
        scene.remove(skyDomeMesh);
        skyDomeMesh = null;
    }
    mapColliders = [];
    radarWalls = [];
}

function applyGraphicsQuality() {
    if (!renderer || !dirLight) return;
    const sel = document.getElementById('select-graphics');
    gameState.graphicsQuality = sel ? sel.value : 'high';

    if (gameState.graphicsQuality === 'low') {
        renderer.setPixelRatio(1);
        renderer.shadowMap.enabled = false;
        dirLight.castShadow = false;
    } else if (gameState.graphicsQuality === 'medium') {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.shadowMap.enabled = true;
        dirLight.castShadow = true;
        dirLight.shadow.mapSize.set(1024, 1024);
    } else {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.shadowMap.enabled = true;
        dirLight.castShadow = true;
        dirLight.shadow.mapSize.set(2048, 2048);
    }
}

// --- 6. ПОСТРОЕНИЕ КАРТЫ DE_DUST2 + ЛУТ ХРУМОК И ГАЗЯВЫ ---
function addBoxObstacle(x, y, z, w, h, d, material, addToRadar = true) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mapWorldGroup.add(mesh);

    const collider = {
        minX: x - w / 2,
        maxX: x + w / 2,
        minY: y - h / 2,
        maxY: y + h / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2
    };
    mapColliders.push(collider);

    if (addToRadar && collider.minY <= 1.6) {
        radarWalls.push({ x, z, w, d });
    }
    return mesh;
}

function addWallSign(x, y, z, rotY, text, bgColor = '#1e293b', textColor = '#fbbf24') {
    const tex = createSignTexture(text, bgColor, textColor);
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85), mat);
    sign.position.set(x, y, z);
    sign.rotation.y = rotY;
    mapWorldGroup.add(sign);
}

function addPalmTree(x, z) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4c35, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b6e3c, roughness: 0.75, side: THREE.DoubleSide });

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.35, 6.2, 8), trunkMat);
    trunk.position.y = 3.1;
    trunk.castShadow = true;
    group.add(trunk);

    for (let i = 0; i < 7; i++) {
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.8, 4), leafMat);
        leaf.position.y = 6.1;
        leaf.rotation.z = Math.PI / 2.6;
        leaf.rotation.y = (i / 7) * Math.PI * 2;
        leaf.translateY(1.2);
        group.add(leaf);
    }
    mapWorldGroup.add(group);
}

function addBarrelProp(x, z, colorHex = 0x991b1b) {
    const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 1.25, 14),
        new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.55, metalness: 0.45 })
    );
    barrel.position.set(x, 0.625, z);
    barrel.castShadow = true;
    barrel.receiveShadow = true;
    mapWorldGroup.add(barrel);
}

function spawnMapPickups() {
    for (const p of mapPickups) scene.remove(p.mesh);
    mapPickups = [];

    const spots = [
        { x: -3,  z: -8,  type: 'khrumki' },
        { x: 43,  z: 8,   type: 'gazyava' },
        { x: -41, z: 6,   type: 'khrumki' },
        { x: 16,  z: 2,   type: 'gazyava' },
        { x: 42,  z: -42, type: 'khrumki' },
        { x: -40, z: -42, type: 'gazyava' },
        { x: 0,   z: -48, type: 'khrumki' },
        { x: 2,   z: 48,  type: 'gazyava' }
    ];

    spots.forEach((s, idx) => {
        if (checkCircleCollision(s.x, s.z, 0.6)) return;
        const group = new THREE.Group();
        group.position.set(s.x, 0.85, s.z);

        if (s.type === 'khrumki') {
            const bag = new THREE.Mesh(
                new THREE.BoxGeometry(0.48, 0.62, 0.16),
                new THREE.MeshStandardMaterial({ map: khrumkiTex, roughness: 0.35, metalness: 0.2 })
            );
            bag.castShadow = true;
            group.add(bag);
        } else {
            const can = new THREE.Mesh(
                new THREE.CylinderGeometry(0.18, 0.18, 0.56, 16),
                new THREE.MeshStandardMaterial({ map: gazyavaTex, roughness: 0.25, metalness: 0.7 })
            );
            can.castShadow = true;
            group.add(can);
        }

        const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.45, 0.58, 24),
            new THREE.MeshBasicMaterial({
                color: s.type === 'khrumki' ? 0xf97316 : 0x10b981,
                side: THREE.DoubleSide
            })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = -0.82;
        group.add(ring);

        scene.add(group);
        mapPickups.push({
            id: idx,
            type: s.type,
            pos: new THREE.Vector3(s.x, 0.85, s.z),
            mesh: group,
            active: true
        });
    });
}

function buildDust2Map() {
    clearMapWorld();
    photoStudioState.activeCustomMapName = null;

    if (scene && !adminCheats.discoMode) {
        scene.background = new THREE.Color(0xdcc398);
        scene.fog = new THREE.FogExp2(0xdcc398, 0.0052);
    }

    const sandTex = createProceduralTexture('sand');
    sandTex.repeat.set(36, 36);
    const floorMat = new THREE.MeshStandardMaterial({
        map: sandTex,
        bumpMap: sandTex,
        bumpScale: 0.04,
        roughness: 0.88,
        metalness: 0.04
    });

    const wallTex = createProceduralTexture('wall');
    wallTex.repeat.set(3, 1.5);
    const wallMat = new THREE.MeshStandardMaterial({
        map: wallTex,
        bumpMap: wallTex,
        bumpScale: 0.05,
        roughness: 0.82,
        metalness: 0.05
    });

    const tunnelTex = createProceduralTexture('tunnel');
    tunnelTex.repeat.set(3, 1.5);
    const tunnelMat = new THREE.MeshStandardMaterial({
        map: tunnelTex,
        bumpMap: tunnelTex,
        bumpScale: 0.06,
        roughness: 0.9,
        metalness: 0.05
    });

    const crateTex = createProceduralTexture('crate');
    const crateMat = new THREE.MeshStandardMaterial({
        map: crateTex,
        bumpMap: crateTex,
        bumpScale: 0.04,
        roughness: 0.78,
        metalness: 0.1
    });

    const doorTex = createProceduralTexture('door');
    const doorMat = new THREE.MeshStandardMaterial({
        map: doorTex,
        bumpMap: doorTex,
        bumpScale: 0.05,
        roughness: 0.7,
        metalness: 0.3
    });

    const blueContainerMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.55, metalness: 0.4 });
    const greenCrateMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.72, metalness: 0.2 });

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    mapWorldGroup.add(floor);

    addBoxObstacle(0, 3.8, -64, 130, 7.6, 2, wallMat);
    addBoxObstacle(0, 3.8, 64, 130, 7.6, 2, wallMat);
    addBoxObstacle(-64, 3.8, 0, 2, 7.6, 130, wallMat);
    addBoxObstacle(64, 3.8, 0, 2, 7.6, 130, wallMat);

    addBoxObstacle(-44, 3.5, 48, 38, 7, 2, wallMat);
    addBoxObstacle(46, 3.5, 48, 34, 7, 2, wallMat);
    addBoxObstacle(18, 3.5, 36, 16, 7, 10, wallMat);
    addBoxObstacle(-18, 3.5, 36, 16, 7, 10, wallMat);
    addBoxObstacle(-4, 0.9, 54, 2.4, 1.8, 1.8, crateMat);
    addBoxObstacle(8, 0.9, 56, 2.0, 1.8, 2.0, greenCrateMat);

    addWallSign(18, 2.5, 41.1, 0, 'LONG A ->', '#1e293b', '#fbbf24');
    addWallSign(-18, 2.5, 41.1, 0, '<- B TUNNELS', '#1e293b', '#fbbf24');
    addWallSign(-10.1, 2.5, 36, Math.PI / 2, 'MID', '#1e293b', '#4ade80');

    addBoxObstacle(-56, 3.5, 10, 14, 7, 64, tunnelMat);
    addBoxObstacle(-30, 3.5, 14, 6, 7, 36, tunnelMat);
    addBoxObstacle(-42, 0.9, 20, 2.0, 1.8, 2.0, crateMat);
    addBoxObstacle(-46, 0.9, -4, 2.2, 1.8, 2.2, crateMat);
    addBoxObstacle(-22, 3.5, -12, 14, 7, 4, tunnelMat);
    addBoxObstacle(-22, 3.5, 6, 14, 7, 4, tunnelMat);
    addBoxObstacle(-41, 6.2, 8, 22, 1.2, 56, tunnelMat, false);

    addWallSign(-33.1, 2.5, -4, -Math.PI / 2, 'LOWER TUNNELS ->', '#0f172a', '#fbbf24');
    addWallSign(-41, 2.5, -21.9, 0, 'BOMBSITE B', '#0f172a', '#f87171');

    addBoxObstacle(-27, 3.5, -34, 3, 7, 16, wallMat);
    addBoxObstacle(-27, 3.5, -49, 3, 7, 6, wallMat);
    addBoxObstacle(-27, 3.5, -60, 3, 7, 6, wallMat);
    addBoxObstacle(-27, 5.5, -44, 3, 3, 4, wallMat, false);
    addBoxObstacle(-27, 5.5, -54.5, 3, 3, 5, wallMat, false);

    addBoxObstacle(-44, 1.0, -45, 2.4, 2.0, 2.4, greenCrateMat);
    addBoxObstacle(-44, 2.8, -45, 2.0, 1.6, 2.0, crateMat, false);
    addBoxObstacle(-53, 1.0, -53, 3.0, 2.0, 2.4, crateMat);
    addBoxObstacle(-36, 0.9, -32, 2.6, 1.8, 1.8, blueContainerMat);
    addBoxObstacle(-54, 0.9, -34, 2.0, 1.8, 2.0, crateMat);

    addWallSign(-25.4, 2.6, -44, Math.PI / 2, 'B SITE', '#0f172a', '#38bdf8');

    addBoxObstacle(-15, 3.5, -18, 13, 7, 2.2, wallMat);
    addBoxObstacle(-6.2, 2.4, -18, 4.2, 4.8, 0.8, doorMat);
    addBoxObstacle(0.4, 2.4, -18, 4.2, 4.8, 0.8, doorMat);
    addBoxObstacle(-3, 5.8, -18, 12, 2.2, 2.2, wallMat, false);

    addBoxObstacle(10, 3.5, -4, 4, 7, 26, wallMat);
    addBoxObstacle(24, 3.5, 4, 6, 7, 36, wallMat);
    addBoxObstacle(-2.5, 0.95, 2, 2.0, 1.9, 2.0, crateMat);
    addBoxObstacle(16.5, 0.9, 14, 1.8, 1.8, 1.8, crateMat);

    addWallSign(16.5, 2.5, 21.9, Math.PI, 'SHORT A (ZIGA)', '#1e293b', '#fbbf24');

    addBoxObstacle(18, 3.5, -36, 12, 7, 10, wallMat);
    addBoxObstacle(20, 5.4, -46, 14, 2.2, 10, wallMat, false);
    addBoxObstacle(-6, 0.95, -52, 2.2, 1.9, 2.2, crateMat);
    addBoxObstacle(8, 0.95, -44, 2.2, 1.9, 2.2, greenCrateMat);

    addWallSign(24.1, 2.6, -50, Math.PI / 2, 'A SITE ->', '#0f172a', '#38bdf8');
    addWallSign(-18, 2.6, -56, 0, '<- B SITE', '#0f172a', '#38bdf8');

    addBoxObstacle(31, 3.5, 26, 8, 7, 3, wallMat);
    addBoxObstacle(47, 3.5, 26, 12, 7, 3, wallMat);
    addBoxObstacle(38, 2.4, 26, 3.6, 4.8, 0.8, doorMat);
    addBoxObstacle(39, 5.8, 26, 14, 2.2, 3, wallMat, false);

    addBoxObstacle(55, 1.3, 12, 3.2, 2.6, 6.5, blueContainerMat);
    addBoxObstacle(34, 0.95, -4, 2.2, 1.9, 2.2, crateMat);
    addBoxObstacle(56, 0.95, -16, 2.4, 1.9, 2.4, crateMat);

    addWallSign(53, 2.5, 24.4, Math.PI, 'LONG A', '#1e293b', '#fbbf24');

    addBoxObstacle(46, 1.0, -46, 2.4, 2.0, 2.4, greenCrateMat);
    addBoxObstacle(46, 2.8, -46, 2.0, 1.6, 2.0, crateMat, false);
    addBoxObstacle(55, 1.0, -55, 2.6, 2.0, 2.6, crateMat);
    addBoxObstacle(36, 0.95, -36, 2.2, 1.9, 2.2, crateMat);

    const siteAMarker = new THREE.Mesh(
        new THREE.RingGeometry(5.2, 5.7, 40),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide })
    );
    siteAMarker.rotation.x = -Math.PI / 2;
    siteAMarker.position.set(46, 0.03, -46);
    mapWorldGroup.add(siteAMarker);

    const siteBMarker = new THREE.Mesh(
        new THREE.RingGeometry(5.2, 5.7, 40),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    siteBMarker.rotation.x = -Math.PI / 2;
    siteBMarker.position.set(-44, 0.03, -45);
    mapWorldGroup.add(siteBMarker);

    addPalmTree(60, 42);
    addPalmTree(-26, 58);
    addPalmTree(26, -60);
    addPalmTree(60, -28);
    addBarrelProp(58, 22, 0x991b1b);
    addBarrelProp(58, 20.8, 0x1e3a8a);
    addBarrelProp(-58, -58, 0x991b1b);
    addBarrelProp(-24, -22, 0x3f6212);

    spawnMapPickups();
}

function buildAmbientDustParticles() {
    const count = 420;
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 124;
        positions[i * 3 + 1] = 0.4 + Math.random() * 6.5;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 124;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
        color: 0xfde68a,
        size: 0.14,
        transparent: true,
        opacity: 0.35
    });
    dustParticles = new THREE.Points(geo, mat);
    scene.add(dustParticles);
}

// --- 6.5. ЛЕГЕНДАРНЫЙ ТРАКТОР «БЕЛАРУС» (МТЗ-82) С ТИКТОК-ДРИФТОМ ---
function buildBelarusTractor() {
    if (tractor && tractor.mesh) {
        scene.remove(tractor.mesh);
    }

    const root = new THREE.Group();
    const driftPivot = new THREE.Group();
    root.add(driftPivot);

    const belarusBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.55 });
    const belarusRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.45 });
    const whiteRoofMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, metalness: 0.2 });
    const chassisDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.6 });
    const rubberTireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.92, metalness: 0.05 });
    const glassMat = new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        roughness: 0.15,
        metalness: 0.85,
        transparent: true,
        opacity: 0.55
    });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.45, 3.4), chassisDarkMat);
    chassis.position.set(0, 0.82, 0.1);
    chassis.castShadow = true;
    driftPivot.add(chassis);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.88, 1.85), belarusBlueMat);
    hood.position.set(0, 1.38, -0.75);
    hood.castShadow = true;
    driftPivot.add(hood);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.72, 0.08), chassisDarkMat);
    grille.position.set(0, 1.38, -1.68);
    driftPivot.add(grille);

    const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const hlLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 12), headlightMat);
    hlLeft.rotation.x = Math.PI / 2;
    hlLeft.position.set(-0.36, 1.36, -1.72);
    const hlRight = hlLeft.clone();
    hlRight.position.x = 0.36;
    driftPivot.add(hlLeft, hlRight);

    const signTex = createSignTexture('БЕЛАРУС МТЗ-82', '#0369a1', '#ffffff');
    const signMat = new THREE.MeshBasicMaterial({ map: signTex });
    const leftBadge = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.32), signMat);
    leftBadge.position.set(-0.57, 1.48, -0.72);
    leftBadge.rotation.y = -Math.PI / 2;
    const rightBadge = leftBadge.clone();
    rightBadge.position.x = 0.57;
    rightBadge.rotation.y = Math.PI / 2;
    const rearBadge = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.32), signMat);
    rearBadge.position.set(0, 2.52, 1.56);
    driftPivot.add(leftBadge, rightBadge, rearBadge);

    const exhaustPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.35, 10), chassisDarkMat);
    exhaustPipe.position.set(0.42, 2.35, -1.15);
    exhaustPipe.castShadow = true;
    driftPivot.add(exhaustPipe);

    const cabinBase = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.55, 1.45), belarusBlueMat);
    cabinBase.position.set(0, 1.35, 0.85);
    cabinBase.castShadow = true;
    driftPivot.add(cabinBase);

    const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.05, 1.38), glassMat);
    cabinGlass.position.set(0, 2.12, 0.85);
    driftPivot.add(cabinGlass);

    [[-0.68, 0.22], [0.68, 0.22], [-0.68, 1.48], [0.68, 1.48]].forEach(([px, pz]) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.08, 0.09), belarusBlueMat);
        pillar.position.set(px, 2.12, pz);
        driftPivot.add(pillar);
    });

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.18, 1.62), whiteRoofMat);
    roof.position.set(0, 2.72, 0.85);
    roof.castShadow = true;
    driftPivot.add(roof);

    [-0.95, 0.95].forEach(fx => {
        const fender = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 1.45), belarusBlueMat);
        fender.position.set(fx, 1.68, 0.92);
        fender.castShadow = true;
        driftPivot.add(fender);
    });

    function makeTractorWheel(radius, width) {
        const wGroup = new THREE.Group();
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 20), rubberTireMat);
        tire.rotation.z = Math.PI / 2;
        tire.castShadow = true;
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.03, 16), belarusRedMat);
        rim.rotation.z = Math.PI / 2;
        wGroup.add(tire, rim);

        for (let i = 0; i < 8; i++) {
            const lug = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, 0.08, 0.12), rubberTireMat);
            const ang = (i / 8) * Math.PI * 2;
            lug.position.set(0, Math.sin(ang) * radius, Math.cos(ang) * radius);
            lug.rotation.x = -ang;
            wGroup.add(lug);
        }
        return wGroup;
    }

    const rearLeftWheel = makeTractorWheel(0.78, 0.42);
    rearLeftWheel.position.set(-0.96, 0.78, 0.92);
    const rearRightWheel = makeTractorWheel(0.78, 0.42);
    rearRightWheel.position.set(0.96, 0.78, 0.92);

    const frontLeftWheel = makeTractorWheel(0.46, 0.28);
    frontLeftWheel.position.set(-0.76, 0.46, -1.25);
    const frontRightWheel = makeTractorWheel(0.46, 0.28);
    frontRightWheel.position.set(0.76, 0.46, -1.25);

    driftPivot.add(rearLeftWheel, rearRightWheel, frontLeftWheel, frontRightWheel);

    root.position.set(-2, 0, -45);
    scene.add(root);

    tractor = {
        mesh: root,
        driftPivot,
        wheels: { rearLeftWheel, rearRightWheel, frontLeftWheel, frontRightWheel },
        pos: new THREE.Vector3(-2, 0, -45),
        vel: new THREE.Vector3(0, 0, 0),
        heading: Math.PI,
        driftAngle: 0,
        angularVel: 0,
        driftScore: 0,
        currentComboScore: 0,
        driftMultiplier: 1.0,
        isDrifting: false,
        exhaustTimer: 0,
        autopilotWpIndex: 0
    };
}

function resetTractorPosition(spawnNearCT = true) {
    if (!tractor) buildBelarusTractor();
    const startPos = spawnNearCT ? new THREE.Vector3(-2, 0, -45) : new THREE.Vector3(4, 0, 46);
    if (checkCircleCollision(startPos.x, startPos.z, 1.4)) {
        startPos.set(0, 0, 0);
    }
    tractor.pos.copy(startPos);
    tractor.vel.set(0, 0, 0);
    tractor.heading = spawnNearCT ? Math.PI : 0;
    tractor.driftAngle = 0;
    tractor.angularVel = 0;
    tractor.driftScore = 0;
    tractor.currentComboScore = 0;
    tractor.driftMultiplier = 1.0;
    tractor.isDrifting = false;
    tractor.mesh.position.copy(tractor.pos);
    tractor.mesh.rotation.y = tractor.heading;
    tractor.driftPivot.rotation.y = 0;
}

function enterOrExitTractor() {
    if (!gameState.isPlaying || !player.alive || gameState.isBuyMenuOpen || gameState.isAdminMenuOpen || photoStudioState.isOpen) return;
    if (ac130State.playerInside) {
        exitAC130Parachute();
        return;
    }
    if (!tractor) buildBelarusTractor();

    if (player.drivingTractor) {
        player.drivingTractor = false;
        const exitOffset = new THREE.Vector3(-2.3, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), tractor.heading);
        let ex = tractor.pos.x + exitOffset.x;
        let ez = tractor.pos.z + exitOffset.z;
        if (checkCircleCollision(ex, ez, 0.5)) {
            ex = tractor.pos.x;
            ez = tractor.pos.z;
        }
        player.pos.set(ex, 1.72, ez);
        player.vel.set(0, 0, 0);
        player.yaw = tractor.heading;
        player.pitch = 0;
        camera.fov = 75;
        camera.updateProjectionMatrix();

        if (weaponGroup) weaponGroup.visible = true;
        const isCam = getCurrentWeapon().id === 'photocam';
        document.getElementById('crosshair').style.display = isCam ? 'none' : 'block';
        document.getElementById('camera-viewfinder').style.display = isCam ? 'block' : 'none';
        document.getElementById('tractor-drift-hud').classList.add('hidden');
        showToast('🚜 Вы вышли из трактора БЕЛАРУС');
        updateHUD();
    } else {
        const dist = player.pos.distanceTo(tractor.pos);
        if (dist > 5.5) {
            showToast('Подойдите ближе к трактору БЕЛАРУС (или заспавните в [P])!');
            return;
        }
        adminCheats.tractorAutopilot = false;
        syncAdminMenuUI();

        player.drivingTractor = true;
        player.isReloading = false;
        toggleScope(false);
        if (weaponGroup) weaponGroup.visible = false;
        document.getElementById('crosshair').style.display = 'none';
        document.getElementById('camera-viewfinder').style.display = 'none';
        document.getElementById('tractor-drift-hud').classList.remove('hidden');
        sound.playTractorPhonkPulse(0.6, true, 0);
        showToast('🚜 Вы за рулём БЕЛАРУС МТЗ-82! Зажимайте [ПРОБЕЛ] для дрифта!');
        updateHUD();
    }
}

function adminSummonAndEnterTractor() {
    if (!gameState.isPlaying) {
        showToast('Сначала запустите матч!');
        return;
    }
    if (!player.alive) {
        showToast('Дождитесь начала нового раунда!');
        return;
    }
    if (!tractor) buildBelarusTractor();

    const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    let tx = THREE.MathUtils.clamp(player.pos.x + forward.x * 3.5, -54, 54);
    let tz = THREE.MathUtils.clamp(player.pos.z + forward.z * 3.5, -54, 54);
    if (checkCircleCollision(tx, tz, 1.5)) {
        tx = player.pos.x;
        tz = player.pos.z;
    }
    tractor.pos.set(tx, 0, tz);
    tractor.vel.set(0, 0, 0);
    tractor.heading = player.yaw;
    tractor.driftAngle = 0;
    tractor.mesh.position.copy(tractor.pos);
    tractor.mesh.rotation.y = tractor.heading;

    toggleAdminMenu(false);
    if (!player.drivingTractor) {
        enterOrExitTractor();
    }
}

function spawnDriftParticle(pos, colorHex, size, life) {
    const mesh = new THREE.Mesh(
        new THREE.DodecahedronGeometry(size, 0),
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.65 })
    );
    mesh.position.copy(pos);
    scene.add(mesh);
    driftParticles.push({ mesh, life, maxLife: life, velY: 0.8 + Math.random() * 1.1 });
}

function updateTractorPhysics(dt, now) {
    if (!tractor) return;

    const isAutopilot = adminCheats.tractorAutopilot && !player.drivingTractor;
    const isPlayerDriving = player.drivingTractor && player.alive;

    let throttle = 0;
    let steer = 0;
    let handbrake = false;

    if (isPlayerDriving && !gameState.isBuyMenuOpen && !gameState.isAdminMenuOpen && !photoStudioState.isOpen) {
        if (keys['KeyW']) throttle += 1;
        if (keys['KeyS']) throttle -= 0.75;
        if (keys['KeyA']) steer += 1;
        if (keys['KeyD']) steer -= 1;
        handbrake = !!keys['Space'];
    } else if (isAutopilot) {
        const driftLoop = [
            new THREE.Vector3(-3, 0, -44),
            new THREE.Vector3(-3, 0, 38),
            new THREE.Vector3(38, 0, 36),
            new THREE.Vector3(44, 0, -44)
        ];
        const wp = driftLoop[tractor.autopilotWpIndex];
        const toWp = new THREE.Vector3().subVectors(wp, tractor.pos);
        if (toWp.length() < 7.5) {
            tractor.autopilotWpIndex = (tractor.autopilotWpIndex + 1) % driftLoop.length;
        }
        const desiredYaw = Math.atan2(-toWp.x, -toWp.z);
        let diff = desiredYaw - tractor.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;

        throttle = 1.0;
        steer = THREE.MathUtils.clamp(diff * 2.2, -1, 1);
        handbrake = Math.abs(diff) > 0.35;
    }

    const turboBoost = (isPlayerDriving && player.buffs.gazyavaTurboTimer > 0) ? 1.45 : 1.0;
    const engineAccel = 26.0 * turboBoost;
    const maxSpeed = 24.5 * turboBoost;

    const forwardVec = new THREE.Vector3(-Math.sin(tractor.heading), 0, -Math.cos(tractor.heading));
    const rightVec = new THREE.Vector3(Math.cos(tractor.heading), 0, -Math.sin(tractor.heading));

    if (throttle !== 0) {
        tractor.vel.addScaledVector(forwardVec, throttle * engineAccel * dt);
    }

    let forwardSpeed = tractor.vel.dot(forwardVec);
    let lateralSpeed = tractor.vel.dot(rightVec);

    const speedFactor = Math.min(1, Math.abs(forwardSpeed) / 4.5);
    const turnDir = forwardSpeed >= -0.2 ? 1 : -1;
    const steerRate = (handbrake ? 3.25 : 2.35) * steer * speedFactor * turnDir;
    tractor.heading += steerRate * dt;

    const lateralGrip = handbrake ? 1.35 : 5.6;
    lateralSpeed *= Math.max(0, 1 - lateralGrip * dt);

    forwardSpeed *= Math.max(0, 1 - (throttle === 0 ? 1.6 : 0.45) * dt);
    forwardSpeed = THREE.MathUtils.clamp(forwardSpeed, -11, maxSpeed);

    const newForward = new THREE.Vector3(-Math.sin(tractor.heading), 0, -Math.cos(tractor.heading));
    const newRight = new THREE.Vector3(Math.cos(tractor.heading), 0, -Math.sin(tractor.heading));
    tractor.vel.copy(newForward).multiplyScalar(forwardSpeed).addScaledVector(newRight, lateralSpeed);

    const tRadius = 1.32;
    const nx = tractor.pos.x + tractor.vel.x * dt;
    if (!checkCircleCollision(nx, tractor.pos.z, tRadius)) {
        tractor.pos.x = nx;
    } else {
        tractor.vel.x *= -0.35;
    }

    const nz = tractor.pos.z + tractor.vel.z * dt;
    if (!checkCircleCollision(tractor.pos.x, nz, tRadius)) {
        tractor.pos.z = nz;
    } else {
        tractor.vel.z *= -0.35;
    }

    const totalSpeed = tractor.vel.length();
    const slipSpeed = Math.abs(lateralSpeed);
    tractor.isDrifting = totalSpeed > 6.5 && (slipSpeed > 2.4 || (handbrake && Math.abs(steer) > 0.1));

    const targetDriftAngle = tractor.isDrifting
        ? THREE.MathUtils.clamp(steer * 0.48 + (lateralSpeed * 0.04), -0.62, 0.62)
        : steer * 0.08;
    tractor.driftAngle = THREE.MathUtils.lerp(tractor.driftAngle, targetDriftAngle, 9 * dt);

    tractor.mesh.position.copy(tractor.pos);
    tractor.mesh.rotation.y = tractor.heading;
    tractor.driftPivot.rotation.y = tractor.driftAngle;
    tractor.driftPivot.rotation.z = THREE.MathUtils.lerp(tractor.driftPivot.rotation.z, -tractor.driftAngle * 0.16, 10 * dt);
    tractor.driftPivot.position.y = Math.sin(now * 48) * (0.012 + (totalSpeed / maxSpeed) * 0.018);

    const wheelSpin = forwardSpeed * dt * 1.6;
    tractor.wheels.rearLeftWheel.rotation.x -= wheelSpin;
    tractor.wheels.rearRightWheel.rotation.x -= wheelSpin;
    tractor.wheels.frontLeftWheel.rotation.x -= wheelSpin * 1.5;
    tractor.wheels.frontRightWheel.rotation.x -= wheelSpin * 1.5;
    tractor.wheels.frontLeftWheel.rotation.y = steer * 0.42;
    tractor.wheels.frontRightWheel.rotation.y = steer * 0.42;

    tractor.exhaustTimer += dt;
    if ((totalSpeed > 1.5 || isPlayerDriving) && tractor.exhaustTimer > (tractor.isDrifting ? 0.045 : 0.12)) {
        tractor.exhaustTimer = 0;

        const exhaustWorld = new THREE.Vector3(0.42, 3.05, -1.15)
            .applyAxisAngle(new THREE.Vector3(0, 1, 0), tractor.heading + tractor.driftAngle)
            .add(tractor.pos);
        spawnDriftParticle(exhaustWorld, 0x1e293b, tractor.isDrifting ? 0.24 : 0.16, 0.65);

        if (tractor.isDrifting) {
            [-0.96, 0.96].forEach(wx => {
                const wheelWorld = new THREE.Vector3(wx, 0.22, 0.92)
                    .applyAxisAngle(new THREE.Vector3(0, 1, 0), tractor.heading + tractor.driftAngle)
                    .add(tractor.pos);
                spawnDriftParticle(wheelWorld, 0xe2e8f0, 0.34, 0.75);

                const skid = new THREE.Mesh(
                    new THREE.PlaneGeometry(0.42, 0.65),
                    new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.55 })
                );
                skid.rotation.x = -Math.PI / 2;
                skid.rotation.z = tractor.heading + tractor.driftAngle;
                skid.position.set(wheelWorld.x, 0.025, wheelWorld.z);
                scene.add(skid);
                decals.push({ mesh: skid, life: 9.0 });
            });
        }
    }

    if (isPlayerDriving || isAutopilot) {
        sound.phonkTimer += dt;
        if (sound.phonkTimer >= 0.14) {
            sound.phonkTimer = 0;
            const dist = isPlayerDriving ? 0 : player.pos.distanceTo(tractor.pos);
            sound.playTractorPhonkPulse(totalSpeed / maxSpeed, tractor.isDrifting, dist);
        }
    }

    if (totalSpeed > 5.2 && (isPlayerDriving || isAutopilot)) {
        for (const b of bots) {
            if (!b.alive) continue;
            if (isPlayerDriving && b.team === gameState.playerTeam) continue;
            if (b.pos.distanceTo(tractor.pos) < 2.25) {
                const killer = isPlayerDriving ? 'Вы (БЕЛАРУС МТЗ-82)' : '🚜 Дрифт-бот БЕЛАРУС';
                damageBot(b, 999, true, killer, 'ТРАКТОР БЕЛАРУС 🚜', isPlayerDriving);
                tractor.currentComboScore += 500;
                showToast('🚜 СБИТ ТРАКТОРОМ БЕЛАРУС! +500 DRIFT PTS');
            }
        }
        for (let ci = chickens.length - 1; ci >= 0; ci--) {
            if (chickens[ci].pos.distanceTo(tractor.pos) < 2.1) {
                explodeChicken(ci);
            }
        }
    }

    if (isPlayerDriving) {
        player.pos.set(tractor.pos.x, 2.2, tractor.pos.z);
        player.vel.copy(tractor.vel);
        player.yaw = tractor.heading;

        const hudBox = document.getElementById('tractor-drift-hud');
        const scoreEl = document.getElementById('drift-score-val');
        const multEl = document.getElementById('drift-mult-val');
        const statusEl = document.getElementById('drift-status-text');

        if (tractor.isDrifting) {
            tractor.driftMultiplier = Math.min(5.0, tractor.driftMultiplier + dt * 0.65);
            tractor.currentComboScore += Math.round((totalSpeed * 18 + slipSpeed * 35) * tractor.driftMultiplier * dt);
            hudBox.classList.add('drift-pulse');
            statusEl.textContent = '🔥 ИДЁТ ТИКТОК-ДРИФТ БОКОМ! 🔥';
            statusEl.className = 'text-[11px] font-black uppercase tracking-wider text-amber-300 mt-0.5';
        } else {
            if (tractor.currentComboScore > 0) {
                tractor.driftScore += tractor.currentComboScore;
                if (tractor.currentComboScore >= 300) {
                    const cashBonus = Math.min(1000, Math.floor(tractor.currentComboScore / 10));
                    player.money = Math.min(16000, player.money + cashBonus);
                    showToast(`🔥 Дрифт завершён: +${tractor.currentComboScore} pts (+$${cashBonus})!`);
                }
                tractor.currentComboScore = 0;
            }
            tractor.driftMultiplier = 1.0;
            hudBox.classList.remove('drift-pulse');
            statusEl.textContent = '[WASD] Газ/Руль • [ПРОБЕЛ] Ручник-дрифт • [G] Выйти';
            statusEl.className = 'text-[11px] font-extrabold uppercase tracking-wider text-emerald-300 mt-0.5';
        }

        scoreEl.textContent = (tractor.driftScore + tractor.currentComboScore).toLocaleString('ru-RU');
        multEl.textContent = `x${tractor.driftMultiplier.toFixed(1)}`;

        const camBackDist = 6.2 + (totalSpeed / maxSpeed) * 1.4;
        const camOffset = new THREE.Vector3(
            Math.sin(tractor.heading) * camBackDist,
            3.35,
            Math.cos(tractor.heading) * camBackDist
        );
        const desiredCamPos = tractor.pos.clone().add(camOffset);
        desiredCamPos.x = THREE.MathUtils.clamp(desiredCamPos.x, -61, 61);
        desiredCamPos.z = THREE.MathUtils.clamp(desiredCamPos.z, -61, 61);

        camera.position.lerp(desiredCamPos, 10 * dt);
        const lookTarget = tractor.pos.clone().add(new THREE.Vector3(0, 1.55, 0));
        camera.lookAt(lookTarget);

        const targetFov = 78 + (totalSpeed / maxSpeed) * 14 + (tractor.isDrifting ? 6 : 0);
        camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 8 * dt);
        camera.updateProjectionMatrix();
    }
}

// --- 7. ДЕТАЛИЗИРОВАННЫЕ 3D-МОДЕЛИ ОРУЖИЯ, ФОТОКАМЕРЫ, ХРУМОК И ГАЗЯВЫ ---
function buildViewModel() {
    if (!camera) return;
    if (weaponGroup) {
        camera.remove(weaponGroup);
    }

    const wpn = getCurrentWeapon();
    const equippedSkin = upgraderState.equippedSkins[wpn.id];

    weaponGroup = new THREE.Group();
    weaponGroup.position.set(BASE_WEAPON_POS.x, BASE_WEAPON_POS.y, BASE_WEAPON_POS.z);

    const bodyColor = equippedSkin ? equippedSkin.color : wpn.color;
    const accentColor = equippedSkin ? equippedSkin.accent : (wpn.id === 'ak47' ? 0x78350f : 0x111827);

    const bodyMat = new THREE.MeshStandardMaterial({
        color: bodyColor,
        roughness: equippedSkin ? 0.26 : 0.35,
        metalness: equippedSkin ? 0.78 : 0.65
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.45, metalness: 0.55 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.85 });
    const woodMat = new THREE.MeshStandardMaterial({
        color: accentColor,
        roughness: equippedSkin ? 0.35 : 0.72,
        metalness: equippedSkin ? 0.65 : 0.08
    });
    viewModelMaterials = { bodyMat, accentMat: woodMat };
    const sleeveMat = new THREE.MeshStandardMaterial({
        color: gameState.playerTeam === 'CT' ? 0x1e3a8a : 0x57534e,
        roughness: 0.85
    });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 });

    const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, 0.28), sleeveMat);
    rightArm.position.set(0.03, -0.06, 0.16);
    rightArm.rotation.y = -0.12;
    const rightHand = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.08), gloveMat);
    rightHand.position.set(0.005, -0.04, 0.01);
    weaponGroup.add(rightArm, rightHand);

    muzzleFlashMesh = null;
    muzzleLight = null;

    if (wpn.id === 'photocam') {
        const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.11, 0.075), darkMat);
        camBody.position.set(-0.02, 0.02, -0.08);
        camBody.rotation.y = -0.22;

        const topPrism = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.03, 0.065), chromeMat);
        topPrism.position.set(-0.02, 0.085, -0.08);
        topPrism.rotation.y = -0.22;

        const shutterBtn = new THREE.Mesh(
            new THREE.CylinderGeometry(0.014, 0.014, 0.016, 12),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        shutterBtn.position.set(-0.075, 0.08, -0.07);

        const lensBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 0.075, 18), darkMat);
        lensBarrel.rotation.x = Math.PI / 2;
        lensBarrel.rotation.z = 0.22;
        lensBarrel.position.set(-0.035, 0.018, -0.14);

        const lensGlass = new THREE.Mesh(
            new THREE.CircleGeometry(0.032, 18),
            new THREE.MeshBasicMaterial({ color: 0x0284c7 })
        );
        lensGlass.rotation.y = Math.PI - 0.22;
        lensGlass.position.set(-0.044, 0.018, -0.179);

        const previewScr = new THREE.Mesh(
            new THREE.PlaneGeometry(0.11, 0.075),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        previewScr.rotation.y = -0.22;
        previewScr.position.set(-0.01, 0.018, -0.041);

        weaponGroup.add(camBody, topPrism, shutterBtn, lensBarrel, lensGlass, previewScr);
    } else if (wpn.id === 'khrumki') {
        const bagMat = new THREE.MeshStandardMaterial({
            map: khrumkiTex,
            roughness: 0.32,
            metalness: 0.18
        });
        const bagMesh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.20, 0.055), bagMat);
        bagMesh.position.set(-0.02, 0.03, -0.08);
        bagMesh.rotation.y = -0.25;
        bagMesh.rotation.x = 0.12;

        const chipMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.6 });
        const chip = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.006, 12), chipMat);
        chip.position.set(-0.02, 0.135, -0.08);
        chip.rotation.z = 0.35;
        weaponGroup.add(bagMesh, chip);
    } else if (wpn.id === 'gazyava') {
        const canMat = new THREE.MeshStandardMaterial({
            map: gazyavaTex,
            roughness: 0.22,
            metalness: 0.72
        });
        const canBody = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.145, 18), canMat);
        canBody.position.set(-0.015, 0.02, -0.075);
        canBody.rotation.z = 0.12;

        const canTop = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 0.015, 18), chromeMat);
        canTop.position.set(-0.024, 0.098, -0.075);
        canTop.rotation.z = 0.12;

        const pullTab = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.005, 0.014), chromeMat);
        pullTab.position.set(-0.024, 0.108, -0.075);
        weaponGroup.add(canBody, canTop, pullTab);
    } else if (wpn.id === 'knife') {
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.036, 0.12), darkMat);
        handle.position.set(0, 0, -0.04);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 8, 16), chromeMat);
        ring.position.set(0, 0, 0.03);
        const blade1 = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.032, 0.12), chromeMat);
        blade1.position.set(0, 0.012, -0.14);
        blade1.rotation.x = 0.22;
        const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.024, 0.10), chromeMat);
        blade2.position.set(0, 0.035, -0.22);
        blade2.rotation.x = 0.55;
        weaponGroup.add(handle, ring, blade1, blade2);
    } else if (wpn.id === 'pistol' || wpn.id === 'deagle') {
        const isDeagle = wpn.id === 'deagle';
        const slideMat = isDeagle ? chromeMat : bodyMat;
        const slide = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.048, isDeagle ? 0.27 : 0.23), slideMat);
        slide.position.set(0, 0.014, -0.07);
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.025, 0.21), darkMat);
        frame.position.set(0, -0.016, -0.065);
        const grip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.11, 0.05), darkMat);
        grip.position.set(0, -0.065, 0.01);
        grip.rotation.x = 0.22;
        weaponGroup.add(slide, frame, grip);

        if (!isDeagle) {
            const silencer = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.15, 12), darkMat);
            silencer.rotation.x = Math.PI / 2;
            silencer.position.set(0, 0.014, -0.25);
            weaponGroup.add(silencer);
        }

        const flashMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.9 });
        muzzleFlashMesh = new THREE.Mesh(new THREE.OctahedronGeometry(isDeagle ? 0.065 : 0.035, 0), flashMat);
        muzzleFlashMesh.position.set(0, 0.015, isDeagle ? -0.24 : -0.34);
        muzzleFlashMesh.visible = false;
        muzzleLight = new THREE.PointLight(0xffb703, 0, 8);
        muzzleLight.position.copy(muzzleFlashMesh.position);
        weaponGroup.add(muzzleFlashMesh, muzzleLight);
    } else if (wpn.isGrenade) {
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.11, 14), bodyMat);
        body.position.set(0, 0.01, -0.06);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 12), darkMat);
        cap.position.set(0, 0.075, -0.06);
        const pin = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.003, 8, 16), chromeMat);
        pin.position.set(0.02, 0.075, -0.06);
        weaponGroup.add(body, cap, pin);
    } else if (wpn.isBomb) {
        const c4Block = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.18), bodyMat);
        c4Block.position.set(-0.04, -0.01, -0.08);
        c4Block.rotation.x = 0.35;
        const keypad = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.015, 0.09), darkMat);
        keypad.position.set(-0.04, 0.022, -0.07);
        keypad.rotation.x = 0.35;
        const screen = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.018, 0.025), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
        screen.position.set(-0.04, 0.035, -0.11);
        screen.rotation.x = 0.35;
        weaponGroup.add(c4Block, keypad, screen);
    } else {
        const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.26), sleeveMat);
        leftArm.position.set(-0.11, -0.07, -0.06);
        leftArm.rotation.y = 0.42;
        const leftHand = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.052, 0.075), gloveMat);
        leftHand.position.set(-0.02, -0.03, -0.16);
        weaponGroup.add(leftArm, leftHand);

        const length = wpn.id === 'awp' ? 0.56 : 0.44;
        const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.068, length), bodyMat);
        receiver.position.set(0, 0, -0.10);

        const handguardMat = wpn.id === 'ak47' ? woodMat : darkMat;
        const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.054, length * 0.52), handguardMat);
        handguard.position.set(0, -0.004, -0.25);

        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, length * 0.68, 12), darkMat);
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(0, 0.012, -length * 0.80);

        const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.145, 0.062), darkMat);
        mag.position.set(0, -0.088, -0.12);
        mag.rotation.x = wpn.id === 'ak47' ? 0.28 : 0.10;

        weaponGroup.add(receiver, handguard, barrel, mag);

        if (wpn.id === 'awp') {
            const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.28, 12), darkMat);
            scopeTube.rotation.x = Math.PI / 2;
            scopeTube.position.set(0, 0.062, -0.10);
            const scopeLens = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.06, 12), darkMat);
            scopeLens.rotation.x = Math.PI / 2;
            scopeLens.position.set(0, 0.062, -0.24);
            weaponGroup.add(scopeTube, scopeLens);
        } else if (wpn.id === 'm4a1s') {
            const silencer = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.20, 12), darkMat);
            silencer.rotation.x = Math.PI / 2;
            silencer.position.set(0, 0.012, -length * 1.15);
            const holoSight = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.038, 0.08), darkMat);
            holoSight.position.set(0, 0.052, -0.08);
            weaponGroup.add(silencer, holoSight);
        }

        const flashMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.92 });
        muzzleFlashMesh = new THREE.Mesh(new THREE.OctahedronGeometry(wpn.id === 'm4a1s' ? 0.04 : 0.075, 0), flashMat);
        muzzleFlashMesh.position.set(0, 0.012, wpn.id === 'm4a1s' ? -length * 1.42 : -length * 1.16);
        muzzleFlashMesh.visible = false;
        muzzleLight = new THREE.PointLight(0xffb703, 0, 10);
        muzzleLight.position.copy(muzzleFlashMesh.position);
        weaponGroup.add(muzzleFlashMesh, muzzleLight);
    }

    camera.add(weaponGroup);
}

// ============================================================================
// 7.5. ФОТОКАМЕРА И ГЕНЕРАЦИЯ 3D-ПРОСТРАНСТВ ИЗ ФОТОГРАФИЙ (PHOTO-TO-3D STUDIO)
// ============================================================================
function capturePhotoSnapshot() {
    if (!renderer || !scene || !camera) return null;
    sound.init();
    sound.playCameraShutter();

    const flashEl = document.getElementById('camera-flash');
    if (flashEl) {
        flashEl.style.opacity = '0.9';
        setTimeout(() => { flashEl.style.opacity = '0'; }, 90);
    }

    const wasVisible = weaponGroup ? weaponGroup.visible : false;
    if (weaponGroup) weaponGroup.visible = false;
    renderer.render(scene, camera);
    const dataUrl = renderer.domElement.toDataURL('image/jpeg', 0.88);
    if (weaponGroup) weaponGroup.visible = wasVisible;

    const photoObj = {
        id: 'photo_' + Date.now() + '_' + Math.floor(Math.random() * 999),
        title: `Кадр #${photoStudioState.photos.length + 1} (${getDust2LocationName(player.pos.x, player.pos.z)})`,
        dataUrl,
        timestamp: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    };

    photoStudioState.photos.unshift(photoObj);
    photoStudioState.selectedPhotoId = photoObj.id;

    const vfCount = document.getElementById('vf-photo-count');
    if (vfCount) vfCount.textContent = `СНИМКОВ: ${photoStudioState.photos.length}`;

    showToast(`📸 Снимок сохранён! Нажмите [K], чтобы создать из него 3D-пространство!`);
    if (photoStudioState.isOpen) {
        renderPhotoStudioUI();
    }
    return photoObj;
}

function takePhotoFromStudio() {
    const wasOpen = photoStudioState.isOpen;
    if (wasOpen) {
        document.getElementById('photo-studio-menu').classList.add('hidden');
    }
    capturePhotoSnapshot();
    if (wasOpen) {
        document.getElementById('photo-studio-menu').classList.remove('hidden');
        renderPhotoStudioUI();
    }
}

function openPhotoStudioFromMenu() {
    if (!renderer) initThree();
    sound.init();
    togglePhotoStudio(true);
}

function togglePhotoStudio(forceState) {
    const nextState = typeof forceState === 'boolean' ? forceState : !photoStudioState.isOpen;
    const menu = document.getElementById('photo-studio-menu');
    if (!menu) return;

    photoStudioState.isOpen = nextState;
    if (nextState) {
        if (gameState.isBuyMenuOpen) toggleBuyMenu(false);
        if (gameState.isAdminMenuOpen) toggleAdminMenu(false);
        if (upgraderState.isMenuOpen) toggleUpgraderMenu(false);
        if (ac130State.usingConsole) exitAC130GunnerConsole();
        toggleScope(false);

        if (document.pointerLockElement) {
            document.exitPointerLock();
        }
        renderPhotoStudioUI();
        menu.classList.remove('hidden');
    } else {
        menu.classList.add('hidden');
        if (gameState.isPlaying && renderer && renderer.domElement) {
            try {
                renderer.domElement.requestPointerLock();
            } catch (e) {}
        }
    }
}

function handlePhotoFileUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (e) {
        const dataUrl = e.target?.result;
        if (!dataUrl) return;
        const photoObj = {
            id: 'upload_' + Date.now(),
            title: file.name.slice(0, 26),
            dataUrl,
            timestamp: 'Загружено'
        };
        photoStudioState.photos.unshift(photoObj);
        photoStudioState.selectedPhotoId = photoObj.id;
        sound.playBuy();
        renderPhotoStudioUI();
        showToast(`📁 Фото «${photoObj.title}» загружено! Нажмите «Создать 3D-пространство»!`);
    };
    reader.readAsDataURL(file);
    event.target.value = '';
}

function selectStudioPhoto(id) {
    photoStudioState.selectedPhotoId = id;
    renderPhotoStudioUI();
}

function renderPhotoStudioUI() {
    const totalEl = document.getElementById('studio-photo-total');
    if (totalEl) totalEl.textContent = photoStudioState.photos.length;

    const grid = document.getElementById('studio-gallery-grid');
    if (!grid) return;

    if (photoStudioState.photos.length === 0) {
        grid.innerHTML = `
            <div class="col-span-full text-center py-10 text-xs text-slate-400">
                Пока нет снимков! Нажмите «Сфоткать сейчас», используйте фотокамеру [7] в игре или загрузите своё фото.
            </div>
        `;
    } else {
        grid.innerHTML = photoStudioState.photos.map(p => {
            const isSel = p.id === photoStudioState.selectedPhotoId;
            return `
                <div onclick="selectStudioPhoto('${p.id}')" class="photo-card ${isSel ? 'selected' : ''}">
                    <img src="${p.dataUrl}" alt="${p.title}" class="w-full h-24 object-cover">
                    <div class="p-2">
                        <div class="text-[11px] font-bold text-white truncate">${p.title}</div>
                        <div class="text-[10px] text-sky-300">${p.timestamp}</div>
                    </div>
                </div>
            `;
        }).join('');
    }

    const selected = photoStudioState.photos.find(p => p.id === photoStudioState.selectedPhotoId) || photoStudioState.photos[0];
    const previewImg = document.getElementById('studio-preview-img');
    const previewEmpty = document.getElementById('studio-preview-empty');
    if (selected && previewImg && previewEmpty) {
        photoStudioState.selectedPhotoId = selected.id;
        previewImg.src = selected.dataUrl;
        previewImg.classList.remove('hidden');
        previewEmpty.classList.add('hidden');
    } else if (previewImg && previewEmpty) {
        previewImg.classList.add('hidden');
        previewEmpty.classList.remove('hidden');
    }
}

function analyzeImagePixels(dataUrl, gridSize, callback) {
    const img = new Image();
    img.onload = function () {
        const canvas = document.createElement('canvas');
        canvas.width = gridSize;
        canvas.height = gridSize;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, gridSize, gridSize);
        const imgData = ctx.getImageData(0, 0, gridSize, gridSize).data;

        const cells = [];
        for (let y = 0; y < gridSize; y++) {
            for (let x = 0; x < gridSize; x++) {
                const idx = (y * gridSize + x) * 4;
                const r = imgData[idx];
                const g = imgData[idx + 1];
                const b = imgData[idx + 2];
                const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
                cells.push({ gx: x, gy: y, r, g, b, luma });
            }
        }
        callback(img, cells);
    };
    img.src = dataUrl;
}

function generate3DSpaceFromSelectedPhoto() {
    const selected = photoStudioState.photos.find(p => p.id === photoStudioState.selectedPhotoId) || photoStudioState.photos[0];
    if (!selected) {
        showToast('Сначала сделайте снимок или загрузите фотографию!');
        return;
    }

    const mode = document.getElementById('studio-3d-mode').value;
    const maxHeight = parseInt(document.getElementById('studio-height-slider').value, 10) || 14;
    const gridSize = parseInt(document.getElementById('studio-grid-slider').value, 10) || 16;

    sound.init();
    sound.playBuy();

    analyzeImagePixels(selected.dataUrl, gridSize, (img, cells) => {
        const photoTex = new THREE.Texture(img);
        photoTex.needsUpdate = true;
        photoTex.wrapS = THREE.ClampToEdgeWrapping;
        photoTex.wrapT = THREE.ClampToEdgeWrapping;

        if (mode === 'arena') {
            clearMapWorld();
            photoStudioState.activeCustomMapName = selected.title;

            const floorTex = new THREE.Texture(img);
            floorTex.needsUpdate = true;
            const floorMat = new THREE.MeshStandardMaterial({
                map: floorTex,
                roughness: 0.78,
                metalness: 0.08
            });
            const floor = new THREE.Mesh(new THREE.PlaneGeometry(136, 136), floorMat);
            floor.rotation.x = -Math.PI / 2;
            floor.receiveShadow = true;
            mapWorldGroup.add(floor);

            const perimeterMat = new THREE.MeshStandardMaterial({ map: photoTex, roughness: 0.6 });
            addBoxObstacle(0, 5, -64, 130, 10, 2, perimeterMat);
            addBoxObstacle(0, 5, 64, 130, 10, 2, perimeterMat);
            addBoxObstacle(-64, 5, 0, 2, 10, 130, perimeterMat);
            addBoxObstacle(64, 5, 0, 2, 10, 130, perimeterMat);

            const skyMat = new THREE.MeshBasicMaterial({ map: photoTex, side: THREE.BackSide });
            skyDomeMesh = new THREE.Mesh(new THREE.SphereGeometry(185, 24, 16), skyMat);
            scene.add(skyDomeMesh);

            const span = 112;
            const cellSize = span / gridSize;
            for (const c of cells) {
                const wx = (c.gx - gridSize / 2 + 0.5) * cellSize;
                const wz = (c.gy - gridSize / 2 + 0.5) * cellSize;

                if (Math.hypot(wx - 0, wz - (-52)) < 11 || Math.hypot(wx - 0, wz - 54) < 11) continue;
                if (Math.abs(wx) < 5.5) continue;

                if (c.luma > 0.34) {
                    const h = Math.max(1.8, (c.luma - 0.25) * maxHeight * 1.35);
                    const colorHex = (c.r << 16) | (c.g << 8) | c.b;
                    const blockMat = new THREE.MeshStandardMaterial({
                        color: colorHex,
                        map: photoTex,
                        roughness: 0.65,
                        metalness: 0.15
                    });
                    addBoxObstacle(wx, h / 2, wz, cellSize * 0.88, h, cellSize * 0.88, blockMat, h <= 9);
                }
            }

            if (gameState.isPlaying) {
                const isCT = gameState.playerTeam === 'CT';
                player.pos.set(0, 1.72, isCT ? -52 : 54);
                player.vel.set(0, 0, 0);
                resetTractorPosition(isCT);
                spawnMapPickups();
                for (const b of bots) {
                    if (b.alive) {
                        b.pos.set((Math.random() - 0.5) * 16, 0, b.team === 'CT' ? -52 : 54);
                        b.mesh.position.copy(b.pos);
                    }
                }
            }

            togglePhotoStudio(false);
            showToast(`🏙️ 3D-Арена из фото «${selected.title}» построена!`);
        } else if (mode === 'diorama') {
            if (dioramaGroup) scene.remove(dioramaGroup);
            dioramaGroup = new THREE.Group();

            const centerPos = new THREE.Vector3(-3, 0, -10);
            if (checkCircleCollision(centerPos.x, centerPos.z, 5)) {
                centerPos.set(player.pos.x, 0, player.pos.z - 6);
            }
            dioramaGroup.position.copy(centerPos);

            const ped = new THREE.Mesh(
                new THREE.CylinderGeometry(5.5, 6.0, 0.5, 28),
                new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.7 })
            );
            ped.position.y = 0.25;
            dioramaGroup.add(ped);

            const dSpan = 8.4;
            const dStep = dSpan / gridSize;
            for (const c of cells) {
                const dx = (c.gx - gridSize / 2 + 0.5) * dStep;
                const dz = (c.gy - gridSize / 2 + 0.5) * dStep;
                const bh = Math.max(0.25, c.luma * (maxHeight * 0.38));
                const col = (c.r << 16) | (c.g << 8) | c.b;
                const voxel = new THREE.Mesh(
                    new THREE.BoxGeometry(dStep * 0.92, bh, dStep * 0.92),
                    new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, metalness: 0.2 })
                );
                voxel.position.set(dx, 0.5 + bh / 2, dz);
                voxel.castShadow = true;
                dioramaGroup.add(voxel);
            }

            scene.add(dioramaGroup);
            togglePhotoStudio(false);
            showToast(`🗿 3D-Диорама из фото создана в центре карты!`);
        } else if (mode === 'skybox') {
            if (skyDomeMesh) scene.remove(skyDomeMesh);
            const skyMat = new THREE.MeshBasicMaterial({ map: photoTex, side: THREE.BackSide });
            skyDomeMesh = new THREE.Mesh(new THREE.SphereGeometry(185, 24, 16), skyMat);
            scene.add(skyDomeMesh);

            for (let i = 0; i < 12; i++) {
                const c = cells[Math.floor((i / 12) * cells.length)];
                const angle = (i / 12) * Math.PI * 2;
                const rad = 16 + (i % 3) * 11;
                const bx = Math.cos(angle) * rad;
                const bz = Math.sin(angle) * rad;
                if (!checkCircleCollision(bx, bz, 2.2)) {
                    const bh = Math.max(2.0, c.luma * maxHeight * 0.65);
                    const col = (c.r << 16) | (c.g << 8) | c.b;
                    const mat = new THREE.MeshStandardMaterial({ color: col, map: photoTex, roughness: 0.5 });
                    addBoxObstacle(bx, bh / 2, bz, 2.4, bh, 2.4, mat, true);
                }
            }

            togglePhotoStudio(false);
            showToast(`🌐 360° Фото-Купол и 3D-башни из снимка установлены!`);
        }

        updateHUD();
    });
}

function restoreClassicDust2Map() {
    sound.init();
    sound.playBuy();
    if (dioramaGroup) {
        scene.remove(dioramaGroup);
        dioramaGroup = null;
    }
    buildDust2Map();
    if (gameState.isPlaying) {
        const isCT = gameState.playerTeam === 'CT';
        player.pos.set(isCT ? 6 : 0, 1.72, isCT ? -52 : 54);
        resetTractorPosition(isCT);
    }
    togglePhotoStudio(false);
    updateHUD();
    showToast('🏜️ Классическая карта de_dust2 восстановлена!');
}

// --- 8. БОТЫ, КОЛЛИЗИИ, ВИДИМОСТЬ И ЗОНЫ ПЛЕНТОВ ---
const DUST2_ROUTES = {
    CT: [
        [
            new THREE.Vector3(24, 0, -52),
            new THREE.Vector3(44, 0, -48),
            new THREE.Vector3(45, 0, -24),
            new THREE.Vector3(44, 0, 12),
            new THREE.Vector3(38, 0, 34),
            new THREE.Vector3(10, 0, 50)
        ],
        [
            new THREE.Vector3(-4, 0, -46),
            new THREE.Vector3(-3, 0, -26),
            new THREE.Vector3(-3, 0, -10),
            new THREE.Vector3(-3, 0, 18),
            new THREE.Vector3(0, 0, 44)
        ],
        [
            new THREE.Vector3(-18, 0, -52),
            new THREE.Vector3(-34, 0, -45),
            new THREE.Vector3(-42, 0, -34),
            new THREE.Vector3(-41, 0, -14),
            new THREE.Vector3(-41, 0, 16)
        ]
    ],
    T: [
        [
            new THREE.Vector3(32, 0, 46),
            new THREE.Vector3(38, 0, 26),
            new THREE.Vector3(44, 0, 6),
            new THREE.Vector3(45, 0, -24),
            new THREE.Vector3(44, 0, -46)
        ],
        [
            new THREE.Vector3(-32, 0, 46),
            new THREE.Vector3(-41, 0, 24),
            new THREE.Vector3(-41, 0, -8),
            new THREE.Vector3(-41, 0, -32),
            new THREE.Vector3(-38, 0, -46),
            new THREE.Vector3(-18, 0, -52)
        ],
        [
            new THREE.Vector3(0, 0, 34),
            new THREE.Vector3(2, 0, 16),
            new THREE.Vector3(16, 0, 14),
            new THREE.Vector3(16, 0, -16),
            new THREE.Vector3(30, 0, -44)
        ]
    ]
};

class Bot {
    constructor(id, team, spawnPos) {
        this.id = id;
        this.team = team;
        const namesCT = ['Seal-6', 'GIGN-Alpha', 'SAS-Blade', 'GSG9-K', 'Vanguard', 'Cobra-CT'];
        const namesT = ['Phoenix', 'Elite-T', 'Arctic-9', 'Inferno', 'Krieg-T', 'Viper-T'];
        const pool = team === 'CT' ? namesCT : namesT;
        this.name = pool[id % pool.length];

        this.alive = true;
        this.hp = 100;
        this.pos = spawnPos.clone();
        this.yaw = team === 'CT' ? 0 : Math.PI;
        this.strafeDir = Math.random() > 0.5 ? 1 : -1;
        this.strafeTimer = 0;
        this.lastShot = 0;
        this.walkCycle = Math.random() * 6;
        this.deathAnim = 0;

        this.hasTarget = false;
        this.reactionTimer = 0;
        this.stuckTimer = 0;
        this.lastCheckPos = spawnPos.clone();

        const diffSettings = {
            easy:   { speed: 3.6, fireInterval: 1.05, accuracy: 0.24, damage: 7,  hitChance: 0.24, reactionDelay: 0.85 },
            medium: { speed: 4.5, fireInterval: 0.68, accuracy: 0.16, damage: 11, hitChance: 0.36, reactionDelay: 0.55 },
            hard:   { speed: 5.5, fireInterval: 0.44, accuracy: 0.09, damage: 16, hitChance: 0.50, reactionDelay: 0.32 }
        };
        this.cfg = diffSettings[gameState.difficulty] || diffSettings.easy;

        const teamRoutes = DUST2_ROUTES[team];
        this.waypoints = teamRoutes[id % teamRoutes.length];
        this.wpIndex = 0;

        this.mesh = new THREE.Group();
        this.mesh.position.copy(this.pos);

        const uniformColor = team === 'CT' ? 0x1e3a8a : 0x6b5b45;
        const vestColor = team === 'CT' ? 0x0f172a : 0x3f3f46;
        const helmetColor = team === 'CT' ? 0x1e293b : 0x78350f;

        const uniformMat = new THREE.MeshStandardMaterial({ color: uniformColor, roughness: 0.72 });
        const vestMat = new THREE.MeshStandardMaterial({ color: vestColor, roughness: 0.65 });
        const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a077, roughness: 0.75 });
        const helmetMat = new THREE.MeshStandardMaterial({ color: helmetColor, roughness: 0.5 });

        this.leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.74, 0.24), uniformMat);
        this.leftLeg.position.set(-0.16, 0.37, 0);
        this.leftLeg.castShadow = true;

        this.rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.74, 0.24), uniformMat);
        this.rightLeg.position.set(0.16, 0.37, 0);
        this.rightLeg.castShadow = true;

        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.76, 0.36), uniformMat);
        torso.position.y = 1.08;
        torso.castShadow = true;
        torso.userData = { bot: this, isHead: false };

        const vest = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.56, 0.40), vestMat);
        vest.position.y = 1.12;
        vest.userData = { bot: this, isHead: false };

        this.headGroup = new THREE.Group();
        this.headGroup.position.y = 1.64;

        const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), skinMat);
        head.castShadow = true;
        head.userData = { bot: this, isHead: true };

        const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.20, 0.37), helmetMat);
        helmet.position.y = 0.10;
        helmet.castShadow = true;
        helmet.userData = { bot: this, isHead: true };

        this.headGroup.add(head, helmet);
        if (adminCheats.bigHeads) {
            this.headGroup.scale.set(3.2, 3.2, 3.2);
        }

        const gunMesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.08, 0.11, 0.62),
            new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.4, metalness: 0.6 })
        );
        gunMesh.position.set(0.36, 1.14, -0.34);

        this.mesh.add(this.leftLeg, this.rightLeg, torso, vest, this.headGroup, gunMesh);
        this.hitboxMeshes = [torso, vest, head, helmet];
        scene.add(this.mesh);
    }

    findTarget() {
        let bestTarget = null;
        let bestDist = 68;
        const eyePos = new THREE.Vector3(this.pos.x, 1.55, this.pos.z);

        if (player.alive && !ac130State.playerInside && gameState.playerTeam !== this.team) {
            const pEye = new THREE.Vector3(player.pos.x, 1.6, player.pos.z);
            const d = eyePos.distanceTo(pEye);
            if (d < bestDist && !isLineBlockedBySmoke(eyePos, pEye) && hasLineOfSight(eyePos, pEye)) {
                bestDist = d;
                bestTarget = { pos: pEye, isPlayer: true };
            }
        }

        for (const other of bots) {
            if (!other.alive || other.team === this.team) continue;
            const oEye = new THREE.Vector3(other.pos.x, 1.5, other.pos.z);
            const d = eyePos.distanceTo(oEye);
            if (d < bestDist && !isLineBlockedBySmoke(eyePos, oEye) && hasLineOfSight(eyePos, oEye)) {
                bestDist = d;
                bestTarget = { pos: oEye, isPlayer: false, bot: other };
            }
        }

        return bestTarget;
    }

    moveToward(targetPos, dt, speedScale = 1.0) {
        const dx = targetPos.x - this.pos.x;
        const dz = targetPos.z - this.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 1.1) return true;

        const dirX = dx / dist;
        const dirZ = dz / dist;
        const spd = this.cfg.speed * speedScale;
        const radius = 0.45;

        const nx = this.pos.x + dirX * spd * dt;
        if (!checkCircleCollision(nx, this.pos.z, radius)) {
            this.pos.x = nx;
        }

        const nz = this.pos.z + dirZ * spd * dt;
        if (!checkCircleCollision(this.pos.x, nz, radius)) {
            this.pos.z = nz;
        }

        this.mesh.position.set(this.pos.x, 0, this.pos.z);

        this.walkCycle += dt * spd * 2.4;
        this.leftLeg.rotation.x = Math.sin(this.walkCycle) * 0.55;
        this.rightLeg.rotation.x = -Math.sin(this.walkCycle) * 0.55;

        return false;
    }

    update(dt, now) {
        if (!this.alive) {
            if (this.deathAnim < 1) {
                this.deathAnim = Math.min(1, this.deathAnim + dt * 4.5);
                this.mesh.rotation.x = -this.deathAnim * (Math.PI / 2);
                this.mesh.position.y = -this.deathAnim * 0.15;
            }
            return;
        }

        if (adminCheats.danceBots) {
            this.yaw += dt * 7.5;
            this.mesh.rotation.y = this.yaw;
            this.mesh.position.y = Math.abs(Math.sin(now * 9 + this.id)) * 0.65;
            this.leftLeg.rotation.x = Math.sin(now * 14 + this.id) * 0.85;
            this.rightLeg.rotation.x = -Math.sin(now * 14 + this.id) * 0.85;
            return;
        } else {
            this.mesh.position.y = 0;
        }

        if (adminCheats.botStop) {
            this.leftLeg.rotation.x = 0;
            this.rightLeg.rotation.x = 0;
            return;
        }

        const target = this.findTarget();
        if (target) {
            if (!this.hasTarget) {
                this.hasTarget = true;
                this.reactionTimer = this.cfg.reactionDelay + Math.random() * 0.25;
            }

            const toTarget = new THREE.Vector3().subVectors(target.pos, new THREE.Vector3(this.pos.x, 1.5, this.pos.z));
            this.yaw = Math.atan2(-toTarget.x, -toTarget.z);
            this.mesh.rotation.y = this.yaw;

            this.strafeTimer -= dt;
            if (this.strafeTimer <= 0) {
                this.strafeDir *= -1;
                this.strafeTimer = 0.9 + Math.random() * 1.1;
            }

            const rightX = Math.cos(this.yaw) * this.strafeDir;
            const rightZ = -Math.sin(this.yaw) * this.strafeDir;
            const strafePos = new THREE.Vector3(this.pos.x + rightX * 1.8, 0, this.pos.z + rightZ * 1.8);
            this.moveToward(strafePos, dt, 0.45);

            if (this.reactionTimer > 0) {
                this.reactionTimer -= dt;
                return;
            }

            if (now - this.lastShot >= this.cfg.fireInterval) {
                this.lastShot = now;
                const muzzlePos = new THREE.Vector3(this.pos.x, 1.45, this.pos.z);
                const aimDir = toTarget.clone().normalize();
                aimDir.x += (Math.random() - 0.5) * this.cfg.accuracy;
                aimDir.y += (Math.random() - 0.5) * this.cfg.accuracy;
                aimDir.z += (Math.random() - 0.5) * this.cfg.accuracy;
                aimDir.normalize();

                const distToPlayer = player.pos.distanceTo(this.pos);
                sound.playShoot(this.team === 'CT' ? 'm4a1s' : 'ak47', distToPlayer);

                const hitEnd = muzzlePos.clone().addScaledVector(aimDir, Math.min(80, toTarget.length() + 4));
                spawnTracer(muzzlePos, hitEnd, this.team === 'CT' ? 0x38bdf8 : 0xfbbf24);

                if (target.isPlayer) {
                    const distFactor = Math.max(0.45, 1 - toTarget.length() / 85);
                    if (Math.random() < this.cfg.hitChance * distFactor) {
                        damagePlayer(this.cfg.damage, this.name, this.team === 'CT' ? 'M4A1-S' : 'АК-47');
                    }
                } else if (target.bot && target.bot.alive) {
                    if (Math.random() < 0.35) {
                        damageBot(target.bot, this.cfg.damage, false, this.name, this.team === 'CT' ? 'M4A1-S' : 'АК-47', false);
                    }
                }
            }
        } else {
            this.hasTarget = false;

            let targetWp = this.waypoints[this.wpIndex];
            if (plantedBomb && this.team === 'CT') {
                targetWp = plantedBomb.pos;
            }

            const reached = this.moveToward(targetWp, dt, 0.88);
            if (reached && !plantedBomb) {
                this.wpIndex = (this.wpIndex + 1) % this.waypoints.length;
            }

            this.stuckTimer += dt;
            if (this.stuckTimer > 1.8) {
                if (this.pos.distanceTo(this.lastCheckPos) < 0.6) {
                    this.wpIndex = (this.wpIndex + 1) % this.waypoints.length;
                }
                this.lastCheckPos.copy(this.pos);
                this.stuckTimer = 0;
            }

            const dx = targetWp.x - this.pos.x;
            const dz = targetWp.z - this.pos.z;
            if (Math.hypot(dx, dz) > 0.1) {
                this.yaw = Math.atan2(-dx, -dz);
                this.mesh.rotation.y = this.yaw;
            }
        }
    }
}

function checkCircleCollision(x, z, r) {
    for (const box of mapColliders) {
        if (box.minY > 1.6) continue;
        const closestX = Math.max(box.minX, Math.min(x, box.maxX));
        const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
        const dx = x - closestX;
        const dz = z - closestZ;
        if (dx * dx + dz * dz < r * r) {
            return true;
        }
    }
    return false;
}

function hasLineOfSight(p1, p2) {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const maxDist = dir.length();
    dir.normalize();
    const ray = new THREE.Ray(p1, dir);
    const target = new THREE.Vector3();

    for (const box of mapColliders) {
        const b3 = new THREE.Box3(
            new THREE.Vector3(box.minX, box.minY, box.minZ),
            new THREE.Vector3(box.maxX, box.maxY, box.maxZ)
        );
        if (ray.intersectBox(b3, target)) {
            if (p1.distanceTo(target) < maxDist - 0.2) {
                return false;
            }
        }
    }
    return true;
}

function isLineBlockedBySmoke(p1, p2) {
    if (activeSmokes.length === 0) return false;
    const seg = new THREE.Vector3().subVectors(p2, p1);
    const segLenSq = seg.lengthSq();
    if (segLenSq === 0) return false;

    for (const sm of activeSmokes) {
        const toCenter = new THREE.Vector3().subVectors(sm.pos, p1);
        const t = Math.max(0, Math.min(1, toCenter.dot(seg) / segLenSq));
        const closest = p1.clone().addScaledVector(seg, t);
        if (closest.distanceTo(sm.pos) < sm.radius * 0.85) {
            return true;
        }
    }
    return false;
}

function getDust2LocationName(x, z) {
    if (ac130State.playerInside) return '✈️ AC-130 GUNSHIP (ALT 54M)';
    if (photoStudioState.activeCustomMapName) {
        return `3D-ФОТО: ${photoStudioState.activeCustomMapName}`;
    }
    if (z < -42 && x > -22 && x < 24) return 'CT SPAWN';
    if (z > 42 && x > -24 && x < 24) return 'T SPAWN';
    if (x > 26 && z < -26) return 'BOMBSITE A';
    if (x < -26 && z < -24) return 'BOMBSITE B';
    if (x > 26 && z >= -26 && z <= 42) return 'LONG A (ДЛИНА)';
    if (x < -25 && z >= -24 && z <= 42) return 'UPPER TUNNELS (ТЕМКА)';
    if (x >= -25 && x <= -10 && z >= -16 && z <= 8) return 'LOWER TUNNELS';
    if (x >= 10 && x <= 24 && z >= -32 && z <= 22) return 'SHORT A (ЗИГА)';
    if (z >= -22 && z <= -14 && x >= -10 && x <= 6) return 'MID DOORS';
    return 'MIDDLE (МИД)';
}

function getPlayerBombsite() {
    const distA = Math.hypot(player.pos.x - 46, player.pos.z - (-46));
    if (distA <= 6.2) return 'A';
    const distB = Math.hypot(player.pos.x - (-44), player.pos.z - (-45));
    if (distB <= 6.2) return 'B';
    return null;
}

// --- 9. ИСПОЛЬЗОВАНИЕ ФОТОКАМЕРЫ, ХРУМОК, ГАЗЯВЫ И СТРЕЛЬБА ---
function getCurrentWeapon() {
    return player.inventory[player.currentSlot] || player.inventory[3];
}

function consumeSnackItem() {
    const wpn = getCurrentWeapon();
    if (!wpn || !wpn.isConsumable) return;
    const now = performance.now() / 1000;
    if (now - player.lastConsumeTime < 0.7) return;
    player.lastConsumeTime = now;
    player.consumeAnimProgress = 1.0;

    if (wpn.id === 'khrumki') {
        if (player.snacks.khrumki <= 0 && !adminCheats.infiniteAmmo) return;
        if (!adminCheats.infiniteAmmo) player.snacks.khrumki--;

        sound.playKhrumkiCrunch();
        player.hp = Math.min(150, player.hp + 35);
        player.buffs.crunchPowerTimer = 15.0;
        showToast('🥨 ХРУМ-ХРУМ! +35 HP (Оверхил до 150) и бафф «Хруст-сила» (+35% урона)!');
    } else if (wpn.id === 'gazyava') {
        if (player.snacks.gazyava <= 0 && !adminCheats.infiniteAmmo) return;
        if (!adminCheats.infiniteAmmo) player.snacks.gazyava--;

        sound.playGazyavaFizz();
        player.armor = Math.min(125, player.armor + 25);
        player.buffs.gazyavaTurboTimer = 12.0;
        showToast('🥤 ПШШ-КЛАЦ! ГАЗЯВА-ТУРБО на 12 сек: мега-скорость и прыжок!');
    }

    if (adminCheats.infiniteAmmo) {
        updateHUD();
        return;
    }

    if (wpn.id === 'khrumki' && player.snacks.khrumki > 0) {
        player.inventory[6] = { ...WEAPONS.khrumki, clip: player.snacks.khrumki, reserve: 0 };
    } else if (wpn.id === 'gazyava' && player.snacks.gazyava > 0) {
        player.inventory[6] = { ...WEAPONS.gazyava, clip: player.snacks.gazyava, reserve: 0 };
    } else if (player.snacks.khrumki > 0) {
        player.inventory[6] = { ...WEAPONS.khrumki, clip: player.snacks.khrumki, reserve: 0 };
        buildViewModel();
    } else if (player.snacks.gazyava > 0) {
        player.inventory[6] = { ...WEAPONS.gazyava, clip: player.snacks.gazyava, reserve: 0 };
        buildViewModel();
    } else {
        player.inventory[6] = null;
        switchSlot(player.inventory[1] ? 1 : 2);
    }
    updateHUD();
}

function throwGrenade(isWeakThrow = false) {
    const wpn = getCurrentWeapon();
    if (!wpn || !wpn.isGrenade) return;

    const type = wpn.id === 'hegrenade' ? 'he' : 'smoke';
    if (player.grenades[type] <= 0 && !adminCheats.infiniteAmmo) return;

    if (!adminCheats.infiniteAmmo) {
        player.grenades[type]--;
    }
    sound.playShoot('knife', 0);

    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    const throwSpeed = isWeakThrow ? 10.5 : 21.5;
    const vel = dir.multiplyScalar(throwSpeed);
    vel.y += isWeakThrow ? 2.5 : 4.2;

    const grenMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.22, 10),
        new THREE.MeshStandardMaterial({ color: type === 'he' ? 0x4d5d43 : 0x94a3b8, roughness: 0.5 })
    );
    const startPos = camera.position.clone().addScaledVector(new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion), 0.6);
    grenMesh.position.copy(startPos);
    scene.add(grenMesh);

    activeGrenades.push({
        type,
        pos: startPos,
        vel,
        fuse: type === 'he' ? 2.1 : 1.7,
        mesh: grenMesh
    });

    if (adminCheats.infiniteAmmo) {
        updateHUD();
        return;
    }

    if (player.grenades.he > 0) {
        player.inventory[4] = { ...WEAPONS.hegrenade, clip: player.grenades.he, reserve: 0 };
        buildViewModel();
    } else if (player.grenades.smoke > 0) {
        player.inventory[4] = { ...WEAPONS.smokegrenade, clip: player.grenades.smoke, reserve: 0 };
        buildViewModel();
    } else {
        player.inventory[4] = null;
        switchSlot(player.inventory[1] ? 1 : 2);
    }
    updateHUD();
}

function detonateGrenade(g) {
    scene.remove(g.mesh);
    const distToPlayer = player.pos.distanceTo(g.pos);

    if (g.type === 'he') {
        sound.playExplosion(distToPlayer);

        const blastSphere = new THREE.Mesh(
            new THREE.SphereGeometry(2.6, 16, 16),
            new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 })
        );
        blastSphere.position.copy(g.pos);
        scene.add(blastSphere);
        decals.push({ mesh: blastSphere, life: 0.22 });

        for (const b of bots) {
            if (!b.alive) continue;
            const d = b.pos.distanceTo(g.pos);
            if (d < 11) {
                const dmg = Math.round(98 * (1 - d / 11));
                if (dmg > 4) {
                    damageBot(b, dmg, false, 'Вы (Игрок)', 'Осколочная HE', b.team !== gameState.playerTeam);
                }
            }
        }

        if (player.alive && distToPlayer < 9.5) {
            const selfDmg = Math.round(55 * (1 - distToPlayer / 9.5));
            if (selfDmg > 3) damagePlayer(selfDmg, 'Осколочная HE', 'HE Grenade');
        }
    } else {
        sound.playSmokeHiss(distToPlayer);

        const smokeGroup = new THREE.Group();
        smokeGroup.position.copy(g.pos);
        smokeGroup.position.y = 1.6;

        const smokeMat = new THREE.MeshStandardMaterial({
            color: 0xcbd5e1,
            roughness: 1.0,
            transparent: true,
            opacity: 0.88
        });

        for (let i = 0; i < 8; i++) {
            const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4 + Math.random() * 1.1, 1), smokeMat);
            puff.position.set((Math.random() - 0.5) * 2.6, (Math.random() - 0.2) * 1.4, (Math.random() - 0.5) * 2.6);
            smokeGroup.add(puff);
        }
        scene.add(smokeGroup);
        activeSmokes.push({
            pos: smokeGroup.position.clone(),
            radius: 4.8,
            life: 16.0,
            mesh: smokeGroup
        });
    }
}

function shootPlayerWeapon(now, isRightClick = false) {
    if (!player.alive || player.isReloading || gameState.isBuyMenuOpen || gameState.isAdminMenuOpen || photoStudioState.isOpen || player.drivingTractor) return;
    if (ac130State.usingConsole) return;
    const wpn = getCurrentWeapon();

    if (wpn.isCamera) {
        if (now - player.lastShotTime < 0.35) return;
        player.lastShotTime = now;
        player.consumeAnimProgress = 1.0;
        capturePhotoSnapshot();
        return;
    }

    if (wpn.isConsumable) {
        consumeSnackItem();
        return;
    }
    if (wpn.isGrenade) {
        throwGrenade(isRightClick);
        return;
    }
    if (wpn.isBomb) {
        showToast('Удерживайте [E] на точке A или B для закладки C4!');
        return;
    }

    if (now - player.lastShotTime < wpn.fireRate) return;

    if (wpn.clip <= 0 && !adminCheats.infiniteAmmo) {
        if (wpn.reserve > 0) {
            startReload();
        } else {
            showToast('Нет патронов!');
            player.lastShotTime = now;
        }
        return;
    }

    player.lastShotTime = now;
    player.inspectProgress = 0;
    if (wpn.clip !== Infinity && !adminCheats.infiniteAmmo) {
        wpn.clip--;
    }

    sound.playShoot(wpn.id, 0);

    if (muzzleFlashMesh) {
        muzzleFlashMesh.visible = true;
        muzzleFlashMesh.rotation.z = Math.random() * Math.PI * 2;
        if (muzzleLight) muzzleLight.intensity = wpn.id === 'm4a1s' || wpn.id === 'pistol' ? 1.5 : 4.2;
        clearTimeout(muzzleFlashMesh._t);
        muzzleFlashMesh._t = setTimeout(() => {
            if (muzzleFlashMesh) muzzleFlashMesh.visible = false;
            if (muzzleLight) muzzleLight.intensity = 0;
        }, 45);
    }

    if (wpn.id === 'knife') {
        player.knifeSlashProgress = 1.0;
    } else {
        player.weaponKickZ = Math.min(0.11, player.weaponKickZ + 0.055);
        player.weaponKickRotX = Math.min(0.16, player.weaponKickRotX + 0.065);
    }

    const speed = Math.hypot(player.vel.x, player.vel.z);
    const movePenalty = player.onGround ? speed * 0.0035 : speed * 0.0055;
    let spread = wpn.spread + movePenalty;
    if (player.crouching) spread *= 0.6;
    if (wpn.id === 'awp') {
        spread = player.scoped ? 0.0005 : 0.075;
    }
    if (adminCheats.aimbot) spread = 0;

    let dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    if (wpn.id !== 'knife' && !adminCheats.aimbot) {
        dir.x += (Math.random() - 0.5) * spread;
        dir.y += (Math.random() - 0.5) * spread;
        dir.z += (Math.random() - 0.5) * spread;
        dir.normalize();
    }

    if (wpn.id !== 'knife' && !adminCheats.aimbot) {
        player.recoilPitch += wpn.recoil;
        player.pitch += wpn.recoil * 0.6;
    }

    if (wpn.id === 'awp' && player.scoped) {
        toggleScope(false);
    }

    const origin = camera.position.clone();
    const effectiveRange = wpn.id === 'knife' ? 3.8 : wpn.range;

    let aimbotForcedBot = null;
    if (adminCheats.aimbot && wpn.id !== 'knife') {
        let bestBot = null;
        let bestDist = effectiveRange;
        for (const b of bots) {
            if (!b.alive || b.team === gameState.playerTeam) continue;
            const headPos = new THREE.Vector3(b.pos.x, b.mesh.position.y + 1.66, b.pos.z);
            const d = origin.distanceTo(headPos);
            if (d < bestDist) {
                bestDist = d;
                bestBot = b;
            }
        }
        if (bestBot) {
            const headPos = new THREE.Vector3(bestBot.pos.x, bestBot.mesh.position.y + 1.66, bestBot.pos.z);
            dir.subVectors(headPos, origin).normalize();
            player.yaw = Math.atan2(-dir.x, -dir.z);
            player.pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -0.98, 0.98));
            aimbotForcedBot = bestBot;
        }
    }

    let closestDist = effectiveRange;
    let hitPoint = origin.clone().addScaledVector(dir, effectiveRange);
    let hitBot = null;
    let isHeadshot = false;

    if (aimbotForcedBot) {
        hitBot = aimbotForcedBot;
        isHeadshot = true;
        hitPoint = new THREE.Vector3(aimbotForcedBot.pos.x, aimbotForcedBot.mesh.position.y + 1.66, aimbotForcedBot.pos.z);
        closestDist = origin.distanceTo(hitPoint);
    } else {
        const ray = new THREE.Ray(origin, dir);
        const tempVec = new THREE.Vector3();
        for (const box of mapColliders) {
            const b3 = new THREE.Box3(
                new THREE.Vector3(box.minX, box.minY, box.minZ),
                new THREE.Vector3(box.maxX, box.maxY, box.maxZ)
            );
            if (ray.intersectBox(b3, tempVec)) {
                const d = origin.distanceTo(tempVec);
                if (d < closestDist) {
                    closestDist = d;
                    hitPoint = tempVec.clone();
                }
            }
        }

        const allHitboxes = [];
        for (const b of bots) {
            if (b.alive && b.team !== gameState.playerTeam) {
                b.mesh.updateMatrixWorld(true);
                allHitboxes.push(...b.hitboxMeshes);
            }
        }

        const raycaster = new THREE.Raycaster(origin, dir, 0.05, closestDist);
        const intersects = raycaster.intersectObjects(allHitboxes, false);
        if (intersects.length > 0) {
            const firstHit = intersects[0];
            closestDist = firstHit.distance;
            hitPoint = firstHit.point.clone();
            hitBot = firstHit.object.userData.bot;
            isHeadshot = !!firstHit.object.userData.isHead;
        }
    }

    if (wpn.id !== 'knife') {
        const tracerStart = origin.clone()
            .addScaledVector(dir, 0.7)
            .add(new THREE.Vector3(0.18, -0.14, 0).applyQuaternion(camera.quaternion));
        const tracerColor = player.buffs.crunchPowerTimer > 0 ? 0xfb923c : (wpn.id === 'awp' ? 0xfde047 : 0xffedd5);
        spawnTracer(tracerStart, hitPoint, tracerColor);

        const impactSpark = new THREE.Mesh(
            new THREE.SphereGeometry(0.055, 8, 8),
            new THREE.MeshBasicMaterial({ color: hitBot ? 0xef4444 : 0xfbbf24 })
        );
        impactSpark.position.copy(hitPoint);
        scene.add(impactSpark);
        decals.push({ mesh: impactSpark, life: 0.14 });
    }

    if (hitBot) {
        let dmg = wpn.damage;
        if (isHeadshot && wpn.id !== 'knife') dmg = Math.round(dmg * (wpn.id === 'awp' ? 1.5 : 3.2));
        if (player.buffs.crunchPowerTimer > 0) dmg = Math.round(dmg * 1.35);

        showHitmarker(isHeadshot);
        sound.playHit(isHeadshot);
        damageBot(hitBot, dmg, isHeadshot, 'Вы (Игрок)', wpn.name, true);
    }

    if (wpn.clip === 0 && wpn.reserve > 0 && !adminCheats.infiniteAmmo) {
        startReload();
    }

    updateHUD();
}

function startReload() {
    if (player.drivingTractor || ac130State.usingConsole) return;
    const wpn = getCurrentWeapon();
    if (!wpn || wpn.clip === Infinity || wpn.isGrenade || wpn.isBomb || wpn.isConsumable || wpn.isCamera) return;
    if (player.isReloading || wpn.clip >= wpn.clipSize || wpn.reserve <= 0) return;

    toggleScope(false);
    player.isReloading = true;
    player.reloadEndTime = performance.now() / 1000 + wpn.reloadTime;
    sound.playReload();
    showToast('Перезарядка...');
}

function toggleScope(forceState) {
    const wpn = getCurrentWeapon();
    if (!wpn || wpn.id !== 'awp') {
        player.scoped = false;
        document.getElementById('awp-scope').style.display = 'none';
        if (weaponGroup) weaponGroup.visible = !player.drivingTractor;
        if (camera) {
            camera.fov = 75;
            camera.updateProjectionMatrix();
        }
        return;
    }

    player.scoped = typeof forceState === 'boolean' ? forceState : !player.scoped;
    document.getElementById('awp-scope').style.display = player.scoped ? 'block' : 'none';
    if (weaponGroup) weaponGroup.visible = !player.scoped && !player.drivingTractor;
    camera.fov = player.scoped ? 32 : 75;
    camera.updateProjectionMatrix();
}

function spawnTracer(start, end, colorHex = 0xffedd5) {
    const dist = start.distanceTo(end);
    if (dist < 0.2) return;

    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    const dir = new THREE.Vector3().subVectors(end, start).normalize();

    const geo = new THREE.CylinderGeometry(0.015, 0.015, dist, 6);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.78 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(mid);
    mesh.lookAt(end);
    scene.add(mesh);

    tracers.push({ mesh, life: 0.075 });
}

function showHitmarker(isHeadshot) {
    const hm = document.getElementById('hitmarker');
    hm.style.opacity = '1';
    hm.style.transform = isHeadshot ? 'translate(-50%, -50%) scale(1.35)' : 'translate(-50%, -50%) scale(1.0)';
    clearTimeout(hm._t);
    hm._t = setTimeout(() => {
        hm.style.opacity = '0';
    }, 110);
}

// --- 10. УРОН, СМЕРТЬ И КИЛЛФИД ---
function damageBot(bot, amount, isHeadshot, attackerName, weaponName, isPlayerKill) {
    if (!bot.alive) return;
    bot.hp -= amount;
    if (bot.hp <= 0) {
        bot.hp = 0;
        bot.alive = false;
        bot.deathAnim = 0.01;

        if (isPlayerKill) {
            player.money = Math.min(16000, player.money + 300);
            addKillfeed(attackerName, bot.name, weaponName, isHeadshot, gameState.playerTeam === 'CT');
        } else {
            addKillfeed(attackerName, bot.name, weaponName, isHeadshot, bot.team === 'CT');
        }
        checkRoundEndConditions();
    }
}

function damagePlayer(amount, attackerName, weaponName) {
    if (!player.alive || gameState.roundEnding) return;
    if (adminCheats.godMode || player.drivingTractor || ac130State.playerInside) return;

    let remaining = amount;
    if (player.armor > 0) {
        const absorbed = Math.min(player.armor, Math.ceil(remaining * 0.45));
        player.armor -= absorbed;
        remaining -= absorbed;
    }

    player.hp -= remaining;
    const vig = document.getElementById('damage-vignette');
    vig.style.boxShadow = 'inset 0 0 120px rgba(239, 68, 68, 0.72)';
    setTimeout(() => {
        vig.style.boxShadow = 'inset 0 0 110px rgba(239, 68, 68, 0)';
    }, 180);

    if (player.hp <= 0) {
        player.hp = 0;
        player.alive = false;
        toggleScope(false);
        document.getElementById('camera-viewfinder').style.display = 'none';
        document.getElementById('tractor-drift-hud').classList.add('hidden');
        addKillfeed(attackerName, 'Вы (Игрок)', weaponName, false, gameState.playerTeam !== 'CT');
        showToast('Вы погибли! Ожидайте завершения раунда...');
        checkRoundEndConditions();
    }
    updateHUD();
}

function addKillfeed(killer, victim, weapon, headshot, killerIsCT) {
    const kf = document.getElementById('killfeed');
    const row = document.createElement('div');
    row.className = 'cs2-glass px-3 py-1 rounded-lg flex items-center gap-2 text-xs';
    const kColor = killerIsCT ? 'text-sky-400' : 'text-amber-400';
    const vColor = killerIsCT ? 'text-amber-400' : 'text-sky-400';
    row.innerHTML = `
        <span class="${kColor} font-extrabold">${killer}</span>
        <span class="text-slate-400 text-[11px]">[${weapon}]</span>
        ${headshot ? '<span class="text-red-400 font-black">⌖</span>' : ''}
        <span class="${vColor} font-extrabold">${victim}</span>
    `;
    kf.prepend(row);
    if (kf.children.length > 5) kf.removeChild(kf.lastChild);
}

// --- 11. ЛОГИКА РАУНДОВ И БОМБЫ C4 ---
function spawnBotsForRound() {
    for (const b of bots) scene.remove(b.mesh);
    bots = [];

    const ctSpawns = [
        new THREE.Vector3(-4, 0, -54),
        new THREE.Vector3(2, 0, -56),
        new THREE.Vector3(12, 0, -52),
        new THREE.Vector3(-12, 0, -50),
        new THREE.Vector3(8, 0, -48),
        new THREE.Vector3(-8, 0, -46),
        new THREE.Vector3(0, 0, -44)
    ];
    const tSpawns = [
        new THREE.Vector3(-4, 0, 52),
        new THREE.Vector3(4, 0, 52),
        new THREE.Vector3(12, 0, 48),
        new THREE.Vector3(-12, 0, 48),
        new THREE.Vector3(0, 0, 44),
        new THREE.Vector3(16, 0, 44),
        new THREE.Vector3(-16, 0, 44)
    ];

    let idCounter = 1;
    for (let i = 0; i < gameState.botsPerTeam; i++) {
        if (gameState.playerTeam === 'CT' && i === 0) {
            bots.push(new Bot(idCounter++, 'T', tSpawns[0]));
        } else {
            bots.push(new Bot(idCounter++, 'CT', ctSpawns[i % ctSpawns.length]));
            bots.push(new Bot(idCounter++, 'T', tSpawns[i % tSpawns.length]));
        }
    }

    const tBots = bots.filter(b => b.team === 'T');
    if (gameState.playerTeam === 'T') {
        player.inventory[5] = { ...WEAPONS.c4, clip: 1, reserve: 0 };
    } else if (tBots.length > 0) {
        tBots[0].hasBomb = true;
    }
}

function startNewRound(isFirstRound = false) {
    gameState.roundEnding = false;
    gameState.roundTime = 115;
    gameState.buyTimer = 35;
    player.alive = true;
    player.hp = 100;
    player.drivingTractor = false;
    player.isReloading = false;
    player.c4ActionProgress = 0;
    player.buffs.crunchPowerTimer = 0;
    player.buffs.gazyavaTurboTimer = 0;
    document.getElementById('tractor-drift-hud').classList.add('hidden');
    toggleScope(false);

    if (ac130State.playerInside) {
        exitAC130Parachute();
    }

    if (plantedBomb) {
        scene.remove(plantedBomb.mesh);
        plantedBomb = null;
    }
    document.getElementById('hud-bomb-planted').classList.add('hidden');
    document.getElementById('action-progress-box').classList.add('hidden');

    for (const g of activeGrenades) scene.remove(g.mesh);
    activeGrenades = [];
    for (const sm of activeSmokes) scene.remove(sm.mesh);
    activeSmokes = [];

    spawnMapPickups();
    resetTractorPosition(gameState.playerTeam === 'CT');

    const isCT = gameState.playerTeam === 'CT';
    player.pos.set(isCT ? 6 : 0, 1.72, isCT ? -52 : 54);
    player.vel.set(0, 0, 0);
    player.yaw = isCT ? Math.PI : 0;
    player.pitch = 0;

    if (isFirstRound) {
        player.money = 800;
        player.armor = 0;
        player.grenades = { he: 0, smoke: 0 };
        player.snacks = { khrumki: 1, gazyava: 1 };
        player.inventory = {
            1: null,
            2: { ...WEAPONS.pistol, clip: 12, reserve: 48 },
            3: { ...WEAPONS.knife, clip: Infinity, reserve: Infinity },
            4: null,
            5: null,
            6: { ...WEAPONS.khrumki, clip: 1, reserve: 0 },
            7: { ...WEAPONS.photocam, clip: Infinity, reserve: Infinity }
        };
        switchSlot(2);
    } else {
        for (const s of [1, 2]) {
            const w = player.inventory[s];
            if (w && w.clipSize !== Infinity) {
                w.clip = w.clipSize;
                w.reserve = w.reserveMax;
            }
        }
        if (player.snacks.khrumki > 0) {
            player.inventory[6] = { ...WEAPONS.khrumki, clip: player.snacks.khrumki, reserve: 0 };
        } else if (player.snacks.gazyava > 0) {
            player.inventory[6] = { ...WEAPONS.gazyava, clip: player.snacks.gazyava, reserve: 0 };
        }
        switchSlot(player.inventory[1] ? 1 : 2);
    }

    spawnBotsForRound();
    updateHUD();

    if (!isFirstRound) {
        showRoundBanner(`Раунд ${gameState.roundNum}`, 'Закупайтесь [B] • 🥨 Хрумки / 🥤 Газява [6] • 🚜 Трактор [G]');
    }
}

function endRound(winnerTeam, reasonText) {
    if (gameState.roundEnding) return;
    gameState.roundEnding = true;
    player.c4ActionProgress = 0;
    document.getElementById('action-progress-box').classList.add('hidden');
    toggleScope(false);

    if (winnerTeam === 'CT') {
        gameState.ctScore++;
    } else {
        gameState.tScore++;
    }

    const wonByPlayer = gameState.playerTeam === winnerTeam;
    const reward = wonByPlayer ? 3250 : 1900;
    player.money = Math.min(16000, player.money + reward);

    const title = winnerTeam === 'CT' ? 'Спецназ (CT) победил!' : 'Террористы (T) победили!';
    showRoundBanner(title, `${reasonText} • Награда: +$${reward}`);

    gameState.roundNum++;
    updateHUD();

    setTimeout(() => {
        if (gameState.isPlaying) {
            startNewRound(false);
        }
    }, 3700);
}

function checkRoundEndConditions() {
    if (gameState.roundEnding) return;

    const aliveCT = bots.filter(b => b.alive && b.team === 'CT').length + (player.alive && gameState.playerTeam === 'CT' ? 1 : 0);
    const aliveT = bots.filter(b => b.alive && b.team === 'T').length + (player.alive && gameState.playerTeam === 'T' ? 1 : 0);

    if (!plantedBomb) {
        if (aliveCT === 0) {
            endRound('T', 'Весь отряд Спецназа уничтожен');
        } else if (aliveT === 0) {
            endRound('CT', 'Весь отряд Террористов уничтожен');
        }
    } else {
        if (aliveCT === 0) {
            endRound('T', 'Спецназ не смог обезвредить бомбу');
        }
    }
}

function showRoundBanner(title, sub) {
    const banner = document.getElementById('round-banner');
    document.getElementById('round-banner-title').textContent = title;
    document.getElementById('round-banner-sub').textContent = sub;
    banner.classList.remove('hidden', 'round-banner-anim');
    void banner.offsetWidth;
    banner.classList.add('round-banner-anim');
    setTimeout(() => {
        banner.classList.add('hidden');
    }, 3600);
}

function handleC4Logic(dt) {
    const progressBox = document.getElementById('action-progress-box');
    const progressFill = document.getElementById('action-progress-fill');
    const progressLabel = document.getElementById('action-progress-label');
    const c4Hint = document.getElementById('c4-hint');

    if (!player.alive || gameState.roundEnding || player.drivingTractor || ac130State.playerInside) {
        progressBox.classList.add('hidden');
        c4Hint.classList.add('hidden');
        return;
    }

    const site = getPlayerBombsite();
    const hasBomb = !!player.inventory[5];
    const holdingE = !!keys['KeyE'];

    if (!plantedBomb && gameState.playerTeam === 'T' && hasBomb && site) {
        c4Hint.textContent = `Удерживайте [E] для закладки C4 на точке ${site}`;
        c4Hint.classList.remove('hidden');

        if (holdingE) {
            progressBox.classList.remove('hidden');
            progressLabel.textContent = `Закладка бомбы C4 (${site})...`;
            player.c4ActionProgress += dt / 3.0;
            progressFill.style.width = `${Math.min(100, player.c4ActionProgress * 100)}%`;

            if (player.c4ActionProgress >= 1) {
                player.c4ActionProgress = 0;
                player.inventory[5] = null;
                switchSlot(player.inventory[1] ? 1 : 2);
                progressBox.classList.add('hidden');
                c4Hint.classList.add('hidden');

                const bombMesh = new THREE.Group();
                const caseMesh = new THREE.Mesh(
                    new THREE.BoxGeometry(0.45, 0.14, 0.35),
                    new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.5 })
                );
                const ledMesh = new THREE.Mesh(
                    new THREE.SphereGeometry(0.05, 8, 8),
                    new THREE.MeshBasicMaterial({ color: 0xef4444 })
                );
                ledMesh.position.set(0, 0.1, 0);
                bombMesh.add(caseMesh, ledMesh);
                bombMesh.position.set(player.pos.x, 0.08, player.pos.z);
                scene.add(bombMesh);

                plantedBomb = {
                    site,
                    pos: player.pos.clone(),
                    timer: 40.0,
                    beepTimer: 0,
                    defuseProgress: 0,
                    mesh: bombMesh,
                    led: ledMesh
                };

                document.getElementById('hud-bomb-planted').classList.remove('hidden');
                document.getElementById('hud-bomb-site').textContent = site;
                sound.playRadioStart();
                showToast(`💣 Бомба C4 заложена на точке ${site}! Таймер: 40 сек`);
                updateHUD();
            }
        } else {
            player.c4ActionProgress = 0;
            progressBox.classList.add('hidden');
        }
        return;
    }

    if (plantedBomb && gameState.playerTeam === 'CT') {
        const distToBomb = player.pos.distanceTo(plantedBomb.pos);
        if (distToBomb <= 3.2) {
            c4Hint.textContent = 'Удерживайте [E] для обезвреживания C4 (5 сек)';
            c4Hint.classList.remove('hidden');

            if (holdingE) {
                progressBox.classList.remove('hidden');
                progressLabel.textContent = 'Обезвреживание C4...';
                plantedBomb.defuseProgress += dt / 5.0;
                progressFill.style.width = `${Math.min(100, plantedBomb.defuseProgress * 100)}%`;

                if (plantedBomb.defuseProgress >= 1) {
                    progressBox.classList.add('hidden');
                    c4Hint.classList.add('hidden');
                    player.money = Math.min(16000, player.money + 300);
                    endRound('CT', 'Бомба C4 обезврежена!');
                }
            } else {
                plantedBomb.defuseProgress = 0;
                progressBox.classList.add('hidden');
            }
            return;
        }
    }

    player.c4ActionProgress = 0;
    if (plantedBomb) plantedBomb.defuseProgress = 0;
    progressBox.classList.add('hidden');
    c4Hint.classList.add('hidden');
}

// --- 12. МЕНЮ ЗАКУПКИ, АДМИН-ПАНЕЛЬ, АППРЕЙДЕР И 7 СЛОТОВ ---
function toggleBuyMenu(forceState) {
    if (!gameState.isPlaying || !player.alive) return;
    const nextState = typeof forceState === 'boolean' ? forceState : !gameState.isBuyMenuOpen;
    gameState.isBuyMenuOpen = nextState;

    const menu = document.getElementById('buy-menu');
    if (nextState) {
        if (gameState.isAdminMenuOpen) toggleAdminMenu(false);
        if (upgraderState.isMenuOpen) toggleUpgraderMenu(false);
        if (photoStudioState.isOpen) togglePhotoStudio(false);
        if (ac130State.usingConsole) exitAC130GunnerConsole();
        toggleScope(false);
        if (document.pointerLockElement) document.exitPointerLock();
        updateBuyMenuUI();
        menu.classList.remove('hidden');
    } else {
        menu.classList.add('hidden');
        if (renderer && renderer.domElement) {
            try { renderer.domElement.requestPointerLock(); } catch (e) {}
        }
    }
}

function updateBuyMenuUI() {
    document.getElementById('buy-menu-money').textContent = `$${player.money}`;
    const w1 = player.inventory[1] ? player.inventory[1].name : 'Нет';
    const w2 = player.inventory[2] ? player.inventory[2].name : 'Нет';
    const nades = [];
    if (player.grenades.he > 0) nades.push(`HE x${player.grenades.he}`);
    if (player.grenades.smoke > 0) nades.push(`Smoke x${player.grenades.smoke}`);

    const snacks = [];
    if (player.snacks.khrumki > 0) snacks.push(`🥨 Хрумки x${player.snacks.khrumki}`);
    if (player.snacks.gazyava > 0) snacks.push(`🥤 Газява x${player.snacks.gazyava}`);

    document.getElementById('buy-current-loadout').innerHTML = `
        <div>• Основное [1]: <span class="text-white font-bold">${w1}</span></div>
        <div>• Пистолет [2]: <span class="text-white font-bold">${w2}</span></div>
        <div>• Нож [3]: <span class="text-white font-bold">Керамбит / Нож</span></div>
        <div>• Гранаты [4]: <span class="text-amber-300 font-bold">${nades.length ? nades.join(', ') : 'Нет'}</span></div>
        <div>• Снеки [6]: <span class="text-emerald-300 font-bold">${snacks.length ? snacks.join(', ') : 'Нет'}</span></div>
        <div>• Фотокамера [7]: <span class="text-sky-300 font-bold">LIDAR-Камера (∞)</span></div>
        <div>• Броня: <span class="text-sky-300 font-bold">${player.armor}</span></div>
    `;
}

function buyItem(itemKey) {
    if (!gameState.inBuyZone && !adminCheats.infiniteMoney) {
        showToast('Закупка доступна только в зоне спавна в начале раунда!');
        return;
    }

    const prices = {
        armor: 650,
        pistol: 700,
        ammo: 200,
        hegrenade: 300,
        smokegrenade: 300,
        ak47: 2700,
        m4a1s: 2900,
        awp: 4750,
        khrumki: 150,
        gazyava: 200
    };

    const cost = prices[itemKey];
    if (cost === undefined) return;

    if (player.money < cost && !adminCheats.infiniteMoney) {
        showToast('Недостаточно средств!');
        return;
    }

    if (itemKey === 'armor') {
        if (player.armor >= 100) {
            showToast('У вас уже максимальная броня!');
            return;
        }
        player.money -= cost;
        player.armor = 100;
        sound.playBuy();
        showToast('Куплены Броня и Шлем');
    } else if (itemKey === 'pistol') {
        player.money -= cost;
        player.inventory[2] = { ...WEAPONS.deagle, clip: 7, reserve: 35 };
        switchSlot(2);
        sound.playBuy();
        showToast('Куплен Desert Eagle');
    } else if (itemKey === 'ammo') {
        let refilled = false;
        for (const s of [1, 2]) {
            const w = player.inventory[s];
            if (w && w.reserveMax !== Infinity) {
                w.reserve = w.reserveMax;
                w.clip = w.clipSize;
                refilled = true;
            }
        }
        if (!refilled) {
            showToast('Нет оружия для пополнения патронов!');
            return;
        }
        player.money -= cost;
        player.isReloading = false;
        sound.playBuy();
        showToast('Боекомплект полностью пополнен');
    } else if (itemKey === 'hegrenade') {
        if (player.grenades.he >= 2) {
            showToast('Максимум 2 осколочные гранаты!');
            return;
        }
        player.money -= cost;
        player.grenades.he++;
        player.inventory[4] = { ...WEAPONS.hegrenade, clip: player.grenades.he, reserve: 0 };
        switchSlot(4);
        sound.playBuy();
        showToast('Куплена осколочная граната (HE)');
    } else if (itemKey === 'smokegrenade') {
        if (player.grenades.smoke >= 2) {
            showToast('Максимум 2 дымовые гранаты!');
            return;
        }
        player.money -= cost;
        player.grenades.smoke++;
        if (!player.inventory[4] || player.inventory[4].id === 'smokegrenade') {
            player.inventory[4] = { ...WEAPONS.smokegrenade, clip: player.grenades.smoke, reserve: 0 };
            switchSlot(4);
        }
        sound.playBuy();
        showToast('Куплена дымовая граната (Smoke)');
    } else if (itemKey === 'ak47' || itemKey === 'm4a1s' || itemKey === 'awp') {
        player.money -= cost;
        const tpl = WEAPONS[itemKey];
        player.inventory[1] = { ...tpl, clip: tpl.clipSize, reserve: tpl.reserveMax };
        player.isReloading = false;
        switchSlot(1);
        sound.playBuy();
        showToast(`Куплено: ${tpl.name}`);
    } else if (itemKey === 'khrumki') {
        player.money -= cost;
        player.snacks.khrumki++;
        player.inventory[6] = { ...WEAPONS.khrumki, clip: player.snacks.khrumki, reserve: 0 };
        switchSlot(6);
        sound.playBuy();
        showToast('🥨 Куплены ХРУМКИ! Нажмите [6] и ЛКМ чтобы захрустеть!');
    } else if (itemKey === 'gazyava') {
        player.money -= cost;
        player.snacks.gazyava++;
        player.inventory[6] = { ...WEAPONS.gazyava, clip: player.snacks.gazyava, reserve: 0 };
        switchSlot(6);
        sound.playBuy();
        showToast('🥤 Куплена ГАЗЯВА! Нажмите [6] и ЛКМ для турбо-буста!');
    }

    updateBuyMenuUI();
    updateHUD();
}

function switchSlot(slotNum) {
    if (player.drivingTractor || ac130State.usingConsole) return;
    if (slotNum === 6 && !player.inventory[6]) {
        if (player.snacks.khrumki > 0) {
            player.inventory[6] = { ...WEAPONS.khrumki, clip: player.snacks.khrumki, reserve: 0 };
        } else if (player.snacks.gazyava > 0) {
            player.inventory[6] = { ...WEAPONS.gazyava, clip: player.snacks.gazyava, reserve: 0 };
        }
    }
    if (slotNum === 7 && !player.inventory[7]) {
        player.inventory[7] = { ...WEAPONS.photocam, clip: Infinity, reserve: Infinity };
    }

    if (!player.inventory[slotNum]) return;
    player.currentSlot = slotNum;
    player.isReloading = false;
    player.consumeAnimProgress = 0;
    toggleScope(false);
    buildViewModel();

    const isCam = getCurrentWeapon().id === 'photocam';
    document.getElementById('crosshair').style.display = isCam ? 'none' : 'block';
    document.getElementById('camera-viewfinder').style.display = isCam ? 'block' : 'none';
    if (isCam) {
        document.getElementById('vf-photo-count').textContent = `СНИМКОВ: ${photoStudioState.photos.length}`;
    }
    updateHUD();
}

// --- АДМИН-ПАНЕЛЬ С ПРИКОЛАМИ ---
function toggleAdminMenu(forceState) {
    const nextState = typeof forceState === 'boolean' ? forceState : !gameState.isAdminMenuOpen;
    gameState.isAdminMenuOpen = nextState;

    const menu = document.getElementById('admin-menu');
    if (nextState) {
        if (gameState.isBuyMenuOpen) toggleBuyMenu(false);
        if (upgraderState.isMenuOpen) toggleUpgraderMenu(false);
        if (photoStudioState.isOpen) togglePhotoStudio(false);
        if (ac130State.usingConsole) exitAC130GunnerConsole();
        toggleScope(false);
        if (document.pointerLockElement) document.exitPointerLock();
        syncAdminMenuUI();
        menu.classList.remove('hidden');
    } else {
        menu.classList.add('hidden');
        if (gameState.isPlaying && renderer && renderer.domElement) {
            try { renderer.domElement.requestPointerLock(); } catch (e) {}
        }
    }
}

function openAdminFromMainMenu() {
    if (!renderer) initThree();
    sound.init();
    toggleAdminMenu(true);
}

function toggleAdminCheat(key) {
    adminCheats[key] = !adminCheats[key];
    sound.playBuy();

    if (key === 'godMode' && adminCheats.godMode) {
        player.hp = Math.max(player.hp, 100);
        player.armor = Math.max(player.armor, 100);
    }
    if (key === 'infiniteAmmo' && adminCheats.infiniteAmmo) {
        player.isReloading = false;
        for (const s of [1, 2]) {
            const w = player.inventory[s];
            if (w && w.clipSize !== Infinity) {
                w.clip = w.clipSize;
                w.reserve = w.reserveMax;
            }
        }
        player.snacks.khrumki = Math.max(player.snacks.khrumki, 5);
        player.snacks.gazyava = Math.max(player.snacks.gazyava, 5);
        if (!player.inventory[6]) {
            player.inventory[6] = { ...WEAPONS.khrumki, clip: player.snacks.khrumki, reserve: 0 };
            buildViewModel();
        }
    }
    if (key === 'noclip' && adminCheats.noclip) {
        player.drivingTractor = false;
        player.vel.set(0, 0, 0);
        document.getElementById('tractor-drift-hud').classList.add('hidden');
        if (weaponGroup) weaponGroup.visible = true;
        showToast('Noclip ВКЛ: WASD + Space (вверх) / Shift (вниз)');
    }
    if (key === 'bigHeads') {
        for (const b of bots) {
            if (b.headGroup) {
                b.headGroup.scale.set(adminCheats.bigHeads ? 3.2 : 1.0, adminCheats.bigHeads ? 3.2 : 1.0, adminCheats.bigHeads ? 3.2 : 1.0);
            }
        }
    }
    if (key === 'discoMode') {
        applyDiscoModeVisuals(adminCheats.discoMode);
    }
    if (key === 'tractorAutopilot' && adminCheats.tractorAutopilot) {
        if (!tractor) buildBelarusTractor();
        showToast('🚜 Дрифт-бот БЕЛАРУС запущен на карте!');
    }

    syncAdminMenuUI();
    updateHUD();
}

function applyDiscoModeVisuals(enabled) {
    if (!scene) return;
    if (enabled) {
        scene.background = new THREE.Color(0x090518);
        scene.fog = new THREE.FogExp2(0x16082e, 0.0065);
        if (hemiLight) hemiLight.intensity = 0.35;
        if (dirLight) dirLight.intensity = 0.25;
    } else {
        scene.background = new THREE.Color(0xdcc398);
        scene.fog = new THREE.FogExp2(0xdcc398, 0.0052);
        if (hemiLight) hemiLight.intensity = 0.85;
        if (dirLight) dirLight.intensity = 1.15;
        for (const dl of discoLights) dl.intensity = 0;
    }
}

function buildDiscoLights() {
    discoLights = [];
    const colors = [0xff007f, 0x00f5d4, 0xfbbf24, 0x8b5cf6];
    const coords = [
        [-20, 6, -20],
        [20, 6, -20],
        [-20, 6, 20],
        [20, 6, 20]
    ];
    coords.forEach(([x, y, z], idx) => {
        const pl = new THREE.PointLight(colors[idx % colors.length], 0, 42);
        pl.position.set(x, y, z);
        scene.add(pl);
        discoLights.push(pl);
    });
}

function syncAdminMenuUI() {
    const toggleKeys = [
        'godMode', 'infiniteAmmo', 'noclip', 'aimbot', 'wallhack',
        'tractorAutopilot', 'moonGravity', 'superSpeed', 'bigHeads',
        'discoMode', 'botStop', 'danceBots'
    ];
    toggleKeys.forEach(k => {
        const btn = document.getElementById(`toggle-${k}`);
        if (!btn) return;
        const pill = btn.querySelector('.admin-pill');
        if (adminCheats[k]) {
            btn.classList.add('active');
            if (pill) pill.textContent = 'ON';
        } else {
            btn.classList.remove('active');
            if (pill) pill.textContent = 'OFF';
        }
    });

    const cCount = document.getElementById('admin-chicken-count');
    if (cCount) cCount.textContent = chickens.length;

    const badgesContainer = document.getElementById('hud-active-cheats');
    if (badgesContainer) {
        const labels = {
            godMode: 'GOD',
            infiniteAmmo: '∞ AMMO',
            noclip: 'NOCLIP',
            aimbot: 'AIMBOT',
            wallhack: 'WALLHACK',
            tractorAutopilot: '🚜 DRIFT-BOT',
            moonGravity: 'MOON',
            superSpeed: 'SPEED x2.5',
            bigHeads: 'BIG HEADS',
            discoMode: 'DISCO',
            botStop: 'BOT STOP',
            danceBots: 'DANCE'
        };
        const activeList = toggleKeys.filter(k => adminCheats[k]).map(k => labels[k]);
        badgesContainer.innerHTML = activeList.map(lbl =>
            `<span class="px-2 py-0.5 rounded bg-amber-500/90 text-slate-950 font-hud font-bold text-[10px] shadow">${lbl}</span>`
        ).join('');
    }
}

function resetAllAdminCheats() {
    Object.keys(adminCheats).forEach(k => {
        adminCheats[k] = false;
    });
    for (const b of bots) {
        if (b.headGroup) b.headGroup.scale.set(1, 1, 1);
    }
    applyDiscoModeVisuals(false);
    document.getElementById('wh-overlay').innerHTML = '';
    sound.playBuy();
    syncAdminMenuUI();
    updateHUD();
    showToast('Все читы и приколы сброшены!');
}

function adminGiveSnacks() {
    player.snacks.khrumki += 5;
    player.snacks.gazyava += 5;
    player.inventory[6] = { ...WEAPONS.khrumki, clip: player.snacks.khrumki, reserve: 0 };
    switchSlot(6);
    sound.playBuy();
    showToast('🥨🥤 Выдано +5 ХРУМОК и +5 ГАЗЯВЫ [Слот 6]!');
}

function adminGiveFullArsenal() {
    player.money = 16000;
    player.hp = 150;
    player.armor = 100;
    player.inventory[1] = { ...WEAPONS.ak47, clip: 30, reserve: 90 };
    player.inventory[2] = { ...WEAPONS.deagle, clip: 7, reserve: 35 };
    player.grenades = { he: 2, smoke: 2 };
    player.inventory[4] = { ...WEAPONS.hegrenade, clip: 2, reserve: 0 };
    player.snacks.khrumki = Math.max(player.snacks.khrumki, 3);
    player.snacks.gazyava = Math.max(player.snacks.gazyava, 3);
    player.inventory[6] = { ...WEAPONS.khrumki, clip: player.snacks.khrumki, reserve: 0 };
    player.inventory[7] = { ...WEAPONS.photocam, clip: Infinity, reserve: Infinity };
    player.isReloading = false;
    switchSlot(1);
    sound.playBuy();
    showToast('Выдан полный арсенал, $16000, снеки и фотокамера!');
    updateHUD();
}

function spawnChickens(count = 12) {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
    const combMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 });
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 });

    for (let i = 0; i < count; i++) {
        if (chickens.length >= 48) break;
        const cGroup = new THREE.Group();
        const cx = (Math.random() - 0.5) * 80;
        const cz = (Math.random() - 0.5) * 80;
        if (checkCircleCollision(cx, cz, 0.5)) continue;

        const body = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.42), bodyMat);
        body.position.y = 0.24;
        body.castShadow = true;

        const head = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.20, 0.20), bodyMat);
        head.position.set(0, 0.44, -0.18);

        const comb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.14), combMat);
        comb.position.set(0, 0.56, -0.18);

        const beak = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 6), beakMat);
        beak.rotation.x = -Math.PI / 2;
        beak.position.set(0, 0.43, -0.32);

        const legL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.04), beakMat);
        legL.position.set(-0.08, 0.07, 0);
        const legR = legL.clone();
        legR.position.x = 0.08;

        cGroup.add(body, head, comb, beak, legL, legR);
        cGroup.position.set(cx, 0, cz);
        scene.add(cGroup);

        chickens.push({
            pos: new THREE.Vector3(cx, 0, cz),
            yaw: Math.random() * Math.PI * 2,
            turnTimer: 0.5 + Math.random() * 1.5,
            cluckTimer: 2 + Math.random() * 5,
            mesh: cGroup,
            legL,
            legR
        });
    }

    sound.playChickenCluck(0);
    syncAdminMenuUI();
    showToast(`🐔 Заспавнено +${count} куриц de_dust2!`);
}

function clearChickens() {
    for (const c of chickens) {
        scene.remove(c.mesh);
    }
    chickens = [];
    syncAdminMenuUI();
    showToast('Курицы убраны с карты.');
}

function explodeChicken(index) {
    const ch = chickens[index];
    if (!ch) return;
    scene.remove(ch.mesh);
    chickens.splice(index, 1);
    syncAdminMenuUI();

    const dist = player.pos.distanceTo(ch.pos);
    sound.playExplosion(dist);

    const blast = new THREE.Mesh(
        new THREE.SphereGeometry(1.5, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.85 })
    );
    blast.position.copy(ch.pos).add(new THREE.Vector3(0, 0.4, 0));
    scene.add(blast);
    decals.push({ mesh: blast, life: 0.18 });
}

function adminNukeAllBots() {
    const flash = document.getElementById('nuke-flash');
    flash.style.opacity = '0.95';
    setTimeout(() => { flash.style.opacity = '0'; }, 120);

    sound.playExplosion(0);
    let killed = 0;
    for (const b of bots) {
        if (b.alive && b.team !== gameState.playerTeam) {
            damageBot(b, 9999, true, 'Вы (NUKE)', '☢️ ЯДЕРНЫЙ УДАР', true);
            killed++;
        }
    }
    showToast(`☢️ ЯДЕРНЫЙ УДАР! Уничтожено врагов: ${killed}`);
    toggleAdminMenu(false);
}

function adminTeleport(dest) {
    if (!gameState.isPlaying) {
        showToast('Сначала запустите игру!');
        return;
    }
    if (player.drivingTractor) {
        player.drivingTractor = false;
        document.getElementById('tractor-drift-hud').classList.add('hidden');
        if (weaponGroup) weaponGroup.visible = true;
    }
    if (dest === 'A') {
        player.pos.set(46, 1.72, -44);
        showToast('Телепорт на Точку A (Bombsite A)');
    } else if (dest === 'B') {
        player.pos.set(-44, 1.72, -43);
        showToast('Телепорт на Точку B (Bombsite B)');
    } else if (dest === 'SKY') {
        adminCheats.noclip = true;
        player.pos.set(0, 26, 0);
        syncAdminMenuUI();
        showToast('Телепорт в небо + включен Noclip!');
    }
    player.vel.set(0, 0, 0);
    toggleAdminMenu(false);
}

function updateWallhackESP() {
    const overlay = document.getElementById('wh-overlay');
    if (!overlay) return;

    if (!adminCheats.wallhack || !gameState.isPlaying || !player.alive || gameState.roundEnding || ac130State.playerInside) {
        overlay.innerHTML = '';
        return;
    }

    const width = window.innerWidth;
    const height = window.innerHeight;
    let html = '';

    for (const b of bots) {
        if (!b.alive) continue;
        const topWorld = new THREE.Vector3(b.pos.x, b.mesh.position.y + 2.05, b.pos.z);
        const botWorld = new THREE.Vector3(b.pos.x, b.mesh.position.y, b.pos.z);

        const topNdc = topWorld.clone().project(camera);
        const botNdc = botWorld.clone().project(camera);

        if (topNdc.z > 1 || botNdc.z > 1) continue;

        const sx = (topNdc.x * 0.5 + 0.5) * width;
        const syTop = (-topNdc.y * 0.5 + 0.5) * height;
        const syBot = (-botNdc.y * 0.5 + 0.5) * height;

        const boxH = Math.max(16, syBot - syTop);
        const boxW = boxH * 0.48;
        const left = sx - boxW / 2;

        if (left + boxW < 0 || left > width || syTop > height || syBot < 0) continue;

        const isEnemy = b.team !== gameState.playerTeam;
        const borderColor = isEnemy ? '#ef4444' : '#38bdf8';
        const dist = Math.round(player.pos.distanceTo(b.pos));

        html += `
            <div style="position:fixed; left:${left.toFixed(1)}px; top:${syTop.toFixed(1)}px; width:${boxW.toFixed(1)}px; height:${boxH.toFixed(1)}px; border:2px solid ${borderColor}; border-radius:4px; box-shadow:0 0 8px ${borderColor}66;">
                <div style="position:absolute; top:-18px; left:50%; transform:translateX(-50%); white-space:nowrap; font-family:'Rajdhani',sans-serif; font-weight:700; font-size:11px; color:#fff; background:rgba(15,23,42,0.82); padding:0 5px; border-radius:4px; border:1px solid ${borderColor};">
                    ${b.name} • ${b.hp}HP • ${dist}m
                </div>
            </div>
        `;
    }

    overlay.innerHTML = html;
}

// ============================================================================
// 12.5. СЕКРЕТНЫЙ БОЕВОЙ САМОЛЁТ AC-130 «ANGEL OF DEATH»
// ============================================================================
function buildAC130Gunship() {
    if (ac130 && ac130.root) {
        scene.remove(ac130.root);
    }

    const root = new THREE.Group();
    root.position.set(0, ac130State.altitude, 0);
    scene.add(root);

    const fuselageMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.65 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.75 });
    const cabinFloorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, metalness: 0.25 });
    const accentSkyMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const accentAmberMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });

    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.55, 26, 20), fuselageMat);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.castShadow = true;
    root.add(fuselage);

    const noseCone = new THREE.Mesh(new THREE.ConeGeometry(2.45, 5.2, 20), fuselageMat);
    noseCone.rotation.x = -Math.PI / 2;
    noseCone.position.set(0, 0, -15.6);
    root.add(noseCone);

    const tailCone = new THREE.Mesh(new THREE.ConeGeometry(2.55, 5.5, 20), fuselageMat);
    tailCone.rotation.x = Math.PI / 2;
    tailCone.position.set(0, 0, 15.75);
    root.add(tailCone);

    const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 5.8, 3.8), fuselageMat);
    vFin.position.set(0, 3.4, 13.2);
    vFin.rotation.x = -0.25;
    const hFin = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.25, 2.4), fuselageMat);
    hFin.position.set(0, 1.2, 13.8);
    root.add(vFin, hFin);

    const mainWing = new THREE.Mesh(new THREE.BoxGeometry(36, 0.42, 5.2), fuselageMat);
    mainWing.position.set(0, 1.35, -1.5);
    mainWing.castShadow = true;
    root.add(mainWing);

    const props = [];
    [-14.5, -7.2, 7.2, 14.5].forEach(px => {
        const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 3.4, 12), darkMetalMat);
        nacelle.rotation.x = Math.PI / 2;
        nacelle.position.set(px, 1.15, -1.6);

        const propGroup = new THREE.Group();
        propGroup.position.set(px, 1.15, -3.4);
        const blade1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 0.05), darkMetalMat);
        const blade2 = blade1.clone();
        blade2.rotation.z = Math.PI / 2;
        propGroup.add(blade1, blade2);

        root.add(nacelle, propGroup);
        props.push(propGroup);
    });

    const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.22, 14.5), cabinFloorMat);
    cabinFloor.position.set(0, 0.45, 0.5);
    root.add(cabinFloor);

    const cabinLight = new THREE.PointLight(0x38bdf8, 1.8, 18);
    cabinLight.position.set(0, 2.2, 0.5);
    root.add(cabinLight);

    // --- ДИНАМИЧЕСКАЯ 3D-ПАНЕЛЬ УПРАВЛЕНИЯ ОРУДИЯМИ AC-130 ---
    const consoleGroup = new THREE.Group();
    consoleGroup.position.set(0, 0.56, 0.4);
    root.add(consoleGroup);

    const consoleInteractMeshes = [];

    const deskBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.95, 1.15), darkMetalMat);
    deskBase.position.set(0, 0.475, 0);
    consoleGroup.add(deskBase);
    consoleInteractMeshes.push(deskBase);

    const consoleHood = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.08, 0.72), fuselageMat);
    consoleHood.position.set(0, 1.66, -0.14);
    consoleGroup.add(consoleHood);

    const screenCanvas = document.createElement('canvas');
    screenCanvas.width = 512;
    screenCanvas.height = 256;
    const screenCtx = screenCanvas.getContext('2d');
    const screenTex = new THREE.CanvasTexture(screenCanvas);
    ac130State.consoleScreenCanvas = screenCanvas;
    ac130State.consoleScreenCtx = screenCtx;
    ac130State.consoleScreenTex = screenTex;

    const screenMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(2.05, 0.68),
        new THREE.MeshBasicMaterial({ map: screenTex })
    );
    screenMesh.position.set(0, 1.29, -0.06);
    screenMesh.rotation.x = -0.14;
    consoleGroup.add(screenMesh);
    consoleInteractMeshes.push(screenMesh);

    const labelTex = createSignTexture('FIRE CONTROL [E]', '#0284c7', '#ffffff');
    const labelSign = new THREE.Mesh(
        new THREE.PlaneGeometry(1.5, 0.34),
        new THREE.MeshBasicMaterial({ map: labelTex })
    );
    labelSign.position.set(0, 1.88, -0.06);
    consoleGroup.add(labelSign);

    const consoleButtons = {};
    const btnConfigs = [
        { id: 1, label: '25MM GAU', x: -0.68, color: 0xf59e0b },
        { id: 2, label: '40MM BOF', x: 0.0,   color: 0x38bdf8 },
        { id: 3, label: '105MM HOW', x: 0.68, color: 0xef4444 }
    ];
    btnConfigs.forEach(cfg => {
        const bMat = new THREE.MeshStandardMaterial({
            color: cfg.color,
            emissive: cfg.color,
            emissiveIntensity: cfg.id === 1 ? 0.65 : 0.1,
            roughness: 0.35
        });
        const btnMesh = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.24), bMat);
        btnMesh.position.set(cfg.x, 0.98, 0.28);
        btnMesh.rotation.x = 0.22;
        btnMesh.userData = { ac130Caliber: cfg.id };
        consoleGroup.add(btnMesh);
        consoleButtons[cfg.id] = { mesh: btnMesh, mat: bMat, baseColor: cfg.color };
        consoleInteractMeshes.push(btnMesh);
    });
    ac130State.consoleButtons = consoleButtons;
    ac130State.consoleInteractMeshes = consoleInteractMeshes;

    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.32, 10), darkMetalMat);
    stick.position.set(0.85, 1.05, 0.26);
    stick.rotation.x = 0.35;
    consoleGroup.add(stick);

    const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.56), cabinFloorMat);
    chairSeat.position.set(0, 0.92, 0.92);
    const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 0.12), cabinFloorMat);
    chairBack.position.set(0, 1.32, 1.16);
    consoleGroup.add(chairSeat, chairBack);

    // Левобортовые орудия AC-130 (25mm GAU-12, 40mm Bofors, 105mm Howitzer)
    const cannon25 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.2, 10), darkMetalMat);
    cannon25.rotation.z = Math.PI / 2;
    cannon25.position.set(-2.5, 0.4, -2.5);

    const cannon40 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 2.8, 12), darkMetalMat);
    cannon40.rotation.z = Math.PI / 2;
    cannon40.position.set(-2.55, 0.2, 0.2);

    const cannon105 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 3.6, 14), darkMetalMat);
    cannon105.rotation.z = Math.PI / 2;
    cannon105.position.set(-2.6, -0.1, 3.2);

    root.add(cannon25, cannon40, cannon105);

    // ИК-прожектор и прицельная стойка на брюхе самолёта под консолью (y = -1.65)
    const bellyPod = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 14), darkMetalMat);
    bellyPod.position.set(0, -1.35, 0.2);
    const flirLens = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.16, 14), accentSkyMat);
    flirLens.rotation.x = Math.PI / 2;
    flirLens.position.set(0, -1.52, 0.12);
    root.add(bellyPod, flirLens);

    updateAC130ConsoleScreen();

    ac130 = {
        root,
        props,
        cannons: { 1: cannon25, 2: cannon40, 3: cannon105 },
        flirLens,
        pos: root.position.clone(),
        heading: 0
    };
}

function updateAC130ConsoleScreen() {
    const ctx = ac130State.consoleScreenCtx;
    const tex = ac130State.consoleScreenTex;
    if (!ctx || !tex) return;

    ctx.fillStyle = '#06111e';
    ctx.fillRect(0, 0, 512, 256);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.2)';
    ctx.lineWidth = 1;
    for (let x = 0; x < 512; x += 32) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
    }
    for (let y = 0; y < 256; y += 32) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
    }

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 18px "Rajdhani", sans-serif';
    ctx.fillText('AC-130U WEAPON & UNDER-FUSELAGE CAM', 16, 28);

    const calNames = {
        1: '25MM GAU-12 EQUALIZER (AUTO)',
        2: '40MM BOFORS L/60 (HE-FRAG)',
        3: '105MM M102 HOWITZER (HEAVY)'
    };
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 20px "Rajdhani", sans-serif';
    ctx.fillText(`ACTIVE: ${calNames[ac130State.selectedCaliber]}`, 16, 58);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 15px "Rajdhani", sans-serif';
    ctx.fillText(`HEAT 25mm: ${Math.round(ac130State.heat25mm)}%`, 16, 92);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(16, 100, 210, 14);
    ctx.fillStyle = ac130State.overheated25mm ? '#ef4444' : '#f59e0b';
    ctx.fillRect(16, 100, Math.min(210, (ac130State.heat25mm / 100) * 210), 14);

    const r40Pct = Math.max(0, 1 - ac130State.reload40mm / 1.35);
    const r105Pct = Math.max(0, 1 - ac130State.reload105mm / 2.6);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`40mm: ${ac130State.reload40mm > 0 ? 'RELOAD' : 'READY'}`, 16, 142);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(16, 150, 210 * r40Pct, 10);

    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`105mm: ${ac130State.reload105mm > 0 ? 'RELOAD' : 'READY'}`, 16, 184);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(16, 192, 210 * r105Pct, 10);

    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 14px "Rajdhani", sans-serif';
    ctx.fillText('PRESS [E] OR CLICK PANEL TO OPERATE', 16, 232);

    const rx = 382;
    const ry = 128;
    const rr = 96;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(rx, ry, rr, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.beginPath();
    ctx.moveTo(rx - rr, ry); ctx.lineTo(rx + rr, ry);
    ctx.moveTo(rx, ry - rr); ctx.lineTo(rx, ry + rr);
    ctx.stroke();

    for (const b of bots) {
        if (!b.alive) continue;
        const bx = rx + (b.pos.x / 68) * (rr - 8);
        const by = ry + (b.pos.z / 68) * (rr - 8);
        ctx.fillStyle = b.team === gameState.playerTeam ? '#38bdf8' : '#ef4444';
        ctx.beginPath();
        ctx.arc(bx, by, 4, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(rx, ry, 5, 0, Math.PI * 2);
    ctx.fill();

    tex.needsUpdate = true;
}

function selectAC130Caliber(cal) {
    if (![1, 2, 3].includes(cal)) return;
    ac130State.selectedCaliber = cal;
    sound.playBuy();

    [1, 2, 3].forEach(id => {
        const el = document.getElementById(`ac130-wpn-${id}`);
        if (el) {
            if (id === cal) {
                el.className = 'px-3 py-1.5 rounded-lg border border-amber-400 bg-amber-500/25 text-amber-300 font-bold text-xs';
            } else {
                el.className = 'px-3 py-1.5 rounded-lg border border-white/15 bg-slate-900/70 text-slate-400 font-bold text-xs';
            }
        }
        const btnObj = ac130State.consoleButtons?.[id];
        if (btnObj) {
            btnObj.mat.emissiveIntensity = id === cal ? 0.85 : 0.08;
        }
    });

    updateAC130ConsoleScreen();
    showToast(cal === 1 ? '25mm GAU-12 выбран' : cal === 2 ? '40mm Bofors выбран' : '105mm Howitzer выбран');
}

function cycleAC130FlirMode() {
    ac130State.flirMode = (ac130State.flirMode + 1) % 3;
    const hud = document.getElementById('ac130-gunner-hud');
    const lbl = document.getElementById('ac130-flir-label');
    if (!hud || !lbl) return;

    hud.classList.remove('flir-white-hot', 'flir-black-hot', 'flir-night-green');
    if (ac130State.flirMode === 0) {
        hud.classList.add('flir-white-hot');
        lbl.textContent = 'FLIR: WHITE-HOT [F]';
    } else if (ac130State.flirMode === 1) {
        hud.classList.add('flir-black-hot');
        lbl.textContent = 'FLIR: BLACK-HOT [F]';
    } else {
        hud.classList.add('flir-night-green');
        lbl.textContent = 'FLIR: NIGHT-OPTIC [F]';
    }
    sound.playBuy();
}

function toggleAC130Zoom(forceState) {
    if (!ac130State.usingConsole || !camera) return;
    ac130State.zoomed = typeof forceState === 'boolean' ? forceState : !ac130State.zoomed;
    camera.fov = ac130State.zoomed ? 22 : 52;
    camera.updateProjectionMatrix();
    const zoomLbl = document.getElementById('ac130-zoom-label');
    if (zoomLbl) zoomLbl.textContent = ac130State.zoomed ? 'ZOOM 5.0X' : 'ZOOM 2.0X';
}

function boardAC130Gunship() {
    if (!gameState.isPlaying || !player.alive) {
        showToast('Сначала запустите игру!');
        return;
    }
    if (!ac130) buildAC130Gunship();

    if (player.drivingTractor) {
        player.drivingTractor = false;
        document.getElementById('tractor-drift-hud').classList.add('hidden');
    }

    ac130State.playerInside = true;
    ac130State.usingConsole = false;
    ac130State.parachuting = false;
    ac130State.localPos.set(0, 1.65, 2.6);

    player.yaw = 0;
    player.pitch = 0;
    camera.fov = 75;
    camera.updateProjectionMatrix();

    if (weaponGroup) weaponGroup.visible = false;
    document.getElementById('crosshair').style.display = 'none';
    document.getElementById('camera-viewfinder').style.display = 'none';
    document.getElementById('awp-scope').style.display = 'none';
    document.getElementById('ac130-gunner-hud').style.display = 'none';

    sound.init();
    sound.playAC130Alert();
    updateHUD();
    showToast('✈️ Вы на борту AC-130! Подойдите к консоли управления и нажмите [E] (или кликните по ней)');
}

function enterAC130GunnerConsole() {
    if (!ac130State.playerInside || !ac130) return;
    ac130State.usingConsole = true;
    ac130State.zoomed = false;
    ac130State.gunnerYaw = -Math.PI / 2;
    ac130State.gunnerPitch = -0.78;

    if (weaponGroup) weaponGroup.visible = false;
    document.getElementById('crosshair').style.display = 'none';
    document.getElementById('camera-viewfinder').style.display = 'none';
    document.getElementById('c4-hint').classList.add('hidden');
    document.getElementById('ac130-gunner-hud').style.display = 'block';

    camera.fov = 52;
    camera.updateProjectionMatrix();
    selectAC130Caliber(ac130State.selectedCaliber);
    sound.playBuy();
    showToast('🎯 Камера под фюзеляжем AC-130 (y - 1.65)! ЛКМ — огонь, ПКМ — зум, 1/2/3 — калибр, E — выход');
}

function exitAC130GunnerConsole() {
    if (!ac130State.usingConsole) return;
    ac130State.usingConsole = false;
    ac130State.zoomed = false;
    mouseDownLeft = false;

    ac130State.localPos.set(0, 1.65, 1.85);
    player.yaw = 0;
    player.pitch = 0;

    camera.fov = 75;
    camera.updateProjectionMatrix();
    document.getElementById('ac130-gunner-hud').style.display = 'none';
    showToast('Вы вышли из-за консоли управления AC-130 в грузовой отсек.');
}

function exitAC130Parachute() {
    if (!ac130State.playerInside || !ac130) return;
    ac130State.playerInside = false;
    ac130State.usingConsole = false;
    ac130State.parachuting = true;
    mouseDownLeft = false;

    player.pos.set(ac130.pos.x, Math.max(8, ac130.pos.y - 2.5), ac130.pos.z);
    player.vel.set(0, -5.5, 0);
    camera.fov = 75;
    camera.updateProjectionMatrix();

    document.getElementById('ac130-gunner-hud').style.display = 'none';
    if (weaponGroup) weaponGroup.visible = true;
    const isCam = getCurrentWeapon().id === 'photocam';
    document.getElementById('crosshair').style.display = isCam ? 'none' : 'block';
    document.getElementById('camera-viewfinder').style.display = isCam ? 'block' : 'none';

    updateHUD();
    showToast('🪂 Вы десантировались с борта AC-130 на парашюте!');
}

function tryClickAC130ConsoleObject() {
    if (!ac130State.playerInside || ac130State.usingConsole || !ac130) return false;
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
    const hits = raycaster.intersectObjects(ac130State.consoleInteractMeshes, false);
    if (hits.length > 0 && hits[0].distance < 5.5) {
        const cal = hits[0].object.userData?.ac130Caliber;
        if (cal) selectAC130Caliber(cal);
        enterAC130GunnerConsole();
        return true;
    }
    return false;
}

function fireAC130Weapon(now) {
    if (!ac130State.usingConsole || !ac130) return;
    const cal = ac130State.selectedCaliber;

    if (cal === 1) {
        if (ac130State.overheated25mm) return;
        if (now - ac130State.lastFireTime < 0.085) return;
        ac130State.lastFireTime = now;
        ac130State.heat25mm = Math.min(100, ac130State.heat25mm + 4.2);
        if (ac130State.heat25mm >= 100) {
            ac130State.overheated25mm = true;
            showToast('⚠️ 25mm GAU-12 перегрет! Охлаждение...');
        }
    } else if (cal === 2) {
        if (ac130State.reload40mm > 0 || now - ac130State.lastFireTime < 0.35) return;
        ac130State.lastFireTime = now;
        ac130State.reload40mm = 1.35;
    } else if (cal === 3) {
        if (ac130State.reload105mm > 0 || now - ac130State.lastFireTime < 0.8) return;
        ac130State.lastFireTime = now;
        ac130State.reload105mm = 2.6;
    }

    sound.playAC130Fire(cal);

    const origin = camera.position.clone();
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    const spread = cal === 1 ? 0.018 : (cal === 2 ? 0.008 : 0.003);
    dir.x += (Math.random() - 0.5) * spread;
    dir.y += (Math.random() - 0.5) * spread;
    dir.z += (Math.random() - 0.5) * spread;
    dir.normalize();

    let hitPos = origin.clone().addScaledVector(dir, 140);
    if (Math.abs(dir.y) > 0.001) {
        const tGround = (0.05 - origin.y) / dir.y;
        if (tGround > 0 && tGround < 240) {
            hitPos = origin.clone().addScaledVector(dir, tGround);
        }
    }

    const ray = new THREE.Ray(origin, dir);
    const boxHit = new THREE.Vector3();
    for (const box of mapColliders) {
        const b3 = new THREE.Box3(
            new THREE.Vector3(box.minX, box.minY, box.minZ),
            new THREE.Vector3(box.maxX, box.maxY, box.maxZ)
        );
        if (ray.intersectBox(b3, boxHit)) {
            if (origin.distanceTo(boxHit) < origin.distanceTo(hitPos)) {
                hitPos = boxHit.clone();
            }
        }
    }

    const tracerColor = cal === 1 ? 0xfbbf24 : (cal === 2 ? 0x38bdf8 : 0xff4500);
    spawnTracer(origin.clone().addScaledVector(dir, 1.5), hitPos, tracerColor);

    const blastRadius = cal === 1 ? 2.5 : (cal === 2 ? 6.5 : 13.5);
    const maxDmg = cal === 1 ? 45 : (cal === 2 ? 120 : 260);
    const visualRadius = cal === 1 ? 0.85 : (cal === 2 ? 2.4 : 5.2);

    const blastMesh = new THREE.Mesh(
        new THREE.SphereGeometry(visualRadius, 14, 14),
        new THREE.MeshBasicMaterial({
            color: cal === 3 ? 0xff5722 : (cal === 2 ? 0x38bdf8 : 0xfbbf24),
            transparent: true,
            opacity: 0.85
        })
    );
    blastMesh.position.copy(hitPos);
    scene.add(blastMesh);
    decals.push({ mesh: blastMesh, life: cal === 3 ? 0.45 : 0.22 });

    if (cal >= 2) {
        sound.playExplosion(12);
    }

    for (const b of bots) {
        if (!b.alive || b.team === gameState.playerTeam) continue;
        const d = b.pos.distanceTo(hitPos);
        if (d <= blastRadius) {
            const dmg = Math.round(maxDmg * (1 - d / (blastRadius * 1.15)));
            if (dmg > 0) {
                const wpnLabel = cal === 1 ? 'AC-130 25mm' : (cal === 2 ? 'AC-130 40mm' : 'AC-130 105mm');
                damageBot(b, dmg, cal === 3, 'Вы (AC-130)', wpnLabel, true);
            }
        }
    }

    for (let ci = chickens.length - 1; ci >= 0; ci--) {
        if (chickens[ci].pos.distanceTo(hitPos) <= blastRadius) {
            explodeChicken(ci);
        }
    }

    player.pitch = THREE.MathUtils.clamp(player.pitch + (cal === 3 ? 0.032 : cal === 2 ? 0.012 : 0.003), -1.48, 0.25);
}

function updateAC130System(dt, now) {
    if (!ac130) return;

    ac130State.orbitAngle += ac130State.angularSpeed * dt;
    const ox = Math.cos(ac130State.orbitAngle) * ac130State.orbitRadius;
    const oz = Math.sin(ac130State.orbitAngle) * ac130State.orbitRadius;
    const oy = ac130State.altitude + Math.sin(now * 1.4) * 1.4;

    ac130.pos.set(ox, oy, oz);
    ac130.root.position.copy(ac130.pos);

    const tangentX = -Math.sin(ac130State.orbitAngle);
    const tangentZ = Math.cos(ac130State.orbitAngle);
    ac130.heading = Math.atan2(-tangentX, -tangentZ);
    ac130.root.rotation.set(0, ac130.heading, 0.22);

    for (const p of ac130.props) {
        p.rotation.z += dt * 36;
    }

    ac130State.flareTimer += dt;
    if (ac130State.flareTimer > 1.8) {
        ac130State.flareTimer = 0;
        const flare = new THREE.Mesh(
            new THREE.SphereGeometry(0.16, 8, 8),
            new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        flare.position.copy(ac130.pos).add(new THREE.Vector3(0, -1.2, 4));
        scene.add(flare);
        decals.push({ mesh: flare, life: 0.9 });
    }

    if (ac130State.heat25mm > 0 && (!mouseDownLeft || !ac130State.usingConsole || ac130State.selectedCaliber !== 1)) {
        ac130State.heat25mm = Math.max(0, ac130State.heat25mm - dt * (ac130State.overheated25mm ? 36 : 26));
        if (ac130State.heat25mm <= 10) ac130State.overheated25mm = false;
    }
    if (ac130State.reload40mm > 0) {
        ac130State.reload40mm = Math.max(0, ac130State.reload40mm - dt);
    }
    if (ac130State.reload105mm > 0) {
        ac130State.reload105mm = Math.max(0, ac130State.reload105mm - dt);
    }

    ac130State.consoleScreenUpdateTimer += dt;
    if (ac130State.consoleScreenUpdateTimer >= 0.22) {
        ac130State.consoleScreenUpdateTimer = 0;
        updateAC130ConsoleScreen();
    }

    if (ac130State.playerInside) {
        if (!ac130State.usingConsole) {
            const moveSpd = 5.2;
            let forward = 0;
            let strafe = 0;
            if (!gameState.isBuyMenuOpen && !gameState.isAdminMenuOpen && !photoStudioState.isOpen) {
                if (keys['KeyW']) forward += 1;
                if (keys['KeyS']) forward -= 1;
                if (keys['KeyA']) strafe -= 1;
                if (keys['KeyD']) strafe += 1;
            }

            const yawQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), player.yaw);
            const moveVec = new THREE.Vector3(strafe, 0, -forward).applyQuaternion(yawQuat).multiplyScalar(moveSpd * dt);
            ac130State.localPos.add(moveVec);
            ac130State.localPos.x = THREE.MathUtils.clamp(ac130State.localPos.x, -1.4, 1.4);
            ac130State.localPos.z = THREE.MathUtils.clamp(ac130State.localPos.z, -3.5, 5.5);
            ac130State.localPos.y = 1.65;

            const worldCabinPos = ac130State.localPos.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ac130.heading).add(ac130.pos);
            player.pos.copy(worldCabinPos);
            camera.position.copy(worldCabinPos);

            camera.rotation.order = 'YXZ';
            camera.rotation.y = ac130.heading + player.yaw;
            camera.rotation.x = player.pitch;
            camera.rotation.z = 0;

            const hintEl = document.getElementById('c4-hint');
            const distToConsole = Math.hypot(ac130State.localPos.x - 0, ac130State.localPos.z - 0.4);
            if (hintEl) {
                if (distToConsole < 3.4) {
                    hintEl.textContent = 'Нажмите [E] или кликните по панели управления орудиями AC-130';
                    hintEl.classList.remove('hidden');
                } else {
                    hintEl.classList.add('hidden');
                }
            }
        } else {
            // Камера установлена ПОД самолётом на уровне консоли (y - 1.65) с широким обзором вниз и по сторонам
            const camLocalPos = new THREE.Vector3(0, -1.65, 0.2);
            const worldCamPos = camLocalPos.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ac130.heading).add(ac130.pos);
            player.pos.copy(worldCamPos);
            camera.position.copy(worldCamPos);

            camera.rotation.order = 'YXZ';
            camera.rotation.y = ac130.heading + ac130State.gunnerYaw;
            camera.rotation.x = THREE.MathUtils.clamp(ac130State.gunnerPitch, -1.52, 0.25);
            camera.rotation.z = 0;

            if (mouseDownLeft && !gameState.isBuyMenuOpen && !gameState.isAdminMenuOpen && !photoStudioState.isOpen) {
                fireAC130Weapon(now);
            }

            const altEl = document.getElementById('ac130-hud-alt');
            const hdgEl = document.getElementById('ac130-hud-hdg');
            if (altEl) altEl.textContent = `${Math.round(ac130.pos.y)}M`;
            if (hdgEl) {
                const deg = (((-ac130.heading * 180) / Math.PI) % 360 + 360) % 360;
                hdgEl.textContent = `${Math.round(deg)}°`;
            }

            const statusLbl = document.getElementById('ac130-status-label');
            const statusBar = document.getElementById('ac130-status-bar');
            if (statusLbl && statusBar) {
                if (ac130State.selectedCaliber === 1) {
                    statusLbl.textContent = ac130State.overheated25mm ? 'ПЕРЕГРЕВ 25MM!' : `НАГРЕВ: ${Math.round(ac130State.heat25mm)}%`;
                    statusBar.style.width = `${Math.max(4, 100 - ac130State.heat25mm)}%`;
                } else if (ac130State.selectedCaliber === 2) {
                    const readyPct = Math.max(0, (1 - ac130State.reload40mm / 1.35) * 100);
                    statusLbl.textContent = ac130State.reload40mm > 0 ? 'ПЕРЕЗАРЯДКА 40MM...' : '40MM ГОТОВ';
                    statusBar.style.width = `${readyPct}%`;
                } else {
                    const readyPct = Math.max(0, (1 - ac130State.reload105mm / 2.6) * 100);
                    statusLbl.textContent = ac130State.reload105mm > 0 ? 'ЗАРЯЖАНИЕ 105MM...' : '105MM ГОТОВ';
                    statusBar.style.width = `${readyPct}%`;
                }
            }

            const targetsOverlay = document.getElementById('ac130-targets-overlay');
            if (targetsOverlay) {
                const w = window.innerWidth;
                const h = window.innerHeight;
                let tHtml = '';
                for (const b of bots) {
                    if (!b.alive) continue;
                    const ndc = b.pos.clone().add(new THREE.Vector3(0, 1.0, 0)).project(camera);
                    if (ndc.z > 1) continue;
                    const sx = (ndc.x * 0.5 + 0.5) * w;
                    const sy = (-ndc.y * 0.5 + 0.5) * h;
                    const isEnemy = b.team !== gameState.playerTeam;
                    const col = isEnemy ? '#ef4444' : '#38bdf8';
                    tHtml += `<div style="position:fixed; left:${(sx - 14).toFixed(1)}px; top:${(sy - 14).toFixed(1)}px; width:28px; height:28px; border:1.5px solid ${col}; border-radius:4px; pointer-events:none;"><span style="position:absolute; top:-15px; left:50%; transform:translateX(-50%); font-size:10px; font-weight:800; color:${col}; white-space:nowrap;">${isEnemy ? 'TGT' : 'ALLY'}</span></div>`;
                }
                targetsOverlay.innerHTML = tHtml;
            }
        }
    }
}

// --- АППРЕЙДЕР СКИНОВ (SKIN UPGRADER) ---
function openUpgraderFromMenu() {
    if (!renderer) initThree();
    sound.init();
    toggleUpgraderMenu(true);
}

function toggleUpgraderMenu(forceState) {
    const nextState = typeof forceState === 'boolean' ? forceState : !upgraderState.isMenuOpen;
    upgraderState.isMenuOpen = nextState;
    const menu = document.getElementById('upgrader-menu');
    if (!menu) return;

    if (nextState) {
        if (gameState.isBuyMenuOpen) toggleBuyMenu(false);
        if (gameState.isAdminMenuOpen) toggleAdminMenu(false);
        if (photoStudioState.isOpen) togglePhotoStudio(false);
        if (ac130State.usingConsole) exitAC130GunnerConsole();
        toggleScope(false);
        if (document.pointerLockElement) document.exitPointerLock();
        renderUpgraderUI();
        menu.classList.remove('hidden');
    } else {
        menu.classList.add('hidden');
        if (gameState.isPlaying && renderer && renderer.domElement) {
            try { renderer.domElement.requestPointerLock(); } catch (e) {}
        }
    }
}

function selectUpgraderWeapon(wpnKey) {
    if (upgraderState.isSpinning || !SKIN_CATALOG[wpnKey]) return;
    upgraderState.selectedWeapon = wpnKey;
    const list = SKIN_CATALOG[wpnKey];
    upgraderState.selectedSkinId = list[Math.min(2, list.length - 1)].id;
    sound.playBuy();
    renderUpgraderUI();
}

function selectUpgraderSkin(skinId) {
    if (upgraderState.isSpinning) return;
    upgraderState.selectedSkinId = skinId;
    sound.playBuy();
    renderUpgraderUI();
}

function getSelectedSkinObj() {
    const list = SKIN_CATALOG[upgraderState.selectedWeapon] || SKIN_CATALOG.ak47;
    return list.find(s => s.id === upgraderState.selectedSkinId) || list[0];
}

function calculateUpgradeChance(bet, baseValue) {
    if (bet <= 0 || baseValue <= 0) return 0;
    const raw = (bet / baseValue) * 68;
    return Math.max(2.0, Math.min(85.0, raw));
}

function onUpgraderBetChange() {
    const slider = document.getElementById('upg-bet-slider');
    if (!slider) return;
    upgraderState.bet = parseInt(slider.value, 10) || 100;
    renderUpgraderChanceOnly();
}

function setUpgraderBetPct(pct) {
    if (upgraderState.isSpinning) return;
    const maxBet = Math.max(100, Math.min(8000, Math.floor(player.money / 100) * 100 || player.money));
    const calc = Math.max(100, Math.round((maxBet * pct) / 100) * 100);
    upgraderState.bet = Math.min(player.money || 100, calc);
    const slider = document.getElementById('upg-bet-slider');
    if (slider) slider.value = upgraderState.bet;
    renderUpgraderChanceOnly();
}

function renderUpgraderChanceOnly() {
    const skin = getSelectedSkinObj();
    const chance = calculateUpgradeChance(upgraderState.bet, skin.baseValue);
    document.getElementById('upg-bet-display').textContent = `$${upgraderState.bet}`;
    document.getElementById('upg-chance-text').textContent = `${chance.toFixed(1)}%`;
    document.getElementById('upg-chance-bar').style.width = `${chance}%`;
}

function renderUpgraderUI() {
    document.getElementById('upgrader-money').textContent = `$${player.money}`;

    Object.keys(SKIN_CATALOG).forEach(k => {
        const tab = document.getElementById(`upg-tab-${k}`);
        if (!tab) return;
        if (k === upgraderState.selectedWeapon) {
            tab.classList.add('border-amber-400', 'text-amber-300');
        } else {
            tab.classList.remove('border-amber-400', 'text-amber-300');
        }
    });

    const skins = SKIN_CATALOG[upgraderState.selectedWeapon] || [];
    const grid = document.getElementById('upgrader-skins-grid');
    const rarityClassMap = {
        'Mil-Spec': 'rarity-milspec',
        'Restricted': 'rarity-restricted',
        'Classified': 'rarity-classified',
        'Covert': 'rarity-covert',
        'Exceedingly Rare': 'rarity-exceedingly'
    };

    grid.innerHTML = skins.map(s => {
        const isSel = s.id === upgraderState.selectedSkinId;
        const hexBg = '#' + s.color.toString(16).padStart(6, '0');
        const hexAcc = '#' + s.accent.toString(16).padStart(6, '0');
        const rCls = rarityClassMap[s.rarity] || 'rarity-milspec';
        const isOwned = upgraderState.ownedSkins.some(o => o.id === s.id);
        const isEquipped = upgraderState.equippedSkins[upgraderState.selectedWeapon]?.id === s.id;

        return `
            <div onclick="selectUpgraderSkin('${s.id}')" class="skin-card ${rCls} ${isSel ? 'selected' : ''}">
                <div class="flex items-center gap-2.5">
                    <div class="w-9 h-9 rounded-lg border border-white/20 shrink-0" style="background: linear-gradient(135deg, ${hexBg}, ${hexAcc});"></div>
                    <div class="min-w-0 flex-1">
                        <div class="text-xs font-extrabold text-white truncate">${s.name}</div>
                        <div class="text-[10px] text-slate-400">${s.rarity} • ~$${s.baseValue}</div>
                    </div>
                </div>
                <div class="mt-2 flex items-center justify-between text-[10px] font-bold">
                    <span class="text-slate-400">${s.rarity}</span>
                    ${isEquipped ? '<span class="text-amber-300">★ НАДЕТ</span>' : (isOwned ? '<span class="text-emerald-400">✓ ВЫБИТ</span>' : '<span class="text-slate-500">НЕ ВЫБИТ</span>')}
                </div>
            </div>
        `;
    }).join('');

    const skin = getSelectedSkinObj();
    const hexBg = '#' + skin.color.toString(16).padStart(6, '0');
    const hexAcc = '#' + skin.accent.toString(16).padStart(6, '0');
    document.getElementById('upg-target-rarity').textContent = skin.rarity;
    document.getElementById('upg-target-name').textContent = `${WEAPONS[upgraderState.selectedWeapon].name} | ${skin.name}`;
    document.getElementById('upg-target-base-price').textContent = `Ценность скина: $${skin.baseValue}`;
    document.getElementById('upg-color-swatch').style.background = `linear-gradient(135deg, ${hexBg}, ${hexAcc})`;

    const slider = document.getElementById('upg-bet-slider');
    const maxSlider = Math.max(200, Math.min(8000, player.money || 1000));
    slider.max = maxSlider;
    if (upgraderState.bet > player.money && player.money >= 100) {
        upgraderState.bet = Math.floor(player.money / 100) * 100;
    }
    if (player.money < 100) {
        upgraderState.bet = player.money;
    }
    slider.value = upgraderState.bet;

    renderUpgraderChanceOnly();

    const ownedList = document.getElementById('upg-owned-list');
    document.getElementById('upg-owned-count').textContent = upgraderState.ownedSkins.length;
    if (upgraderState.ownedSkins.length === 0) {
        ownedList.innerHTML = `<span class="text-xs text-slate-500">Пока нет выбитых скинов. Выбейте первый!</span>`;
    } else {
        ownedList.innerHTML = upgraderState.ownedSkins.map(item => {
            const isEq = upgraderState.equippedSkins[item.weaponKey]?.id === item.id;
            return `
                <button onclick="equipOwnedSkin('${item.id}')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold border ${isEq ? 'border-amber-400 bg-amber-500/20 text-amber-300' : 'border-white/15 bg-slate-800 text-slate-200 hover:border-emerald-400'}">
                    ${isEq ? '★ ' : ''}${item.name}
                </button>
            `;
        }).join('');
    }
}

function equipOwnedSkin(skinId) {
    const found = upgraderState.ownedSkins.find(o => o.id === skinId);
    if (!found) return;
    upgraderState.equippedSkins[found.weaponKey] = found;
    sound.playBuy();
    if (getCurrentWeapon().slot === WEAPONS[found.weaponKey]?.slot) {
        buildViewModel();
    }
    renderUpgraderUI();
    showToast(`Надет скин: ${found.name}!`);
}

function runSkinUpgrade() {
    if (upgraderState.isSpinning) return;
    const bet = upgraderState.bet;
    if (bet < 50 || player.money < bet) {
        showToast('Недостаточно денег для ставки!');
        return;
    }

    const skin = getSelectedSkinObj();
    const chance = calculateUpgradeChance(bet, skin.baseValue);
    const won = Math.random() * 100 < chance;

    player.money -= bet;
    upgraderState.isSpinning = true;
    document.getElementById('btn-run-upgrade').disabled = true;
    document.getElementById('upg-target-card').classList.add('upgrader-pulse');
    document.getElementById('upg-result-msg').textContent = '🎰 Крутим барабан апгрейда...';
    document.getElementById('upg-result-msg').className = 'text-xs font-bold text-center min-h-[18px] text-amber-300';
    document.getElementById('upgrader-money').textContent = `$${player.money}`;

    const needle = document.getElementById('upg-needle');
    const startTime = performance.now();
    const duration = 1150;

    function animStep(now) {
        const t = Math.min(1, (now - startTime) / duration);
        const posPct = ((Math.sin(t * Math.PI * 7) * 0.5 + 0.5) * 94) + 3;
        needle.style.left = `${posPct}%`;

        if (t < 1) {
            requestAnimationFrame(animStep);
        } else {
            upgraderState.isSpinning = false;
            document.getElementById('btn-run-upgrade').disabled = false;
            document.getElementById('upg-target-card').classList.remove('upgrader-pulse');

            if (won) {
                needle.style.left = `${Math.max(4, Math.min(94, chance * 0.85))}%`;
                sound.playBuy();

                const ownedItem = {
                    ...skin,
                    weaponKey: upgraderState.selectedWeapon
                };
                if (!upgraderState.ownedSkins.some(o => o.id === ownedItem.id)) {
                    upgraderState.ownedSkins.push(ownedItem);
                }
                upgraderState.equippedSkins[upgraderState.selectedWeapon] = ownedItem;

                const wpnSlot = WEAPONS[upgraderState.selectedWeapon]?.slot;
                if (wpnSlot && !player.inventory[wpnSlot]) {
                    const tpl = WEAPONS[upgraderState.selectedWeapon];
                    player.inventory[wpnSlot] = {
                        ...tpl,
                        clip: tpl.clipSize || Infinity,
                        reserve: tpl.reserveMax || 0
                    };
                }
                if (getCurrentWeapon().slot === wpnSlot) {
                    buildViewModel();
                }

                document.getElementById('upg-result-msg').textContent = `🎉 УСПЕХ! Выбит и надет скин «${skin.name}»!`;
                document.getElementById('upg-result-msg').className = 'text-xs font-extrabold text-center min-h-[18px] text-emerald-400';
                showToast(`🎉 Выбит скин «${skin.name}»!`);
            } else {
                needle.style.left = `${Math.min(96, chance + 12)}%`;
                sound.playHit(false);
                document.getElementById('upg-result-msg').textContent = `💥 Неудача! Ставка $${bet} сгорела.`;
                document.getElementById('upg-result-msg').className = 'text-xs font-extrabold text-center min-h-[18px] text-rose-400';
            }

            renderUpgraderUI();
            updateHUD();
        }
    }

    requestAnimationFrame(animStep);
}

// --- 13. РАДАР И ОБНОВЛЕНИЕ HUD ---
function drawRadar() {
    const canvas = document.getElementById('radar-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = 1.15;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(8, 15, 26, 0.92)';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(player.yaw);

    ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
    for (const rw of radarWalls) {
        const rx = (rw.x - player.pos.x) * scale;
        const rz = (rw.z - player.pos.z) * scale;
        const rww = Math.max(2, rw.w * scale);
        const rhd = Math.max(2, rw.d * scale);
        if (Math.abs(rx) < 95 && Math.abs(rz) < 95) {
            ctx.fillRect(rx - rww / 2, rz - rhd / 2, rww, rhd);
        }
    }

    if (!photoStudioState.activeCustomMapName) {
        const sites = [
            { label: 'A', x: 46, z: -46, color: '#fbbf24' },
            { label: 'B', x: -44, z: -45, color: '#38bdf8' }
        ];
        ctx.font = 'bold 12px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const s of sites) {
            const sx = (s.x - player.pos.x) * scale;
            const sz = (s.z - player.pos.z) * scale;
            ctx.fillStyle = s.color;
            ctx.fillText(s.label, sx, sz);
        }
    }

    if (tractor) {
        const tx = (tractor.pos.x - player.pos.x) * scale;
        const tz = (tractor.pos.z - player.pos.z) * scale;
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(tx - 4, tz - 4, 8, 8);
    }

    if (ac130) {
        const ax = (ac130.pos.x - player.pos.x) * scale;
        const az = (ac130.pos.z - player.pos.z) * scale;
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(ax, az, 5, 0, Math.PI * 2);
        ctx.stroke();
    }

    if (plantedBomb) {
        const bx = (plantedBomb.pos.x - player.pos.x) * scale;
        const bz = (plantedBomb.pos.z - player.pos.z) * scale;
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(bx, bz, 4.5, 0, Math.PI * 2);
        ctx.fill();
    }

    for (const b of bots) {
        if (!b.alive) continue;
        const ex = (b.pos.x - player.pos.x) * scale;
        const ez = (b.pos.z - player.pos.z) * scale;
        ctx.fillStyle = b.team === gameState.playerTeam ? '#38bdf8' : '#ef4444';
        ctx.beginPath();
        ctx.arc(ex, ez, 3.3, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();

    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 6);
    ctx.lineTo(cx - 4.5, cy + 5);
    ctx.lineTo(cx + 4.5, cy + 5);
    ctx.closePath();
    ctx.fill();
}

function updateHUD() {
    document.getElementById('hud-ct-score').textContent = gameState.ctScore;
    document.getElementById('hud-t-score').textContent = gameState.tScore;
    document.getElementById('hud-round-num').textContent = gameState.roundNum;

    const mins = Math.floor(Math.max(0, gameState.roundTime) / 60);
    const secs = Math.floor(Math.max(0, gameState.roundTime) % 60);
    document.getElementById('hud-timer').textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    document.getElementById('hud-hp').textContent = Math.max(0, Math.round(player.hp));
    document.getElementById('hud-armor').textContent = Math.max(0, Math.round(player.armor));
    document.getElementById('hud-money').textContent = `$${player.money}`;

    const speedUnits = Math.round(Math.hypot(player.vel.x, player.vel.z) * 32);
    document.getElementById('hud-speed').textContent = `${speedUnits} u/s`;

    document.getElementById('hud-zone-label').textContent = `📍 ${getDust2LocationName(player.pos.x, player.pos.z)}`;

    const buyInd = document.getElementById('buy-zone-indicator');
    if (gameState.inBuyZone) {
        buyInd.classList.remove('opacity-45');
        buyInd.querySelector('span:last-child').textContent = `Закупка [B] (${Math.ceil(gameState.buyTimer)}с)`;
    } else {
        buyInd.classList.add('opacity-45');
        buyInd.querySelector('span:last-child').textContent = 'Вне зоны закупки';
    }

    const buffsEl = document.getElementById('hud-buffs');
    const buffBadges = [];
    if (player.buffs.crunchPowerTimer > 0) {
        buffBadges.push(`<div class="px-2.5 py-0.5 rounded-lg bg-orange-500/85 text-slate-950 font-hud font-bold text-[11px]">🥨 ХРУСТ-СИЛА +35% (${player.buffs.crunchPowerTimer.toFixed(1)}с)</div>`);
    }
    if (player.buffs.gazyavaTurboTimer > 0) {
        buffBadges.push(`<div class="px-2.5 py-0.5 rounded-lg bg-emerald-400/90 text-slate-950 font-hud font-bold text-[11px]">🥤 ГАЗЯВА-ТУРБО (${player.buffs.gazyavaTurboTimer.toFixed(1)}с)</div>`);
    }
    buffsEl.innerHTML = buffBadges.join('');

    const wpn = getCurrentWeapon();
    const equippedSkin = upgraderState.equippedSkins[wpn.id];
    document.getElementById('hud-weapon-name').textContent = equippedSkin ? `${wpn.name} • ${equippedSkin.name}` : wpn.name;

    if (wpn.id === 'photocam') {
        document.getElementById('hud-ammo-clip').textContent = '📸';
        document.getElementById('hud-ammo-reserve').textContent = `${photoStudioState.photos.length} фото`;
    } else if (wpn.isConsumable) {
        const count = wpn.id === 'khrumki' ? player.snacks.khrumki : player.snacks.gazyava;
        document.getElementById('hud-ammo-clip').textContent = adminCheats.infiniteAmmo ? '∞' : count;
        document.getElementById('hud-ammo-reserve').textContent = 'ШТ';
    } else if (wpn.clip === Infinity) {
        document.getElementById('hud-ammo-clip').textContent = '∞';
        document.getElementById('hud-ammo-reserve').textContent = '∞';
    } else {
        document.getElementById('hud-ammo-clip').textContent = adminCheats.infiniteAmmo ? '∞' : wpn.clip;
        document.getElementById('hud-ammo-reserve').textContent = adminCheats.infiniteAmmo ? '∞' : wpn.reserve;
    }

    for (let s = 1; s <= 7; s++) {
        const slotEl = document.getElementById(`slot-${s}`);
        if (!slotEl) continue;
        if (s === 5) {
            slotEl.classList.toggle('hidden', !player.inventory[5]);
        }
        const active = player.currentSlot === s;
        slotEl.classList.toggle('border-amber-400', active && s !== 7);
        slotEl.classList.toggle('border-sky-400', active && s === 7);
        slotEl.classList.toggle('text-white', active);
        slotEl.classList.toggle('font-bold', active);
    }

    drawRadar();
}

function showToast(msg) {
    const el = document.getElementById('toast-msg');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(el._t);
    el._t = setTimeout(() => {
        el.classList.add('hidden');
    }, 2600);
}

// --- 14. УПРАВЛЕНИЕ И ГЛАВНЫЙ ЦИКЛ ИГРЫ ---
function selectTeam(team) {
    gameState.playerTeam = team;
    document.getElementById('btn-team-ct').classList.toggle('border-2', team === 'CT');
    document.getElementById('btn-team-ct').classList.toggle('border-amber-400', team === 'CT');
    document.getElementById('btn-team-t').classList.toggle('border-2', team === 'T');
    document.getElementById('btn-team-t').classList.toggle('border-amber-400', team === 'T');
}

function startGame() {
    sound.init();
    if (!renderer || !scene || !camera) initThree();
    gameState.difficulty = document.getElementById('select-difficulty').value;
    gameState.botsPerTeam = parseInt(document.getElementById('select-bot-count').value, 10) || 5;
    applyGraphicsQuality();

    document.getElementById('main-menu').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    document.getElementById('btn-restart-match').classList.remove('hidden');

    if (!gameState.isPlaying) {
        gameState.isPlaying = true;
        gameState.ctScore = 0;
        gameState.tScore = 0;
        gameState.roundNum = 1;
        startNewRound(true);
    }

    try {
        if (renderer && renderer.domElement) {
            renderer.domElement.requestPointerLock();
        }
    } catch (e) {}
}

function restartFullMatch() {
    gameState.ctScore = 0;
    gameState.tScore = 0;
    gameState.roundNum = 1;
    document.getElementById('killfeed').innerHTML = '';
    startNewRound(true);
    startGame();
}

function onWindowResize() {
    if (!camera || !renderer) return;
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
}

document.addEventListener('keydown', (e) => {
    keys[e.code] = true;

    if (e.code === 'KeyK') {
        e.preventDefault();
        togglePhotoStudio();
        return;
    }

    if (e.code === 'Backquote' || e.code === 'KeyP') {
        e.preventDefault();
        toggleAdminMenu();
        return;
    }

    if (photoStudioState.isOpen) {
        if (e.code === 'Escape') togglePhotoStudio(false);
        return;
    }

    if (gameState.isAdminMenuOpen) {
        if (e.code === 'Escape') toggleAdminMenu(false);
        return;
    }

    if (upgraderState.isMenuOpen) {
        if (e.code === 'Escape') toggleUpgraderMenu(false);
        return;
    }

    if (!gameState.isPlaying) return;

    if (e.code === 'KeyB') {
        e.preventDefault();
        toggleBuyMenu();
        return;
    }

    if (gameState.isBuyMenuOpen) {
        const buyMap = {
            Digit1: 'armor',
            Digit2: 'pistol',
            Digit3: 'ammo',
            Digit4: 'hegrenade',
            Digit5: 'smokegrenade',
            Digit6: 'ak47',
            Digit7: 'm4a1s',
            Digit8: 'awp',
            Digit9: 'khrumki',
            Digit0: 'gazyava'
        };
        if (buyMap[e.code]) {
            buyItem(buyMap[e.code]);
        } else if (e.code === 'Escape') {
            toggleBuyMenu(false);
        }
        return;
    }

    if (ac130State.playerInside) {
        if (e.code === 'KeyE') {
            e.preventDefault();
            if (ac130State.usingConsole) {
                exitAC130GunnerConsole();
            } else {
                const distToConsole = Math.hypot(ac130State.localPos.x - 0, ac130State.localPos.z - 0.4);
                if (distToConsole < 3.6) {
                    enterAC130GunnerConsole();
                } else {
                    showToast('Подойдите ближе к консоли управления орудиями AC-130!');
                }
            }
            return;
        }
        if (e.code === 'KeyG') {
            e.preventDefault();
            exitAC130Parachute();
            return;
        }
        if (ac130State.usingConsole) {
            if (e.code === 'Digit1') selectAC130Caliber(1);
            if (e.code === 'Digit2') selectAC130Caliber(2);
            if (e.code === 'Digit3') selectAC130Caliber(3);
            if (e.code === 'KeyF') cycleAC130FlirMode();
            return;
        }
    }

    if (e.code === 'KeyG') {
        e.preventDefault();
        enterOrExitTractor();
        return;
    }

    if (e.code === 'KeyV') {
        e.preventDefault();
        capturePhotoSnapshot();
        return;
    }

    if (player.drivingTractor) return;

    if (e.code === 'Digit1') switchSlot(1);
    if (e.code === 'Digit2') switchSlot(2);
    if (e.code === 'Digit3') switchSlot(3);
    if (e.code === 'Digit4') switchSlot(4);
    if (e.code === 'Digit5') switchSlot(5);
    if (e.code === 'Digit6') switchSlot(6);
    if (e.code === 'Digit7') switchSlot(7);

    if (e.code === 'KeyR') startReload();

    if (e.code === 'KeyF') {
        player.inspectProgress = 0.01;
    }

    if (e.code === 'Space' && player.onGround && player.alive && !adminCheats.noclip) {
        const jumpBoost = (player.buffs.gazyavaTurboTimer > 0 ? 1.28 : 1.0) * (adminCheats.moonGravity ? 1.35 : 1.0);
        player.vel.y = 7.4 * jumpBoost;
        player.onGround = false;
    }

    if (e.code === 'ControlLeft' || e.code === 'KeyC') {
        player.crouching = true;
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    if (e.code === 'ControlLeft' || e.code === 'KeyC') {
        player.crouching = false;
    }
});

window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.code === 'KeyG') {
        e.preventDefault();
        boardAC130Gunship();
        return;
    }
    if (e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        secretCodeBuffer = (secretCodeBuffer + e.key.toUpperCase()).slice(-8);
        if (secretCodeBuffer.endsWith('AC130')) {
            secretCodeBuffer = '';
            boardAC130Gunship();
        }
    }
});

document.addEventListener('mousemove', (e) => {
    if (!gameState.isPlaying || !player.alive || gameState.isBuyMenuOpen || gameState.isAdminMenuOpen || upgraderState.isMenuOpen || photoStudioState.isOpen) return;
    if (document.pointerLockElement !== renderer.domElement) return;
    if (player.drivingTractor) return;

    const zoomFactor = ac130State.usingConsole
        ? (ac130State.zoomed ? 0.25 : 0.65)
        : (player.scoped ? 0.35 : 1.0);
    const sens = 0.0022 * gameState.sensitivity * zoomFactor;

    if (ac130State.usingConsole) {
        ac130State.gunnerYaw -= e.movementX * sens;
        ac130State.gunnerPitch = THREE.MathUtils.clamp(
            ac130State.gunnerPitch - e.movementY * sens,
            -1.52,
            0.25
        );
        return;
    }

    player.yaw -= e.movementX * sens;
    player.pitch = THREE.MathUtils.clamp(
        player.pitch - e.movementY * sens,
        -Math.PI / 2 + 0.05,
        Math.PI / 2 - 0.05
    );

    if (!ac130State.playerInside) {
        player.swayX = THREE.MathUtils.clamp(player.swayX - e.movementX * 0.0004, -0.025, 0.025);
        player.swayY = THREE.MathUtils.clamp(player.swayY + e.movementY * 0.0004, -0.025, 0.025);
    }
});

document.addEventListener('mousedown', (e) => {
    if (!gameState.isPlaying || gameState.isBuyMenuOpen || gameState.isAdminMenuOpen || upgraderState.isMenuOpen || photoStudioState.isOpen) return;

    if (document.pointerLockElement !== renderer.domElement) {
        const mainMenuVisible = !document.getElementById('main-menu').classList.contains('hidden');
        if (!mainMenuVisible && renderer && renderer.domElement) {
            try { renderer.domElement.requestPointerLock(); } catch (err) {}
        }
        return;
    }

    if (ac130State.playerInside && !ac130State.usingConsole) {
        if (e.button === 0) {
            tryClickAC130ConsoleObject();
        }
        return;
    }

    if (ac130State.usingConsole) {
        if (e.button === 0) {
            mouseDownLeft = true;
            fireAC130Weapon(performance.now() / 1000);
        } else if (e.button === 2) {
            toggleAC130Zoom();
        }
        return;
    }

    if (player.drivingTractor) return;

    if (e.button === 0) {
        mouseDownLeft = true;
        shootPlayerWeapon(performance.now() / 1000, false);
    } else if (e.button === 2) {
        const wpn = getCurrentWeapon();
        if (wpn.id === 'awp') {
            toggleScope();
        } else if (wpn.isGrenade) {
            throwGrenade(true);
        } else if (wpn.isConsumable) {
            consumeSnackItem();
        }
    }
});

document.addEventListener('mouseup', (e) => {
    if (e.button === 0) {
        mouseDownLeft = false;
    }
});

document.addEventListener('contextmenu', (e) => e.preventDefault());

document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === renderer.domElement;
    if (!locked && gameState.isPlaying && !gameState.isBuyMenuOpen && !gameState.isAdminMenuOpen && !upgraderState.isMenuOpen && !photoStudioState.isOpen) {
        document.getElementById('main-menu').classList.remove('hidden');
    }
});

document.getElementById('sens-slider').addEventListener('input', (e) => {
    gameState.sensitivity = parseFloat(e.target.value) || 1.0;
    document.getElementById('sens-val').textContent = gameState.sensitivity.toFixed(1);
});

// --- ФИЗИКА ИГРОКА, ГРАНАТ, ДЫМА, КУРИЦ И РЕНДЕРИНГ ---
function updatePlayerPhysics(dt, now) {
    if (ac130State.playerInside) {
        player.vel.set(0, 0, 0);
        return;
    }

    if (player.buffs.crunchPowerTimer > 0) {
        player.buffs.crunchPowerTimer = Math.max(0, player.buffs.crunchPowerTimer - dt);
    }
    if (player.buffs.gazyavaTurboTimer > 0) {
        player.buffs.gazyavaTurboTimer = Math.max(0, player.buffs.gazyavaTurboTimer - dt);
    }

    if (player.drivingTractor) {
        return;
    }

    if (!player.alive) {
        player.pos.y = THREE.MathUtils.lerp(player.pos.y, 0.55, 6 * dt);
        camera.position.copy(player.pos);
        camera.rotation.order = 'YXZ';
        camera.rotation.y = player.yaw;
        camera.rotation.x = player.pitch;
        camera.rotation.z = 0.35;
        return;
    }

    if (player.isReloading && now >= player.reloadEndTime) {
        const wpn = getCurrentWeapon();
        if (wpn && wpn.clipSize !== Infinity) {
            const needed = wpn.clipSize - wpn.clip;
            const transfer = Math.min(needed, wpn.reserve);
            wpn.clip += transfer;
            wpn.reserve -= transfer;
        }
        player.isReloading = false;
        updateHUD();
    }

    for (const p of mapPickups) {
        if (!p.active) continue;
        p.mesh.rotation.y += dt * 2.2;
        p.mesh.position.y = 0.85 + Math.sin(now * 3.5 + p.id) * 0.12;

        if (player.pos.distanceTo(p.pos) < 1.85) {
            p.active = false;
            p.mesh.visible = false;
            if (p.type === 'khrumki') {
                player.snacks.khrumki++;
                player.inventory[6] = { ...WEAPONS.khrumki, clip: player.snacks.khrumki, reserve: 0 };
                sound.playBuy();
                showToast('🥨 Подобраны ХРУМКИ! Нажмите [6] чтобы захрустеть!');
            } else {
                player.snacks.gazyava++;
                player.inventory[6] = { ...WEAPONS.gazyava, clip: player.snacks.gazyava, reserve: 0 };
                sound.playBuy();
                showToast('🥤 Подобрана ГАЗЯВА! Нажмите [6] для турбо-буста!');
            }
            updateHUD();
        }
    }

    if (adminCheats.noclip) {
        ac130State.parachuting = false;
        let f = 0, s = 0, v = 0;
        if (!gameState.isBuyMenuOpen && !gameState.isAdminMenuOpen && !photoStudioState.isOpen) {
            if (keys['KeyW']) f += 1;
            if (keys['KeyS']) f -= 1;
            if (keys['KeyA']) s -= 1;
            if (keys['KeyD']) s += 1;
            if (keys['Space']) v += 1;
            if (keys['ShiftLeft']) v -= 1;
        }
        const flySpeed = adminCheats.superSpeed ? 28 : 15;
        const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
        const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
        const move = new THREE.Vector3()
            .addScaledVector(forward, f)
            .addScaledVector(right, s)
            .normalize()
            .multiplyScalar(flySpeed * dt);

        player.pos.add(move);
        player.pos.y = THREE.MathUtils.clamp(player.pos.y + v * flySpeed * dt, 0.5, 45);
        player.vel.set(move.x / dt, v * flySpeed, move.z / dt);
    } else {
        let forwardInput = 0;
        let strafeInput = 0;
        if (!gameState.isBuyMenuOpen && !gameState.isAdminMenuOpen && !photoStudioState.isOpen) {
            if (keys['KeyW']) forwardInput += 1;
            if (keys['KeyS']) forwardInput -= 1;
            if (keys['KeyA']) strafeInput -= 1;
            if (keys['KeyD']) strafeInput += 1;
        }

        const forwardVec = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
        const rightVec = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));

        const wishDir = new THREE.Vector3()
            .addScaledVector(forwardVec, forwardInput)
            .addScaledVector(rightVec, strafeInput);
        if (wishDir.lengthSq() > 0) wishDir.normalize();

        const wpn = getCurrentWeapon();
        let baseMaxSpeed = wpn.id === 'knife' ? 7.6 : (wpn.id === 'awp' ? 5.6 : 6.8);
        if (player.crouching) baseMaxSpeed *= 0.52;
        if (player.scoped) baseMaxSpeed *= 0.62;
        if (player.buffs.gazyavaTurboTimer > 0) baseMaxSpeed *= 1.38;
        if (adminCheats.superSpeed) baseMaxSpeed *= 2.5;

        const accel = player.onGround ? 44 : 12;
        const friction = player.onGround ? 9.5 : 1.2;

        player.vel.x -= player.vel.x * friction * dt;
        player.vel.z -= player.vel.z * friction * dt;
        player.vel.x += wishDir.x * accel * dt;
        player.vel.z += wishDir.z * accel * dt;

        const horizSpeed = Math.hypot(player.vel.x, player.vel.z);
        if (horizSpeed > baseMaxSpeed) {
            const ratio = baseMaxSpeed / horizSpeed;
            player.vel.x *= ratio;
            player.vel.z *= ratio;
        }

        const gravity = ac130State.parachuting ? 6.5 : (adminCheats.moonGravity ? 6.2 : 19.5);
        player.vel.y -= gravity * dt;
        if (ac130State.parachuting && player.vel.y < -5.8) {
            player.vel.y = -5.8;
        }

        const radius = 0.42;
        const nextX = player.pos.x + player.vel.x * dt;
        if (!checkCircleCollision(nextX, player.pos.z, radius)) {
            player.pos.x = nextX;
        } else {
            player.vel.x = 0;
        }

        const nextZ = player.pos.z + player.vel.z * dt;
        if (!checkCircleCollision(player.pos.x, nextZ, radius)) {
            player.pos.z = nextZ;
        } else {
            player.vel.z = 0;
        }

        const targetEyeHeight = player.crouching ? 1.05 : 1.72;
        player.pos.y += player.vel.y * dt;
        if (player.pos.y <= targetEyeHeight) {
            player.pos.y = targetEyeHeight;
            player.vel.y = 0;
            player.onGround = true;
            ac130State.parachuting = false;
        } else {
            player.onGround = false;
        }
    }

    const speed = Math.hypot(player.vel.x, player.vel.z);
    if (player.onGround && speed > 1.2 && !adminCheats.noclip) {
        player.bobTimer += dt * speed * 1.45;
        player.stepTimer += dt * speed;
        if (player.stepTimer > 2.8) {
            player.stepTimer = 0;
            sound.playFootstep();
        }
    } else {
        player.bobTimer = 0;
    }

    const bobOffsetY = Math.sin(player.bobTimer * 2) * 0.032;
    camera.position.set(player.pos.x, player.pos.y + bobOffsetY, player.pos.z);

    player.recoilPitch = THREE.MathUtils.lerp(player.recoilPitch, 0, 12 * dt);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = player.yaw;
    camera.rotation.x = THREE.MathUtils.clamp(player.pitch - player.recoilPitch * 0.35, -Math.PI / 2 + 0.05, Math.PI / 2 - 0.05);
    camera.rotation.z = 0;

    if (weaponGroup && !player.drivingTractor) {
        player.swayX = THREE.MathUtils.lerp(player.swayX, 0, 14 * dt);
        player.swayY = THREE.MathUtils.lerp(player.swayY, 0, 14 * dt);
        player.weaponKickZ = THREE.MathUtils.lerp(player.weaponKickZ, 0, 18 * dt);
        player.weaponKickRotX = THREE.MathUtils.lerp(player.weaponKickRotX, 0, 18 * dt);

        let extraRotX = -player.weaponKickRotX;
        let extraRotY = 0;
        let extraPosY = Math.cos(player.bobTimer) * 0.012;
        let extraPosX = Math.sin(player.bobTimer) * 0.010;

        if (player.consumeAnimProgress > 0) {
            player.consumeAnimProgress = Math.max(0, player.consumeAnimProgress - dt * 2.1);
            const curve = Math.sin(player.consumeAnimProgress * Math.PI);
            extraPosY += curve * 0.09;
            extraRotX += curve * 0.55;
            extraRotY -= curve * 0.35;
        }

        if (player.knifeSlashProgress > 0) {
            player.knifeSlashProgress = Math.max(0, player.knifeSlashProgress - dt * 4.5);
            const slashCurve = Math.sin(player.knifeSlashProgress * Math.PI);
            extraRotY -= slashCurve * 1.15;
            extraRotX += slashCurve * 0.35;
        }

        if (player.inspectProgress > 0) {
            player.inspectProgress += dt * 1.2;
            const inspCurve = Math.sin(Math.min(1, player.inspectProgress) * Math.PI);
            extraRotY += inspCurve * 0.75;
            extraRotX += inspCurve * 0.25;
            if (player.inspectProgress >= 1) player.inspectProgress = 0;
        }

        if (player.isReloading) {
            extraRotX -= 0.52;
            extraPosY -= 0.07;
        }

        weaponGroup.position.set(
            BASE_WEAPON_POS.x + player.swayX + extraPosX,
            BASE_WEAPON_POS.y + player.swayY + extraPosY,
            BASE_WEAPON_POS.z + player.weaponKickZ
        );
        weaponGroup.rotation.set(extraRotX, extraRotY, 0);
    }

    let smokeDensity = 0;
    for (const sm of activeSmokes) {
        const d = camera.position.distanceTo(sm.pos);
        if (d < sm.radius * 1.15) {
            smokeDensity = Math.max(smokeDensity, 1 - d / (sm.radius * 1.15));
        }
    }
    document.getElementById('smoke-overlay').style.background = `rgba(203, 213, 225, ${(smokeDensity * 0.84).toFixed(2)})`;

    const chSpread = 6 + Math.min(22, speed * 2.4 + player.recoilPitch * 110);
    document.getElementById('ch-top').style.top = `${-(chSpread + 8)}px`;
    document.getElementById('ch-bottom').style.top = `${chSpread}px`;
    document.getElementById('ch-left').style.left = `${-(chSpread + 8)}px`;
    document.getElementById('ch-right').style.left = `${chSpread}px`;

    if (mouseDownLeft && getCurrentWeapon().auto && !player.isReloading && !gameState.isBuyMenuOpen && !gameState.isAdminMenuOpen && !upgraderState.isMenuOpen && !photoStudioState.isOpen) {
        shootPlayerWeapon(now, false);
    }
}

function updateProjectilesAndParticles(dt) {
    for (let i = activeGrenades.length - 1; i >= 0; i--) {
        const g = activeGrenades[i];
        g.fuse -= dt;
        g.vel.y -= 18 * dt;
        g.pos.addScaledVector(g.vel, dt);

        if (g.pos.y <= 0.1) {
            g.pos.y = 0.1;
            g.vel.y = Math.abs(g.vel.y) * 0.35;
            g.vel.x *= 0.65;
            g.vel.z *= 0.65;
        }
        g.mesh.position.copy(g.pos);
        g.mesh.rotation.x += dt * 10;

        if (g.fuse <= 0) {
            detonateGrenade(g);
            activeGrenades.splice(i, 1);
        }
    }

    for (let i = activeSmokes.length - 1; i >= 0; i--) {
        const sm = activeSmokes[i];
        sm.life -= dt;
        sm.mesh.rotation.y += dt * 0.25;
        if (sm.life <= 0) {
            scene.remove(sm.mesh);
            activeSmokes.splice(i, 1);
        }
    }

    for (let i = tracers.length - 1; i >= 0; i--) {
        tracers[i].life -= dt;
        if (tracers[i].life <= 0) {
            scene.remove(tracers[i].mesh);
            tracers.splice(i, 1);
        }
    }

    for (let i = decals.length - 1; i >= 0; i--) {
        decals[i].life -= dt;
        if (decals[i].life <= 0) {
            scene.remove(decals[i].mesh);
            decals.splice(i, 1);
        }
    }

    for (let i = driftParticles.length - 1; i >= 0; i--) {
        const dp = driftParticles[i];
        dp.life -= dt;
        dp.mesh.position.y += dp.velY * dt;
        const ratio = Math.max(0.01, dp.life / dp.maxLife);
        dp.mesh.scale.setScalar(ratio);
        if (dp.life <= 0) {
            scene.remove(dp.mesh);
            driftParticles.splice(i, 1);
        }
    }

    for (let i = chickens.length - 1; i >= 0; i--) {
        const ch = chickens[i];
        if (adminCheats.botStop) continue;

        ch.turnTimer -= dt;
        if (ch.turnTimer <= 0) {
            ch.yaw += (Math.random() - 0.5) * 2.4;
            ch.turnTimer = 0.6 + Math.random() * 1.6;
        }

        const spd = 1.65;
        const nx = ch.pos.x - Math.sin(ch.yaw) * spd * dt;
        const nz = ch.pos.z - Math.cos(ch.yaw) * spd * dt;
        if (!checkCircleCollision(nx, nz, 0.35) && Math.abs(nx) < 60 && Math.abs(nz) < 60) {
            ch.pos.x = nx;
            ch.pos.z = nz;
        } else {
            ch.yaw += Math.PI * 0.7;
        }

        ch.mesh.position.set(ch.pos.x, 0, ch.pos.z);
        ch.mesh.rotation.y = ch.yaw;
        ch.legL.rotation.x = Math.sin(performance.now() * 0.018 + i) * 0.6;
        ch.legR.rotation.x = -Math.sin(performance.now() * 0.018 + i) * 0.6;

        ch.cluckTimer -= dt;
        if (ch.cluckTimer <= 0) {
            ch.cluckTimer = 4.5 + Math.random() * 6.5;
            sound.playChickenCluck(player.pos.distanceTo(ch.pos));
        }

        if (player.alive && !player.drivingTractor && !ac130State.playerInside && player.pos.distanceTo(ch.pos) < 1.15) {
            explodeChicken(i);
        }
    }

    if (dustParticles) {
        dustParticles.rotation.y += dt * 0.015;
    }

    if (adminCheats.discoMode && discoLights.length > 0) {
        const t = performance.now() * 0.006;
        discoLights.forEach((dl, idx) => {
            const hue = (t + idx * 0.25) % 1;
            dl.color.setHSL(hue, 1.0, 0.55);
            dl.intensity = 3.2 + Math.sin(t * 3 + idx) * 1.6;
        });
    }
}

let lastFrameTime = performance.now();
let hudSyncTimer = 0;

function gameLoop(nowMs) {
    try {
        requestAnimationFrame(gameLoop);

        const nowSec = (typeof nowMs === 'number' ? nowMs : performance.now()) / 1000;
        const dt = Math.min(0.05, Math.max(0.001, (performance.now() - lastFrameTime) / 1000));
        lastFrameTime = performance.now();

        updateAC130System(dt, nowSec);

        if (!gameState.isPlaying) {
            if (camera && !ac130State.playerInside) {
                const t = nowSec * 0.16;
                camera.position.set(Math.sin(t) * 24, 14, -18 + Math.cos(t) * 16);
                camera.lookAt(0, 1.2, 6);
            }
            if (renderer && scene && camera) {
                renderer.render(scene, camera);
            }
            return;
        }

        if (!gameState.roundEnding && !gameState.isBuyMenuOpen && !gameState.isAdminMenuOpen && !upgraderState.isMenuOpen && !photoStudioState.isOpen) {
            gameState.roundTime -= dt;
            if (gameState.buyTimer > 0) {
                gameState.buyTimer = Math.max(0, gameState.buyTimer - dt);
            }
            gameState.inBuyZone = gameState.buyTimer > 0 && getDust2LocationName(player.pos.x, player.pos.z).includes('SPAWN');

            if (plantedBomb) {
                plantedBomb.timer -= dt;
                plantedBomb.beepTimer -= dt;
                const interval = Math.max(0.14, plantedBomb.timer / 36);
                if (plantedBomb.beepTimer <= 0) {
                    plantedBomb.beepTimer = interval;
                    sound.playBombBeep(player.pos.distanceTo(plantedBomb.pos), plantedBomb.defuseProgress > 0);
                    plantedBomb.led.material.color.setHex(0xffffff);
                    setTimeout(() => {
                        if (plantedBomb && plantedBomb.led) {
                            plantedBomb.led.material.color.setHex(0xef4444);
                        }
                    }, 70);
                }

                if (plantedBomb.timer <= 0) {
                    sound.playExplosion(player.pos.distanceTo(plantedBomb.pos));
                    endRound('T', 'Бомба C4 взорвалась!');
                }
            } else if (gameState.roundTime <= 0) {
                endRound('CT', 'Время раунда истекло');
            }
        }

        updateTractorPhysics(dt, nowSec);
        updatePlayerPhysics(dt, nowSec);
        updateProjectilesAndParticles(dt);
        handleC4Logic(dt);

        if (!gameState.roundEnding) {
            for (const b of bots) {
                b.update(dt, nowSec);
            }
        }

        updateWallhackESP();

        hudSyncTimer += dt;
        if (hudSyncTimer >= 0.08) {
            hudSyncTimer = 0;
            updateHUD();
        }

        if (renderer && scene && camera) {
            renderer.render(scene, camera);
        }
    } catch (err) {
        console.error('Ошибка в игровом цикле:', err);
    }
}

window.addEventListener('DOMContentLoaded', () => {
    const playButton = document.getElementById('btn-play');
    try {
        initThree();
        if (!renderer) throw Error('WebGL недоступен');
        playButton.textContent = '▶ ИГРАТЬ';
        playButton.disabled = false;
        if (typeof renderUpgraderUI === 'function') {
            renderUpgraderUI();
        }
        if (typeof renderPhotoStudioUI === 'function') {
            renderPhotoStudioUI();
        }
        lastFrameTime = performance.now();
        requestAnimationFrame(gameLoop);
    } catch (err) {
        playButton.textContent = 'Ошибка загрузки. Обновите страницу';
        playButton.disabled = true;
        console.error('Критическая ошибка запуска игры:', err);
    }
});
