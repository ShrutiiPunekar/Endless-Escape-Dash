import { useEffect, useRef, useCallback, useState } from "react";
import { GameEngine, GameState, DEFAULT_CONFIG } from "./GameEngine";

interface UseGameReturn {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  state: GameState;
  score: number;
  highScore: number;
  startGame: () => void;
  restartGame: () => void;
  pauseGame: () => void;
  resumeGame: () => void;
  jump: (isDouble?: boolean) => void;
  goToMenu: () => void;
}

export function useGame(): UseGameReturn {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [state, setState] = useState<GameState>("splash");
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() =>
    parseInt(localStorage.getItem("dashup3d_highscore") || "0", 10)
  );
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let engine: GameEngine | null = null;

    const initEngine = () => {
      if (engineRef.current) return;

      try {
        engine = new GameEngine(canvas, DEFAULT_CONFIG);
        engineRef.current = engine;

        engine.onStateChangeCallback((s) => {
          setState(s);
          if (s === "gameover") {
            setHighScore(engine!.getHighScore());
          }
        });
        engine.onScoreChangeCallback((sc) => setScore(sc));
        engine.startLoop();
      } catch (err) {
        console.error("Failed to initialize game engine:", err);
      }
    };

    const handleResize = () => {
      if (engineRef.current) {
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (w > 0 && h > 0) {
          engineRef.current.resize(w, h);
        }
      } else {
        initEngine();
      }
    };

    const ro = new ResizeObserver(() => {
      handleResize();
    });
    ro.observe(canvas);

    if (canvas.clientWidth > 0 && canvas.clientHeight > 0) {
      initEngine();
    }

    window.addEventListener("resize", handleResize);

    return () => {
      ro.disconnect();
      window.removeEventListener("resize", handleResize);
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const jump = useCallback((isDouble = false) => {
    engineRef.current?.jump(isDouble);
  }, []);

  const startGame = useCallback(() => {
    engineRef.current?.startGame();
  }, []);

  const restartGame = useCallback(() => {
    engineRef.current?.restartGame();
  }, []);

  const pauseGame = useCallback(() => {
    engineRef.current?.pauseGame();
  }, []);

  const resumeGame = useCallback(() => {
    engineRef.current?.resumeGame();
  }, []);

  const goToMenu = useCallback(() => {
    engineRef.current?.setState("menu");
  }, []);

  return {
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
  };
}
