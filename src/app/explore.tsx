import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
} from 'react';
import {
  View,
  StyleSheet,
  PanResponder,
  Dimensions,
  Text,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { Link, useFocusEffect } from 'expo-router';
import Matter from 'matter-js';
import AsyncStorage from '../utils/storage';
import { useAuth } from '../context/AuthContext';
import { updateStats } from '../services/userService';
import { saveGame, updateLeaderboard } from '../services/gameService';

const windowDims = Dimensions.get('window');
const SCREEN_WIDTH = Math.min(windowDims.width, 500);
const SCREEN_HEIGHT = windowDims.height;

// ─── LAYOUT ────────────────────────────────────────────────────────────────
const WALL_THICKNESS = 12;
const WALL_MARGIN    = 30;          // distance bord écran → bord caisse
const BOX_LEFT       = WALL_MARGIN;
const BOX_RIGHT      = SCREEN_WIDTH - WALL_MARGIN;
const BOX_WIDTH      = BOX_RIGHT - BOX_LEFT;
const BOX_TOP        = 190;
const BOX_HEIGHT     = SCREEN_HEIGHT * 0.62;
const BOX_BOTTOM     = BOX_TOP + BOX_HEIGHT;

// Ligne de danger : si un fruit dépasse cette ligne en haut → game over
const DANGER_LINE    = BOX_TOP + 30;

// ─── FRUITS ────────────────────────────────────────────────────────────────
// Chaque entrée : rayon physique, couleur principale, couleur bordure, nom, emoji
const FRUITS = [
  { r: 16,  fill: '#FF4747', border: '#CC1111', name: 'Cerise',   emoji: '🍒' },
  { r: 23,  fill: '#FF6B9D', border: '#CC3366', name: 'Fraise',   emoji: '🍓' },
  { r: 31,  fill: '#B66DFF', border: '#6600CC', name: 'Raisin',   emoji: '🍇' },
  { r: 40,  fill: '#FF8C42', border: '#CC5500', name: 'Dékopon',  emoji: '🍊' },
  { r: 49,  fill: '#FFB347', border: '#CC7700', name: 'Kaki',     emoji: '🟠' },
  { r: 58,  fill: '#FF85A1', border: '#CC3355', name: 'Pomme',    emoji: '🍎' },
  { r: 68,  fill: '#FFE066', border: '#CCAA00', name: 'Poire',    emoji: '🍐' },
  { r: 78,  fill: '#FFB347', border: '#CC6600', name: 'Pêche',    emoji: '🍑' },
  { r: 90,  fill: '#FF4444', border: '#AA0000', name: 'Ananas',   emoji: '🍍' },
  { r: 103, fill: '#22C55E', border: '#15803D', name: 'Melon',    emoji: '🍈' },
  { r: 118, fill: '#16A34A', border: '#064E3B', name: 'Pastèque', emoji: '🍉' },
];

const MAX_LEVEL  = FRUITS.length - 1;
const DROP_POOL  = [0, 0, 1, 1, 2, 3]; // niveaux droppables (pondérés)
const LEVEL_KEY  = 'fruitLevel';

// ─── HELPERS ───────────────────────────────────────────────────────────────
const randDrop = () => DROP_POOL[Math.floor(Math.random() * DROP_POOL.length)];
const clamp    = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

type BodySnapshot = {
  id:    number;
  x:     number;
  y:     number;
  angle: number;
  level: number;
};

// ─── COMPOSANT MEMOISÉ POUR LES FRUITS (Opti Perf) ─────────────────────────
const RenderFruit = React.memo(({ x, y, angle, level }: { x: number; y: number; angle: number; level: number }) => {
  const f = FRUITS[level] ?? FRUITS[0];
  return (
    <View
      style={[styles.fruit, {
        left:            x - f.r,
        top:             y - f.r,
        width:           f.r * 2,
        height:          f.r * 2,
        borderRadius:    f.r,
        backgroundColor: f.fill,
        borderColor:     f.border,
        transform:       [{ rotate: `${angle}rad` }],
      }]}
    >
      <Text style={[styles.fruitEmoji, { fontSize: f.r }]} allowFontScaling={false}>
        {f.emoji}
      </Text>
    </View>
  );
}, (prev, next) => {
  // Évite le re-render React si les changements de position sont infimes (< 0.5px ou < 0.05rad)
  return (
    Math.abs(prev.x - next.x) < 0.5 &&
    Math.abs(prev.y - next.y) < 0.5 &&
    Math.abs(prev.angle - next.angle) < 0.05 &&
    prev.level === next.level
  );
});

// ─── COMPOSANT ─────────────────────────────────────────────────────────────
export default function GameScreen() {
  const [currentX,   setCurrentX]   = useState(SCREEN_WIDTH / 2);
  const [nextLevel,  setNextLevel]   = useState(randDrop);
  const [bodies,     setBodies]      = useState<BodySnapshot[]>([]);
  const [score,           setScore]          = useState(0);
  const [highscore,       setHighscore]      = useState(0);
  const [gameOver,        setGameOver]       = useState(false);
  const [mergeFlash,      setMergeFlash]     = useState<{ x: number; y: number; r: number } | null>(null);
  const [dangerCountdown, setDangerCountdown] = useState<number | null>(null);

  const engineRef        = useRef(Matter.Engine.create({ enableSleeping: true }));
  // @ts-ignore
  const rafRef           = useRef<number>();
  const pendingMerges    = useRef<Set<string>>(new Set());
  const gameOverRef      = useRef(false);
  const flashAnim        = useRef(new Animated.Value(0)).current;
  // Danger timer
  const dangerTimerRef   = useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownRef     = useRef<number | null>(null);

  // Sync refs pour accès dans setInterval / timeouts persistant
  const nextLevelRef    = useRef(nextLevel);
  const currentXRef     = useRef(currentX);
  const scoreRef        = useRef(score);
  const highestFruitRef = useRef<{ name: string; emoji: string; level: number }>({ name: 'Cerise', emoji: '🍒', level: 0 });
  
  useEffect(() => { nextLevelRef.current  = nextLevel;  }, [nextLevel]);
  useEffect(() => { currentXRef.current   = currentX;   }, [currentX]);
  useEffect(() => { scoreRef.current      = score;      }, [score]);

  const { user } = useAuth();

  // ── Sauvegarde en quittant ────────────────────────────────────────────
  useFocusEffect(
    useCallback(() => {
      // S'éxécute quand l'écran obtient le focus
      return () => {
        // S'éxécute quand l'écran perd le focus (ou unmount)
        if (!gameOverRef.current) {
          const dynamic = Matter.Composite.allBodies(engineRef.current.world).filter(b => !b.isStatic);
          if (dynamic.length > 0) {
            const saveData = {
              score: scoreRef.current,
              nextLevel: nextLevelRef.current,
              bodies: dynamic.map(b => ({
                id: b.id,
                x: b.position.x,
                y: b.position.y,
                angle: b.angle,
                vx: b.velocity.x,
                vy: b.velocity.y,
                angularVelocity: b.angularVelocity,
                level: (b as any)[LEVEL_KEY] ?? 0,
              }))
            };
            AsyncStorage.setItem('suika_save_game', JSON.stringify(saveData)).catch(() => {});
          }
        }
      };
    }, [])
  );

  // ── Chargement Highscore ──────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem('suika_highscore');
        if (stored) setHighscore(parseInt(stored, 10));
      } catch (e) {
        console.log('Error loading highscore', e);
      }
    })();
  }, []);

  // ── Gestion du timer de danger ────────────────────────────────────────
  const startDangerTimer = useCallback(() => {
    if (dangerTimerRef.current !== null) return; // déjà en cours
    countdownRef.current = 10;
    setDangerCountdown(10);
    dangerTimerRef.current = setInterval(() => {
      countdownRef.current = (countdownRef.current ?? 1) - 1;
      setDangerCountdown(countdownRef.current);
      if (countdownRef.current <= 0) {
        clearInterval(dangerTimerRef.current!);
        dangerTimerRef.current = null;
        gameOverRef.current = true;
        setGameOver(true);
        setDangerCountdown(null);

        // Sauvegarde Highscore local
        setScore(currentScore => {
          const finalScore = currentScore;
          const finalFruit = highestFruitRef.current;

          AsyncStorage.setItem('suika_highscore', finalScore.toString()).catch(() => {});

          // Sauvegarde dans Firestore si connecté
          if (user) {
            saveGame(user.id, finalScore, finalFruit).catch(e => console.log('saveGame error', e));
            updateStats(user.id, finalScore, finalFruit, highscore).catch(e => console.log('updateStats error', e));
            updateLeaderboard(user.id, user.displayName, user.avatarUrl || '', finalScore, highscore).catch(e => console.log('updateLeaderboard error', e));
          }

          if (finalScore > highscore) {
            setHighscore(finalScore);
          }
          return finalScore;
        });

        // Incrémente Parties jouées (local fallback)
        AsyncStorage.getItem('suika_games_played').then(gp => {
          const num = gp ? parseInt(gp, 10) : 0;
          AsyncStorage.setItem('suika_games_played', (num + 1).toString()).catch(() => {});
        }).catch(e => console.log('Error loading games played', e));
      }
    }, 1000);
  }, []);

  const stopDangerTimer = useCallback(() => {
    if (dangerTimerRef.current !== null) {
      clearInterval(dangerTimerRef.current);
      dangerTimerRef.current = null;
    }
    countdownRef.current = null;
    setDangerCountdown(null);
  }, []);

  // ── Flash de fusion ───────────────────────────────────────────────────
  const triggerFlash = useCallback((x: number, y: number, r: number) => {
    setMergeFlash({ x, y, r });
    flashAnim.setValue(1);
    Animated.timing(flashAnim, { toValue: 0, duration: 350, useNativeDriver: true }).start(() => {
      setMergeFlash(null);
    });
  }, [flashAnim]);

  // ── Initialisation physique ────────────────────────────────────────────
  useEffect(() => {
    const eng   = engineRef.current;
    const world = eng.world;

    // Physique : lourd, peu rebondissant, légère friction
    eng.gravity.y = 2.2;

    const wallOpts = { isStatic: true, label: 'wall', friction: 0.3, restitution: 0.1 };
    const ground    = Matter.Bodies.rectangle(
      SCREEN_WIDTH / 2, BOX_BOTTOM + WALL_THICKNESS / 2,
      BOX_WIDTH + WALL_THICKNESS * 2, WALL_THICKNESS, wallOpts);
    const leftWall  = Matter.Bodies.rectangle(
      BOX_LEFT - WALL_THICKNESS / 2, BOX_TOP + BOX_HEIGHT / 2,
      WALL_THICKNESS, BOX_HEIGHT + WALL_THICKNESS, wallOpts);
    const rightWall = Matter.Bodies.rectangle(
      BOX_RIGHT + WALL_THICKNESS / 2, BOX_TOP + BOX_HEIGHT / 2,
      WALL_THICKNESS, BOX_HEIGHT + WALL_THICKNESS, wallOpts);

    Matter.Composite.add(world, [ground, leftWall, rightWall]);

    // ── Chargement de la sauvegarde ──────────────────────────────────
    AsyncStorage.getItem('suika_save_game').then((saveData) => {
      if (saveData) {
        try {
          const parsed = JSON.parse(saveData);
          setScore(parsed.score || 0);
          setNextLevel(parsed.nextLevel || randDrop());
          nextLevelRef.current = parsed.nextLevel ?? nextLevelRef.current;
          
          if (parsed.bodies && Array.isArray(parsed.bodies)) {
            const restoredBodies = parsed.bodies.map((b: any) => {
              const body = Matter.Bodies.circle(b.x, b.y, FRUITS[b.level].r, {
                restitution: 0.15,
                friction:    0.6,
                frictionAir: 0.01,
                density:     0.003,
                angle:       b.angle,
              });
              Matter.Body.setVelocity(body, { x: b.vx, y: b.vy });
              Matter.Body.setAngularVelocity(body, b.angularVelocity);
              (body as any)[LEVEL_KEY] = b.level;
              return body;
            });
            Matter.Composite.add(world, restoredBodies);
          }
          // On supprime la save pour qu'elle soit "consommée"
          AsyncStorage.removeItem('suika_save_game').catch(() => {});
        } catch (e) {
          console.log('Error parsing save', e);
        }
      }
    }).catch(e => console.log('Error loading save data', e));

    // ── Détection de collision & fusion ───────────────────────────────
    Matter.Events.on(eng, 'collisionStart', (event) => {
      if (gameOverRef.current) return;

      event.pairs.forEach((pair) => {
        const { bodyA, bodyB } = pair;
        if (bodyA.label === 'wall' || bodyB.label === 'wall') return;

        const lA = (bodyA as any)[LEVEL_KEY];
        const lB = (bodyB as any)[LEVEL_KEY];
        if (lA === undefined || lB === undefined || lA !== lB || lA >= MAX_LEVEL) return;

        const key = [bodyA.id, bodyB.id].sort().join('-');
        if (pendingMerges.current.has(key)) return;
        pendingMerges.current.add(key);

        // Legère latence pour laisser la physique finir le step
        setTimeout(() => {
          const all    = Matter.Composite.allBodies(world);
          const aLive  = all.some(b => b.id === bodyA.id);
          const bLive  = all.some(b => b.id === bodyB.id);
          pendingMerges.current.delete(key);
          if (!aLive || !bLive) return;

          const midX     = (bodyA.position.x + bodyB.position.x) / 2;
          const midY     = (bodyA.position.y + bodyB.position.y) / 2;
          const newLevel = lA + 1;
          const newFruit = FRUITS[newLevel];

          Matter.Composite.remove(world, bodyA);
          Matter.Composite.remove(world, bodyB);

          const merged = Matter.Bodies.circle(midX, midY, newFruit.r, {
            restitution: 0.15,
            friction:    0.6,
            frictionAir: 0.01,
            density:     0.003,
          });
          (merged as any)[LEVEL_KEY] = newLevel;
          Matter.Composite.add(world, merged);

          // Impulsion vers le bas pour éviter le "flottement"
          Matter.Body.applyForce(merged, merged.position, { x: 0, y: 0.005 * newFruit.r });

          triggerFlash(midX, midY, newFruit.r);
          setScore(s => s + (newLevel + 1) * 15);

          // Update High Fruit stat (local + ref)
          AsyncStorage.getItem('suika_highest_fruit').then(stored => {
            const currentHighest = stored ? JSON.parse(stored).level : -1;
            if (newLevel > currentHighest) {
              const fruitData = { level: newLevel, name: newFruit.name, emoji: newFruit.emoji };
              AsyncStorage.setItem('suika_highest_fruit', JSON.stringify(fruitData)).catch(() => {});
              highestFruitRef.current = fruitData;
            }
          }).catch(e => console.log('Error loading highest fruit', e));
        }, 10);
      });
    });

    // ── Boucle de rendu ───────────────────────────────────────────────
    const update = () => {
      if (!gameOverRef.current) {
        Matter.Engine.update(eng, 1000 / 60);

        const dynamic = Matter.Composite.allBodies(world).filter(b => !b.isStatic);

        // Danger : fruit immobile AU-DESSUS de la ligne, déjà entré dans la caisse
        const inDanger = dynamic.some(
          b => b.position.y > BOX_TOP && b.position.y < DANGER_LINE && b.speed < 1.5
        );
        if (inDanger) {
          startDangerTimer();
        } else {
          stopDangerTimer();
        }

        setBodies(dynamic.map(b => ({
          id:    b.id,
          x:     b.position.x,
          y:     b.position.y,
          angle: b.angle,
          level: (b as any)[LEVEL_KEY] ?? 0,
        })));
      }
      rafRef.current = requestAnimationFrame(update);
    };

    rafRef.current = requestAnimationFrame(update);

    return () => {
      cancelAnimationFrame(rafRef.current!);
      Matter.Events.off(eng, 'collisionStart');
      Matter.Composite.clear(world, false);
      Matter.Engine.clear(eng);
    };
  }, [triggerFlash]);

  // ── Drop (instantané, sans cooldown) ─────────────────────────────────
  const dropFruit = useCallback(() => {
    if (gameOverRef.current) return;

    const level = nextLevelRef.current;
    const fruit = FRUITS[level];
    const x     = clamp(currentXRef.current, BOX_LEFT + fruit.r + 2, BOX_RIGHT - fruit.r - 2);

    const body = Matter.Bodies.circle(x, BOX_TOP - fruit.r - 5, fruit.r, {
      restitution: 0.15,
      friction:    0.6,
      frictionAir: 0.01,
      density:     0.003,
    });
    (body as any)[LEVEL_KEY] = level;
    Matter.Composite.add(engineRef.current.world, body);

    const nl = randDrop();
    setNextLevel(nl);
    nextLevelRef.current = nl;
  }, []);

  // ── PanResponder ──────────────────────────────────────────────────────
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder:  () => true,
      onPanResponderMove: (_, gs) => {
        const currentWindowWidth = Dimensions.get('window').width;
        const offset = Math.max(0, (currentWindowWidth - 500) / 2);
        
        const fruit = FRUITS[nextLevelRef.current];
        const x = clamp(gs.moveX - offset, BOX_LEFT + fruit.r, BOX_RIGHT - fruit.r);
        setCurrentX(x);
        currentXRef.current = x;
      },
      onPanResponderRelease: () => dropFruit(),
    })
  ).current;

  // ── Restart ───────────────────────────────────────────────────────────
  const restart = () => {
    const world = engineRef.current.world;
    Matter.Composite.allBodies(world)
      .filter(b => !b.isStatic)
      .forEach(b => Matter.Composite.remove(world, b));
    pendingMerges.current.clear();
    stopDangerTimer();
    gameOverRef.current = false;
    setGameOver(false);
    setScore(0);
    const nl = randDrop();
    setNextLevel(nl);
    nextLevelRef.current = nl;
  };

  const preview = FRUITS[nextLevel];
  const dropFruitForRender = FRUITS[nextLevel];

  return (
    <View style={styles.container}>

      {/* ── TOP BAR ─────────────────────────────────────────────────── */}
      <View style={styles.topBar}>
        <Link href="/" asChild>
          <TouchableOpacity style={styles.menuBtn}>
            <Text style={styles.menuBtnText}>← Menu</Text>
          </TouchableOpacity>
        </Link>

        <View style={styles.scoreBox}>
          <Text style={styles.scoreLabel}>SCORE / BEST</Text>
          <Text style={styles.scoreValue}>
            {score} <Text style={styles.highscoreValue}>/ {highscore}</Text>
          </Text>
        </View>

        <View style={styles.nextBox}>
          <Text style={styles.nextLabel}>NEXT</Text>
          <View style={[styles.nextBubble, {
            width:         preview.r * 1.8,
            height:        preview.r * 1.8,
            borderRadius:  preview.r,
            backgroundColor: preview.fill,
            borderColor:   preview.border,
            alignItems:    'center',
            justifyContent:'center',
          }]}>
            <Text style={{ fontSize: preview.r }} allowFontScaling={false}>{preview.emoji}</Text>
          </View>
        </View>
      </View>

      {/* ── DANGER COUNTDOWN ─────────────────────────────────────── */}
      {dangerCountdown !== null && (
        <View style={styles.dangerBanner}>
          <Text style={styles.dangerBannerText}>⚠️ Trop haut ! {dangerCountdown}s</Text>
        </View>
      )}

      {/* ── CAISSE VISUELLE ─────────────────────────────────────────── */}
      {/* Côtés gauche/droite */}
      <View style={[styles.wallVisual, styles.wallLeft,
        { top: BOX_TOP, height: BOX_HEIGHT, left: BOX_LEFT - WALL_THICKNESS }]} />
      <View style={[styles.wallVisual, styles.wallRight,
        { top: BOX_TOP, height: BOX_HEIGHT, left: BOX_RIGHT }]} />
      {/* Sol */}
      <View style={[styles.groundVisual,
        { top: BOX_BOTTOM, left: BOX_LEFT - WALL_THICKNESS, width: BOX_WIDTH + WALL_THICKNESS * 2 }]} />
      {/* Fond semi-transparent */}
      <View style={[styles.boxBg,
        { top: BOX_TOP, left: BOX_LEFT, width: BOX_WIDTH, height: BOX_HEIGHT }]} />

      {/* Ligne de danger */}
      <View style={[styles.dangerLine, { top: DANGER_LINE, left: BOX_LEFT, width: BOX_WIDTH }]} />

      {/* ── GUIDE + FRUIT EN PREVIEW ─────────────────────────────── */}
      {!gameOver && (
        <>
          <View style={[styles.aimLine, {
            left: currentX - 1,
            top:  BOX_TOP - 80,
            height: BOX_HEIGHT + 80,
          }]} />
          <View style={[styles.fruit, {
            left:            currentX - dropFruitForRender.r,
            top:             BOX_TOP - dropFruitForRender.r * 2 - 14,
            width:           dropFruitForRender.r * 2,
            height:          dropFruitForRender.r * 2,
            borderRadius:    dropFruitForRender.r,
            backgroundColor: dropFruitForRender.fill,
            borderColor:     dropFruitForRender.border,
            opacity:         0.85,
          }]}>
            <Text style={[styles.fruitEmoji, { fontSize: dropFruitForRender.r }]} allowFontScaling={false}>
              {dropFruitForRender.emoji}
            </Text>
          </View>
        </>
      )}

      {/* ── RENDU DES FRUITS + ZONE DE TOUCH ────────────────────── */}
      <View {...panResponder.panHandlers} style={StyleSheet.absoluteFill} pointerEvents={gameOver ? 'none' : 'auto'}>
        {bodies.map(snap => (
          <RenderFruit key={snap.id} x={snap.x} y={snap.y} angle={snap.angle} level={snap.level} />
        ))}
      </View>

      {/* ── FLASH DE FUSION ──────────────────────────────────────── */}
      {mergeFlash && (
        <Animated.View
          pointerEvents="none"
          style={[styles.mergeFlash, {
            left:         mergeFlash.x - mergeFlash.r * 1.6,
            top:          mergeFlash.y - mergeFlash.r * 1.6,
            width:        mergeFlash.r * 3.2,
            height:       mergeFlash.r * 3.2,
            borderRadius: mergeFlash.r * 1.6,
            opacity:      flashAnim,
          }]}
        />
      )}

      {/* ── GAME OVER ────────────────────────────────────────────── */}
      {gameOver && (
        <View style={styles.gameOverOverlay}>
          <View style={styles.gameOverCard}>
            <Text style={styles.gameOverEmoji}>🍉</Text>
            <Text style={styles.gameOverTitle}>GAME OVER</Text>
            <Text style={styles.gameOverScore}>Score : {score}</Text>
            <TouchableOpacity style={styles.restartBtn} onPress={restart}>
              <Text style={styles.restartBtnText}>Rejouer</Text>
            </TouchableOpacity>
            <Link href="/" asChild>
              <TouchableOpacity style={styles.menuBtn2}>
                <Text style={styles.menuBtn2Text}>Menu principal</Text>
              </TouchableOpacity>
            </Link>
          </View>
        </View>
      )}
    </View>
  );
}

// ─── STYLES ────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF8F0',
  },

  // ── Top bar ──────────────────────────────────────────────────────────
  topBar: {
    flexDirection:  'row',
    alignItems:     'center',
    justifyContent: 'space-between',
    paddingTop:     50,
    paddingHorizontal: 16,
    paddingBottom:  6,
    zIndex: 200,
  },
  menuBtn: {
    backgroundColor: '#6D4C41',
    paddingVertical:   8,
    paddingHorizontal: 14,
    borderRadius:     10,
  },
  menuBtnText: { color: '#FFF', fontWeight: '700', fontSize: 14 },

  scoreBox: { alignItems: 'center' },
  scoreLabel: { fontSize: 11, fontWeight: '700', color: '#A0522D', letterSpacing: 1 },
  scoreValue: { fontSize: 30, fontWeight: '900', color: '#D32F2F' },
  highscoreValue: { fontSize: 14, color: '#8B4513', fontWeight: '800' },

  nextBox: { alignItems: 'center' },
  nextLabel: { fontSize: 11, fontWeight: '700', color: '#A0522D', letterSpacing: 1, marginBottom: 4 },
  nextBubble: { borderWidth: 3 },

  // ── Cooldown bar ─────────────────────────────────────────────────────
  dangerBanner: {
    marginHorizontal: 16,
    marginBottom:     4,
    backgroundColor:  '#FF3B30',
    borderRadius:     8,
    paddingVertical:  5,
    alignItems:       'center' as const,
    zIndex:           200,
  },
  dangerBannerText: {
    color:         '#FFF',
    fontWeight:    '800' as const,
    fontSize:      14,
    letterSpacing: 0.5,
  },

  // ── Boîte visuelle ───────────────────────────────────────────────────
  boxBg: {
    position:        'absolute',
    backgroundColor: 'rgba(255,240,220,0.55)',
  },
  wallVisual: {
    position: 'absolute',
    width:    WALL_THICKNESS,
  },
  wallLeft: {
    backgroundColor: '#8B4513',
    borderTopLeftRadius:    4,
    borderBottomLeftRadius: 4,
  },
  wallRight: {
    backgroundColor: '#8B4513',
    borderTopRightRadius:    4,
    borderBottomRightRadius: 4,
  },
  groundVisual: {
    position:        'absolute',
    height:          WALL_THICKNESS,
    backgroundColor: '#8B4513',
    borderRadius:    4,
  },
  dangerLine: {
    position:        'absolute',
    height:          2,
    backgroundColor: 'rgba(220,50,50,0.35)',
    borderStyle:     'dashed',
  },

  // ── Visée ────────────────────────────────────────────────────────────
  aimLine: {
    position:        'absolute',
    width:           2,
    backgroundColor: 'rgba(180,100,60,0.25)',
  },

  // ── Fruits ───────────────────────────────────────────────────────────
  fruit: {
    position:      'absolute',
    borderWidth:   3,
    alignItems:    'center',
    justifyContent:'center',
    // shadow iOS
    shadowColor:   '#000',
    shadowOffset:  { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius:  3,
    // shadow Android
    elevation: 4,
  },
  fruitEmoji: {
    textAlign: 'center',
  },

  // ── Merge flash ──────────────────────────────────────────────────────
  mergeFlash: {
    position:        'absolute',
    backgroundColor: 'rgba(255,255,255,0.75)',
    zIndex:          500,
  },

  // ── Game over ────────────────────────────────────────────────────────
  gameOverOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems:      'center',
    justifyContent:  'center',
    zIndex:          1000,
  },
  gameOverCard: {
    backgroundColor: '#FFF8F0',
    borderRadius:    24,
    padding:         36,
    alignItems:      'center',
    width:           '80%',
    shadowColor:     '#000',
    shadowOffset:    { width: 0, height: 8 },
    shadowOpacity:   0.3,
    shadowRadius:    16,
    elevation:       16,
  },
  gameOverEmoji: { fontSize: 64, marginBottom: 8 },
  gameOverTitle: {
    fontSize:    32,
    fontWeight:  '900',
    color:       '#D32F2F',
    letterSpacing: 2,
    marginBottom: 6,
  },
  gameOverScore: {
    fontSize:     20,
    fontWeight:   '700',
    color:        '#6D4C41',
    marginBottom: 28,
  },
  restartBtn: {
    backgroundColor: '#FF6347',
    paddingVertical:   14,
    paddingHorizontal: 40,
    borderRadius:     14,
    marginBottom:     12,
    width:            '100%',
    alignItems:       'center',
  },
  restartBtnText: { color: '#FFF', fontSize: 18, fontWeight: '800' },
  menuBtn2: {
    borderWidth:       2,
    borderColor:       '#8B4513',
    paddingVertical:   11,
    paddingHorizontal: 40,
    borderRadius:      14,
    width:             '100%',
    alignItems:        'center',
  },
  menuBtn2Text: { color: '#8B4513', fontSize: 16, fontWeight: '700' },
});