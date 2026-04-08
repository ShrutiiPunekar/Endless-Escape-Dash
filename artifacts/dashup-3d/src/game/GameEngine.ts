import * as THREE from "three";

export type GameState = "splash" | "menu" | "playing" | "paused" | "gameover";

export interface GameConfig {
  initialSpeed: number;
  speedIncrement: number;
  obstacleInterval: number;
  gravity: number;
  jumpForce: number;
  highJumpForce: number;
  groundY: number;
  playerSize: number;
}

export interface ObstacleData {
  mesh: THREE.Mesh;
  width: number;
  height: number;
  depth: number;
}

export const DEFAULT_CONFIG: GameConfig = {
  initialSpeed: 12,
  speedIncrement: 0.0015,
  obstacleInterval: 2.2,
  gravity: -28,
  jumpForce: 13,
  highJumpForce: 19,
  groundY: 0,
  playerSize: 0.8,
};

export class GameEngine {
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private config: GameConfig;
  private canvas: HTMLCanvasElement;

  private player!: THREE.Mesh;
  private playerVelocityY = 0;
  private isOnGround = true;
  private jumpCount = 0;

  private obstacles: ObstacleData[] = [];
  private groundTiles: THREE.Mesh[] = [];
  private sideTiles: THREE.Mesh[] = [];
  private stars: THREE.Points | null = null;

  private score = 0;
  private highScore = 0;
  private speed: number;
  private state: GameState = "splash";
  private lastObstacleTime = 0;
  private obstacleInterval: number;

  private animationId: number | null = null;
  private lastTime = 0;
  private totalTime = 0;

  private onStateChange?: (state: GameState) => void;
  private onScoreChange?: (score: number) => void;

  private GROUND_TILE_LENGTH = 30;
  private NUM_GROUND_TILES = 6;
  private SPAWN_Z = -60;
  private DESPAWN_Z = 12;

  private playerTrail: THREE.Mesh[] = [];
  private trailTimer = 0;

  private playerGlowLight: THREE.PointLight | null = null;

  constructor(canvas: HTMLCanvasElement, config: GameConfig = DEFAULT_CONFIG) {
    this.canvas = canvas;
    this.config = config;
    this.speed = config.initialSpeed;
    this.obstacleInterval = config.obstacleInterval;
    this.highScore = parseInt(localStorage.getItem("dashup3d_highscore") || "0", 10);
    this.init();
  }

  private init() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0a1a);
    this.scene.fog = new THREE.Fog(0x0a0a1a, 30, 80);

    const initW = Math.max(this.canvas.clientWidth, 1);
    const initH = Math.max(this.canvas.clientHeight, 1);
    this.camera = new THREE.PerspectiveCamera(
      65,
      initW / initH,
      0.1,
      150
    );
    this.camera.position.set(0, 4.5, 9);
    this.camera.lookAt(0, 1.5, -10);

    const w = Math.max(this.canvas.clientWidth, 1);
    const h = Math.max(this.canvas.clientHeight, 1);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: "high-performance",
      failIfMajorPerformanceCaveat: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.setupLighting();
    this.setupGround();
    this.setupPlayer();
    this.setupStars();
    this.setupSideWalls();
  }

  private setupLighting() {
    const ambient = new THREE.AmbientLight(0x223366, 0.8);
    this.scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
    dirLight.position.set(5, 12, 5);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 80;
    dirLight.shadow.camera.left = -20;
    dirLight.shadow.camera.right = 20;
    dirLight.shadow.camera.top = 20;
    dirLight.shadow.camera.bottom = -20;
    this.scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0x4488ff, 0.5);
    rimLight.position.set(-5, 3, -5);
    this.scene.add(rimLight);

    const glow = new THREE.PointLight(0x00ffcc, 1.5, 8);
    glow.position.set(0, 2, 0);
    this.scene.add(glow);
    this.playerGlowLight = glow;
  }

  private setupGround() {
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x1a2a3a,
      roughness: 0.8,
      metalness: 0.3,
    });
    const laneLineMat = new THREE.MeshStandardMaterial({
      color: 0x00ffcc,
      emissive: 0x00ffcc,
      emissiveIntensity: 0.6,
      roughness: 0.2,
    });

    for (let i = 0; i < this.NUM_GROUND_TILES; i++) {
      const geo = new THREE.BoxGeometry(8, 0.3, this.GROUND_TILE_LENGTH);
      const tile = new THREE.Mesh(geo, groundMat);
      tile.receiveShadow = true;
      tile.position.set(0, -0.15, -i * this.GROUND_TILE_LENGTH);
      this.scene.add(tile);
      this.groundTiles.push(tile);

      for (let lane = -1; lane <= 1; lane++) {
        const lineGeo = new THREE.BoxGeometry(0.06, 0.01, this.GROUND_TILE_LENGTH);
        const line = new THREE.Mesh(lineGeo, laneLineMat);
        line.position.set(lane * 2.4, 0.001, -i * this.GROUND_TILE_LENGTH);
        this.scene.add(line);
      }
    }
  }

  private setupSideWalls() {
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x0d1b2a,
      roughness: 0.9,
      metalness: 0.1,
      transparent: true,
      opacity: 0.7,
    });
    const edgeMat = new THREE.MeshStandardMaterial({
      color: 0x00ffcc,
      emissive: 0x00ffcc,
      emissiveIntensity: 0.4,
    });

    [-4.5, 4.5].forEach((x) => {
      const wallGeo = new THREE.BoxGeometry(0.2, 4, this.GROUND_TILE_LENGTH * this.NUM_GROUND_TILES);
      const wall = new THREE.Mesh(wallGeo, wallMat);
      wall.position.set(x, 2, -this.GROUND_TILE_LENGTH * this.NUM_GROUND_TILES * 0.5);
      this.scene.add(wall);

      const edgeGeo = new THREE.BoxGeometry(0.05, 0.05, this.GROUND_TILE_LENGTH * this.NUM_GROUND_TILES);
      const edge = new THREE.Mesh(edgeGeo, edgeMat);
      edge.position.set(x, 0.02, -this.GROUND_TILE_LENGTH * this.NUM_GROUND_TILES * 0.5);
      this.scene.add(edge);
    });
  }

  private setupPlayer() {
    const geo = new THREE.BoxGeometry(
      this.config.playerSize,
      this.config.playerSize,
      this.config.playerSize
    );
    const mat = new THREE.MeshStandardMaterial({
      color: 0x00ffcc,
      emissive: 0x00ffcc,
      emissiveIntensity: 0.4,
      roughness: 0.2,
      metalness: 0.8,
    });
    this.player = new THREE.Mesh(geo, mat);
    this.player.castShadow = true;
    this.player.position.set(0, this.config.playerSize / 2, 0);
    this.scene.add(this.player);

    const edgesGeo = new THREE.EdgesGeometry(geo);
    const edgesMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 });
    const edges = new THREE.LineSegments(edgesGeo, edgesMat);
    this.player.add(edges);
  }

  private setupStars() {
    const starCount = 600;
    const positions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 100;
      positions[i * 3 + 1] = Math.random() * 40 + 5;
      positions[i * 3 + 2] = -Math.random() * 120;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.15, sizeAttenuation: true });
    this.stars = new THREE.Points(geo, mat);
    this.scene.add(this.stars);
  }

  jump(isDoubleJump = false) {
    if (this.state !== "playing") return;

    if (this.isOnGround) {
      this.playerVelocityY = this.config.jumpForce;
      this.isOnGround = false;
      this.jumpCount = 1;
    } else if (this.jumpCount === 1 && isDoubleJump) {
      this.playerVelocityY = this.config.highJumpForce;
      this.jumpCount = 2;
    }
  }

  private spawnObstacle() {
    const rand = Math.random();
    let width: number, height: number, depth: number;

    if (rand < 0.33) {
      width = 0.9 + Math.random() * 0.5;
      height = 0.9 + Math.random() * 0.8;
      depth = 0.9 + Math.random() * 0.5;
    } else if (rand < 0.66) {
      width = 1.6 + Math.random() * 0.6;
      height = 0.6 + Math.random() * 0.4;
      depth = 0.8 + Math.random() * 0.4;
    } else {
      width = 0.7 + Math.random() * 0.3;
      height = 1.4 + Math.random() * 0.8;
      depth = 0.7 + Math.random() * 0.3;
    }

    const hue = Math.random() * 30 + 10;
    const geo = new THREE.BoxGeometry(width, height, depth);
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(`hsl(${hue}, 90%, 55%)`),
      emissive: new THREE.Color(`hsl(${hue}, 90%, 30%)`),
      emissiveIntensity: 0.5,
      roughness: 0.3,
      metalness: 0.5,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;

    const edgesGeo = new THREE.EdgesGeometry(geo);
    const edgesMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4 });
    mesh.add(new THREE.LineSegments(edgesGeo, edgesMat));

    mesh.position.set(0, height / 2, this.SPAWN_Z);
    this.scene.add(mesh);
    this.obstacles.push({ mesh, width, height, depth });
  }

  private updateGround(dt: number) {
    const move = this.speed * dt;
    for (const tile of this.groundTiles) {
      tile.position.z += move;
      if (tile.position.z > this.DESPAWN_Z) {
        tile.position.z -= this.NUM_GROUND_TILES * this.GROUND_TILE_LENGTH;
      }
    }
  }

  private updateObstacles(dt: number) {
    const move = this.speed * dt;
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const ob = this.obstacles[i];
      ob.mesh.position.z += move;
      if (ob.mesh.position.z > this.DESPAWN_Z) {
        this.scene.remove(ob.mesh);
        (ob.mesh.material as THREE.Material).dispose();
        ob.mesh.geometry.dispose();
        this.obstacles.splice(i, 1);
      }
    }

    this.lastObstacleTime += dt;
    if (this.lastObstacleTime > this.obstacleInterval) {
      this.spawnObstacle();
      this.lastObstacleTime = 0;
      this.obstacleInterval = this.config.obstacleInterval * (0.75 + Math.random() * 0.5);
      this.obstacleInterval = Math.max(1.0, this.obstacleInterval - this.totalTime * 0.0002);
    }
  }

  private updatePlayer(dt: number) {
    this.playerVelocityY += this.config.gravity * dt;
    this.player.position.y += this.playerVelocityY * dt;

    const groundLevel = this.config.groundY + this.config.playerSize / 2;
    if (this.player.position.y <= groundLevel) {
      this.player.position.y = groundLevel;
      this.playerVelocityY = 0;
      this.isOnGround = true;
      this.jumpCount = 0;
    }

    this.player.rotation.x -= this.speed * dt * 0.3;
    if (this.playerGlowLight) {
      this.playerGlowLight.position.copy(this.player.position);
    }
  }

  private updateTrail(dt: number) {
    this.trailTimer += dt;
    if (this.trailTimer > 0.04 && !this.isOnGround) {
      this.trailTimer = 0;
      const trailGeo = new THREE.BoxGeometry(0.35, 0.35, 0.35);
      const trailMat = new THREE.MeshBasicMaterial({
        color: 0x00ffcc,
        transparent: true,
        opacity: 0.5,
      });
      const trail = new THREE.Mesh(trailGeo, trailMat);
      trail.position.copy(this.player.position);
      (trail as any).life = 0.25;
      this.scene.add(trail);
      this.playerTrail.push(trail);
    }

    for (let i = this.playerTrail.length - 1; i >= 0; i--) {
      const t = this.playerTrail[i] as any;
      t.life -= dt;
      (t.material as THREE.MeshBasicMaterial).opacity = Math.max(0, t.life * 2);
      t.scale.multiplyScalar(0.97);
      if (t.life <= 0) {
        this.scene.remove(t);
        t.geometry.dispose();
        t.material.dispose();
        this.playerTrail.splice(i, 1);
      }
    }
  }

  private checkCollisions(): boolean {
    const ps = this.config.playerSize * 0.42;
    const px = this.player.position.x;
    const py = this.player.position.y;
    const pz = this.player.position.z;

    for (const ob of this.obstacles) {
      const ox = ob.mesh.position.x;
      const oy = ob.mesh.position.y;
      const oz = ob.mesh.position.z;
      const hw = ob.width / 2 * 0.88;
      const hh = ob.height / 2 * 0.88;
      const hd = ob.depth / 2 * 0.88;

      if (
        Math.abs(px - ox) < ps + hw &&
        Math.abs(py - oy) < ps + hh &&
        Math.abs(pz - oz) < ps + hd
      ) {
        return true;
      }
    }
    return false;
  }

  private updateCamera(dt: number) {
    const targetY = 4.5 + (this.player.position.y - this.config.playerSize / 2) * 0.2;
    this.camera.position.y += (targetY - this.camera.position.y) * 6 * dt;
  }

  private gameLoop(timestamp: number) {
    if (!this.lastTime) this.lastTime = timestamp;
    let dt = Math.min((timestamp - this.lastTime) / 1000, 0.05);
    this.lastTime = timestamp;

    if (this.state === "playing") {
      this.totalTime += dt;
      this.speed = this.config.initialSpeed + this.totalTime * this.config.speedIncrement * 60;
      this.score = Math.floor(this.totalTime * 10);
      this.onScoreChange?.(this.score);

      this.updatePlayer(dt);
      this.updateGround(dt);
      this.updateObstacles(dt);
      this.updateTrail(dt);
      this.updateCamera(dt);

      if (this.checkCollisions()) {
        this.triggerGameOver();
      }
    } else if (this.state === "paused") {
      // freeze
    }

    this.renderer.render(this.scene, this.camera);
    this.animationId = requestAnimationFrame(this.gameLoop.bind(this));
  }

  private triggerGameOver() {
    this.state = "gameover";
    if (this.score > this.highScore) {
      this.highScore = this.score;
      localStorage.setItem("dashup3d_highscore", String(this.highScore));
    }
    this.onStateChange?.("gameover");
  }

  setState(state: GameState) {
    this.state = state;
    this.onStateChange?.(state);
  }

  startGame() {
    this.resetGame();
    this.state = "playing";
    this.onStateChange?.("playing");
  }

  pauseGame() {
    if (this.state === "playing") {
      this.state = "paused";
      this.onStateChange?.("paused");
    }
  }

  resumeGame() {
    if (this.state === "paused") {
      this.state = "playing";
      this.lastTime = 0;
      this.onStateChange?.("playing");
    }
  }

  restartGame() {
    this.startGame();
  }

  private resetGame() {
    for (const ob of this.obstacles) {
      this.scene.remove(ob.mesh);
      (ob.mesh.material as THREE.Material).dispose();
      ob.mesh.geometry.dispose();
    }
    this.obstacles = [];

    for (const t of this.playerTrail) {
      this.scene.remove(t);
      (t as any).geometry.dispose();
      (t as any).material.dispose();
    }
    this.playerTrail = [];

    this.player.position.set(0, this.config.playerSize / 2, 0);
    this.player.rotation.set(0, 0, 0);
    this.playerVelocityY = 0;
    this.isOnGround = true;
    this.jumpCount = 0;

    this.speed = this.config.initialSpeed;
    this.score = 0;
    this.totalTime = 0;
    this.lastObstacleTime = 0;
    this.obstacleInterval = this.config.obstacleInterval;
    this.lastTime = 0;
  }

  startLoop() {
    if (this.animationId !== null) return;
    this.animationId = requestAnimationFrame(this.gameLoop.bind(this));
  }

  stopLoop() {
    if (this.animationId !== null) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }

  resize(width: number, height: number) {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  onStateChangeCallback(fn: (state: GameState) => void) {
    this.onStateChange = fn;
  }

  onScoreChangeCallback(fn: (score: number) => void) {
    this.onScoreChange = fn;
  }

  getScore() {
    return this.score;
  }

  getHighScore() {
    return this.highScore;
  }

  getState() {
    return this.state;
  }

  dispose() {
    this.stopLoop();
    this.renderer.dispose();
  }
}
