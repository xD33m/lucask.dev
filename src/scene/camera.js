import { clamp, mix, smooth } from './kit.js';

/** Follows a value like a damped spring: it starts and stops softly, also when the goal changes on the way. */
function follow(now, goal, speed, key, time, dt) {
	const w = 2 / time;
	const x = w * dt;
	const fade = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
	const gap = now[key] - goal[key];
	const step = (speed[key] + w * gap) * dt;
	speed[key] = (speed[key] - w * step) * fade;
	now[key] = goal[key] + (gap + step) * fade;
}

const FLIGHT = 0.3; // about 0.9 seconds until the camera rests
const HAND = 0.055; // close behind the pointer
const TRACK = 0.1; // follows the scrolling page, and evens out its steps
const PLACE = ['x', 'y', 'z', 'yaw', 'pitch', 'zoom'];
const FRAMING = ['right', 'lift'];
const NEAREST = Math.log(34);

/**
 * The camera of the board. It looks at a point from a direction and a distance (`zoom` is its logarithm).
 * Visitors can take over at any time: touching it during a flight stops the flight where it is.
 */
export class Rig {
	now = {};
	goal = {};
	home = {};
	hop = 0;
	flying = false;
	#tracking = false;
	/** True once a visitor has changed the view. */
	moved = false;
	#speed = Object.fromEntries([...PLACE, ...FRAMING].map((k) => [k, 0]));

	/** Goes to a place, on the shorter way round. `cut` shows it at once. */
	fly(place, cut) {
		const turns = cut ? 0 : Math.round((this.now.yaw - place.yaw) / (Math.PI * 2));
		this.goal = { ...place, yaw: place.yaw + turns * Math.PI * 2 };
		this.moved = false;
		this.flying = !cut;
		this.#tracking = false;
		if (!cut) return;
		this.now = { ...this.goal };
		for (const k in this.#speed) this.#speed[k] = 0;
		this.hop = 0;
	}

	/** A place on the way from `a` to `b`, `t` from 0 to 1. Between far places the way leads a little higher. */
	track(a, b, t) {
		const s = mix(t, smooth(0, 1, t), 0.6);
		const turns = Math.round((a.yaw - b.yaw) / (Math.PI * 2));
		const goal = {};
		for (const k of [...PLACE, ...FRAMING]) goal[k] = mix(a[k], k === 'yaw' ? b.yaw + turns * Math.PI * 2 : b[k], s);
		const reach = Math.exp(goal.zoom);
		const rise = Math.hypot(b.x - a.x, b.z - a.z) * 0.4 * clamp(1.6 - (2 * reach) / Math.exp(this.home.zoom));
		goal.zoom = Math.log(reach + rise * Math.sin(Math.PI * s));
		goal.yaw += Math.round((this.now.yaw - goal.yaw) / (Math.PI * 2)) * Math.PI * 2;
		this.goal = goal;
		this.moved = this.flying = false;
		this.#tracking = true;
	}

	/** Changes only how much room the text gets, and leaves the camera to the visitor. */
	reframe({ right, lift }) {
		Object.assign(this.goal, { right, lift });
	}

	#take() {
		if (this.flying) for (const k of PLACE) this.goal[k] = this.now[k];
		this.flying = this.#tracking = false;
		this.moved = true;
	}

	turn(yaw, pitch) {
		this.#take();
		this.goal.yaw += yaw;
		this.goal.pitch = clamp(this.goal.pitch + pitch, 0.08, 1.4);
	}

	/** Moves over the board, in board units, as seen from the camera. */
	pan(right, forward) {
		this.#take();
		const { yaw } = this.goal;
		this.goal.x += Math.cos(yaw) * right - Math.sin(yaw) * forward;
		this.goal.z += -Math.sin(yaw) * right - Math.cos(yaw) * forward;
		this.#keepOnBoard();
	}

	/** Multiplies the distance. The point `at` on the board stays where it is on the screen. */
	zoom(factor, at) {
		this.#take();
		const { goal, home } = this;
		const zoom = clamp(goal.zoom + Math.log(factor), NEAREST, home.zoom + 0.15);
		const k = Math.exp(zoom - goal.zoom);
		goal.zoom = zoom;
		if (at) for (const axis of ['x', 'y', 'z']) goal[axis] = at[axis] + (goal[axis] - at[axis]) * k;
		goal.y = clamp(goal.y, 0, 12);
		this.#keepOnBoard();
	}

	/** The further away, the closer the view stays to the middle, so that nobody loses the board. */
	#keepOnBoard() {
		const { goal, home } = this;
		const room = clamp(1.35 - Math.exp(goal.zoom - home.zoom), 0.12, 1);
		goal.x = clamp(goal.x, home.x - 112 * room, home.x + 112 * room);
		goal.z = clamp(goal.z, home.z - 80 * room, home.z + 80 * room);
	}

	update(dt) {
		const { now, goal, home } = this;
		for (const k of PLACE) follow(now, goal, this.#speed, k, this.flying ? FLIGHT : this.#tracking ? TRACK : HAND, dt);
		for (const k of FRAMING) follow(now, goal, this.#speed, k, this.#tracking ? TRACK : FLIGHT, dt);
		// a flight between two far places rises a little on the way
		const way = Math.hypot(goal.x - now.x, goal.z - now.z);
		const rise = this.flying ? way * 0.5 * clamp(1.6 - 2 * Math.exp(now.zoom - home.zoom)) : 0;
		this.hop += (rise - this.hop) * (1 - Math.exp(-7 * dt));
		if (this.flying && way < 0.05 && Math.abs(goal.zoom - now.zoom) < 0.001) this.flying = false;
	}

	/** True until the picture stands still. */
	get moving() {
		return this.hop > 0.02 || [...PLACE, ...FRAMING].some((k) => Math.abs(this.goal[k] - this.now[k]) > (k.length === 1 ? 0.02 : 0.0004));
	}

	get distance() {
		return Math.exp(this.now.zoom) + this.hop;
	}

	/** 1 where the whole board is in view, less when closer. */
	get share() {
		return this.distance / Math.exp(this.home.zoom);
	}
}
