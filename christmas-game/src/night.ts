import * as T from 'three'

export function night(scene: T.Scene) {
  const sky = new T.Mesh(
    new T.SphereGeometry(750, 48, 36),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { time: { value: 0 }, dawn: { value: 0 } },
      vertexShader: `varying vec3 dir;
    void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 dir; uniform float time,dawn;
    float h(vec2 p){return fract(sin(dot(p,vec2(15.17,81.79)))*45328.77);}
    void main(){
      vec3 d=normalize(dir);float y=max(0.,d.y);
      vec3 col=mix(vec3(.24,.112,.24),vec3(.018,.047,.163),smoothstep(-.04,.15,d.y));
      col=mix(col,vec3(.004,.008,.050),smoothstep(.1,.53,y));
      float a=atan(d.x,-d.z),t=time*.07;
      for(int i=0;i<2;i++){
        float s=a*5.+float(i)*2.;
        float offset=.178+.069*sin(s+t)+.04*sin(s*2.7+t*.7)+.018*sin(5.*s-t)+float(i)*.116;
        float yy=y-offset;
        float light=smoothstep(-.04,.026,yy)*exp(-max(yy,0.)*12.)*(.64+.23*sin(55.*s+t)+.13*sin(121.*s+t));
        col+=light*mix(vec3(.028,.5,.41),vec3(.18,.056,.33),.5+.5*sin(s*1.4))* (.75+.25*sin(s*.57+t));
      }
      vec2 p=d.xz/(y+.18)*87.;
      float spark=h(floor(p));float r=length(fract(p)-.5);
      col+=vec3(1.2,1.25,1.5)*step(.975,spark)*(1.-smoothstep(.02,.19,r))*(.75+.25*sin(time*2.+spark*2124.))*smoothstep(.06,.25,y);
      float m=length(d-normalize(vec3(.394,.211,-1.)));
      col+=vec3(1.,.82,.51)*(.12*exp(-9.*m)+.41*exp(-25.*m)+1.8*(1.-smoothstep(.041,.042,m)));
      col+=vec3(1.,.38,.16)*dawn*exp(-y*6.);
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`,
    }),
  )
  sky.renderOrder = -100
  scene.add(sky)
  let seed = 215
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  for (let j = 0; j < 3; j++) {
    const pos: number[] = [],
      colors: number[] = []
    const peak = (a: number, r: number, y: number) => new T.Vector3(Math.sin(a) * r, y, Math.cos(a) * r)
    for (let i = 0; i < 52; i++) {
      const a = ((i + random()) * 2 * Math.PI) / 52,
        r = 270 + 75 * j + random() * 30,
        y = 13 + random() * 23 + j * 18
      const tip = peak(a, r, y),
        c = new T.Color(['#192356', '#2b3878', '#4b4c87'][j])
      const count = 7,
        foot = Array.from({ length: count }, (_, k) =>
          peak((k * 2 * Math.PI) / count, 42 + random() * 52, -6).add(new T.Vector3(tip.x, 0, tip.z)),
        )
      const mid = foot.map((x) => x.clone().lerp(tip, 0.48 + 0.33 * random()))
      for (let k = 0; k < count; k++) {
        const l = (k + 1) % count
        const tri = (a: T.Vector3, b: T.Vector3, d: T.Vector3, col: T.Color) => {
          pos.push(...a.toArray(), ...b.toArray(), ...d.toArray())
          for (let f = 0; f < 3; f++) colors.push(...col.toArray())
        }
        const hue = c.clone().multiplyScalar(0.64 + random() * 0.62)
        tri(foot[k], foot[l], mid[k], hue)
        tri(mid[k], mid[l], foot[l], hue)
        tri(mid[k], mid[l], tip, hue.clone().lerp(new T.Color(0x92b0fd), 0.14 + 0.3 * random()))
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    scene.add(
      new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false })),
    )
  }
  const flakes = new Float32Array(2700 * 3)
  for (let i = 0; i < flakes.length; i++) flakes[i] = random() * 52
  const flakeGeo = new T.BufferGeometry()
  flakeGeo.setAttribute('position', new T.BufferAttribute(flakes, 3))
  const snow = new T.Points(
    flakeGeo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time: { value: 0 }, px: { value: 1 } },
      vertexShader: `uniform float time,px;varying float alpha;
      void main(){vec3 v=position+vec3(sin(time+position.y)*.55+time*.43,-time*(1.+position.x*.016),.2*time);
      vec3 p=mod(v-cameraPosition+26.,52.)-26.;
      vec4 mv=viewMatrix*vec4(cameraPosition+p,1.);
      gl_PointSize=clamp(px*44./max(1.,-mv.z),1.,px*7.);
      alpha=(1.-smoothstep(12.,25.,length(p)))*smoothstep(.25,2.8,length(p));
      gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `varying float alpha;void main(){gl_FragColor=vec4(.91,.96,1.,alpha*(1.-smoothstep(.14,.5,length(gl_PointCoord-.5)))*.93);}`,
    }),
  )
  snow.frustumCulled = false
  scene.add(snow)
  return (camera: T.Camera, t: number, finale: number, scale: number) => {
    sky.position.copy(camera.position)
    sky.material.uniforms.time.value = t
    sky.material.uniforms.dawn.value = finale
    snow.material.uniforms.time.value = t
    snow.material.uniforms.px.value = scale
  }
}
