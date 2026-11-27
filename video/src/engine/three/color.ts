import * as THREE from "three";

/** Colour pushed above 1.0 so the bloom pass picks it up. */
export const hot = (color: string | THREE.Color, k = 6) => new THREE.Color(color).multiplyScalar(k);

export const mix = (a: string, b: string, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t);
