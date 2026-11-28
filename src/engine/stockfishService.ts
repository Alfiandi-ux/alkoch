export interface EngineLine {
  multipv: number;
  pv: string[];
  cp: number | null; // centipawns from White's perspective
  mate: number | null; // mate in N from White's perspective
  depth: number;
}

export interface EngineAnalysis {
  fen: string;
  bestMove: string; // UCI e.g. "e2e4"
  cp: number | null; // centipawns from White's perspective
  mate: number | null; // mate in N from White's perspective (+ = White mates, - = Black mates)
  pv: string[]; // UCI moves from this position
  depth: number;
  lines: EngineLine[];
}

export interface AnalyzeOptions {
  depth?: number;
  multiPv?: number;
  elo?: number | null; // null/undefined = full strength
  signal?: AbortSignal;
}

class StockfishService {
  private worker: Worker | null = null;
  private readyPromise: Promise<void> | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private activeStopFn: (() => void) | null = null;
  private currentMultiPv = 1;
  private currentElo: number | null = null;

  private ensureWorker(): Promise<void> {
    if (this.readyPromise) return this.readyPromise;

    this.readyPromise = new Promise((resolve, reject) => {
      try {
        const worker = new Worker('/stockfish/stockfish-19-lite-single.js');
        this.worker = worker;

        const onInitMessage = (e: MessageEvent<string>) => {
          const line = String(e.data);
          if (line === 'uciok') {
            worker.postMessage('setoption name Threads value 1');
            worker.postMessage('setoption name Hash value 16');
            worker.postMessage('isready');
          } else if (line === 'readyok') {
            worker.removeEventListener('message', onInitMessage);
            resolve();
          }
        };

        worker.addEventListener('message', onInitMessage);
        worker.addEventListener('error', (err) => {
          reject(new Error(`Stockfish worker error: ${err.message}`));
        });

        worker.postMessage('uci');
      } catch (err) {
        reject(err);
      }
    });

    return this.readyPromise;
  }

  /**
   * Interrupt any currently running search so queued newer positions start immediately.
   */
  public stopCurrentSearch(): void {
    this.activeStopFn?.();
  }

  public async analyzePosition(
    fen: string,
    depthOrOptions: number | AnalyzeOptions = 13
  ): Promise<EngineAnalysis> {
    const opts: AnalyzeOptions =
      typeof depthOrOptions === 'number'
        ? { depth: depthOrOptions }
        : depthOrOptions;

    const task = this.queue.then(() => this.runAnalyze(fen, opts));
    this.queue = task.catch(() => undefined);
    return task;
  }

  private async runAnalyze(
    fen: string,
    opts: AnalyzeOptions
  ): Promise<EngineAnalysis> {
    const depth = opts.depth ?? 13;
    const multiPv = Math.max(1, Math.min(5, opts.multiPv ?? 1));
    const elo = opts.elo ?? null;

    if (opts.signal?.aborted) {
      throw new Error('Analisis dibatalkan.');
    }

    await this.ensureWorker();
    const worker = this.worker!;
    const sideToMove = fen.split(' ')[1] === 'b' ? 'b' : 'w';

    if (this.currentMultiPv !== multiPv) {
      worker.postMessage(`setoption name MultiPV value ${multiPv}`);
      this.currentMultiPv = multiPv;
    }

    if (this.currentElo !== elo) {
      if (elo !== null && elo > 0) {
        const clampedElo = Math.max(1320, Math.min(3190, elo));
        const skillLevel = Math.max(
          0,
          Math.min(20, Math.round(((elo - 600) / 1800) * 20))
        );
        worker.postMessage('setoption name UCI_LimitStrength value true');
        worker.postMessage(`setoption name UCI_Elo value ${clampedElo}`);
        worker.postMessage(`setoption name Skill Level value ${skillLevel}`);
      } else {
        worker.postMessage('setoption name UCI_LimitStrength value false');
        worker.postMessage('setoption name Skill Level value 20');
      }
      this.currentElo = elo;
    }

    return new Promise((resolve, reject) => {
      const lineMap = new Map<number, EngineLine>();
      let bestCp: number | null = 0;
      let bestMate: number | null = null;
      let bestPv: string[] = [];
      let reachedDepth = 0;
      let stopped = false;

      const cleanup = () => {
        worker.removeEventListener('message', onMessage);
        opts.signal?.removeEventListener('abort', onAbort);
        if (this.activeStopFn === stopSearch) {
          this.activeStopFn = null;
        }
      };

      const stopSearch = () => {
        if (stopped) return;
        stopped = true;
        worker.postMessage('stop');
      };

      const onAbort = () => {
        stopSearch();
        cleanup();
        reject(new Error('Analisis dibatalkan.'));
      };

      this.activeStopFn = stopSearch;
      opts.signal?.addEventListener('abort', onAbort, { once: true });

      const onMessage = (e: MessageEvent<string>) => {
        const line = String(e.data);

        if (line.startsWith('info ') && line.includes(' pv ')) {
          const depthMatch = line.match(/\bdepth (\d+)/);
          const multipvMatch = line.match(/\bmultipv (\d+)/);
          const pvIdx = multipvMatch ? Number(multipvMatch[1]) : 1;
          const lineDepth = depthMatch ? Number(depthMatch[1]) : reachedDepth;

          const cpMatch = line.match(/\bscore cp (-?\d+)/);
          const mateMatch = line.match(/\bscore mate (-?\d+)/);
          const pvMatch = line.match(/\bpv (.+)$/);

          let lineCp: number | null = null;
          let lineMate: number | null = null;
          if (cpMatch) {
            const rawCp = Number(cpMatch[1]);
            lineCp = sideToMove === 'w' ? rawCp : -rawCp;
          } else if (mateMatch) {
            const rawMate = Number(mateMatch[1]);
            lineMate = sideToMove === 'w' ? rawMate : -rawMate;
          }

          const linePv = pvMatch ? pvMatch[1].trim().split(/\s+/) : [];

          lineMap.set(pvIdx, {
            multipv: pvIdx,
            pv: linePv,
            cp: lineCp,
            mate: lineMate,
            depth: lineDepth,
          });

          if (pvIdx === 1) {
            reachedDepth = lineDepth;
            bestCp = lineCp;
            bestMate = lineMate;
            if (linePv.length > 0) bestPv = linePv;
          }
        } else if (line.startsWith('bestmove ')) {
          cleanup();
          const parts = line.split(/\s+/);
          const bestMove = parts[1] && parts[1] !== '(none)' ? parts[1] : '';
          const lines = Array.from(lineMap.values()).sort(
            (a, b) => a.multipv - b.multipv
          );

          resolve({
            fen,
            bestMove,
            cp: bestCp,
            mate: bestMate,
            pv: bestPv.length > 0 ? bestPv : bestMove ? [bestMove] : [],
            depth: reachedDepth,
            lines,
          });
        }
      };

      worker.addEventListener('message', onMessage);
      worker.postMessage(`position fen ${fen}`);
      worker.postMessage(`go depth ${depth}`);
    });
  }

  public terminate(): void {
    this.stopCurrentSearch();
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
      this.readyPromise = null;
      this.currentMultiPv = 1;
      this.currentElo = null;
    }
  }
}

export const stockfishService = new StockfishService();

/**
 * Convert White-perspective cp/mate into a numeric score (in centipawns)
 * from the perspective of `color` ('w' or 'b').
 */
export function evalForColor(
  cp: number | null,
  mate: number | null,
  color: 'w' | 'b'
): number {
  const sign = color === 'w' ? 1 : -1;
  if (mate !== null) {
    // Huge score for mate, preserving closer mate preference
    const mateSign = mate > 0 ? 1 : -1;
    return sign * mateSign * (10000 - Math.min(Math.abs(mate), 50) * 50);
  }
  return sign * (cp ?? 0);
}

export function formatEval(cp: number | null, mate: number | null): string {
  if (mate !== null) {
    return mate > 0 ? `#${mate}` : `-#${Math.abs(mate)}`;
  }
  const pawns = (cp ?? 0) / 100;
  const rounded = pawns.toFixed(1);
  return pawns > 0 ? `+${rounded}` : rounded;
}
