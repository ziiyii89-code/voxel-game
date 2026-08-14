import { registerHooks } from 'node:module';

const stub = new URL('./three-mock.mjs', import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'three') return { url: stub, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});

const { generateCourse } = await import('../src/course.js');
const { jumpBudget } = await import('../src/pathfind.js');

const budget = jumpBudget(0.52);
const course = generateCourse(12345);
const v = course.verify;

console.log('jumpBudget', budget);
console.log('allJumpsOk', v.allJumpsOk, 'jumpCount', v.jumpCount);
console.log('failedJumps', v.jumps.filter((j) => !j.ok).slice(0, 20));
console.log('mazeSolvable', v.mazeSolvable, v.maze);
console.log('voxelPathOk', v.voxelPathOk, 'length', v.voxelPathLength, 'hops', v.voxelHops, 'climbs', v.voxelClimbs, 'swims', v.voxelSwims, 'reason', v.voxelReason, 'reached', v.reachedCount, 'maxY', v.maxYReached);
console.log('firstUnreachable', v.firstUnreachable, 'finishReached', v.finishReached, 'finishAt', v.finishAt);
console.log('checkpoints', v.checkpointCount, 'onPath', v.checkpointsOnPath, 'missing', v.missingCheckpoints);
console.log('sequenceReachable', v.sequenceReachable);
console.log('overlayBlocks', v.overlayBlocks, 'finishY', v.finishY);
console.log('zones', v.zones);
console.log('segmentTypes', v.segments.reduce((acc, s) => { acc[s.type] = (acc[s.type] || 0) + 1; return acc; }, {}));
console.log('route', v.segments.filter((s) => s.type === 'hop' || s.type === 'climb' || s.type === 'checkpoint').map((s) => {
  if (s.type === 'hop') return `hop gap=${s.gap} rise=${s.rise} -> (${s.x},${s.y},${s.z})`;
  if (s.type === 'climb') return `climb H=${s.h} -> (${s.x},${s.y},${s.z})`;
  return `CP ${s.name} (${s.x},${s.y},${s.z})`;
}).join('\n'));

if (!v.voxelPathOk || !v.allJumpsOk || !v.mazeSolvable || !v.checkpointsOnPath) {
  process.exitCode = 1;
}
