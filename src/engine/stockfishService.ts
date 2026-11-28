export interface EngineLine {
  pv: string[];
  cp: number | null; // centipawns from side-to-move perspective
  mate: number | null; // mate in N from side-to-move perspective
  depth: number;
}

export interface EngineAnalysis {
  fen: string;
  bestMove: string; // UCI e.g. "e2e4"
  cp: number | null; // centipawns from White's perspective
  mate: number | null; // mate in N from White's perspective (+ = White mates, - = Black mates)
  pv: string[]; // UCI moves from this position
  depth: number;
}

class StockfishService {
  private worker: Worker | null = null;
  private readyPromise: Promise<void> | null = null;
  private queue: Promise<unknown> = Promise.resolve();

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

  public async analyzePosition(fen: string, depth = 13): Promise<EngineAnalysis> {
    const task = this.queue.then(() => this.runAnalyze(fen, depth));
    this.queue = task.catch(() => undefined);
    return task;
  }

  private async runAnalyze(fen: string, depth: number): Promise<EngineAnalysis> {
    await this.ensureWorker();
    const worker = this.worker!;
    const sideToMove = fen.split(' ')[1] === 'b' ? 'b' : 'w';

    return new Promise((resolve) => {
      let bestCp: number | null = 0;
      let bestMate: number | null = null;
      let bestPv: string[] = [];
      let reachedDepth = 0;

      const onMessage = (e: MessageEvent<string>) => {
        const line = String(e.data);

        if (line.startsWith('info ') && line.includes(' pv ')) {
          const depthMatch = line.match(/\bdepth (\d+)/);
          const multipvMatch = line.match(/\bmultipv (\d+)/);
          if (multipvMatch && multipvMatch[1] !== '1') return;

          if (depthMatch) {
            reachedDepth = Number(depthMatch[1]);
          }

          const cpMatch = line.match(/\bscore cp (-?\d+)/);
          const mateMatch = line.match(/\bscore mate (-?\d+)/);
          const pvMatch = line.match(/\bpv (.+)$/);

          if (cpMatch) {
            const rawCp = Number(cpMatch[1]);
            bestCp = sideToMove === 'w' ? rawCp : -rawCp;
            bestMate = null;
          } else if (mateMatch) {
            const rawMate = Number(mateMatch[1]);
            bestMate = sideToMove === 'w' ? rawMate : -rawMate;
            bestCp = null;
          }

          if (pvMatch) {
            bestPv = pvMatch[1].trim().split(/\s+/);
          }
        } else if (line.startsWith('bestmove ')) {
          worker.removeEventListener('message', onMessage);
          const parts = line.split(/\s+/);
          const bestMove = parts[1] && parts[1] !== '(none)' ? parts[1] : '';
          resolve({
            fen,
            bestMove,
            cp: bestCp,
            mate: bestMate,
            pv: bestPv.length > 0 ? bestPv : bestMove ? [bestMove] : [],
            depth: reachedDepth,
          });
        }
      };

      worker.addEventListener('message', onMessage);
      worker.postMessage(`position fen ${fen}`);
      worker.postMessage(`go depth ${depth}`);
    });
  }

  public terminate(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
      this.readyPromise = null;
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
