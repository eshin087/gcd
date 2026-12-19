export const vert = `
 attribute vec3 along;
 attribute vec4 brush;
 attribute vec2 lane;
 varying vec4 signal;
 varying float sceneDistance;
 uniform vec2 uRes;
 void main(){
   vec4 p=viewMatrix*vec4(position,1.);
   float z=max(.1,-p.z);
   vec3 t=mat3(viewMatrix)*along;
   vec2 d=t.xy+t.z*p.xy/z;
   vec2 perp=vec2(-d.y,d.x)/max(length(d),.00001);
   // Widen subpixel hairlines in projection. The surface retains the
   // sampled width, view angle and depth of the actual cutting plane.
   float pixel=2.*z/max(projectionMatrix[1][1]*uRes.y,1.);
   p.xy+=perp*brush.y*lane.y*pixel*clamp(uRes.y/615.,.93,2.65);
   gl_Position=projectionMatrix*p;
   signal=brush;
   sceneDistance=-p.z;
 }
`;
export const frag = `
 varying vec4 signal;
 varying float sceneDistance;
 uniform vec2 uRes, first, last;
 uniform float uNear, uFar;
 uniform int weight;
 uniform sampler2D uDepth;
 float depth(float d){
   return (2.*uNear*uFar)/(uFar+uNear-(d*2.-1.)*(uFar-uNear));
 }
 void main(){
   vec2 at=gl_FragCoord.xy;
   vec2 dir=last-first;
   vec2 off=at-first-dir*clamp(dot(at-first,dir)/max(1.,dot(dir,dir)),0.,1.);
   float zoom=max(.86,uRes.y/540.);
   float unmask=smoothstep(1.72*zoom,5.2*zoom,length(off));
   float fromFloor=depth(texture2D(uDepth,at/uRes).r)-sceneDistance;
   float fade=smoothstep(.001,.19,fromFloor)*unmask;
   float v=signal.y,k=signal.z,alpha=signal.w;
vec3 ink;
   float y=clamp(abs(v),0.,1.);
    float fringe=1.-smoothstep(.19,1.,y);

 if(weight==0){
      float fork=smoothstep(2.,2.76,k);
     float current=1.-smoothstep(.018,.265,y);
     float air=1.-smoothstep(.068,.722,y);
     alpha*=(.895-.09*fork)*current+(.085+.018*fork)*air+.009*fringe;
     vec3 frost=mix(vec3(.799,.947,1.14),vec3(.282,.698,1.23),fork);
     ink=mix(frost,vec3(.064,.372,1.08),smoothstep(.025,.335,y));
}else{
     float split=smoothstep(2.,2.72,k);
     float wire=1.-smoothstep(.021,.288-.035*split,y);
     float corona=1.-smoothstep(.075,.775,y);
     alpha*=.925*wire+(weight==2?.071:.106)*corona+(weight==2?.005:.011)*fringe;
     vec3 core=mix((weight==2?vec3(.655,.914,1.24):vec3(.742,.933,1.235)),vec3(.256,.684,1.29),split);
     ink=mix(core,vec3(.065,.328,1.15),smoothstep(.04,.359,y));
}
   float a=alpha*fade;
   if(!(a>=.0014)||isinf(a)||isnan(a))discard;
   gl_FragColor=vec4(ink*a,a);
 }
`;
