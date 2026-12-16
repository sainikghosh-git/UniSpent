import { probe } from './monitor/index.mjs';
if (!(await probe())) process.exitCode = 1;
