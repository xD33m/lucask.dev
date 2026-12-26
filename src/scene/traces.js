import * as THREE from 'three';
import { COLOR, finish } from './kit.js';

/** Offsets a polyline sideways, keeping the corners mitred like a routed bus. */
export function offset(points, d) {
	return points.map((p, i) => {
		const a = points[Math.max(i - 1, 0)];
		const b = points[Math.min(i + 1, points.length - 1)];
		const n1 = normal(i ? a : p, i ? p : b);
		const n2 = normal(i < points.length - 1 ? p : a, i < points.length - 1 ? b : p);
		const k = 1 + n1[0] * n2[0] + n1[1] * n2[1];
		return [p[0] + ((n1[0] + n2[0]) / k) * d, p[1] + ((n1[1] + n2[1]) / k) * d];
	});
}

function normal(a, b) {
	const [x, z] = [b[0] - a[0], b[1] - a[1]];
	const l = Math.hypot(x, z) || 1;
	return [-z / l, x / l];
}

/**
 * Collects copper traces and turns them into one mesh. Each trace is a low ridge with sloped edges, because the
 * solder mask flows over the copper. The shader sends pulses along the lines.
 */
export class Traces {
	position = [];
	slope = [];
	data = [];
	index = [];
	pads = [];
	lines = [];

	/** `group` selects the pulse channel; -1 is a trace that never lights up. */
	line(points, width, group = -1, seed = 0) {
		this.lines.push({ points, width });
		const height = 0.07;
		const rows = [[0.5, 0, 0.85], [0.3, height, 0.25], [-0.3, height, -0.25], [-0.5, 0, -0.85]].map(([side, y, tilt]) => ({
			y, tilt, at: offset(points, side * (width + 0.12)),
		}));
		let length = 0;
		points.forEach((p, i) => {
			if (i) length += Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]);
			const n = normal(points[Math.max(i - 1, 0)], points[Math.min(i + 1, points.length - 1)]);
			const first = this.position.length / 3;
			for (const { y, tilt, at } of rows) {
				this.position.push(at[i][0], y, at[i][1]);
				const l = Math.hypot(1, tilt);
				this.slope.push((n[0] * tilt) / l, 1 / l, (n[1] * tilt) / l);
				this.data.push(length, group, seed, 1 - Math.abs(tilt));
			}
			if (!i) return;
			for (let k = 0; k < 3; k++) {
				const [a, b, c, d] = [first - 4 + k, first - 3 + k, first + k, first + 1 + k];
				this.index.push(a, c, b, b, c, d);
			}
		});
	}

	bus(points, lanes, group, { width = 0.4, pitch = 1.05 } = {}) {
		for (let i = 0; i < lanes; i++) {
			const lane = offset(points, (i - (lanes - 1) / 2) * pitch);
			this.line(lane, width, group, (i * 0.37) % 1);
			this.pads.push(lane[0], lane.at(-1));
		}
	}

	build(channels) {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
		g.setAttribute('normal', new THREE.Float32BufferAttribute(this.slope, 3));
		g.setAttribute('aData', new THREE.Float32BufferAttribute(this.data, 4));
		g.setIndex(this.index);

		const uniforms = {
			uTime: { value: 0 },
			uPower: { value: new Float32Array(channels) },
			uPulse: { value: new THREE.Color('#ffc766') },
		};
		const mat = new THREE.MeshStandardMaterial({ color: COLOR.trace, roughness: 0.3, metalness: 0.25, side: THREE.DoubleSide });
		mat.onBeforeCompile = (shader) => {
			Object.assign(shader.uniforms, uniforms);
			shader.vertexShader = shader.vertexShader
				.replace('#include <common>', '#include <common>\nattribute vec4 aData;\nvarying vec4 vData;')
				.replace('#include <begin_vertex>', '#include <begin_vertex>\nvData = aData;');
			shader.fragmentShader = shader.fragmentShader
				.replace(
					'#include <common>',
					`#include <common>
					varying vec4 vData;
					uniform float uTime;
					uniform float uPower[${channels}];
					uniform vec3 uPulse;
					uniform vec4 uWave;`,
				)
				.replace(
					'#include <emissivemap_fragment>',
					`#include <emissivemap_fragment>
					float ring = (distance(vSpot.xz, uWave.xy) - uWave.z) / 5.0;
					totalEmissiveRadiance += uPulse * exp(-ring * ring) * uWave.w * 5.0 * smoothstep(.2, .7, vData.w);
					if (vData.y > -0.5) {
						float power = uPower[int(vData.y + 0.5)];
						float head = fract(vData.x / 30.0 - uTime * 0.42 + vData.z);
						float pulse = pow(smoothstep(0.45, 0.985, head), 4.0) * (1.0 - smoothstep(0.985, 1.0, head));
						totalEmissiveRadiance += uPulse * smoothstep(.2, .7, vData.w) * (pulse * 5.0 + 0.035) * power;
					}`,
				);
		};
		const m = new THREE.Mesh(g, finish(mat, { gloss: 0.3, relief: 0 }));
		m.position.y = 0.01;
		m.receiveShadow = true;
		return { mesh: m, uniforms };
	}
}
