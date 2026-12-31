import { APP_CONFIG } from '../../config/app.config.js';
import type { ScanDiff, ScanResult } from '../models/connection.model.js';
import type { ScanOptions, ScanService } from './scan.service.js';
import { validateMonitorInterval } from '../../utils/validators.js';

export interface MonitorUpdateEvent {
  scan: ScanResult;
  diff: ScanDiff;
  isInitial: boolean;
}

export interface MonitorCallbacks {
  onUpdate: (event: MonitorUpdateEvent) => void;
  onError?: ((error: unknown) => void) | undefined;
}

export class MonitorService {
  private timer: NodeJS.Timeout | null = null;
  private isRunning = false;
  private isPaused = false;
  private isScanning = false;
  private intervalMs: number;
  private previousScan: ScanResult | null = null;
  private scanOptions: ScanOptions | undefined;
  private callbacks: MonitorCallbacks | null = null;

  constructor(
    private readonly scanService: ScanService,
    intervalMs: number = APP_CONFIG.monitoring.defaultIntervalMs,
  ) {
    this.intervalMs = validateMonitorInterval(intervalMs);
  }

  public getIntervalMs(): number {
    return this.intervalMs;
  }

  public setIntervalMs(intervalMs: number): void {
    this.intervalMs = validateMonitorInterval(intervalMs);
    if (this.isRunning && !this.isPaused) {
      this.restartTimer();
    }
  }

  public getStatus(): {
    isRunning: boolean;
    isPaused: boolean;
    isScanning: boolean;
    intervalMs: number;
  } {
    return {
      isRunning: this.isRunning,
      isPaused: this.isPaused,
      isScanning: this.isScanning,
      intervalMs: this.intervalMs,
    };
  }

  public start(callbacks: MonitorCallbacks, options?: ScanOptions): void {
    if (this.isRunning) {
      this.callbacks = callbacks;
      this.scanOptions = options;
      this.isPaused = false;
      this.restartTimer();
      return;
    }

    this.callbacks = callbacks;
    this.scanOptions = options;
    this.isRunning = true;
    this.isPaused = false;

    void this.runTick();
  }

  public pause(): void {
    this.isPaused = true;
    this.clearTimer();
  }

  public resume(): void {
    if (!this.isRunning) {
      return;
    }
    if (!this.isPaused) {
      return;
    }
    this.isPaused = false;
    void this.runTick();
  }

  public togglePause(): boolean {
    if (this.isPaused) {
      this.resume();
    } else {
      this.pause();
    }
    return this.isPaused;
  }

  public stop(): void {
    this.isRunning = false;
    this.isPaused = false;
    this.clearTimer();
    this.callbacks = null;
  }

  public async triggerRefresh(options?: ScanOptions): Promise<ScanResult | null> {
    if (options !== undefined) {
      this.scanOptions = options;
    }
    return this.runTick();
  }

  private async runTick(): Promise<ScanResult | null> {
    if (this.isScanning) {
      return null;
    }

    this.isScanning = true;
    try {
      const scan = await this.scanService.scan(this.scanOptions);
      const isInitial = this.previousScan === null;
      const diff = this.scanService.computeDiff(this.previousScan?.entries ?? [], scan.entries);
      this.previousScan = scan;

      this.callbacks?.onUpdate({ scan, diff, isInitial });
      return scan;
    } catch (error) {
      this.callbacks?.onError?.(error);
      return null;
    } finally {
      this.isScanning = false;
      if (this.isRunning && !this.isPaused) {
        this.scheduleNext();
      }
    }
  }

  private scheduleNext(): void {
    this.clearTimer();
    this.timer = setTimeout(() => {
      if (!this.isRunning || this.isPaused) {
        return;
      }
      void this.runTick();
    }, this.intervalMs);
    this.timer.unref?.();
  }

  private restartTimer(): void {
    this.clearTimer();
    this.scheduleNext();
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
