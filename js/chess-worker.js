/**
 * RubiQ Satranç - Arka Plan Arama İşçisi (Web Worker)
 * UI'nin hiç donmaması için GitHub Pages (http/https) üzerinde arka planda çalışır.
 */
importScripts('./chess-engine.js', './chess-ai.js');

self.onmessage = function (e) {
  const { id, fen, level, uciHistory, overrideTimeMs } = e.data;
  try {
    const pos = new self.RubiQChess.ChessPosition(fen);
    const res = self.RubiQChessAI.findBestMove(pos, level, uciHistory || [], overrideTimeMs);
    self.postMessage({
      id,
      ok: true,
      move: res.move,
      uci: res.move ? self.RubiQChess.moveToUCI(res.move) : '',
      score: res.score,
      depth: res.depth,
      nodes: res.nodes,
      fromBook: res.fromBook
    });
  } catch (err) {
    self.postMessage({ id, ok: false, error: err && err.message ? err.message : 'Arama hatası' });
  }
};
