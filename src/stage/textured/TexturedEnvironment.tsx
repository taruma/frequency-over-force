import React, { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * Image-based lighting for the textured look, generated once from three's
 * built-in RoomEnvironment so nothing is fetched from the network. It gives the
 * brass, glass and polished floor something to reflect; the blueprint look keeps
 * its original studio lights and no environment.
 */
export const TexturedEnvironment: React.FC = () => {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const target = pmrem.fromScene(room, 0.04);
    const previousEnvironment = scene.environment;
    const previousIntensity = scene.environmentIntensity;

    scene.environment = target.texture;
    scene.environmentIntensity = 0.5;
    invalidate();

    return () => {
      scene.environment = previousEnvironment;
      scene.environmentIntensity = previousIntensity;
      target.dispose();
      room.dispose();
      pmrem.dispose();
      invalidate();
    };
  }, [gl, scene, invalidate]);

  return null;
};
