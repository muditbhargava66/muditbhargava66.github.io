const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/OBJLoader-Cm8VMkgE.js","assets/ShelfEngine-BH0j9tI2.js","assets/index-6QZMZo9L.js","assets/index-DYCN9pKh.css"])))=>i.map(i=>d[i]);
import{t as e}from"./index-6QZMZo9L.js";import{_ as t,a as n,f as r,g as i,h as a,u as o}from"./ShelfEngine-BH0j9tI2.js";var s=`/assets/stripe-press`;function c(e){return`${s}/${e}`}var l=`#include <map_pars_fragment>`,u=`#include <normal_fragment_maps>`,d=`${l}
uniform sampler2D stripeFoilMap;
uniform float stripeFoilOpacity;
uniform float stripeFoilDetail;`,f=`${u}
#ifdef USE_MAP
  float stripeFoilCoverage = clamp(
    texture2D(stripeFoilMap, vMapUv).r * stripeFoilOpacity,
    0.0,
    1.0
  );
  vec2 stripeFoilIndex = vec2(
    sin(-normal.y * stripeFoilDetail + vViewPosition.y * stripeFoilDetail / 10.0),
    cos(-normal.x * stripeFoilDetail + vViewPosition.x * stripeFoilDetail / 10.0)
  ) / 2.0;
  const vec2 stripeFoilUvSize = vec2(0.14, -0.19);
  stripeFoilIndex =
    vec2(0.0, 1.0) +
    stripeFoilUvSize / 2.0 +
    stripeFoilIndex * stripeFoilUvSize;
  vec3 stripeFoilColor = texture2D(map, stripeFoilIndex).rgb;
  diffuseColor.rgb = mix(
    diffuseColor.rgb,
    stripeFoilColor,
    stripeFoilCoverage
  );
#endif`;function p(e){if(!e.includes(l)||!e.includes(u))throw Error(`MeshPhysicalMaterial shader hooks are unavailable`);return e.replace(l,d).replace(u,f)}function m(e){let t=e.foilOpacity,n=e.foilDetail,r=typeof t==`number`&&Number.isFinite(t)?Math.min(1.5,Math.max(0,t)):0;return{enabled:r>0,opacity:r,detail:typeof n==`number`&&Number.isFinite(n)?Math.max(.1,n):1}}var h=-Math.PI/2,g=class{loaded=0;failures=0;disposed=!1;stripeTextureCache=new Map;stripeTextures=new Set;stripeGeometry=null;stripeGeometrySize=new t;books;renderer;onChange;onStatus;constructor(e,t,n,r){this.books=e,this.renderer=t,this.onChange=n,this.onStatus=r}async load(){try{this.onStatus(`Finishing the shelf`);let[n,r]=await Promise.all([fetch(`${s}/books.json`),fetch(`${s}/mesh/stripe-press-book.obj`)]);if(!n.ok||!r.ok)throw Error(`Stripe Press asset archive unavailable`);let i=await n.json(),{OBJLoader:a}=await e(async()=>{let{OBJLoader:e}=await import(`./OBJLoader-Cm8VMkgE.js`);return{OBJLoader:e}},__vite__mapDeps([0,1,2,3])),c=new a().parse(await r.text()).children.find(e=>e instanceof o);if(!c)throw Error(`Shared book mesh unavailable`);let l=c.geometry.clone();if(l.computeBoundingBox(),!l.boundingBox)throw Error(`Shared book bounds unavailable`);if(l.boundingBox.getSize(this.stripeGeometrySize),this.stripeGeometrySize.x<=0||this.stripeGeometrySize.y<=0||this.stripeGeometrySize.z<=0)throw Error(`Shared book bounds are invalid`);let u=l.boundingBox.getCenter(new t);if(l.translate(-u.x,-u.y,-u.z),l.computeBoundingBox(),this.disposed){l.dispose();return}this.stripeGeometry=l,await Promise.allSettled(i.map(e=>this.loadStripeBook(e))),this.onStatus(`${this.books.length} volumes ready`)}catch{this.onStatus(`${this.books.length} volumes ready`)}}textureFor(e,t=!1){if(!e?.local_file)return Promise.resolve(null);let n=e.local_file,r=this.stripeTextureCache.get(n);if(r)return r;let o=new i().loadAsync(c(n)).then(e=>this.disposed?(e.dispose(),null):(e.name=n,e.colorSpace=t?a:``,e.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy()),this.stripeTextures.add(e),e)).catch(()=>null);return this.stripeTextureCache.set(n,o),o}async loadStripeBook(e){let t=this.books.find(t=>t.data.id===e.slug);if(t&&this.stripeGeometry)try{let[i,a,s]=await Promise.all([this.textureFor(e.textures.diffuseMapCustom,!0),this.textureFor(e.textures.bumpMapCustom??e.textures.bumpMapBase),this.textureFor(e.textures.foilMap)]);if(!i||this.disposed)throw Error(`Missing cover texture for ${e.slug}`);let c=m(e.material),l=new r({name:`stripePressMaterial:${e.slug}`,map:i,bumpMap:a,bumpScale:Number(e.material.bumpScaleCustom??.035),metalnessMap:s,metalness:s?.22:.04,roughness:.68,clearcoat:.12,clearcoatRoughness:.55});s&&c.enabled&&(l.onBeforeCompile=e=>{e.uniforms.stripeFoilMap={value:s},e.uniforms.stripeFoilOpacity={value:c.opacity},e.uniforms.stripeFoilDetail={value:c.detail},e.fragmentShader=p(e.fragmentShader)},l.customProgramCacheKey=()=>`stripe-colored-foil-v1`,l.userData.stripeFoil={opacity:c.opacity,detail:c.detail});let u=new o(this.stripeGeometry,l);u.castShadow=!0,u.receiveShadow=!0;let d=new n;d.name=`stripePressEdition:${e.slug}`,d.add(u),d.rotation.y=h;let f=1.31+(t.index%5-2)*.018;d.scale.set(t.data.thickness/this.stripeGeometrySize.x,t.data.height/this.stripeGeometrySize.y,f/this.stripeGeometrySize.z),d.updateMatrixWorld(!0),d.userData.displaySize={width:f,height:t.data.height,thickness:t.data.thickness},d.userData.coverFacing=`+Z`,t.assetHolder.add(d),t.physical.visible=!1,t.titleDecal.visible=!1,t.textures.forEach(e=>e.dispose()),t.textures.length=0,this.loaded+=1,this.onChange()}catch{this.failures+=1}}dispose(){this.disposed=!0,this.stripeTextures.forEach(e=>e.dispose()),this.stripeTextureCache.clear(),this.stripeTextures.clear(),this.stripeGeometry?.dispose(),this.stripeGeometry=null}};export{g as StripeArchive};