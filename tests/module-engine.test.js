import {test,expect} from 'bun:test';
import {blank,compile,serialize,deserialize} from '../src/model.js';
import {Engine} from '../src/engine.js';
test('IT sample-mode OFF survives project serialization and differs explicitly from QT release',()=>{
 const p=blank();p.samples=[{name:'loop',rate:48000,channels:1,pcm:new Int16Array(16).fill(16384),loop:{mode:'forward',start:0,end:16}}];p.patterns[0][0][0]=[60,0];p.patterns[0][1][0]=[-1,0];
 const run=project=>{const e=new Engine(48000);e.setBank(project.samples);e.start(compile(project,48000));const l=new Float32Array(6000),r=new Float32Array(6000);e.render(l,r);return {e,l};};
 expect(run(p).l[5999]).toBe(0);p.playback='it-sample-v1';const copy=deserialize(serialize(p));expect(copy.playback).toBe(p.playback);expect(run(copy).l[5999]).toBeCloseTo(.06,7);
 const {e}=run(copy);e.on(0,60,0);e.off(0);e.render(new Float32Array(64),new Float32Array(64));expect(e.live.active).toBe(0);expect(e.song.active).toBe(1);
});
