// The shape the app relies on; engine.js itself is generated from the PWA.
import type { Engine } from '../types.ts';
declare function createEngine(shell?: Record<string, (...args: any[]) => unknown>): Engine;
export = createEngine;
