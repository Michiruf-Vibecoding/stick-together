// Flat shapes: everything on the screen is made of these. There is no light and no depth; what lies in front is only a
// matter of layers.
import * as THREE from "three";

/** What is drawn over what. A fighter needs some room for its own parts, so each has a layer to itself. */
export const LAYER = { hills: -20, zone: -3, rope: -2, block: 0, prop: 0.5, fighter: 1, item: 5, shot: 6, effect: 7 };

export const paint = (color: THREE.ColorRepresentation) => new THREE.MeshBasicMaterial({ color });

/** A flat shape through these points. */
export function shape(points: [x: number, y: number][]): THREE.ShapeGeometry {
    return new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))));
}

export function box(w: number, h: number, material: THREE.Material, x = 0, y = 0): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    mesh.position.set(x, y, 0);
    return mesh;
}

export function disc(radius: number, material: THREE.Material, x = 0, y = 0): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 36), material);
    mesh.position.set(x, y, 0);
    return mesh;
}

/** Lies along x, `front` high at the right end and `back` at the left one. */
export function taper(front: number, back: number, long: number, material: THREE.Material, x = 0, y = 0): THREE.Mesh {
    const mesh = new THREE.Mesh(shape([[-long / 2, -back / 2], [long / 2, -front / 2], [long / 2, front / 2], [-long / 2, back / 2]]), material);
    mesh.position.set(x, y, 0);
    return mesh;
}

/** One thing out of several shapes, each drawn over the ones before. */
export function stack(layer: number, ...parts: THREE.Object3D[]): THREE.Group {
    parts.forEach((part, i) => { part.position.z = layer + i * 0.01; });
    return new THREE.Group().add(...parts);
}
