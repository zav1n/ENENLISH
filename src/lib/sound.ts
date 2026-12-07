import type { TypingSfxStyle } from '../types';

export type ActiveTypingSfxStyle =
  | 'modern-tap'
  | 'nk-cream'
  | 'holy-panda'
  | 'black-ink'
  | 'topre'
  | 'cherry-brown'
  | 'cherry-blue'
  | 'alpaca'
  | 'off';

export interface KeyboardProfileMeta {
  id: ActiveTypingSfxStyle;
  name: string;
  tag: string;
  desc: string;
  sampleDir?: string;
}

export const KEYBOARD_SFX_PROFILES: KeyboardProfileMeta[] = [
  {
    id: 'modern-tap',
    name: '现代轻触（清脆柔和）',
    tag: '句游风格 · 推荐',
    desc: '约 55ms 极简现代轻触按键音，细腻利落不吵闹，长时间跟打零疲劳',
  },
  {
    id: 'nk-cream',
    name: '奶油轴 (NovelKeys Cream)',
    tag: '真实实录 · 热门',
    desc: '真实麦克风录制的客制化奶油轴，温润顺滑、空格回车饱满悦耳',
    sampleDir: 'cream',
  },
  {
    id: 'holy-panda',
    name: '圣熊猫麻将音 (Holy Panda)',
    tag: '真实实录 · 解压',
    desc: '真实录制的圣熊猫提前大段落轴，经典厚润石子“哒哒”麻将音',
    sampleDir: 'holypanda',
  },
  {
    id: 'black-ink',
    name: '黑墨水线性轴 (Gateron Ink)',
    tag: '真实实录 · 低沉',
    desc: '真实录制的佳达隆黑墨水线性轴，深沉丝滑、闷响耐听不刺耳',
    sampleDir: 'blackink',
  },
  {
    id: 'topre',
    name: '静电容雨滴 (HHKB Topre)',
    tag: '真实实录 · 经典',
    desc: '真实录制的 HHKB 静电容键盘，标志性雨滴“咕咚”沉稳质感',
    sampleDir: 'topre',
  },
  {
    id: 'cherry-brown',
    name: '樱桃茶轴 (Cherry MX Brown)',
    tag: '真实实录 · 温和',
    desc: '真实录制的经典樱桃茶轴，柔和微段落反馈，办公学习百搭',
    sampleDir: 'mxbrown',
  },
  {
    id: 'cherry-blue',
    name: '樱桃青轴 (Cherry MX Blue)',
    tag: '真实实录 · 清脆',
    desc: '真实录制的经典樱桃青轴，爽朗机械 Click 咔哒声，节奏感拉满',
    sampleDir: 'mxblue',
  },
  {
    id: 'alpaca',
    name: '羊驼顺滑轴 (Alpaca Linear)',
    tag: '真实实录 · 干脆',
    desc: '真实录制的客制化羊驼线性轴，轻快干脆、高回弹清透手感',
    sampleDir: 'alpaca',
  },
  {
    id: 'off',
    name: '静音关闭',
    tag: '无声',
    desc: '关闭键盘敲击音效，仅保留语音朗读',
  },
];

const SAMPLE_DIR_MAP: Partial<Record<ActiveTypingSfxStyle, string>> = {
  'nk-cream': 'cream',
  'holy-panda': 'holypanda',
  'black-ink': 'blackink',
  topre: 'topre',
  'cherry-brown': 'mxbrown',
  'cherry-blue': 'mxblue',
  alpaca: 'alpaca',
};

const SWITCH_HAS_SPECIAL_KEYS: Record<string, boolean> = {
  cream: true,
  holypanda: true,
  blackink: true,
  topre: true,
  mxbrown: true,
  mxblue: false,
  alpaca: true,
};

export function normalizeSfxStyle(style?: TypingSfxStyle): ActiveTypingSfxStyle {
  if (!style) return 'modern-tap';
  if (style === 'blue' || style === 'typewriter') return 'cherry-blue';
  if (style === 'brown') return 'cherry-brown';
  if (style === 'linear-red') return 'black-ink';
  if (style === 'bubble') return 'modern-tap';
  const valid: ActiveTypingSfxStyle[] = [
    'modern-tap',
    'nk-cream',
    'holy-panda',
    'black-ink',
    'topre',
    'cherry-brown',
    'cherry-blue',
    'alpaca',
    'off',
  ];
  return valid.includes(style as ActiveTypingSfxStyle)
    ? (style as ActiveTypingSfxStyle)
    : 'modern-tap';
}

export function getSfxLabel(style?: TypingSfxStyle): string {
  const norm = normalizeSfxStyle(style);
  return KEYBOARD_SFX_PROFILES.find((p) => p.id === norm)?.name || '现代轻触（清脆柔和）';
}

type KeyKind = 'char' | 'space' | 'enter' | 'backspace';

interface LoadedSwitchBuffers {
  generics: AudioBuffer[];
  space?: AudioBuffer;
  enter?: AudioBuffer;
  backspace?: AudioBuffer;
}

class MechanicalSoundEngine {
  private ctx: AudioContext | null = null;
  private modernTapBuffer: AudioBuffer | null = null;
  private modernBigTapBuffer: AudioBuffer | null = null;
  private switchCache = new Map<string, LoadedSwitchBuffers>();
  private loadingPromises = new Map<string, Promise<LoadedSwitchBuffers | null>>();
  private genericCounter = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.modernTapBuffer && this.ctx) {
      this.modernTapBuffer = this.buildModernSoftTapBuffer(this.ctx, false);
      this.modernBigTapBuffer = this.buildModernSoftTapBuffer(this.ctx, true);
    }
    return this.ctx;
  }

  /**
   * Pre-renders an ultra-clean ~55ms modern soft-tech key tap AudioBuffer
   * (crisp subtle UI tap with zero harshness — ideal for extended typing practice).
   */
  private buildModernSoftTapBuffer(ctx: AudioContext, isBigKey: boolean): AudioBuffer {
    const sr = ctx.sampleRate;
    const durationSec = isBigKey ? 0.062 : 0.052;
    const len = Math.floor(sr * durationSec);
    const buf = ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);

    const f1 = isBigKey ? 860 : 1240;
    const f2 = isBigKey ? 2150 : 2950;
    const fLow = isBigKey ? 240 : 340;

    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const attack = Math.min(1, t / 0.0008);
      const clickEnv = Math.exp(-t / 0.0062);
      const bodyEnv = Math.exp(-t / (isBigKey ? 0.017 : 0.013));
      const tailEnv = Math.exp(-t / 0.024);

      const white = Math.random() * 2 - 1;
      lp = lp * 0.72 + white * 0.28;
      const microClick = lp * clickEnv * 0.34;

      const sweep = 1 - Math.min(0.32, t * 14);
      const tone1 = Math.sin(2 * Math.PI * f1 * sweep * t) * bodyEnv * 0.36;
      const tone2 = Math.sin(2 * Math.PI * f2 * sweep * t) * clickEnv * 0.16;
      const lowThud = Math.sin(2 * Math.PI * fLow * (1 - t * 8) * t) * tailEnv * (isBigKey ? 0.32 : 0.2);

      const raw = (microClick + tone1 + tone2 + lowThud) * attack;
      data[i] = Math.tanh(raw * 1.45) * 0.78;
    }
    return buf;
  }

  /** Preload real studio-recorded MIT switch .mp3 buffers into Web Audio memory */
  public preloadProfile(rawStyle: TypingSfxStyle): Promise<LoadedSwitchBuffers | null> {
    return this.preloadSwitch(rawStyle);
  }

  public preloadSwitch(rawStyle: TypingSfxStyle): Promise<LoadedSwitchBuffers | null> {
    const style = normalizeSfxStyle(rawStyle);
    const dir = SAMPLE_DIR_MAP[style];
    if (!dir) return Promise.resolve(null);

    const existing = this.switchCache.get(dir);
    if (existing && existing.generics.length > 0) {
      return Promise.resolve(existing);
    }
    const pending = this.loadingPromises.get(dir);
    if (pending) return pending;

    const ctx = this.ensureContext();
    if (!ctx) return Promise.resolve(null);

    const hasSpecial = Boolean(SWITCH_HAS_SPECIAL_KEYS[dir]);
    const fileMap: Array<{ key: 'g' | 'space' | 'enter' | 'backspace'; file: string }> = [
      { key: 'g', file: 'GENERIC_R0.mp3' },
      { key: 'g', file: 'GENERIC_R1.mp3' },
      { key: 'g', file: 'GENERIC_R2.mp3' },
      { key: 'g', file: 'GENERIC_R3.mp3' },
      ...(hasSpecial
        ? [
            { key: 'space' as const, file: 'SPACE.mp3' },
            { key: 'enter' as const, file: 'ENTER.mp3' },
            { key: 'backspace' as const, file: 'BACKSPACE.mp3' },
          ]
        : []),
    ];

    const promise = (async () => {
      const loaded: LoadedSwitchBuffers = { generics: [] };
      await Promise.all(
        fileMap.map(async (item) => {
          try {
            const resp = await fetch(`/sounds/keyboard/${dir}/${item.file}`);
            if (!resp.ok) return;
            const arr = await resp.arrayBuffer();
            const decoded = await ctx.decodeAudioData(arr.slice(0));
            if (item.key === 'g') loaded.generics.push(decoded);
            else if (item.key === 'space') loaded.space = decoded;
            else if (item.key === 'enter') loaded.enter = decoded;
            else if (item.key === 'backspace') loaded.backspace = decoded;
          } catch {
            // ignore single missing file
          }
        })
      );
      if (loaded.generics.length > 0) {
        this.switchCache.set(dir, loaded);
        return loaded;
      }
      return null;
    })().finally(() => {
      this.loadingPromises.delete(dir);
    });

    this.loadingPromises.set(dir, promise);
    return promise;
  }

  private playBuffer(
    ctx: AudioContext,
    buffer: AudioBuffer,
    volume: number,
    playbackRate = 1.0,
    gainBoost = 1.0
  ): void {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.setValueAtTime(playbackRate, ctx.currentTime);
    const gain = ctx.createGain();
    const vol = Math.max(0.04, Math.min(1.35, volume * gainBoost));
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start(0);
  }

  /**
   * Play a single crisp keystroke sound (real studio MIT recordings or 55ms modern soft-tap)
   */
  public playKeystroke(
    rawStyle: TypingSfxStyle = 'modern-tap',
    volume = 0.78,
    keyKind: KeyKind | boolean = 'char'
  ): void {
    const style = normalizeSfxStyle(rawStyle);
    if (style === 'off' || volume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const kind: KeyKind =
      typeof keyKind === 'boolean' ? (keyKind ? 'space' : 'char') : keyKind;
    const isBigKey = kind === 'space' || kind === 'enter' || kind === 'backspace';
    const microPitch = 0.975 + Math.random() * 0.05;

    // 1. Modern soft-tech 55ms UI tap
    if (style === 'modern-tap') {
      const buf = isBigKey ? this.modernBigTapBuffer : this.modernTapBuffer;
      if (buf) {
        this.playBuffer(ctx, buf, volume, microPitch, 0.85);
      }
      return;
    }

    // 2. Real studio-recorded MIT mechanical switches
    const dir = SAMPLE_DIR_MAP[style];
    if (!dir) return;

    const playFromLoaded = (loaded: LoadedSwitchBuffers) => {
      let buf: AudioBuffer | undefined;
      let rate = microPitch;
      if (kind === 'space') {
        buf = loaded.space || loaded.generics[0];
        if (!loaded.space) rate *= 0.88;
      } else if (kind === 'enter') {
        buf = loaded.enter || loaded.generics[0];
        if (!loaded.enter) rate *= 0.92;
      } else if (kind === 'backspace') {
        buf = loaded.backspace || loaded.generics[0];
        if (!loaded.backspace) rate *= 0.94;
      } else {
        const idx = this.genericCounter++ % loaded.generics.length;
        buf = loaded.generics[idx];
      }
      if (buf) {
        this.playBuffer(ctx, buf, volume, rate, 1.15);
      }
    };

    const cached = this.switchCache.get(dir);
    if (cached && cached.generics.length > 0) {
      playFromLoaded(cached);
      return;
    }

    void this.preloadSwitch(style).then((loaded) => {
      if (loaded) {
        playFromLoaded(loaded);
      } else if (this.modernTapBuffer) {
        this.playBuffer(ctx, this.modernTapBuffer, volume, microPitch, 0.8);
      }
    });
  }

  /** Play strictly ONE single keypress preview in Settings */
  public previewSingle(style: TypingSfxStyle, volume = 0.78): void {
    this.playKeystroke(style, volume, 'char');
  }

  public playSuccess(volume = 0.7): void {
    const ctx = this.ensureContext();
    if (!ctx || volume <= 0) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.16 * volume, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  public playError(volume = 0.7): void {
    const ctx = this.ensureContext();
    if (!ctx || volume <= 0) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(135, now + 0.16);
    gain.gain.setValueAtTime(0.22 * volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playCompleteLesson(volume = 0.75): void {
    const ctx = this.ensureContext();
    if (!ctx || volume <= 0) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.09;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18 * volume, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  public playSpeakBeep(volume = 0.6): void {
    const ctx = this.ensureContext();
    if (!ctx || volume <= 0) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    gain.gain.setValueAtTime(0.12 * volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }
}

export const soundEngine = new MechanicalSoundEngine();
