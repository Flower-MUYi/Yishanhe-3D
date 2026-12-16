import * as T from 'three'
import { mesh, glow, group, oval } from './forms'
import { rng, TAU, paper, mapOf } from './art'

// Integrate radiance along the local view ray. Eight corners of the bounding
// volume stay fixed, the rising density field and small drifting sparks move.
export function firelight(base: T.Group) {
  const heat = new T.ShaderMaterial({
    uniforms: { seconds: { value: 0 } },
    depthWrite: false,
    transparent: true,
    vertexShader: `
      varying vec3 source,entry;
      void main(){
        source=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
        entry=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec3 source,entry;
      uniform float seconds;
      float hash(vec3 s){
        vec3 p=fract(s*.1031);
        p+=dot(p,p.zyx+31.73);
        return fract((p.x+p.y)*p.z);
      }
      float noise(vec3 v){
        vec3 i=floor(v), d=fract(v);
        d=d*d*(3.-2.*d);
        vec3 a=vec3(1.,0.,0.),b=a.yxy,c=a.yyx;
        return mix(
          mix(mix(hash(i),hash(i+a),d.x),mix(hash(i+b),hash(i+a+b),d.x),d.y),
          mix(mix(hash(i+c),hash(i+a+c),d.x),mix(hash(i+b+c),hash(i+a+b+c),d.x),d.y),d.z);
      }
      void main(){
        vec3 dir=normalize(entry-source);
        vec3 p=entry+dir*.061*hash(floor(gl_FragCoord.xyz));
        float opacity=0.;
        vec3 energy=vec3(0.);
        for (int i=0;i<32;i++){
          if(p.y<0.||p.y>1.77||abs(p.x)>.78||abs(p.z)>.78||opacity>.997)break;
          vec2 q=p.xz+.07*p.y*vec2(sin(seconds*2.7-p.y*3.),cos(seconds*3.3+p.y));
          vec3 f=vec3(q*4.,1.24*p.y-2.4*seconds);
          float coals=.65*noise(f)+.24*noise(f*2.13)+.11*noise(f*4.18);
          float plume=1.-length(q)*1.54-p.y*.631+(coals-.56)*1.06;
          plume*=1.-smoothstep(1.41,1.75,p.y);
          float burn=smoothstep(.02,.52,plume);
          vec3 color=mix(vec3(.63,.011,.001),vec3(1.71,.283,.006),smoothstep(.04,.23,plume));
          color=mix(color,vec3(1.85,1.197,.305),smoothstep(.29,.66,plume));
          float a=(1.-opacity)*(.434*burn+.029*max(0.,.5+plume));
          opacity+=a;energy+=a*color;
          p+=dir*.066;
        }
        gl_FragColor=vec4(energy/max(opacity,.001),opacity);
        #include <colorspace_fragment>
      }
    `,
  })
  const volume = mesh(base, new T.BoxGeometry(1.56, 1.77, 1.56).translate(0, 0.885, 0), heat, 0, 0.78, 0)
  volume.castShadow = false
  const groupAsh = group(base),
    gold = glow('#ffd078'),
    amber = glow('#ff6520'),
    rand = rng(875)
  const ashes = Array.from({ length: 24 }, (_, i) => {
    const spark = oval(groupAsh, i % 3 ? gold : amber, [0.011, 0.027, 0.013], [0, 0, 0], 6)
    spark.castShadow = false
    return { spark, speed: rand() * 0.42 + 0.41, phase: rand(), angle: rand() * TAU }
  })
  return (ms: number) => {
    const t = (heat.uniforms.seconds.value = ms * 0.001)
    for (const { spark, speed, phase, angle } of ashes) {
      const a = (phase + t * speed) % 1
      const r = 0.42 + a * 0.21
      spark.scale.set(0.011, 0.027, 0.013).multiplyScalar(Math.sin(Math.PI * a))
      spark.position.set(
        Math.cos(angle + a) * r + 0.06 * Math.sin(t * 4),
        1.04 + a * 1.68,
        Math.sin(angle + a) * r
      )
      spark.rotation.x = t + angle
    }
  }
}

export function silk() {
  const c = paper(256, 512)
  const paint = c.createLinearGradient(0, 0, 256, 389)
  paint.addColorStop(0, '#59151c')
  paint.addColorStop(0.6, '#af2817')
  paint.addColorStop(1, '#78101a')
  c.fillStyle = paint
  c.fillRect(0, 0, 256, 512)
  c.lineWidth = 9
  c.strokeStyle = '#df9e51'
  c.strokeRect(9, 10, 237, 492)
  c.lineWidth = 3
  c.strokeRect(23, 26, 210, 460)
  c.translate(128, 236)
  for (let n = 0; n < 12; n++) {
    c.rotate(TAU / 12)
    c.beginPath()
    c.moveTo(-9, 58)
    c.lineTo(0, 93)
    c.lineTo(9, 58)
    c.stroke()
  }
  c.lineWidth = 7
  c.beginPath()
  c.arc(0, 0, 46, 0, TAU)
  c.stroke()
  c.fillStyle = '#e9ae59'
  c.beginPath()
  c.arc(0, 0, 27, 0, TAU)
  c.fill()
  for (const v of [-1, 1])
    for (let j = -2; j <= 2; j++) c.fillRect(j * 31 - 4, v * (132 + 9 * Math.abs(j)), 8, 27 * v)
  return mapOf(c)
}
