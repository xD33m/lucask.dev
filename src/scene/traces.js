import * as THREE from 'three';
import { COLOR } from './kit.js';

/** Offsets a polyline sideways, keeping the corners mitred like a routed bus. */
function offset(points, d) {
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

/** Collects copper traces and turns them into one mesh whose shader sends pulses along the lines. */
export class Traces {
	position = [];
	data = [];
	index = [];
	pads = [];

	/** `group` selects the pulse channel; -1 is a trace that never lights up. */
	line(points, width, group = -1, seed = 0) {
		const left = offset(points, width / 2);
		const right = offset(points, -width / 2);
		let length = 0;
		points.forEach((p, i) => {
			if (i) length += Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]);
			const at = this.position.length / 3;
			this.position.push(left[i][0], 0, left[i][1], right[i][0], 0, right[i][1]);
			this.data.push(length, group, seed, length, group, seed);
			if (i) this.index.push(at - 2, at, at - 1, at - 1, at, at + 1);
		});
	}

	bus(points, lanes, group, { width = 0.42, pitch = 1.05 } = {}) {
		for (let i = 0; i < lanes; i++) {
			const lane = offset(points, (i - (lanes - 1) / 2) * pitch);
			this.line(lane, width, group, (i * 0.37) % 1);
			this.pads.push(lane[0], lane.at(-1));
		}
	}

	build(channels) {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
		g.setAttribute('aData', new THREE.Float32BufferAttribute(this.data, 3));
		g.setAttribute(
			'normal',
			new THREE.Float32BufferAttribute(this.position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3),
		);
		g.setIndex(this.index);

		const uniforms = {
			uTime: { value: 0 },
			uPower: { value: new Float32Array(channels) },
			uPulse: { value: new THREE.Color('#ffd27a') },
		};
		const mat = new THREE.MeshStandardMaterial({
			color: COLOR.trace,
			roughness: 0.36,
			metalness: 0.35,
			side: THREE.DoubleSide,
			polygonOffset: true,
			polygonOffsetFactor: -1,
		});
		mat.onBeforeCompile = (shader) => {
			Object.assign(shader.uniforms, uniforms);
			shader.vertexShader = shader.vertexShader
				.replace('#include <common>', '#include <common>\nattribute vec3 aData;\nvarying vec3 vData;')
				.replace('#include <begin_vertex>', '#include <begin_vertex>\nvData = aData;');
			shader.fragmentShader = shader.fragmentShader
				.replace(
					'#include <common>',
					`#include <common>
					varying vec3 vData;
					uniform float uTime;
					uniform float uPower[${channels}];
					uniform vec3 uPulse;`,
				)
				.replace(
					'#include <emissivemap_fragment>',
					`#include <emissivemap_fragment>
					if (vData.y > -0.5) {
						float power = uPower[int(vData.y + 0.5)];
						float head = fract(vData.x / 26.0 - uTime * 0.55 + vData.z);
						float pulse = smoothstep(0.72, 0.985, head) * (1.0 - smoothstep(0.985, 1.0, head));
						totalEmissiveRadiance += uPulse * (pulse * 2.2 + 0.07) * power;
					}`,
				);
		};
		const m = new THREE.Mesh(g, mat);
		m.position.y = 0.05;
		m.receiveShadow = true;
		return { mesh: m, uniforms };
	}
}
