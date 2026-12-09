(()=>{
 if(document.body.classList.contains('cover'))return;
 document.body.classList.add('immersive');
 const room=document.querySelector('.room'), bg=document.querySelector('.room-backdrop'),dock=document.querySelector('.room-dock'), reduced=matchMedia('(prefers-reduced-motion: reduce)'), coarse=matchMedia('(pointer: coarse)');
 let canvas = document.querySelector('#water');
 const photo = new Image();
 let painter = null, still = null, shoreline = 0, sourceScale = 1, pageVisible = true;
 let renderer = '', fallbackReason = '';
 const positions=new Float32Array(8*4);let slot=0,lastInject=0,lastX=0,lastY=0,gl,program,tex,textureReady=false,active=true,raf=0,manualPaused=false,inView=true,animationTime=0,lastTick=performance.now();
 const heading=document.querySelector('.room-heading');
 function waterStatus(state,reason){canvas.dataset.waterState=state;room.dataset.waterState=state;if(reason || fallbackReason)canvas.dataset.waterReason=reason || fallbackReason;else delete canvas.dataset.waterReason;}
 waterStatus('initializing');
 function canAnimate(){return active&&textureReady&&pageVisible&&inView&&!manualPaused&&!document.hidden&&!reduced.matches&&!viewer.open&&!document.body.classList.contains('list-mode')&&!document.body.classList.contains('chapter-mode');}
 function requestRender(){if(!raf&&canAnimate())raf=requestAnimationFrame(render);}
 function stopRender(){if(raf)cancelAnimationFrame(raf);raf=0;lastTick=performance.now();}
 function syncMotion(){if(active&&textureReady)waterStatus(reduced.matches?'reduced-motion':manualPaused?'paused':canAnimate()?'running':'suspended');if(canAnimate()){lastTick=performance.now();requestRender();}else stopRender();}
 function stillBackground(reason) {
   stopRender();
   active = textureReady = false;
   canvas.classList.remove('ready');
   waterStatus('static-fallback', reason);
 }

 function useCanvasWater(reason) {
   stopRender();
   // A canvas that already acquired a WebGL context cannot switch context types.
   if (gl) {
     const replacement = document.createElement('canvas');
     replacement.id = canvas.id;
     replacement.setAttribute('aria-hidden', 'true');
     canvas.replaceWith(replacement);
     canvas = replacement;
   }
   gl = program = null;
   try { painter = canvas.getContext('2d'); } catch (_) { painter = null; }
   if (!painter) { stillBackground(reason); return; }
   renderer = canvas.dataset.waterRenderer = 'canvas2d';
   fallbackReason = reason;
   active = textureReady = true;
   resize();
   canvas.classList.add('ready');
   syncMotion();
 }

 // Cache a covered copy with a small overhang. Resample only the reflected
 // water in thin horizontal strips. Drawing does not require pixel readback.
 const overhang = 16;
 function prepareStill() {
   const width = canvas.width, height = canvas.height;
   const scale = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
   const scaledWidth = photo.naturalWidth * scale, scaledHeight = photo.naturalHeight * scale;
   const left = (width - scaledWidth) / 2, top = (height - scaledHeight) / 2;
   if (!still) still = document.createElement('canvas');
   still.width = width + 2 * overhang;
   still.height = height + 2 * overhang;
   const source = still.getContext('2d');
   source.drawImage(photo, left + overhang, top + overhang, scaledWidth, scaledHeight);
   // Extend the very edges so refraction cannot expose transparent slivers.
   source.drawImage(still, overhang, 0, 1, still.height, 0, 0, overhang, still.height);
   source.drawImage(still, width + overhang - 1, 0, 1, still.height, width + overhang, 0, overhang, still.height);
   source.drawImage(still, 0, height + overhang - 1, still.width, 1, 0, height + overhang, still.width, overhang);
   shoreline = Math.round(Math.max(0, Math.min(height, top + scaledHeight * .575)));
   sourceScale = scale;
 }
 function drawCanvasWater(t) {
   const width = canvas.width, height = canvas.height;
   const band = Math.max(2, Math.ceil((height - shoreline) / 128));
   for (let y = shoreline; y < height; y += band) {
     const depth = (y - shoreline) / (photo.naturalHeight * sourceScale * .425);
     const distance = 1 / (.32 + depth * .68);
     const fade = Math.min(1, depth * 12) * Math.pow(depth, .68);
     const wave = Math.sin(distance * 12 - t * 1.35);
     const cross = Math.sin(distance * 22 + t * 1.05 + Math.sin(distance * 4));
     const dx = Math.max(-14, Math.min(14, sourceScale * fade * (wave * 17 + cross * 6)));
     const dy = Math.max(-12, Math.min(12, sourceScale * fade * (cross * 7 + wave * 3)));
     const rows = Math.min(band, height - y);
     painter.drawImage(still, overhang + dx, overhang + y + dy, width, rows, 0, y, width, rows);
   }
 }
 document.addEventListener('studio:motion',event=>{manualPaused=Boolean(event.detail&&event.detail.paused);room.classList.toggle('studio-motion-paused',manualPaused);room.dataset.motionState=manualPaused?'paused':'running';syncMotion();});
 function projectionState(t){const lamp=1+Math.sin(t*11.7)*.012+Math.sin(t*2.7)*.009+Math.sin(t*27.1)*.004;heading.style.setProperty('--lamp',lamp.toFixed(4));heading.style.setProperty('--gate-x',`${(Math.sin(t*5.7)*.19+Math.sin(t*13.1)*.08).toFixed(3)}px`);heading.style.setProperty('--gate-y',`${(Math.sin(t*4.3)*.12+Math.sin(t*9.1)*.05).toFixed(3)}px`);heading.style.setProperty('--grain-x',`${Math.floor(t*24)%17*7}px`);heading.style.setProperty('--grain-y',`${Math.floor(t*24)%13*11}px`);return lamp;}
 function resetProjection(){['--lamp','--gate-x','--gate-y','--grain-x','--grain-y'].forEach(k=>heading.style.removeProperty(k));['--reflection-x','--reflection-skew'].forEach(k=>room.style.removeProperty(k));}
 const list=document.querySelector('.room-list'),listToggle=document.querySelector('#open-index');
 listToggle.addEventListener('click',()=>{list.hidden=!list.hidden;listToggle.setAttribute('aria-expanded',String(!list.hidden));});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!list.hidden){list.hidden=true;listToggle.setAttribute('aria-expanded','false');listToggle.focus();}});
 document.addEventListener('pointerdown',e=>{if(!list.hidden&&!list.contains(e.target)&&!listToggle.contains(e.target)){list.hidden=true;listToggle.setAttribute('aria-expanded','false');}});
 function drop(clientX,clientY,amp=1){if(reduced.matches||manualPaused)return;const r=bg.getBoundingClientRect();let x=(clientX-r.left)/r.width,y=(clientY-r.top)/r.height;const aspect=r.width/r.height,imgAspect=1672/941;if(aspect>imgAspect)y=(y-.5)*(imgAspect/aspect)+.5;else x=(x-.5)*(aspect/imgAspect)+.5;if(y<.585||y>1)return;positions[slot*4]=x;positions[slot*4+1]=y;positions[slot*4+2]=animationTime;positions[slot*4+3]=amp;slot=(slot+1)%8;}
 room.addEventListener('pointermove',e=>{if(coarse.matches||reduced.matches||manualPaused||document.body.classList.contains('list-mode'))return;const r=room.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;const px=x/r.width-.5,py=y/r.height-.5;bg.style.setProperty('--pan-x',`${px*9}px`);bg.style.setProperty('--pan-y',`${py*6}px`);dock.style.setProperty('--dock-x',`${px*15}px`);dock.style.setProperty('--dock-y',`${py*8}px`);const now=performance.now(),distance=Math.hypot(x-lastX,y-lastY);if(now-lastInject>95&&distance>14&&!e.target.closest('button,a,dialog')){drop(e.clientX,e.clientY,Math.min(1,.35+distance/160));lastInject=now;lastX=x;lastY=y;}});
 room.addEventListener('pointerleave',()=>{bg.style.setProperty('--pan-x','0px');bg.style.setProperty('--pan-y','0px');dock.style.setProperty('--dock-x','0px');dock.style.setProperty('--dock-y','0px');});
 room.addEventListener('pointerdown',e=>{if(!e.target.closest('button,a,dialog'))drop(e.clientX,e.clientY,1.25);});
 function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error('shader unavailable');return s;}
 function setup(){
 if (textureReady || !photo.naturalWidth) return;
 if (reduced.matches) {waterStatus('reduced-motion');return;}
 try {
 gl=canvas.getContext('webgl',{alpha:false,antialias:false,powerPreference:'low-power'});
 if(!gl){useCanvasWater('webgl-unavailable');return;}
 active=true;
 renderer=canvas.dataset.waterRenderer='webgl';
 waterStatus('initializing');
 const vertex=`attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
 const fragment=`#ifdef GL_FRAGMENT_PRECISION_HIGH
 precision highp float;
 #else
 precision mediump float;
 #endif
 varying vec2 v;uniform sampler2D image;uniform vec2 view;uniform vec2 size;uniform float t;uniform float lamp;uniform vec4 drops[8];
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 vec2 waterSpace(vec2 uv){float depth=clamp((uv.y-.575)/.425,0.,1.);float distance=.24+depth*.76;return vec2((uv.x-.5)*1.7/distance,.7/distance);}
 vec2 waterNormal(vec2 uv){vec2 q=waterSpace(uv);vec2 current=q+vec2(-t*.035,t*.018);vec2 k1=vec2(9.2,3.4),k2=vec2(-6.1,8.8),k3=vec2(15.4,-5.5),swell=vec2(2.7,1.3);vec2 n=normalize(k1)*.44*cos(dot(k1,current)-t*1.14)+normalize(k2)*.28*cos(dot(k2,current)+t*.83+1.7)+normalize(k3)*.16*cos(dot(k3,current)-t*1.49+3.2)+normalize(swell)*.20*cos(dot(swell,q)-t*.48+.8);
 for(int i=0;i<8;i++){float age=t-drops[i].z;if(drops[i].w>0.&&age>0.&&age<5.){vec2 delta=q-waterSpace(drops[i].xy);float r=length(delta),width=.075+age*.045,front=r-age*.31;float envelope=exp(-age*.55)*exp(-front*front/(width*width))/(1.+r*1.8);float phase=r*31.-age*10.2;float radial=.060*drops[i].w*envelope*(31.*cos(phase)-sin(phase)*(2.*front/(width*width)+1.8/(1.+r*1.8)));n+=delta/max(r,.025)*radial;}}return clamp(n,vec2(-1.4),vec2(1.4));}
 void main(){vec2 p=vec2(v.x,1.-v.y);float screenAspect=view.x/view.y,imgAspect=size.x/size.y;vec2 uv=p;if(screenAspect>imgAspect)uv.y=(p.y-.5)*(imgAspect/screenAspect)+.5;else uv.x=(p.x-.5)*(screenAspect/imgAspect)+.5;float depth=clamp((uv.y-.575)/.425,0.,1.);float level=smoothstep(.575,.612,uv.y);vec2 n=vec2(0.);if(level>0.)n=waterNormal(uv);vec2 offset=n*vec2(27.,12.)/size*level*(.16+.84*pow(depth,.8));vec2 sampleUV=clamp(uv+offset,vec2(.001),vec2(.999));vec3 col=texture2D(image,vec2(sampleUV.x,1.-sampleUV.y)).rgb;float spec=(n.x*.030+n.y*.036)*level*(.25+.75*depth);float reflection=dot(col,vec3(.299,.587,.114));float glint=sin(dot(waterSpace(uv),vec2(5.2,11.))-t*.73+n.x*.66)*.013*level*depth*smoothstep(.08,.40,reflection);col+=vec3(1.,.86,.62)*(spec+glint);
 vec2 ray=uv-vec2(.097,.300);float reach=max(ray.x,.001);float slope=ray.y/reach;float cone=(1.-smoothstep(.29,.53,abs(slope-.04)))*smoothstep(0.,.07,ray.x)*(1.-smoothstep(.50,.68,uv.y));
 float shafts=sin(slope*35.+sin(t*.51+slope*11.)*.8-t*.28)*.5+.5;float drift=sin(reach*11.-t*.82+slope*7.)*.5+.5;
 float grain=hash(floor(p*view*.65)+floor(t*24.))-.5;
 vec2 dustUV=vec2(uv.x-t*.018,uv.y-t*.003)*vec2(38.,26.);vec2 cell=floor(dustUV);vec2 dustPos=vec2(hash(cell),hash(cell+31.));float dust=(1.-smoothstep(.018,.064,length(fract(dustUV)-dustPos)))*step(.79,hash(cell+7.));
 float scan=sin(uv.y*620.+floor(t*24.)*1.7)*.002;
 col*=1.+cone*(lamp-1.);col+=vec3(1.,.84,.57)*cone*(.009+shafts*.018+drift*.008+grain*.014+dust*.13+scan)*lamp;
 gl_FragColor=vec4(col,1.);}`;
 program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('shader-link-failed');gl.useProgram(program);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);const a=gl.getAttribLocation(program,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);tex=gl.createTexture();
 gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,photo);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.uniform2f(gl.getUniformLocation(program,'size'),photo.naturalWidth,photo.naturalHeight);
 textureReady=true;resize();
 if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('background-draw-failed');
 canvas.classList.add('ready');syncMotion();
 } catch(e) {useCanvasWater(e.name === 'SecurityError' ? 'texture-origin' : 'webgl-setup-failed');}
 }
 let lastFrame=0;
 function resize(){
   if(!textureReady)return;
   const bounds=bg.getBoundingClientRect();
   if (!bounds.width || !bounds.height) return;
   const cap = renderer === 'canvas2d' ? (coarse.matches ? 760 : 1100) : (coarse.matches ? 850 : 1600);
   const factor = Math.min(1, cap / Math.max(bounds.width, bounds.height));
   const width = Math.max(1, Math.round(bounds.width * factor));
   const height = Math.max(1, Math.round(bounds.height * factor));
   if (width !== canvas.width || height !== canvas.height) {
     canvas.width=width;
     canvas.height=height;
   }
   if (renderer === 'canvas2d') prepareStill();
   else {
     gl.viewport(0,0,width,height);
     gl.uniform2f(gl.getUniformLocation(program,'view'),bounds.width,bounds.height);
   }
   drawFrame(animationTime);
 }
 // Resizing redraws the held frame without advancing the animation clock.
 function drawFrame(t){
   if(!textureReady||reduced.matches)return;
   canvas.dataset.waterTime=t.toFixed(3);
   const lamp = projectionState(t);
   room.style.setProperty('--reflection-x', `${(Math.sin(t*.86)*1.4+Math.sin(t*.63)*.5).toFixed(2)}px`);
   room.style.setProperty('--reflection-skew', `${(Math.sin(t*.63)*1.2).toFixed(2)}deg`);
   if (renderer === 'canvas2d') {drawCanvasWater(t);return;}
   gl.uniform1f(gl.getUniformLocation(program,'t'),t);
   gl.uniform1f(gl.getUniformLocation(program,'lamp'),lamp);
   gl.uniform4fv(gl.getUniformLocation(program,'drops'),positions);
   gl.drawArrays(gl.TRIANGLES,0,6);
 }
 function render(now){
   raf=0;if(!canAnimate())return;
   if(now-lastFrame >= (renderer === 'canvas2d' ? 40 : 32)){
     lastFrame=now;animationTime+=Math.min((now-lastTick)/1000,.10);lastTick=now;drawFrame(animationTime);
   }
   requestRender();
 }
 canvas.addEventListener('webglcontextlost',event=>{
   event.preventDefault();
   if(renderer==='webgl')useCanvasWater('webgl-context-lost');
 });
 addEventListener('resize',resize);
 addEventListener('pagehide',()=>{pageVisible=false;syncMotion();});
 addEventListener('pageshow',()=>{pageVisible=true;syncMotion();});
 document.addEventListener('visibilitychange',syncMotion);
 viewer.addEventListener('close',syncMotion);
 new MutationObserver(syncMotion).observe(viewer,{attributes:true,attributeFilter:['open']});
 new MutationObserver(syncMotion).observe(document.body,{attributes:true,attributeFilter:['class']});
 if(typeof IntersectionObserver==='function'){new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;syncMotion();},{threshold:.03}).observe(room);}
 let appliedReduced = null;
 const onMotionChange=()=>{
   if (appliedReduced === reduced.matches) return;
   appliedReduced = reduced.matches;
   canvas.style.opacity=reduced.matches?'0':'';
   if(reduced.matches){stopRender();resetProjection();waterStatus('reduced-motion');}
   else{if(!textureReady)setup();syncMotion();}
 };
 if(typeof reduced.addEventListener==='function')reduced.addEventListener('change',onMotionChange);
 else if(typeof reduced.addListener==='function')reduced.addListener(onMotionChange);
 // The room also mirrors the system preference for its CSS animations.
 // Reconcile the renderer if a browser coalesces media-query change events.
 new MutationObserver(onMotionChange).observe(room,{attributes:true,attributeFilter:['class']});
 onMotionChange();
 room.dataset.motionState='running';
 let triedEmbedded = false;
 photo.onload = setup;
 photo.onerror = () => {
   const cssValue = getComputedStyle(room).getPropertyValue('--room-photo-fallback');
   const embedded = /^\s*url\(["']?(data:image\/[^"')]+)["']?\)\s*$/.exec(cssValue);
   if (!triedEmbedded && embedded) {triedEmbedded = true;photo.src = embedded[1];}
   else stillBackground('background-image-unavailable');
 };
 photo.src='assets/screening-room.jpg';

 const copy=document.querySelector('#panel-copy');
 function openSpecial(kind,origin){hideRoomIndex();if(kind==='visual'||kind==='production'){showGallery(origin,kind);return;}restoreFocus=origin;clearNode(box);clearNode(note);clearNode(copy);{title.textContent='关于这间放映室';box.innerHTML='<div class="about-copy"><div class="micro">FCH / FILM & CONTENT</div><h2>把现场，留在画面里。</h2><p>我是冯丞洪。以影视叙事为基础，完成镜头组织、现场拍摄与剪辑调色；结合表演训练与AI辅助创作，让创意落实为可交付的影像。</p><p>这间放映室以精选图片介绍作品；完整视频统一在飞书作品集观看。</p></div>';appendWatchLink(note);}revealViewer(FEISHU_URL);}
 document.querySelectorAll('[data-special]').forEach(button=>button.addEventListener('click',()=>openSpecial(button.dataset.special,button)));
 document.querySelectorAll('.room-list [data-launch]').forEach(button=>button.addEventListener('click',()=>{hideRoomIndex();const target=document.querySelector(`.room-dock [data-case="${button.dataset.launch}"]`);if(target){target.click();target.focus({preventScroll:true});}}));
})();
