import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import * as THREE from 'three';

interface WelcomeIntro3DProps {
  userName: string;
  onComplete: () => void;
}

function formatDisplayName(raw: string): string {
  const cleaned = raw.trim().replace(/\d+$/, '') || raw.trim();
  if (!cleaned) return 'there';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function createGlowTexture(): THREE.CanvasTexture | null {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.85)');
  grad.addColorStop(0.65, 'rgba(255, 255, 255, 0.2)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

export const WelcomeIntro3D: React.FC<WelcomeIntro3DProps> = ({ userName, onComplete }) => {
  const overlayRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const badgeRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const waveRef = useRef<HTMLSpanElement>(null);
  const subtitleRef = useRef<HTMLParagraphElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const progressTweenRef = useRef<gsap.core.Tween | null>(null);
  const pulseTriggerRef = useRef<(() => void) | null>(null);
  const dismissedRef = useRef(false);
  const [isPaused, setIsPaused] = useState(false);

  const displayName = formatDisplayName(userName);
  const hour = new Date().getHours();
  const timeEmoji = hour < 12 ? '☀️' : hour < 18 ? '🌤️' : '🌙';
  const timeGreeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  const triggerExit = () => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    progressTweenRef.current?.kill();

    if (!overlayRef.current) {
      onComplete();
      return;
    }

    const exitTl = gsap.timeline({ onComplete });
    exitTl
      .to(cardRef.current, {
        y: -18,
        scale: 0.96,
        opacity: 0,
        duration: 0.32,
        ease: 'power3.in',
      })
      .to(
        overlayRef.current,
        {
          opacity: 0,
          duration: 0.34,
          ease: 'power2.inOut',
        },
        '-=0.16'
      );
  };

  useEffect(() => {
    if (progressTweenRef.current) {
      if (isPaused) progressTweenRef.current.pause();
      else progressTweenRef.current.resume();
    }
  }, [isPaused]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const quickTimer = window.setTimeout(onComplete, 450);
      return () => window.clearTimeout(quickTimer);
    }

    const canvas = canvasRef.current;
    let renderer: THREE.WebGLRenderer | null = null;
    let frameId = 0;
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    let glowTexture: THREE.CanvasTexture | null = null;

    if (canvas) {
      try {
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
        camera.position.set(0, 1.4, 7.2);
        camera.lookAt(0, 0, 0);

        renderer = new THREE.WebGLRenderer({
          canvas,
          alpha: true,
          antialias: false,
          powerPreference: 'high-performance',
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
        renderer.setSize(window.innerWidth, window.innerHeight);

        glowTexture = createGlowTexture();

        // Interactive 3D Wave Particle Field (optimized 26x16 grid = 416 points)
        const cols = 26;
        const rows = 16;
        const count = cols * rows;
        const positions = new Float32Array(count * 3);
        const baseX = new Float32Array(count);
        const baseZ = new Float32Array(count);
        const colors = new Float32Array(count * 3);

        const cIndigo = new THREE.Color('#818cf8');
        const cCyan = new THREE.Color('#38bdf8');
        const cEmerald = new THREE.Color('#34d399');

        let idx = 0;
        for (let ix = 0; ix < cols; ix++) {
          for (let iz = 0; iz < rows; iz++) {
            const x = (ix - cols / 2) * 0.38;
            const z = (iz - rows / 2) * 0.38 - 1.2;
            baseX[idx] = x;
            baseZ[idx] = z;
            positions[idx * 3] = x;
            positions[idx * 3 + 1] = -1.1;
            positions[idx * 3 + 2] = z;

            const t = ix / cols;
            const mixed = t < 0.5
              ? cIndigo.clone().lerp(cCyan, t * 2)
              : cCyan.clone().lerp(cEmerald, (t - 0.5) * 2);
            colors[idx * 3] = mixed.r;
            colors[idx * 3 + 1] = mixed.g;
            colors[idx * 3 + 2] = mixed.b;
            idx++;
          }
        }

        const waveGeo = new THREE.BufferGeometry();
        waveGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        waveGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        const waveMat = new THREE.PointsMaterial({
          size: 0.14,
          map: glowTexture ?? undefined,
          vertexColors: true,
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        const wavePoints = new THREE.Points(waveGeo, waveMat);
        scene.add(wavePoints);
        geometries.push(waveGeo);
        materials.push(waveMat);

        // Subtle ambient floating orbital rings behind the card
        const ringGeo = new THREE.TorusGeometry(2.6, 0.015, 16, 120);
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0x818cf8,
          transparent: true,
          opacity: 0.22,
        });
        const ring1 = new THREE.Mesh(ringGeo, ringMat);
        ring1.position.set(0, 0.3, -2.5);
        ring1.rotation.x = Math.PI * 0.38;
        scene.add(ring1);
        geometries.push(ringGeo);
        materials.push(ringMat);

        const ring2Geo = new THREE.TorusGeometry(3.3, 0.012, 16, 120);
        const ring2Mat = new THREE.MeshBasicMaterial({
          color: 0x34d399,
          transparent: true,
          opacity: 0.16,
        });
        const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
        ring2.position.set(0, 0.3, -3.0);
        ring2.rotation.x = Math.PI * 0.45;
        ring2.rotation.y = 0.4;
        scene.add(ring2);
        geometries.push(ring2Geo);
        materials.push(ring2Mat);

        // Pointer & Click Shockwave State
        let pointerNdcX = 0;
        let pointerNdcY = 0;
        let targetWorldX = 0;
        let targetWorldZ = -1.2;
        let rippleStrength = 0;
        let rippleRadius = 0;

        pulseTriggerRef.current = () => {
          rippleStrength = 1.35;
          rippleRadius = 0.1;
          gsap.fromTo(
            [ring1.scale, ring2.scale],
            { x: 1, y: 1, z: 1 },
            { x: 1.08, y: 1.08, z: 1.08, duration: 0.45, yoyo: true, repeat: 1, ease: 'power2.out' }
          );
        };

        const onPointerMove = (e: PointerEvent) => {
          pointerNdcX = (e.clientX / window.innerWidth) * 2 - 1;
          pointerNdcY = -((e.clientY / window.innerHeight) * 2 - 1);
          targetWorldX = pointerNdcX * 5.2;
          targetWorldZ = -1.2 - pointerNdcY * 3.2;
        };

        const onPointerDown = (e: PointerEvent) => {
          pointerNdcX = (e.clientX / window.innerWidth) * 2 - 1;
          pointerNdcY = -((e.clientY / window.innerHeight) * 2 - 1);
          targetWorldX = pointerNdcX * 5.2;
          targetWorldZ = -1.2 - pointerNdcY * 3.2;
          pulseTriggerRef.current?.();
        };

        const onResize = () => {
          if (!renderer) return;
          camera.aspect = window.innerWidth / window.innerHeight;
          camera.updateProjectionMatrix();
          renderer.setSize(window.innerWidth, window.innerHeight);
        };

        window.addEventListener('pointermove', onPointerMove, { passive: true });
        window.addEventListener('pointerdown', onPointerDown, { passive: true });
        window.addEventListener('resize', onResize);

        const clock = new THREE.Clock();
        const animateScene = () => {
          const t = clock.getElapsedTime();
          const posAttr = waveGeo.getAttribute('position') as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;

          if (rippleStrength > 0.01) {
            rippleRadius += 0.16;
            rippleStrength *= 0.965;
          }

          for (let i = 0; i < count; i++) {
            const x = baseX[i];
            const z = baseZ[i];
            const baseWave =
              Math.sin(x * 0.55 + t * 1.35) * 0.28 +
              Math.cos(z * 0.6 + t * 1.1) * 0.24;

            const dx = x - targetWorldX;
            const dz = z - targetWorldZ;
            const dist = Math.sqrt(dx * dx + dz * dz);

            // Magnetic lift near cursor
            const hoverLift = Math.exp(-dist * 0.55) * 0.85;
            // Expanding click shockwave
            const shockwave =
              rippleStrength > 0.01
                ? Math.exp(-Math.abs(dist - rippleRadius) * 1.4) * rippleStrength * 0.9
                : 0;

            arr[i * 3 + 1] = -1.15 + baseWave + hoverLift + shockwave;
          }
          posAttr.needsUpdate = true;

          ring1.rotation.z = t * 0.18;
          ring2.rotation.z = -t * 0.14;
          camera.position.x += (pointerNdcX * 0.45 - camera.position.x) * 0.04;
          camera.position.y += (1.4 + pointerNdcY * 0.35 - camera.position.y) * 0.04;
          camera.lookAt(0, -0.1, -1);

          renderer?.render(scene, camera);
          frameId = window.requestAnimationFrame(animateScene);
        };
        animateScene();

        // GSAP Card & Typography Choreography
        const tl = gsap.timeline();
        tl.fromTo(
          cardRef.current,
          { opacity: 0, y: 26, scale: 0.94 },
          { opacity: 1, y: 0, scale: 1, duration: 0.6, ease: 'power3.out' }
        )
          .fromTo(
            badgeRef.current,
            { opacity: 0, y: 10, scale: 0.9 },
            { opacity: 1, y: 0, scale: 1, duration: 0.4, ease: 'back.out(1.7)' },
            '-=0.35'
          )
          .fromTo(
            titleRef.current,
            { opacity: 0, y: 16 },
            { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out' },
            '-=0.24'
          )
          .fromTo(
            waveRef.current,
            { rotate: -14, scale: 0.7 },
            {
              rotate: 22,
              scale: 1,
              duration: 0.32,
              repeat: 3,
              yoyo: true,
              ease: 'sine.inOut',
              onComplete: () => {
                gsap.to(waveRef.current, { rotate: 0, duration: 0.25 });
              },
            },
            '-=0.2'
          )
          .fromTo(
            subtitleRef.current,
            { opacity: 0, y: 10 },
            { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out' },
            '-=0.8'
          )
          .fromTo(
            actionsRef.current,
            { opacity: 0, y: 10 },
            { opacity: 1, y: 0, duration: 0.38, ease: 'power2.out' },
            '-=0.55'
          );

        progressTweenRef.current = gsap.fromTo(
          progressBarRef.current,
          { scaleX: 0 },
          {
            scaleX: 1,
            duration: 2.1,
            ease: 'none',
            onComplete: triggerExit,
          }
        );

        return () => {
          tl.kill();
          progressTweenRef.current?.kill();
          window.cancelAnimationFrame(frameId);
          window.removeEventListener('pointermove', onPointerMove);
          window.removeEventListener('pointerdown', onPointerDown);
          window.removeEventListener('resize', onResize);
          geometries.forEach((g) => g.dispose());
          materials.forEach((m) => m.dispose());
          glowTexture?.dispose();
          renderer?.dispose();
        };
      } catch {
        // WebGL fallback
      }
    }

    const fallbackTimer = window.setTimeout(triggerExit, 2800);
    return () => window.clearTimeout(fallbackTimer);
  }, [onComplete]);

  return (
    <div ref={overlayRef} className="welcome-intro-overlay" role="dialog" aria-label={`Welcome ${displayName}`}>
      <canvas ref={canvasRef} className="welcome-intro-canvas" aria-hidden="true" />

      <div
        ref={cardRef}
        className="welcome-intro-card"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div ref={badgeRef} className="welcome-intro-badge">
          <span>{timeEmoji}</span>
          <span>{timeGreeting}</span>
        </div>

        <h1 ref={titleRef} className="welcome-intro-title">
          <span className="welcome-name-gradient">Hello, {displayName}!</span>{' '}
          <span ref={waveRef} className="welcome-wave-emoji" aria-hidden="true">👋</span>
        </h1>

        <p ref={subtitleRef} className="welcome-intro-subtitle">
          Move your cursor or tap anywhere for a 3D ripple ✨
        </p>

        <div ref={actionsRef} className="welcome-intro-actions">
          <button
            type="button"
            className="welcome-intro-pulse"
            onClick={(e) => {
              e.stopPropagation();
              pulseTriggerRef.current?.();
            }}
          >
            ✨ Pulse 3D Wave
          </button>
          <button
            type="button"
            className="welcome-intro-enter"
            onClick={(e) => {
              e.stopPropagation();
              triggerExit();
            }}
          >
            Enter Workspace →
          </button>
        </div>

        <div className="welcome-intro-progress" aria-hidden="true">
          <div ref={progressBarRef} className="welcome-intro-progress-bar" />
        </div>
      </div>
    </div>
  );
};
