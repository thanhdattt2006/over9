import { formatHorrorClock, INITIAL_NGOAI_CHAT, type EndingInfo, type PhoneMessage } from '../game/types';

export class PhoneHUD {
  private readonly vhsClockEl: HTMLElement;
  private readonly subtitleEl: HTMLElement;
  private readonly promptEl: HTMLElement;
  private readonly toastEl: HTMLElement;
  private readonly phoneModalEl: HTMLElement;
  private readonly phoneClockEl: HTMLElement;
  private readonly phoneSignalEl: HTMLElement;
  private readonly phoneBatteryEl: HTMLElement;
  private readonly zaloStatusSubEl: HTMLElement;
  private readonly messagesListEl: HTMLElement;
  private readonly endingOverlayEl: HTMLElement;
  private readonly endingCodeEl: HTMLElement;
  private readonly endingTitleEl: HTMLElement;
  private readonly endingSubEl: HTMLElement;
  private readonly endingEpilogueEl: HTMLElement;
  private readonly endingStatsEl: HTMLElement;
  private readonly crosshairEl: HTMLElement;
  private readonly introHintEl: HTMLElement;

  private isOpen = false;
  private messages: PhoneMessage[] = [];
  private subtitleTimeout = 0;
  private toastTimeout = 0;
  private introHintTimeout = 0;
  private corruptedRules = false;
  private lastVhsClock = '';
  private lastPhoneClock = '';
  private lastClockGlitch = false;
  private lastSignal = -1;
  private lastBattery = -1;
  private lastPrompt = '';
  private lastPromptBait = false;
  private lastGhostTyping = false;
  public onMessagePushed: ((msg: PhoneMessage) => void) | null = null;

  constructor() {
    this.vhsClockEl = document.getElementById('vhs-clock')!;
    this.subtitleEl = document.getElementById('subtitle-bar')!;
    this.promptEl = document.getElementById('interact-prompt')!;
    this.toastEl = document.getElementById('sms-toast')!;
    this.phoneModalEl = document.getElementById('phone-overlay')!;
    this.phoneClockEl = document.getElementById('phone-clock')!;
    this.phoneSignalEl = document.getElementById('phone-signal')!;
    this.phoneBatteryEl = document.getElementById('phone-battery')!;
    this.zaloStatusSubEl = document.getElementById('zalo-status-sub')!;
    this.messagesListEl = document.getElementById('phone-messages-list')!;
    this.endingOverlayEl = document.getElementById('ending-overlay')!;
    this.endingCodeEl = document.getElementById('ending-code')!;
    this.endingTitleEl = document.getElementById('ending-title')!;
    this.endingSubEl = document.getElementById('ending-subtitle')!;
    this.endingEpilogueEl = document.getElementById('ending-epilogue')!;
    this.endingStatsEl = document.getElementById('ending-stats')!;
    this.crosshairEl = document.getElementById('crosshair')!;
    this.introHintEl = document.getElementById('intro-hint')!;

    this.messages = INITIAL_NGOAI_CHAT.map((m) => ({ ...m }));
    this.renderMessages();
  }

  public reset(): void {
    // Seed the unified Zalo chat with Ngoại's authentic unaccented pre-9PM conversation + hidden lore!
    this.messages = INITIAL_NGOAI_CHAT.map((m) => ({ ...m }));
    this.corruptedRules = false;
    this.isOpen = false;
    this.subtitleTimeout = 0;
    this.toastTimeout = 0;
    this.lastVhsClock = '';
    this.lastPhoneClock = '';
    this.lastClockGlitch = false;
    this.lastSignal = -1;
    this.lastBattery = -1;
    this.lastPrompt = '';
    this.lastPromptBait = false;
    this.lastGhostTyping = false;
    this.phoneModalEl.classList.remove('open');
    this.endingOverlayEl.classList.remove('visible', 'true-ending');
    this.toastEl.classList.remove('visible');
    this.vhsClockEl.classList.remove('glitched');
    this.phoneClockEl.classList.remove('glitched');
    this.phoneSignalEl.classList.remove('no-service');
    this.phoneBatteryEl.classList.remove('bat-warn', 'bat-crit');
    this.subtitleEl.textContent = '';
    this.subtitleEl.classList.remove('visible', 'eerie');
    this.promptEl.textContent = '';
    this.promptEl.classList.remove('visible', 'bait');
    this.introHintEl.classList.add('visible');
    this.introHintTimeout = 5.0;
    this.zaloStatusSubEl.textContent = 'Vừa truy cập';
    this.zaloStatusSubEl.classList.remove('typing');
    this.renderMessages();
  }

  public get phoneOpen(): boolean {
    return this.isOpen;
  }

  public togglePhone(force?: boolean): boolean {
    this.isOpen = force !== undefined ? force : !this.isOpen;
    this.phoneModalEl.classList.toggle('open', this.isOpen);
    if (this.isOpen) {
      this.messagesListEl.scrollTop = this.messagesListEl.scrollHeight;
    }
    return this.isOpen;
  }

  public setClock(vhsTime: string, phoneTime: string, glitch = false): void {
    if (vhsTime === this.lastVhsClock && phoneTime === this.lastPhoneClock && glitch === this.lastClockGlitch) {
      return;
    }
    this.lastVhsClock = vhsTime;
    this.lastPhoneClock = phoneTime;
    this.lastClockGlitch = glitch;
    this.vhsClockEl.textContent = vhsTime;
    this.phoneClockEl.textContent = phoneTime;
    this.vhsClockEl.classList.toggle('glitched', glitch);
    this.phoneClockEl.classList.toggle('glitched', glitch);
  }

  public setSignalAndBattery(signalBars: number, batteryPct: number): void {
    const roundedBat = Math.max(0, Math.round(batteryPct));
    if (signalBars === this.lastSignal && roundedBat === this.lastBattery) return;
    this.lastSignal = signalBars;
    this.lastBattery = roundedBat;
    const label =
      signalBars <= 0
        ? '✕ Không có dịch vụ'
        : `${'▮'.repeat(signalBars)}${'▯'.repeat(4 - signalBars)} 4G`;
    this.phoneSignalEl.textContent = label;
    this.phoneSignalEl.classList.toggle('no-service', signalBars <= 0);
    this.phoneBatteryEl.textContent = `${roundedBat}%`;
    this.phoneBatteryEl.classList.toggle('bat-warn', roundedBat <= 20 && roundedBat > 5);
    this.phoneBatteryEl.classList.toggle('bat-crit', roundedBat <= 5);
  }

  /**
   * Uncanny Hidden Detail:
   * Even when the phone has 0 signal bars, Zalo header subtly flips to "Đang soạn tin..." when dread rises!
   */
  public setZaloGhostTyping(active: boolean): void {
    if (this.lastGhostTyping === active) return;
    this.lastGhostTyping = active;
    this.zaloStatusSubEl.textContent = active ? 'Đang soạn tin...' : 'Vừa truy cập';
    this.zaloStatusSubEl.classList.toggle('typing', active);
  }

  public setRulesCorrupted(corrupted: boolean): void {
    if (this.corruptedRules === corrupted) return;
    this.corruptedRules = corrupted;
    this.renderMessages();
  }

  public pushMessage(msg: PhoneMessage, showToast = true): void {
    this.messages.push(msg);
    this.renderMessages();
    if (this.onMessagePushed) {
      this.onMessagePushed(msg);
    }
    if (showToast && !msg.isSystemNotice) {
      // Show timestamp ONLY on individual messages (signal status lives exclusively on the phone top bar)
      this.toastEl.innerHTML = `
        <div class="toast-head">
          <span class="toast-sender">Zalo · ${msg.sender}</span>
          <span class="toast-meta">${msg.timeLabel}</span>
        </div>
        <div class="toast-body">${msg.text}</div>
      `;
      this.toastEl.classList.add('visible');
      this.toastTimeout = 5.6;
    }
  }

  public showSubtitle(text: string, duration = 3.2, eerie = false): void {
    this.subtitleEl.textContent = text;
    this.subtitleEl.classList.toggle('eerie', eerie);
    this.subtitleEl.classList.toggle('visible', text.length > 0);
    this.subtitleTimeout = duration;
  }

  public setPrompt(label: string, isBait = false): void {
    if (label === this.lastPrompt && isBait === this.lastPromptBait) return;
    this.lastPrompt = label;
    this.lastPromptBait = isBait;
    if (!label) {
      this.promptEl.textContent = '';
      this.promptEl.classList.remove('visible', 'bait');
      return;
    }
    this.promptEl.textContent = label;
    this.promptEl.classList.add('visible');
    this.promptEl.classList.toggle('bait', isBait);
  }

  public setHudVisible(visible: boolean): void {
    this.crosshairEl.style.opacity = visible ? '0.45' : '0';
    if (!visible) {
      this.setPrompt('');
      this.togglePhone(false);
      this.introHintEl.classList.remove('visible');
      this.toastEl.classList.remove('visible');
      this.toastTimeout = 0;
      this.subtitleEl.textContent = '';
      this.subtitleEl.classList.remove('visible', 'eerie');
      this.subtitleTimeout = 0;
    }
  }

  public showEnding(ending: EndingInfo, stats: { yangFlames: number; elapsedSec: number }): void {
    this.setHudVisible(false);
    this.toastEl.classList.remove('visible');
    this.subtitleEl.classList.remove('visible');
    const finalClock = formatHorrorClock(stats.elapsedSec).short;
    this.endingCodeEl.textContent = ending.code;
    this.endingTitleEl.textContent = ending.title;
    this.endingSubEl.textContent = ending.subtitle;
    this.endingEpilogueEl.textContent = ending.epilogue.replace('{clock}', finalClock);
    const mins = Math.floor(stats.elapsedSec / 60);
    const secs = Math.floor(stats.elapsedSec % 60);
    this.endingStatsEl.textContent = `Dương khí còn: ${stats.yangFlames}/3  ·  Thời gian: ${mins}p ${secs}s  ·  Đồng hồ: ${finalClock}`;
    this.endingOverlayEl.classList.toggle('true-ending', ending.type === 'true_home');
    this.endingOverlayEl.classList.add('visible');
  }

  public update(dt: number): void {
    if (this.subtitleTimeout > 0) {
      this.subtitleTimeout -= dt;
      if (this.subtitleTimeout <= 0) {
        this.subtitleEl.classList.remove('visible');
      }
    }
    if (this.toastTimeout > 0) {
      this.toastTimeout -= dt;
      if (this.toastTimeout <= 0) {
        this.toastEl.classList.remove('visible');
      }
    }
    if (this.introHintTimeout > 0) {
      this.introHintTimeout -= dt;
      if (this.introHintTimeout <= 0) {
        this.introHintEl.classList.remove('visible');
      }
    }
  }

  private renderMessages(): void {
    this.messagesListEl.innerHTML = this.messages
      .map((m) => {
        if (m.isSystemNotice) {
          return `<div class="sms-system">${m.text} (${m.timeLabel})</div>`;
        }
        const useCorrupt = this.corruptedRules && m.corruptedText;
        const body = useCorrupt ? m.corruptedText! : m.text;
        return `
      <div class="sms-item ${useCorrupt ? 'sms-corrupted' : ''}">
        <div class="sms-top">
          <strong>${m.sender}</strong>
          <span>${m.timeLabel}</span>
        </div>
        <p>${body}</p>
      </div>
    `;
      })
      .join('');
    this.messagesListEl.scrollTop = this.messagesListEl.scrollHeight;
  }
}
