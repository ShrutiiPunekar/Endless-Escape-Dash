import { useEffect, useRef, useCallback, useState } from "react";
import { useGame } from "../game/useGame";
import { GameState } from "../game/GameEngine";

export default function GameUI() {
  const {
    canvasRef,
    state,
    score,
    highScore,
    startGame,
    restartGame,
    pauseGame,
    resumeGame,
    jump,
    goToMenu,
  } = useGame();

  const lastTapRef = useRef(0);
  const [soundOn, setSoundOn] = useState(true);
  const [showNewHighScore, setShowNewHighScore] = useState(false);

  const prevScoreRef = useRef(0);
  useEffect(() => {
    if (state === "gameover" && score > prevScoreRef.current) {
      const stored = parseInt(localStorage.getItem("dashup3d_highscore") || "0", 10);
      if (score >= stored) setShowNewHighScore(true);
    }
    if (state === "playing") {
      setShowNewHighScore(false);
      prevScoreRef.current = 0;
    }
  }, [state, score]);

  const handleTap = useCallback(() => {
    const now = Date.now();
    const diff = now - lastTapRef.current;
    lastTapRef.current = now;
    jump(diff < 300);
  }, [jump]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "ArrowUp") {
        e.preventDefault();
        if (state === "playing") {
          const now = Date.now();
          const diff = now - lastTapRef.current;
          lastTapRef.current = now;
          jump(diff < 300);
        }
      }
      if (e.code === "KeyP" || e.code === "Escape") {
        if (state === "playing") pauseGame();
        else if (state === "paused") resumeGame();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state, jump, pauseGame, resumeGame]);

  const handleCanvasTap = useCallback(
    (e: React.TouchEvent | React.MouseEvent) => {
      e.preventDefault();
      if (state === "playing") handleTap();
    },
    [state, handleTap]
  );

  return (
    <div className="game-root">
      <canvas
        ref={canvasRef}
        className="game-canvas"
        onTouchStart={handleCanvasTap}
        onClick={handleCanvasTap}
      />

      {state === "splash" && <SplashScreen onContinue={() => goToMenu()} />}
      {state === "menu" && (
        <MenuScreen
          highScore={highScore}
          soundOn={soundOn}
          onSoundToggle={() => setSoundOn((v) => !v)}
          onStart={startGame}
        />
      )}
      {state === "playing" && (
        <HUD score={score} highScore={highScore} onPause={pauseGame} />
      )}
      {state === "paused" && (
        <PauseScreen onResume={resumeGame} onMenu={goToMenu} />
      )}
      {state === "gameover" && (
        <GameOverScreen
          score={score}
          highScore={highScore}
          isNewHigh={showNewHighScore}
          onRestart={restartGame}
          onMenu={goToMenu}
        />
      )}
    </div>
  );
}

function SplashScreen({ onContinue }: { onContinue: () => void }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 100);
    return () => clearTimeout(t);
  }, []);

  return (
    <div
      className={`overlay splash ${visible ? "visible" : ""}`}
      onClick={onContinue}
      onTouchEnd={(e) => { e.preventDefault(); onContinue(); }}
    >
      <div className="splash-content">
        <div className="game-logo">
          <span className="logo-dash">DASH</span>
          <span className="logo-up">UP</span>
          <span className="logo-suffix"> 3D</span>
        </div>
        <p className="logo-subtitle">ENDLESS ESCAPE</p>
        <p className="tap-to-continue blink">TAP TO CONTINUE</p>
      </div>
    </div>
  );
}

function MenuScreen({
  highScore,
  soundOn,
  onSoundToggle,
  onStart,
}: {
  highScore: number;
  soundOn: boolean;
  onSoundToggle: () => void;
  onStart: () => void;
}) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 60);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className={`overlay menu ${visible ? "visible" : ""}`}>
      <div className="menu-content">
        <div className="game-logo small">
          <span className="logo-dash">DASH</span>
          <span className="logo-up">UP</span>
          <span className="logo-suffix"> 3D</span>
        </div>
        <p className="logo-subtitle">ENDLESS ESCAPE</p>

        <div className="high-score-badge">
          <span className="hs-label">BEST</span>
          <span className="hs-value">{highScore}</span>
        </div>

        <div className="menu-controls-hint">
          <span>SPACE / TAP → Jump</span>
          <span>Double tap → Super Jump</span>
        </div>

        <button className="btn-primary" onClick={onStart}>
          START GAME
        </button>

        <button className={`btn-sound ${soundOn ? "on" : "off"}`} onClick={onSoundToggle}>
          {soundOn ? "🔊 SOUND ON" : "🔇 SOUND OFF"}
        </button>
      </div>
    </div>
  );
}

function HUD({
  score,
  highScore,
  onPause,
}: {
  score: number;
  highScore: number;
  onPause: () => void;
}) {
  return (
    <div className="hud">
      <div className="hud-score">
        <span className="score-value">{score}</span>
        <span className="score-label">SCORE</span>
      </div>
      <div className="hud-best">
        <span className="best-label">BEST</span>
        <span className="best-value">{highScore}</span>
      </div>
      <button className="btn-pause" onClick={onPause} aria-label="Pause">
        ⏸
      </button>
    </div>
  );
}

function PauseScreen({ onResume, onMenu }: { onResume: () => void; onMenu: () => void }) {
  return (
    <div className="overlay pause visible">
      <div className="pause-content">
        <h2 className="pause-title">PAUSED</h2>
        <button className="btn-primary" onClick={onResume}>RESUME</button>
        <button className="btn-secondary" onClick={onMenu}>MENU</button>
      </div>
    </div>
  );
}

function GameOverScreen({
  score,
  highScore,
  isNewHigh,
  onRestart,
  onMenu,
}: {
  score: number;
  highScore: number;
  isNewHigh: boolean;
  onRestart: () => void;
  onMenu: () => void;
}) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 80);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className={`overlay gameover ${visible ? "visible" : ""}`}>
      <div className="gameover-content">
        <h1 className="gameover-title">GAME OVER</h1>
        {isNewHigh && <p className="new-high-badge">NEW HIGH SCORE!</p>}

        <div className="score-panel">
          <div className="score-row">
            <span>SCORE</span>
            <span className="go-score">{score}</span>
          </div>
          <div className="score-row">
            <span>BEST</span>
            <span className="go-best">{highScore}</span>
          </div>
        </div>

        <button className="btn-primary" onClick={onRestart}>PLAY AGAIN</button>
        <button className="btn-secondary" onClick={onMenu}>MENU</button>
      </div>
    </div>
  );
}
