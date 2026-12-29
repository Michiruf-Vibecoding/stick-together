// The picture: the renderer, the light, the backdrop and a camera that keeps everybody in view.
import * as THREE from "three";
import { Vec2 } from "@purrnet/cheetah";

/** The colors of a level: sky above and below, ground, and the hills behind. */
export type Theme = { high: string; low: string; ground: string; far: string };

const THEMES: Theme[] = [
    { high: "#7fb6d9", low: "#dfeaf0", ground: "#4d6072", far: "#a9c6d8" },
    { high: "#d98a6a", low: "#f7dfc0", ground: "#5a4660", far: "#d3a090" },
    { high: "#6fbfa5", low: "#e6f2dc", ground: "#3f6256", far: "#a4d0b9" },
    { high: "#8f86d6", low: "#ecdff2", ground: "#4b4a78", far: "#b9b2de" },
    { high: "#6ea0d8", low: "#eef5fb", ground: "#56708e", far: "#b2cce6" },
];
export const themeOf = (level: number): Theme => THEMES[level % THEMES.length]!;

export class Stage {
    readonly renderer: THREE.WebGLRenderer;
    readonly scene = new THREE.Scene();
    readonly camera = new THREE.PerspectiveCamera(32, 1, 1, 200);
    private readonly sun = new THREE.DirectionalLight("#fff6e6", 2.4);
    private readonly sky: THREE.ShaderMaterial;
    private readonly hills = new THREE.MeshBasicMaterial();
    private readonly look = { x: 0, y: 2, high: 14 };
    private shaking = 0;

    constructor(readonly canvas: HTMLCanvasElement) {
        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
        this.renderer.setPixelRatio(Math.min(2, devicePixelRatio));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFShadowMap;
        this.scene.add(new THREE.HemisphereLight("#ffffff", "#8894a8", 1.9), this.sun, this.sun.target);
        this.sun.castShadow = true;
        this.sun.shadow.mapSize.set(2048, 2048);
        this.sun.shadow.bias = -0.0008;
        this.sun.shadow.normalBias = 0.03;
        const area = this.sun.shadow.camera;
        area.left = -30; area.right = 30; area.top = 24; area.bottom = -24; area.near = 1; area.far = 80;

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
        // Blocks far behind, so that a moving camera shows depth
        for (let i = 0; i < 26; i++) {
            const high = 8 + ((i * 7919) % 13);
            const hill = new THREE.Mesh(new THREE.BoxGeometry(5 + ((i * 31) % 5), high + 40, 2), this.hills);
            hill.position.set((i - 13) * 6.5, -36 + high / 2, -30 - ((i * 17) % 9));
            this.scene.add(hill);
        }
        this.setTheme(themeOf(0));
    }

    setTheme(theme: Theme): void {
        this.sky.uniforms.high!.value.set(theme.high);
        this.sky.uniforms.low!.value.set(theme.low);
        this.hills.color.set(theme.far);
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
            this.camera.aspect = width / Math.max(1, height);
            this.camera.updateProjectionMatrix();
        }
        if (arena) {
            this.look.x = 0;
            this.look.y = 2.6;
            this.look.high = Math.max(14, 24 / this.camera.aspect);
        } else if (points.length > 0) {
            const box = new THREE.Box3().setFromPoints(points as THREE.Vector3[]);
            const wide = box.max.x - box.min.x + 7, high = box.max.y - box.min.y + 6.5;
            const size = Math.min(30, Math.max(11, high, wide / this.camera.aspect));
            const ease = 1 - Math.exp(-seconds * 3.2);
            this.look.x += ((box.min.x + box.max.x) / 2 - this.look.x) * ease;
            this.look.y += ((box.min.y + box.max.y) / 2 + 0.8 - this.look.y) * ease;
            this.look.high += (size - this.look.high) * (size > this.look.high ? ease : ease * 0.5);
        }
        const away = this.look.high / 2 / Math.tan(this.camera.fov * Math.PI / 360);
        this.shaking *= Math.exp(-seconds * 7);
        const jolt = () => (Math.random() - 0.5) * this.shaking;
        this.camera.position.set(this.look.x + jolt(), this.look.y + away * 0.07 + jolt(), away);
        this.camera.lookAt(this.look.x, this.look.y, 0);
        this.camera.updateMatrixWorld();
        this.sun.position.set(this.look.x - 9, this.look.y + 24, 18);
        this.sun.target.position.set(this.look.x, this.look.y, 0);
    }

    /** Where in the match a point of the screen is, from -1 to 1 each way. */
    toWorld(x: number, y: number): Vec2 {
        const ray = new THREE.Vector3(x, y, 0.5).unproject(this.camera).sub(this.camera.position);
        const far = -this.camera.position.z / ray.z;
        return new Vec2(this.camera.position.x + ray.x * far, this.camera.position.y + ray.y * far);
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
