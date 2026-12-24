import * as T from "three";
import { makeAirliner } from "./airliner";
import { flyby } from "./overHorizon";

// A second camera sees the airframe from above, with the key light on the
// same side as the sunrise. Share the robot's renderer and film clock.
export function flightPass(renderer: T.WebGLRenderer) {
  const aircraft = makeAirliner();
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(33, 1, .5, 50);
  camera.position.z = 24;
  const key = new T.DirectionalLight(0xffddac, 1.80);
  key.position.set(-5, 6, 1.6);
  const rim = new T.DirectionalLight(0xaceddb, .66);
  rim.position.set(1, 2, -4);
  scene.add(aircraft, key, rim, new T.HemisphereLight(0xd7e4db, 0x295149, 1.02));
  const film = new T.WebGLRenderTarget(256, 256, { samples: 4 });
  const box = new T.Vector4();
  const uniforms = {
    planeImage: { value: film.texture },
    flightBox: { value: box },
    flightMix: { value: 0 },
    flightSoftness: { value: 0 },
  };
  let warm = false;
  function render(seconds:number, x:number, y:number, r:number, width:number, height:number) {
    const pose = flyby(seconds,r,width);
    uniforms.flightMix.value = pose?.opacity ?? 0;
    if (!pose && warm) return;
    if (pose) {
      aircraft.rotation.set(pose.bank, pose.yaw, pose.heading, "ZYX");
      const span = pose.length * 1.425;
      // Angular blur in the lens, expressed in the miniature film's UVs.
      uniforms.flightSoftness.value = ((width < 700 ? .66 : .87) + .22*Math.abs(pose.yaw))/span;
      key.intensity = 1.32 + .65 * Math.sin(Math.PI*pose.phase);
      box.set((x+pose.x)/width,1-(y+pose.y)/height,width/span,height/span);
    }
    // Compile the material under black so no shader links during the pass.
    renderer.setRenderTarget(film);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    warm = true;
  }
  function dispose() {
    for (const part of aircraft.children) {
      if (part instanceof T.Mesh) {
        part.geometry.dispose();
        part.material.dispose();
      }
    }
    film.dispose();
  }
  return { uniforms, render, dispose };
}
