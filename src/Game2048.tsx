import { useState, useEffect, useCallback, useRef, memo } from "react";

const SIZE = 4;
const BEST_KEY = "best2048";

function loadBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    localStorage.setItem(BEST_KEY, String(value));
  } catch {
    /* localStorage unavailable (private mode, etc.) — ignore */
  }
}

const COLORS = {
  0: { bg: "#cdc1b4", color: "#776e65" },
  2: { bg: "#eee4da", color: "#776e65" },
  4: { bg: "#ede0c8", color: "#776e65" },
  8: { bg: "#f2b179", color: "#f9f6f2" },
  16: { bg: "#f59563", color: "#f9f6f2" },
  32: { bg: "#f67c5f", color: "#f9f6f2" },
  64: { bg: "#f65e3b", color: "#f9f6f2" },
  128: { bg: "#edcf72", color: "#f9f6f2" },
  256: { bg: "#edcc61", color: "#f9f6f2" },
  512: { bg: "#edc850", color: "#f9f6f2" },
  1024: { bg: "#edc53f", color: "#f9f6f2" },
  2048: { bg: "#edc22e", color: "#f9f6f2" },
  4096: { bg: "#3c3a32", color: "#f9f6f2" },
};

function emptyBoard() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
}

function addRandomTile(board) {
  const empty = [];
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++)
      if (board[r][c] === 0) empty.push([r, c]);
  if (empty.length === 0) return board;
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  const nb = board.map((row) => [...row]);
  nb[r][c] = Math.random() < 0.9 ? 2 : 4;
  return nb;
}

function initBoard() {
  let b = emptyBoard();
  b = addRandomTile(b);
  b = addRandomTile(b);
  return b;
}

function slideRow(row) {
  let arr = row.filter((v) => v !== 0);
  let gained = 0;
  for (let i = 0; i < arr.length - 1; i++) {
    if (arr[i] === arr[i + 1]) {
      arr[i] *= 2;
      gained += arr[i];
      arr[i + 1] = 0;
      i++;
    }
  }
  arr = arr.filter((v) => v !== 0);
  while (arr.length < SIZE) arr.push(0);
  return { row: arr, gained };
}

function boardsEqual(a, b) {
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++) if (a[r][c] !== b[r][c]) return false;
  return true;
}

function rotate(board) {
  // rotate clockwise
  const nb = emptyBoard();
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++) nb[c][SIZE - 1 - r] = board[r][c];
  return nb;
}

function move(board, dir) {
  // dir: 0=left,1=up,2=right,3=down
  let b = board.map((row) => [...row]);
  for (let i = 0; i < dir; i++) b = rotate(b);
  let totalGained = 0;
  const newB = b.map((row) => {
    const { row: nr, gained } = slideRow(row);
    totalGained += gained;
    return nr;
  });
  let result = newB;
  for (let i = 0; i < (4 - dir) % 4; i++) result = rotate(result);
  const moved = !boardsEqual(result, board);
  return { board: result, gained: totalGained, moved };
}

function hasMoves(board) {
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++) {
      if (board[r][c] === 0) return true;
      if (c < SIZE - 1 && board[r][c] === board[r][c + 1]) return true;
      if (r < SIZE - 1 && board[r][c] === board[r + 1][c]) return true;
    }
  return false;
}

function won(board) {
  return board.some((row) => row.some((v) => v >= 2048));
}

export default function Game2048() {
  const [board, setBoard] = useState(initBoard);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(loadBest);
  const [gameOver, setGameOver] = useState(false);
  const [winShown, setWinShown] = useState(false);
  const touchStart = useRef(null);

  const doMove = useCallback(
    (dir) => {
      if (gameOver) return;
      setBoard((prev) => {
        const { board: nb, gained, moved } = move(prev, dir);
        if (!moved) return prev;
        setScore((s) => {
          const ns = s + gained;
          setBest((b) => Math.max(b, ns));
          return ns;
        });
        const withTile = addRandomTile(nb);
        if (!hasMoves(withTile)) setGameOver(true);
        if (won(withTile) && !winShown) setWinShown(true);
        return withTile;
      });
    },
    [gameOver, winShown]
  );

  useEffect(() => {
    saveBest(best);
  }, [best]);

  useEffect(() => {
    const handler = (e) => {
      const map = {
        ArrowLeft: 0,
        ArrowUp: 1,
        ArrowRight: 2,
        ArrowDown: 3,
      };
      if (map[e.key] !== undefined) {
        e.preventDefault();
        doMove(map[e.key]);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [doMove]);

  const onTouchStart = (e) => {
    const t = e.touches[0];
    touchStart.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e) => {
    if (!touchStart.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStart.current.x;
    const dy = t.clientY - touchStart.current.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (Math.max(absX, absY) < 24) return;
    if (absX > absY) doMove(dx > 0 ? 2 : 0);
    else doMove(dy > 0 ? 3 : 1);
    touchStart.current = null;
  };

  const restart = () => {
    setBoard(initBoard());
    setScore(0);
    setGameOver(false);
    setWinShown(false);
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#faf8ef",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "'Helvetica Neue', Arial, sans-serif",
        padding: 16,
        userSelect: "none",
        WebkitUserSelect: "none",
      }}
    >
      <div style={{ width: "100%", maxWidth: 420 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 16,
          }}
        >
          <h1 style={{ fontSize: 48, fontWeight: 800, color: "#776e65", margin: 0 }}>
            2048
          </h1>
          <div style={{ display: "flex", gap: 8 }}>
            <ScoreBox label="점수" value={score} />
            <ScoreBox label="최고" value={best} />
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 16,
          }}
        >
          <p style={{ color: "#776e65", margin: 0, fontSize: 14, lineHeight: 1.4 }}>
            같은 숫자를 합쳐 <b>2048</b>을 만드세요!
            <br />
            방향키 또는 스와이프로 이동
          </p>
          <button
            onClick={restart}
            style={{
              background: "#8f7a66",
              color: "#f9f6f2",
              border: "none",
              borderRadius: 6,
              padding: "10px 18px",
              fontWeight: 700,
              fontSize: 15,
              cursor: "pointer",
            }}
          >
            새 게임
          </button>
        </div>

        <div
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          style={{
            position: "relative",
            background: "#bbada0",
            borderRadius: 8,
            padding: 10,
            touchAction: "none",
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: `repeat(${SIZE}, 1fr)`,
              gap: 10,
            }}
          >
            {board.flat().map((val, i) => (
              <Tile key={i} val={val} />
            ))}
          </div>

          {(gameOver || winShown) && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: gameOver
                  ? "rgba(238,228,218,0.73)"
                  : "rgba(237,194,46,0.5)",
                borderRadius: 8,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 16,
              }}
            >
              <div
                style={{
                  fontSize: 40,
                  fontWeight: 800,
                  color: gameOver ? "#776e65" : "#f9f6f2",
                }}
              >
                {gameOver ? "게임 오버!" : "🎉 2048 달성!"}
              </div>
              <button
                onClick={() => (gameOver ? restart() : setWinShown(false))}
                style={{
                  background: "#8f7a66",
                  color: "#f9f6f2",
                  border: "none",
                  borderRadius: 6,
                  padding: "12px 24px",
                  fontWeight: 700,
                  fontSize: 16,
                  cursor: "pointer",
                }}
              >
                {gameOver ? "다시 시작" : "계속하기"}
              </button>
            </div>
          )}
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: 8,
            maxWidth: 240,
            margin: "20px auto 0",
          }}
        >
          <div />
          <ArrowBtn onClick={() => doMove(1)}>↑</ArrowBtn>
          <div />
          <ArrowBtn onClick={() => doMove(0)}>←</ArrowBtn>
          <ArrowBtn onClick={() => doMove(3)}>↓</ArrowBtn>
          <ArrowBtn onClick={() => doMove(2)}>→</ArrowBtn>
        </div>
      </div>
    </div>
  );
}

const Tile = memo(function Tile({ val }: { val: number }) {
  const c = COLORS[val as keyof typeof COLORS] || COLORS[4096];
  const fontSize = val >= 1024 ? 26 : val >= 128 ? 32 : 38;
  return (
    <div
      style={{
        aspectRatio: "1",
        background: c.bg,
        color: c.color,
        borderRadius: 6,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize,
        fontWeight: 800,
        transition: "background 0.1s",
      }}
    >
      {val !== 0 ? val : ""}
    </div>
  );
});

function ScoreBox({ label, value }) {
  return (
    <div
      style={{
        background: "#bbada0",
        borderRadius: 6,
        padding: "6px 16px",
        textAlign: "center",
        minWidth: 64,
      }}
    >
      <div style={{ color: "#eee4da", fontSize: 11, fontWeight: 700 }}>{label}</div>
      <div style={{ color: "#fff", fontSize: 22, fontWeight: 800 }}>{value}</div>
    </div>
  );
}

function ArrowBtn({ children, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        background: "#8f7a66",
        color: "#f9f6f2",
        border: "none",
        borderRadius: 8,
        padding: "14px 0",
        fontSize: 24,
        fontWeight: 800,
        cursor: "pointer",
      }}
    >
      {children}
    </button>
  );
}
