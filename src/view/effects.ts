// Sparks, dust and smoke for what the match tells through fx.ts.
import * as THREE from "three";
import { onEffect } from "./fx.js";
import type { Stage } from "./stage.js";
import { tintOf } from "./words.js";

const MOST = 500;
type Speck = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; full: number; size: number; heavy: number };
type Ring = { mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; life: number; full: number; size: number };

export class EffectsView {
    private readonly specks: Speck[] = [];
    private readonly mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), MOST);
    private readonly colors: THREE.Color[] = [];
    private readonly rings: Ring[] = [];

    constructor(private readonly stage: Stage) {
        this.mesh.frustumCulled = false;
        this.mesh.count = 0;
        stage.scene.add(this.mesh);
        onEffect({
            hit: (x, y, power) => {
                this.burst(x, y, 5 + power, "#ffffff", 3 + power * 0.4, 0.09, 0.28);
                this.ring(x, y, 0.5 + power * 0.06, "#ffffff", 0.18);
                stage.shake(Math.min(0.4, power * 0.03));
            },
            knockout: (x, y, tint) => {
                this.burst(x, y, 34, tintOf(tint), 9, 0.16, 0.9);
                this.ring(x, y, 1.8, tintOf(tint), 0.4);
                stage.shake(0.7);
            },
            swing: (x, y) => this.burst(x, y, 3, "#e8edf2", 1.5, 0.05, 0.18),
            grab: (x, y) => this.ring(x, y, 0.26, "#ffffff", 0.16),
            jump: (x, y) => this.burst(x, y, 6, "#e8edf2", 2, 0.09, 0.32),
            land: (x, y) => this.burst(x, y, 10, "#e8edf2", 3.4, 0.1, 0.4),
            bounce: (x, y) => { this.burst(x, y, 9, "#ff8fc0", 4, 0.1, 0.4); this.ring(x, y, 0.8, "#ff8fc0", 0.25); },
            shot: (x, y, angle, kick) => {
                this.burst(x, y, 4 + kick, "#ffd86b", 4 + kick * 0.4, 0.09, 0.16);
                this.burst(x + Math.cos(angle) * 0.2, y + Math.sin(angle) * 0.2, 1, "#ffffff", 0.5, 0.25 + kick * 0.03, 0.07);
                stage.shake(kick * 0.022);
            },
            clang: (x, y) => { this.burst(x, y, 12, "#bfe6ff", 8, 0.08, 0.25); this.ring(x, y, 1.3, "#ffffff", 0.2); stage.shake(0.15); },
            spark: (x, y) => this.burst(x, y, 8, "#ffe9a3", 5, 0.06, 0.24),
            fuse: (x, y) => this.burst(x, y, 10, "#ff9b3d", 3, 0.07, 0.4),
            blast: (x, y, radius) => {
                this.burst(x, y, 60, "#ff9b3d", 14, 0.28, 0.6);
                this.burst(x, y, 40, "#4a4f5c", 7, 0.36, 1.1, 0.1);
                this.ring(x, y, radius, "#fff2a8", 0.35);
                stage.shake(0.6);
            },
            appear: (x, y) => this.ring(x, y, 0.9, "#ffffff", 0.35),
            checkpoint: (x, y) => { this.burst(x, y + 0.8, 26, "#5fd38a", 6, 0.12, 0.8); this.ring(x, y, 1.6, "#5fd38a", 0.5); },
        });
    }

    private burst(x: number, y: number, count: number, color: string, speed: number, size: number, life: number, heavy = 1): void {
        for (let i = 0; i < count && this.specks.length < MOST; i++) {
            const way = Math.random() * Math.PI * 2, fast = speed * (0.3 + Math.random() * 0.7), full = life * (0.6 + Math.random() * 0.6);
            this.specks.push({
                x, y, z: 0.4, vx: Math.cos(way) * fast, vy: Math.sin(way) * fast + speed * 0.25, vz: (Math.random() - 0.3) * fast * 0.5,
                life: full, full, size: size * (0.6 + Math.random() * 0.8), heavy,
            });
            this.colors.push(new THREE.Color(color));
        }
    }

    private ring(x: number, y: number, size: number, color: string, life: number): void {
        const mesh = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 36), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }));
        mesh.position.set(x, y, 0.6);
        this.stage.scene.add(mesh);
        this.rings.push({ mesh, life, full: life, size });
    }

    update(seconds: number): void {
        for (let i = this.specks.length - 1; i >= 0; i--) {
            const s = this.specks[i]!;
            s.life -= seconds;
            if (s.life <= 0) {
                this.specks[i] = this.specks.at(-1)!;
                this.colors[i] = this.colors.at(-1)!;
                this.specks.pop();
                this.colors.pop();
                continue;
            }
            s.vy -= 16 * s.heavy * seconds;
            s.x += s.vx * seconds;
            s.y += s.vy * seconds;
            s.z += s.vz * seconds;
        }
        const at = new THREE.Matrix4();
        for (const [i, s] of this.specks.entries()) {
            const size = s.size * Math.sqrt(s.life / s.full);
            at.makeScale(size, size, size).setPosition(s.x, s.y, s.z);
            this.mesh.setMatrixAt(i, at);
            this.mesh.setColorAt(i, this.colors[i]!);
        }
        this.mesh.count = this.specks.length;
        this.mesh.instanceMatrix.needsUpdate = true;
        if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;

        for (let i = this.rings.length - 1; i >= 0; i--) {
            const ring = this.rings[i]!;
            ring.life -= seconds;
            if (ring.life <= 0) {
                ring.mesh.removeFromParent();
                ring.mesh.geometry.dispose();
                ring.mesh.material.dispose();
                this.rings.splice(i, 1);
                continue;
            }
            const gone = 1 - ring.life / ring.full;
            ring.mesh.scale.setScalar(ring.size * (0.3 + 0.7 * Math.sqrt(gone)));
            ring.mesh.material.opacity = 1 - gone;
        }
    }
}
