import * as THREE from 'three';

export const TiltShiftShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uBlurAmount: { value: 2.2 },
    uFocusY: { value: 0.52 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uBlurAmount;
    uniform float uFocusY;
    varying vec2 vUv;

    void main() {
      float dist = abs(vUv.y - uFocusY);
      float blurFactor = smoothstep(0.16, 0.48, dist) * uBlurAmount;

      if (blurFactor <= 0.05) {
        gl_FragColor = texture2D(tDiffuse, vUv);
        return;
      }

      vec2 texel = blurFactor / uResolution;
      vec4 sum = vec4(0.0);
      sum += texture2D(tDiffuse, vUv + vec2(-1.5, -1.5) * texel) * 0.09;
      sum += texture2D(tDiffuse, vUv + vec2( 0.0, -1.8) * texel) * 0.12;
      sum += texture2D(tDiffuse, vUv + vec2( 1.5, -1.5) * texel) * 0.09;
      sum += texture2D(tDiffuse, vUv + vec2(-1.8,  0.0) * texel) * 0.12;
      sum += texture2D(tDiffuse, vUv) * 0.16;
      sum += texture2D(tDiffuse, vUv + vec2( 1.8,  0.0) * texel) * 0.12;
      sum += texture2D(tDiffuse, vUv + vec2(-1.5,  1.5) * texel) * 0.09;
      sum += texture2D(tDiffuse, vUv + vec2( 0.0,  1.8) * texel) * 0.12;
      sum += texture2D(tDiffuse, vUv + vec2( 1.5,  1.5) * texel) * 0.09;
      gl_FragColor = sum;
    }
  `,
};
