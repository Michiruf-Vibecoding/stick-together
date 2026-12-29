// The picture, flat: the renderer, the backdrop and a camera that keeps everybody in view.
import * as THREE from "three";
import { Vec2 } from "@purrnet/cheetah";
import { LAYER, shape } from "./flat.js";

/** The colors of a level: sky above and below, ground and its top, and the hills behind. */
export type Theme = { high: string; low: string; ground: string; edge: string; far: string };

const THEMES: Theme[] = [
    { high: "#7fb6d9", low: "#dfeaf0", ground: "#4d6072", edge: "#6f8aa3", far: "#a9c6d8" },
    { high: "#d98a6a", low: "#f7dfc0", ground: "#5a4660", edge: "#8a6a86", far: "#d3a090" },
    { high: "#6fbfa5", low: "#e6f2dc", ground: "#3f6256", edge: "#62917d", far: "#a4d0b9" },
    { high: "#8f86d6", low: "#ecdff2", ground: "#4b4a78", edge: "#7472ad", far: "#b9b2de" },
    { high: "#6ea0d8", low: "#eef5fb", ground: "#56708e", edge: "#7f9dbf", far: "#b2cce6" },
];
export const themeOf = (level: number): Theme => THEMES[level % THEMES.length]!;

export class Stage {
    readonly renderer: THREE.WebGLRenderer;
    readonly scene = new THREE.Scene();
    readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 100);
    private readonly sky: THREE.ShaderMaterial;
    /** Hills behind the level, in two rows. Pale, so that nobody takes them for ground. */
    private readonly rows = [0.3, 0.6].map((mix) => ({ mix, root: new THREE.Group(), material: new THREE.MeshBasicMaterial() }));
    private readonly look = { x: 0, y: 2, high: 14 };
    private shaking = 0;

    constructor(readonly canvas: HTMLCanvasElement) {
        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
        this.renderer.setPixelRatio(Math.min(2, devicePixelRatio));

        this.sky = new THREE.ShaderMaterial({
            uniforms: { high: { value: new THREE.Color() }, low: { value: new THREE.Color() } },
            vertexShader: "varying float h; void main() { h = uv.y; gl_Position = vec4(position.xy, 0.9999, 1.0); }",
            fragmentShader: "uniform vec3 high; uniform vec3 low; varying float h; void main() { gl_FragColor = vec4(mix(low, high, h), 1.0); \n#include <colorspace_fragment>\n }",
            depthWrite: false,
        });
        const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.sky);
        backdrop.frustumCulled = false;
        backdrop.renderOrder = -1;
        this.scene.add(backdrop);
        for (const [row, { root, material }] of this.rows.entries()) {
            const points: [number, number][] = [[-90, -60]];
            for (let x = -90; x <= 90; x += 0.75) {
                points.push([x, (row ? -2.6 : 0.6) + Math.sin(x * 0.17 + row * 2) * 1.5 + Math.sin(x * 0.071 + row * 4 + 1) * 1.9]);
            }
            points.push([90, -60]);
            root.add(new THREE.Mesh(shape(points), material));
            root.position.z = LAYER.hills + row;
            this.scene.add(root);
        }
        this.setTheme(themeOf(0));
    }

    setTheme(theme: Theme): void {
        this.sky.uniforms.high!.value.set(theme.high);
        this.sky.uniforms.low!.value.set(theme.low);
        for (const { mix, material } of this.rows) material.color.set(theme.low).lerp(new THREE.Color(theme.far), mix);
    }

    shake(power: number): void {
        this.shaking = Math.min(0.8, this.shaking + power);
    }

    /** Moves the camera so that all of `points` are in view. An arena stands still on the screen as a whole. */
    follow(points: readonly THREE.Vector3[], arena: boolean, seconds: number): void {
        const width = this.canvas.clientWidth, height = this.canvas.clientHeight;
        const ratio = this.renderer.getPixelRatio();
        if (this.canvas.width !== Math.floor(width * ratio) || this.canvas.height !== Math.floor(height * ratio)) {
            this.renderer.setSize(width, height, false);
        }
        const aspect = width / Math.max(1, height);
        if (arena) {
            this.look.x = 0;
            this.look.y = 2.6;
            this.look.high = Math.max(14, 24 / aspect);
        } else if (points.length > 0) {
            const box = new THREE.Box3().setFromPoints(points as THREE.Vector3[]);
            const wide = box.max.x - box.min.x + 7, high = box.max.y - box.min.y + 6.5;
            const size = Math.min(30, Math.max(11, high, wide / aspect));
            const ease = 1 - Math.exp(-seconds * 3.2);
            this.look.x += ((box.min.x + box.max.x) / 2 - this.look.x) * ease;
            this.look.y += ((box.min.y + box.max.y) / 2 + 0.8 - this.look.y) * ease;
            this.look.high += (size - this.look.high) * (size > this.look.high ? ease : ease * 0.5);
        }
        const half = this.look.high / 2;
        this.camera.top = half;
        this.camera.bottom = -half;
        this.camera.right = half * aspect;
        this.camera.left = -half * aspect;
        this.camera.updateProjectionMatrix();
        this.shaking *= Math.exp(-seconds * 7);
        const jolt = () => (Math.random() - 0.5) * this.shaking;
        this.camera.position.set(this.look.x + jolt(), this.look.y + jolt(), 50);
        this.camera.updateMatrixWorld();
        // The rows behind come along a little, as if they were far away
        for (const { mix, root } of this.rows) root.position.x = this.look.x * (1 - mix * 0.4);
    }

    /** Where in the match a point of the screen is, from -1 to 1 each way. */
    toWorld(x: number, y: number): Vec2 {
        const at = new THREE.Vector3(x, y, 0).unproject(this.camera);
        return new Vec2(at.x, at.y);
    }

    /** Where on the page a place in the match is, in pixels. */
    toPage(at: THREE.Vector3): { x: number; y: number } {
        const p = at.clone().project(this.camera);
        return { x: (p.x + 1) / 2 * this.canvas.clientWidth, y: (1 - p.y) / 2 * this.canvas.clientHeight };
    }

    draw(): void {
        this.renderer.render(this.scene, this.camera);
    }
}
