import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { MeshData, OrbitalData, Species } from "../types";
import {viewportTools,type CameraState} from './viewport-tools';

const positive = new THREE.Color("#59c8e8");
const negative = new THREE.Color("#efad79");
const palette = [
  "#59c8e8",
  "#edb779",
  "#8ed5b0",
  "#b6c8ed",
  "#e39a96",
  "#ced99b",
  "#9cd5d5",
];
// Three r181's shared DFG LUT can retain per-renderer disposal listeners.
// Reuse at most one released renderer instead of creating unbounded contexts.
const idleRenderers:THREE.WebGLRenderer[]=[];
export function disposeIdleRenderers(){for(const renderer of idleRenderers.splice(0)){renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();}}
window.addEventListener('pagehide',event=>{if(!event.persisted)queueMicrotask(disposeIdleRenderers);});
export class OrbitalViewer {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(38, 1, 0.01, 200);
  controls: OrbitControls;
  private orthographic?: THREE.OrthographicCamera;
  private get activeCamera() { return this.orthographic ?? this.camera; }
  private autoFit = false;
  private fitDirection?: THREE.Vector3;
  private magnification = 1;
  private fixedScale = false;
  private physicalExtent = 1;
  private occupiedFrame = .75;
  private onScreen = true;
  private readonly atomic: boolean;
  private readonly grid?: THREE.GridHelper;
  orbitals = new THREE.Group();
  nucleus = new THREE.Group();
  nodes = new THREE.Group();
  axes = new THREE.Group();
  private axisLabels = new THREE.Group();
  data: OrbitalData | null = null;
  phase = true;
  complex = false;
  opacity = 0.6;
  rotation = false;
  rotationSpeed=.55;
  private customRender?:()=>void;
  private cleanupTools?:()=>void;
  private frame = 0;
  private disposed = false;
  private nucleusKey='';
  private onVisibility = () => { if (!document.hidden) this.invalidate(); };
  private intersectionObserver: IntersectionObserver;
  private displayExtent = 1;
  private liveScene = false;
  private blochArrow?:THREE.ArrowHelper;
  private structureFrame?: {center:THREE.Vector3;scale:number};
  private clipPlane = new THREE.Plane();
  private clip: {normal: [number, number, number]; offsetA0: number} | undefined;
  private pointSize = 1;
  private pointBrightness = 1;
  private pointSoftness = 1;
  private colorIntensity = 1;
  private exposure = 0;
  private denseFraction = 1;
  private adaptiveCloud = false;
  private adaptiveFraction = 1;
  private lastMotionFrame = 0;
  private smoothFrames = 0;
  private slowFrames = 0;
  private denseCloud?: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private denseLoaded = 0;
  private raycaster = new THREE.Raycaster();
  private resizeObserver: ResizeObserver;
  private dragStart = { x: 0, y: 0 };
  private onKey: (e: KeyboardEvent) => void;
  private onPointerDown:(e:PointerEvent)=>void;
  private onClick:(e:MouseEvent)=>void;
  constructor(
    private container: HTMLElement,
    private onParticle: (type: string) => void,
  ) {
    this.atomic = container.id === 'viewport';
    this.renderer = idleRenderers.pop()??new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.localClippingEnabled = false;
    this.renderer.setClearColor(0x0a1018, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.setAttribute(
      "aria-label",
      "Interactive three-dimensional orbital. Drag to rotate, scroll to zoom, right-drag to pan.",
    );
    this.renderer.domElement.tabIndex = 0;
    container.prepend(this.renderer.domElement);
    this.camera.up.set(0, 0, 1);
    this.reset();
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.controls.listenToKeyEvents(this.renderer.domElement);
    this.controls.addEventListener("change", () => this.invalidate());
    this.controls.minDistance = 0.8;
    this.controls.maxDistance = this.atomic ? 2000 : 50;
    if (this.atomic) this.camera.far = 3000;
    this.controls.addEventListener("start", () => {
      this.autoFit = false;
      this.container.classList.add("interacting");
    });
    this.controls.addEventListener("end", () =>
      {this.container.classList.remove("interacting");this.container.dispatchEvent(new Event('qal-camera-change'));},
    );
    this.scene.add(this.orbitals, this.nucleus, this.nodes, this.axes, this.axisLabels);
    this.scene.add(new THREE.HemisphereLight(0xd7eaff, 0x283543, 2.5));
    const light = new THREE.DirectionalLight(0xffffff, 3);
    light.position.set(4, -7, 9);
    this.scene.add(light);
    const light2 = new THREE.DirectionalLight(0x9bd8ee, 1.5);
    light2.position.set(-5, 4, 2);
    this.scene.add(light2);
    this.makeAxes();
    if (this.atomic) {
      this.grid = new THREE.GridHelper(9, 12, 0x56565e, 0x303037);
      this.grid.rotation.x = Math.PI / 2;
      this.grid.visible = false;
      this.scene.add(this.grid);
    }
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.intersectionObserver = new IntersectionObserver(entries => {
      this.onScreen = entries.some(entry => entry.isIntersecting);
      if (this.onScreen) this.invalidate();
    });
    this.intersectionObserver.observe(container);
    document.addEventListener("visibilitychange", this.onVisibility);
    this.resize();
    this.onPointerDown=e=>{this.dragStart={x:e.clientX,y:e.clientY};};
    this.onClick=e=>{
      if(Math.hypot(e.clientX-this.dragStart.x,e.clientY-this.dragStart.y)>5)return;
      const rect=this.renderer.domElement.getBoundingClientRect();
      this.raycaster.setFromCamera(new THREE.Vector2(((e.clientX-rect.left)/rect.width)*2-1,(-(e.clientY-rect.top)/rect.height)*2+1),this.activeCamera);
      const hits=this.raycaster.intersectObjects(this.nucleus.children);
      if(this.nucleus.visible&&hits[0])this.onParticle(hits[0].object.userData.type);
    };
    this.renderer.domElement.addEventListener('pointerdown',this.onPointerDown);
    this.renderer.domElement.addEventListener('webglcontextrestored',this.invalidate);
    this.renderer.domElement.addEventListener('click',this.onClick);
    this.onKey = (e) => {
      if (
        e.key.toLowerCase() === "r" &&
        document.activeElement === this.renderer.domElement
      )
        this.reset();
    };
    window.addEventListener("keydown", this.onKey);
    if(container.id!=='viewport')this.cleanupTools=viewportTools(container,{
      preset:view=>this.cameraPreset(view),quality:value=>this.setQuality(value),camera:()=>this.cameraState(),restore:value=>this.restoreCamera(value),rotate:(active,speed)=>{this.rotation=active;this.rotationSpeed=speed;this.invalidate();},
      screenshot:scale=>{const root=container.closest('.lab-results')??container.parentElement;const title=root?.querySelector('h2')?.textContent??document.querySelector('#lab-workspace h1')?.textContent??'Quantum Atom Lab';const model=root?.querySelector('.method-badge')?.textContent??'Scientific visualization';return this.screenshot(`${title} · ${model}`,'Units and model assumptions: see the laboratory results · schematic marker/bond sizes','Laboratory annotations define atomic colors, amplitude phase, density, and physical units.',scale);},
    });
    this.invalidate();
  }
  reset() {
    if (this.fitDirection) {
      this.fitOrbital(true);
      return;
    }
    this.camera.position.set(8, -12, 7);
    this.camera.lookAt(0, 0, 0);
    if (this.controls) {
      this.controls.target.set(0, 0, 0);
      this.controls.update();
      this.invalidate();
    }
  }

  frameOrbital(l: number, m: number, extentA0: number, adjust: boolean, surface: boolean) {
    this.physicalExtent = extentA0;
    // The geometry's reference radius is r99.9 = 4 scene units. Use the
    // occupied body of the orbital for framing, while leaving its tail intact.
    this.occupiedFrame = surface ? (l === 0 ? .72 : .96) : (l === 0 ? .56 : .75);
    let direction = [2.8, -6, 3.4];
    if (l === 1) direction = m === 0 ? [2, -7, .65] : m > 0 ? [.3, -7, 1.2] : [7, .3, 1.2];
    if (l === 2 && Math.abs(m) === 2 || l === 3 && Math.abs(m) === 3) direction = [.12, -.9, 8];
    if (l === 2 && Math.abs(m) === 1) direction = m > 0 ? [.12, -8, .35] : [8, -.12, .35];
    if (l === 3 && m === -2) direction = [3.5, -5, 6];
    this.fitDirection = new THREE.Vector3(...direction).normalize();
    if (adjust) this.fitOrbital(true);
    else if (this.autoFit || this.fixedScale) this.fitOrbital(false);
  }

  fitOrbital(orient = false) {
    if (!this.fitDirection) return;
    this.autoFit = true;
    const camera = this.activeCamera;
    const direction = orient ? this.fitDirection : camera.position.clone().sub(this.controls.target).normalize();
    this.controls.target.set(0, 0, 0);
    const halfHeight = this.fixedScale ? 12 * 4 / this.physicalExtent : 4 * this.occupiedFrame;
    const distance = halfHeight / (Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * Math.min(1, this.camera.aspect || 1));
    camera.position.copy(direction).multiplyScalar(THREE.MathUtils.clamp(distance, .8, this.controls.maxDistance));
    if (camera instanceof THREE.OrthographicCamera) {
      camera.zoom = this.magnification;
      this.resizeOrthographic(distance);
    }
    this.controls.update();
    this.invalidate();
  }

  setFraming(magnification: number, fov: number, fixedScale: boolean, projection: string) {
    const scaleChanged = this.fixedScale !== fixedScale;
    if (this.orthographic) this.orthographic.zoom *= magnification / this.magnification;
    this.magnification = magnification;
    this.fixedScale = fixedScale;
    this.camera.fov = fov;
    this.camera.zoom = magnification;
    const previous = this.activeCamera;
    if (projection === 'orthographic' && !this.orthographic) {
      this.orthographic = new THREE.OrthographicCamera(-4, 4, 4, -4, .01, 3000);
      this.orthographic.up.copy(this.camera.up);
      this.orthographic.zoom = magnification;
      this.controls.minZoom = .25;
      this.controls.maxZoom = 8;
    } else if (projection !== 'orthographic') {
      this.orthographic = undefined;
    }
    const next = this.activeCamera;
    if (next !== previous) {
      next.position.copy(previous.position);
      next.quaternion.copy(previous.quaternion);
      this.controls.object = next;
      this.controls.update();
    }
    this.camera.updateProjectionMatrix();
    this.resizeOrthographic();
    if (scaleChanged && this.fitDirection) this.fitOrbital();
    this.invalidate();
  }

  private resizeOrthographic(distance = this.activeCamera.position.distanceTo(this.controls.target)) {
    const camera = this.orthographic;
    if (!camera) return;
    const height = distance * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    camera.top = height;
    camera.bottom = -height;
    camera.right = height * this.camera.aspect;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
  }

  zoomBy(factor: number) {
    const camera = this.activeCamera;
    const offset = camera.position.clone().sub(this.controls.target);
    const distance = THREE.MathUtils.clamp(offset.length() * factor, this.controls.minDistance, this.controls.maxDistance);
    camera.position.copy(this.controls.target).add(offset.setLength(distance));
    this.autoFit = false;
    this.resizeOrthographic(distance);
    this.controls.update();
    this.invalidate();
  }

  setSceneDetails(grid: boolean, labels: boolean, nuclearScale: number) {
    if (this.grid) this.grid.visible = grid;
    this.axisLabels.visible = labels;
    this.nucleus.scale.setScalar(nuclearScale);
    this.invalidate();
  }

  cameraPreset(view: string) {
    if (view === 'default' && this.fitDirection) this.fitOrbital(true);
    else {
      const camera = this.activeCamera;
      const distance = camera.position.distanceTo(this.controls.target);
      const direction = view === 'x' ? new THREE.Vector3(1, 0, 0) : view === 'y' ? new THREE.Vector3(0, -1, 0) : view === 'z' ? new THREE.Vector3(0, -.001, 1) : new THREE.Vector3(8, -12, 7).normalize();
      camera.position.copy(this.controls.target).add(direction.multiplyScalar(distance));
      this.controls.update();
      this.invalidate();
    }
    this.container.dispatchEvent(new Event('qal-camera-change'));
  }

  cameraState(): CameraState {
    return { position: this.activeCamera.position.toArray(), target: this.controls.target.toArray(), fit: this.autoFit, zoom: this.orthographic?.zoom };
  }

  restoreCamera(value: unknown) {
    if (!value || typeof value !== 'object') return false;
    const { position, target, fit, zoom } = value as CameraState;
    if (![position,target].every(v => Array.isArray(v) && v.length === 3 && v.every(x => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= 10000))) return false;
    const distance = Math.hypot(...position.map((v, i) => v - target[i]));
    if (distance < .799 || distance > this.controls.maxDistance + .001) return false;
    this.autoFit = fit === true;
    this.activeCamera.position.fromArray(position);
    this.controls.target.fromArray(target);
    if (this.orthographic && typeof zoom === 'number' && zoom >= .25 && zoom <= 8) this.orthographic.zoom = zoom;
    this.resizeOrthographic();
    this.controls.update();
    this.invalidate();
    return true;
  }
  setRenderOverride(draw?:()=>void){this.customRender=draw;this.invalidate();}
  private draw(){if(this.customRender)this.customRender();else this.renderer.render(this.scene,this.activeCamera);}
  clearState(atom:Species) {
    this.clear(this.orbitals);this.clear(this.nodes);this.makeNucleus(atom);this.data=null;this.invalidate();
  }
  setQuality(quality:string) {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,quality==='high'?2:quality==='balanced'?1.5:1.25));
    this.resize();
  }
  resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.autoFit) this.fitOrbital();
    else this.resizeOrthographic();
    this.renderer.setSize(w, h, false);
    this.syncPointPixelRatio();
    this.invalidate();
  }
  private syncPointPixelRatio() {
    const ratio = this.renderer.getPixelRatio();
    for (const child of this.orbitals.children) {
      const material = (child as THREE.Points).material;
      if (material instanceof THREE.ShaderMaterial && material.uniforms.pixelRatio) {
        material.uniforms.pixelRatio.value = ratio;
      }
    }
  }
  private clear(group: THREE.Group) {
    if (group === this.orbitals) this.denseCloud = undefined;
    for (const child of [...group.children]) {
      group.remove(child);
      if (child instanceof THREE.InstancedMesh) child.dispose();
      child.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          for (const material of Array.isArray(mesh.material)
            ? mesh.material
            : [mesh.material])
            {
              const map = (material as THREE.SpriteMaterial).map;
              map?.dispose();
              material.dispose();
            }
        }
      });
    }
  }
  private makeAxes() {
    const axes = [
      { v: new THREE.Vector3(4.5, 0, 0), color: 0x915d62, label: "x" },
      { v: new THREE.Vector3(0, 4.5, 0), color: 0x699c87, label: "y" },
      { v: new THREE.Vector3(0, 0, 4.5), color: 0x629db9, label: "z" },
    ];
    for (const axis of axes) {
      const geometry = new THREE.BufferGeometry().setFromPoints([
        axis.v.clone().multiplyScalar(-1),
        axis.v,
      ]);
      this.axes.add(
        new THREE.Line(
          geometry,
          new THREE.LineBasicMaterial({
            color: axis.color,
            transparent: true,
            opacity: 0.45,
          }),
        ),
      );
      const canvas = document.createElement("canvas");
      canvas.width = 64;
      canvas.height = 64;
      const ctx = canvas.getContext("2d")!;
      ctx.font = "32px monospace";
      ctx.fillStyle = "#9faebc";
      ctx.textAlign = "center";
      ctx.fillText(axis.label, 32, 43);
      const texture = new THREE.CanvasTexture(canvas);
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: texture,
          transparent: true,
          depthTest: false,
        }),
      );
      sprite.position.copy(axis.v).multiplyScalar(1.07);
      sprite.scale.setScalar(0.38);
      (this.atomic ? this.axisLabels : this.axes).add(sprite);
    }
  }
  private colors(phases: number[], colorIndex?: number) {
    const colors = new Float32Array(phases.length * 3);
    phases.forEach((phase, i) => {
      let color: THREE.Color;
      if (colorIndex !== undefined)
        color = new THREE.Color(palette[colorIndex % palette.length]);
      else if (!this.phase) color = positive;
      else if (this.complex)
        color = new THREE.Color().setHSL(
          (phase / (2 * Math.PI) + 1) % 1,
          0.66 / 0.932,
          0.466,
        );
      else color = Math.cos(phase) > 0 ? positive : negative;
      color.toArray(colors, i * 3);
    });
    return colors;
  }
  private surface(mesh: MeshData, scale: number, colorIndex?: number) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        mesh.vertices.flat().map((v) => v * scale),
        3,
      ),
    );
    geometry.setIndex(mesh.faces.flat());
    geometry.setAttribute(
      "color",
      new THREE.BufferAttribute(
        this.colors(mesh.phases || mesh.vertices.map(() => 0), colorIndex),
        3,
      ),
    );
    geometry.computeVertexNormals();
    const material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: this.opacity,
      roughness: 0.46,
      metalness: 0.06,
      depthWrite: false,
    });
    const obj = new THREE.Mesh(geometry, material);
    obj.userData.phases = mesh.phases;
    obj.userData.colorIndex = colorIndex;
    this.orbitals.add(obj);
  }
  show(
    data: OrbitalData,
    atom: Species,
    phase: boolean,
    complex: boolean,
    displayExtent = data.extent,
    includePrimary = true,
  ) {
    this.data = data;
    this.phase = phase;
    this.complex = complex;
    this.displayExtent = displayExtent;
    this.clear(this.orbitals);
    this.clear(this.nodes);
    if (includePrimary) this.addOrbital(data);
    const scale = 4 / displayExtent;
    for (const radius of data.radial_nodes) {
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(radius * scale, 48, 28),
        new THREE.MeshBasicMaterial({
          color: 0xe3e9ed,
          wireframe: true,
          transparent: true,
          opacity: 0.1,
          depthWrite: false,
        }),
      );
      this.nodes.add(sphere);
    }
    if (data.node_mesh) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(
          data.node_mesh.vertices.flat().map((v) => v * scale),
          3,
        ),
      );
      geometry.setIndex(data.node_mesh.faces.flat());
      geometry.computeVertexNormals();
      this.nodes.add(
        new THREE.Mesh(
          geometry,
          new THREE.MeshBasicMaterial({
            color: 0xc9d3dd,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.13,
            depthWrite: false,
          }),
        ),
      );
    }
    this.makeNucleus(atom);
    this.updateClipping();
    this.invalidate();
  }

  get renderVisible() { return this.onScreen && !!this.container.getClientRects().length; }

  beginLiveScene(atom: Species, extentA0: number, frame: boolean, wide = false) {
    const first = !this.fitDirection;
    this.clear(this.orbitals);
    this.clear(this.nodes);
    this.orbitals.visible = true;
    this.nodes.visible = true;
    this.data = null;
    this.liveScene = true;
    this.displayExtent = extentA0;
    this.makeNucleus(atom);
    this.frameOrbital(wide?2:0,0,extentA0,first,false);
    if (frame && !first) this.fitOrbital();
    this.updateClipping();
    this.invalidate();
  }

  endLiveScene() {
    if (!this.liveScene) return;
    this.liveScene = false;
    this.clear(this.orbitals);
    this.clear(this.nodes);
    this.nucleus.scale.setScalar(1);
    this.updateClipping();
    this.invalidate();
  }

  approximateNucleusScale(radiusA0: number, frameExtentA0: number) {
    let radius = .001;
    for(const child of this.nucleus.children) {
      const sphere=(child as THREE.Mesh<THREE.SphereGeometry>).geometry;
      radius=Math.max(radius,child.position.length()+(sphere.parameters?.radius??.055));
    }
    this.nucleus.scale.setScalar((4*radiusA0/frameExtentA0)/radius);
  }

  addLiveIndicator(direction: [number,number,number], color: number) {
    const vector=new THREE.Vector3(...direction).normalize();
    const arrow=new THREE.ArrowHelper(vector,vector.clone().multiplyScalar(-3.15),1.15,color,.24,.14);
    this.nodes.add(arrow);
    this.invalidate();
    return (visible: boolean)=>{arrow.visible=visible;this.invalidate();};
  }

  setDenseColor(phaseMode: 0 | 1 | 2) {
    if (this.denseCloud) this.denseCloud.material.uniforms.phaseMode.value = phaseMode;
    this.invalidate();
  }

  setValenceContrast(gain: number) {
    if (this.denseCloud) this.denseCloud.material.uniforms.valenceGain.value=gain;
    this.invalidate();
  }

  /** One set of buffers for the complete configuration or time-varying field. */
  beginLiveWeighted(points: Float32Array) {
    const count = points.length / 3;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(points,3));
    const colors = new THREE.BufferAttribute(new Float32Array(count),1).setUsage(THREE.DynamicDrawUsage);
    const weights = new THREE.BufferAttribute(new Float32Array(count),1).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('orbitalPhase',colors);
    geometry.setAttribute('sampleWeight',weights);
    const material = this.pointMaterial(true,true);
    material.uniforms.sampleGain.value = .9;
    const mesh = new THREE.Points(geometry,material);
    mesh.scale.setScalar(4/this.displayExtent);
    this.orbitals.add(mesh);
    this.updateClipping();
    return (density: Float32Array, phaseAngles: Float32Array, colorByPhase: boolean)=>{
      weights.set(density);
      colors.set(phaseAngles);
      weights.needsUpdate=colors.needsUpdate=true;
      material.uniforms.phaseMode.value=colorByPhase?2:0;
      this.invalidate();
    };
  }

  setClipping(normal: [number, number, number] | undefined, offsetA0 = 0) {
    this.clip = normal ? { normal, offsetA0 } : undefined;
    this.updateClipping();
    this.invalidate();
  }

  private updateClipping() {
    const active = this.clip && (this.data || this.liveScene);
    this.renderer.localClippingEnabled = Boolean(active);
    if (active && this.clip) {
      const unitsPerA0 = 4 / (this.displayExtent * (this.data?.length_scale_a0 ?? 1));
      this.clipPlane.set(new THREE.Vector3(...this.clip.normal).normalize(), -this.clip.offsetA0 * unitsPerA0);
    }
    for (const child of [...this.orbitals.children, ...this.nodes.children]) {
      const material = (child as THREE.Mesh).material as THREE.Material;
      if (material) material.clippingPlanes = active ? [this.clipPlane] : null;
    }
  }

  private pointMaterial(dense: boolean, weighted = false) {
    return new THREE.ShaderMaterial({
      defines: weighted ? { DENSE_CLOUD: 1, WEIGHTED_CLOUD: 1 } : dense ? { DENSE_CLOUD: 1 } : {},
      uniforms: {
        opacity: { value: this.opacity },
        pointSize: { value: this.pointSize },
        brightness: { value: this.pointBrightness },
        softness: { value: this.pointSoftness },
        colorIntensity: { value: this.colorIntensity },
        exposure: { value: this.exposure },
        pixelRatio: { value: this.renderer.getPixelRatio() },
        sampleGain: { value: 1 },
        valenceGain: { value: 1 },
        phaseMode: { value: this.phase ? (this.complex ? 2 : 1) : 0 },
        positiveColor: { value: positive },
        negativeColor: { value: negative },
      },
      vertexShader: `
        #include <clipping_planes_pars_vertex>
        uniform float pointSize;
        uniform float pixelRatio;
        varying vec3 vColor;
        varying float vValenceGain;
        #ifdef WEIGHTED_CLOUD
          attribute float sampleWeight;
          varying float vWeight;
        #endif
        #ifdef DENSE_CLOUD
          attribute float orbitalPhase;
          uniform int phaseMode;
          uniform float valenceGain;
          uniform vec3 positiveColor;
          uniform vec3 negativeColor;
        #else
          attribute vec3 color;
        #endif
        void main() {
          vValenceGain = 1.0;
          #ifdef DENSE_CLOUD
            if(orbitalPhase>=6.2831853) vValenceGain=valenceGain;
            vColor = positiveColor;
            if (phaseMode == 1 && cos(orbitalPhase) < 0.0) vColor = negativeColor;
            if (phaseMode == 2) {
              float hue = fract(orbitalPhase / 6.2831853);
              vec3 rgb = clamp(abs(fract(hue + vec3(0.0, 0.6666667, 0.3333333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
              vColor = mix(vec3(0.40), rgb, 0.66);
            }
          #else
            vColor = color;
          #endif
          #ifdef WEIGHTED_CLOUD
            vWeight = sampleWeight;
          #endif
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          gl_PointSize = (isOrthographic ? 1.8 : clamp(14.0 / max(1.0, -mvPosition.z), 1.35, 2.9)) * pointSize * pixelRatio;
          #include <clipping_planes_vertex>
        }`,
      fragmentShader: `
        #include <clipping_planes_pars_fragment>
        uniform float opacity;
        uniform float brightness;
        uniform float softness;
        uniform float colorIntensity;
        uniform float exposure;
        uniform float sampleGain;
        varying vec3 vColor;
        varying float vValenceGain;
        #ifdef WEIGHTED_CLOUD
          varying float vWeight;
        #endif
        void main() {
          #include <clipping_planes_fragment>
          float radius = length(gl_PointCoord - 0.5) * 2.0;
          if (radius > 1.0) discard;
          float falloff = (1.0 - smoothstep(0.42, 1.0, radius)) * exp(-softness * radius * radius);
          vec3 color = mix(vec3(dot(vColor, vec3(0.2126, 0.7152, 0.0722))), vColor, colorIntensity);
          float alpha = min(.98, opacity * sampleGain * falloff * vValenceGain);
          #ifdef WEIGHTED_CLOUD
            alpha *= vWeight;
          #endif
          gl_FragColor = vec4(color * brightness * exp2(exposure), alpha);
          #include <colorspace_fragment>
        }`,
      clipping: true,
      transparent: true,
      depthWrite: false,
    });
  }

  setPointStyle(size: number, brightness: number, fraction: number, adaptive: boolean, softness = 1, intensity = 1, exposure = 0) {
    this.pointSize = size;
    this.pointBrightness = brightness;
    this.pointSoftness = softness;
    this.colorIntensity = intensity;
    this.exposure = exposure;
    this.denseFraction = fraction;
    this.adaptiveCloud = adaptive;
    for (const child of this.orbitals.children) {
      const material = (child as THREE.Points).material;
      if (material instanceof THREE.ShaderMaterial && material.uniforms.pointSize) {
        material.uniforms.pointSize.value = size;
        material.uniforms.brightness.value = brightness;
        material.uniforms.softness.value = softness;
        material.uniforms.colorIntensity.value = intensity;
        material.uniforms.exposure.value = exposure;
      }
    }
    this.updateCloudDrawRange();
    this.invalidate();
  }

  beginDenseCloud(count: number, previewLimit = count) {
    this.endDenseCloud();
    const geometry = new THREE.BufferGeometry();
    const positions = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const phases = new THREE.BufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', positions);
    geometry.setAttribute('orbitalPhase', phases);
    geometry.setDrawRange(0, 0);
    const cloud = new THREE.Points(geometry, this.pointMaterial(true));
    cloud.scale.setScalar(4 / this.displayExtent);
    cloud.frustumCulled = false;
    cloud.visible = false;
    this.denseCloud = cloud;
    this.denseLoaded = 0;
    this.adaptiveFraction = 1;
    this.lastMotionFrame = this.smoothFrames = this.slowFrames = 0;
    this.orbitals.add(cloud);
    this.updateClipping();
    let written = 0;
    return (xyz: Float32Array, phase: Float32Array, offset = written) => {
      if (this.denseCloud !== cloud) return;
      positions.set(xyz, offset * 3);
      phases.set(phase, offset);
      positions.addUpdateRange(offset * 3, xyz.length);
      phases.addUpdateRange(offset, phase.length);
      positions.needsUpdate = phases.needsUpdate = true;
      if (!this.denseLoaded) for (const layer of this.orbitals.children) layer.visible = layer === cloud;
      written = Math.max(written, offset + phase.length);
      const visible = written === count ? count : Math.min(written, previewLimit);
      if (visible !== this.denseLoaded) {
        this.denseLoaded = visible;
        this.updateCloudDrawRange();
        this.invalidate();
      } else if (previewLimit === count) {
        // Live playback can replace samples in place without changing the count.
        this.invalidate();
      }
    };
  }

  endDenseCloud() {
    if (!this.denseCloud) return;
    this.orbitals.remove(this.denseCloud);
    this.denseCloud.geometry.dispose();
    this.denseCloud.material.dispose();
    this.denseCloud = undefined;
    for (const layer of this.orbitals.children) layer.visible = true;
    this.invalidate();
  }

  private updateCloudDrawRange() {
    if (!this.denseCloud) return;
    const capacity = this.denseCloud.geometry.getAttribute('orbitalPhase').count;
    const fraction = this.denseFraction * (this.adaptiveCloud ? this.adaptiveFraction : 1);
    const shown = Math.min(this.denseLoaded, Math.ceil(capacity * fraction));
    const visible = this.container.classList.contains('interacting') ? Math.ceil(shown / 2) : shown;
    // Normalize screen-space accumulation approximately as draw count changes.
    // Every sample keeps the same weight; the sampled density is not applied twice.
    this.denseCloud.material.uniforms.sampleGain.value = Math.min(1, Math.sqrt(14_000 / Math.max(visible, 1)));
    this.denseCloud.geometry.setDrawRange(0, visible);
  }

  private adaptCloud(now: number, moving: boolean) {
    if (!this.denseCloud || !this.adaptiveCloud || !moving) {
      this.lastMotionFrame = this.smoothFrames = this.slowFrames = 0;
      if (!moving) this.adaptiveFraction = 1;
      return;
    }
    const elapsed = now - this.lastMotionFrame;
    this.lastMotionFrame = now;
    // Ignore the first frame after a pause or a suspended tab.
    this.slowFrames = elapsed > 36 && elapsed < 250 ? this.slowFrames + 1 : 0;
    this.smoothFrames = elapsed > 0 && elapsed < 21 ? this.smoothFrames + 1 : 0;
    if (this.slowFrames >= 3) {
      this.adaptiveFraction = Math.max(0.125, this.adaptiveFraction * 0.75);
      this.slowFrames = 0;
    } else if (this.smoothFrames >= 18) {
      this.adaptiveFraction = Math.min(1, this.adaptiveFraction + 0.125);
      this.smoothFrames = 0;
    }
  }
  addOrbital(data: Pick<OrbitalData,"points"|"phases"|"surfaces">, colorIndex?: number) {
    const scale = 4 / this.displayExtent;
    if (data.points.length) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(
          data.points.flat().map((v) => v * scale),
          3,
        ),
      );
      geometry.setAttribute(
        "color",
        new THREE.BufferAttribute(this.colors(data.phases, colorIndex), 3),
      );
      const material = this.pointMaterial(false);
      const obj = new THREE.Points(geometry, material);
      obj.userData.phases = data.phases;
      obj.userData.colorIndex = colorIndex;
      this.orbitals.add(obj);
    }
    for (const mesh of data.surfaces) this.surface(mesh, scale, colorIndex);
    if (this.clip) this.updateClipping();
    this.invalidate();
  }
  showStructure(data:{coordinates_angstrom:number[][];atomic_numbers:number[];bonds:{a:number;b:number;order:number}[];radii_angstrom?:number[]},
                mode?:'balls'|'space'|'wire') {
    this.clear(this.orbitals); this.clear(this.nodes); this.clear(this.nucleus);
    const points=data.coordinates_angstrom.map(p=>new THREE.Vector3(...p as [number,number,number]));
    const center=points.reduce((a,p)=>a.add(p),new THREE.Vector3()).divideScalar(points.length);
    const radii=data.radii_angstrom;
    const extent=Math.max(...points.map((p,i)=>p.distanceTo(center)+(mode==='space'?(radii?.[i]??1.5):1)));
    const scale=4/extent;
    points.forEach(p=>p.sub(center).multiplyScalar(scale));
    const colors:Record<number,number>={1:0xe8e8e4,6:0x7c8b95,7:0x629cde,8:0xe57469,9:0x89c88c};
    points.forEach((p,i)=>{
      const radius=mode==='space'?(radii?.[i]??1.5)*scale:mode==='wire'?.08:data.atomic_numbers[i]===1?.17:.26;
      const marker=new THREE.Mesh(new THREE.SphereGeometry(radius,22,16),new THREE.MeshStandardMaterial({color:colors[data.atomic_numbers[i]]||0xa5a5a5}));
      marker.position.copy(p);marker.userData.type=`atom ${i+1}`;this.nucleus.add(marker);
    });
    if (mode!=='space') for(const bond of data.bonds){
      const a=points[bond.a],b=points[bond.b],direction=b.clone().sub(a), length=direction.length();
      const axis=direction.normalize(), normal=axis.clone().cross(Math.abs(axis.y)<.9?new THREE.Vector3(0,1,0):new THREE.Vector3(1,0,0)).normalize();
      const count=mode?bond.order:1;
      for(let i=0;i<count;i++){
        const radius=mode==='wire'?.018:.045;
        const stick=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,length,12),new THREE.MeshStandardMaterial({color:0x7e96a8}));
        stick.position.copy(a).add(b).multiplyScalar(.5).addScaledVector(normal,(i-(count-1)/2)*.115);
        stick.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis);
        this.orbitals.add(stick);
      }
    }
    this.invalidate();
  }
  /** A fixed frame lets mode playback update existing meshes only. */
  showBloch(vector:number[]){
    this.clear(this.orbitals);this.clear(this.nodes);this.clear(this.nucleus);
    const sphere=new THREE.Mesh(new THREE.SphereGeometry(3.2,24,16),new THREE.MeshBasicMaterial({color:0x6b91aa,wireframe:true,transparent:true,opacity:.16}));this.nodes.add(sphere);
    this.blochArrow=new THREE.ArrowHelper(new THREE.Vector3(0,0,1),new THREE.Vector3(),3.2,0x59c8e8,.3,.16);this.orbitals.add(this.blochArrow);this.updateBloch(vector);
  }
  updateBloch(vector:number[]){
    if(!this.blochArrow)return;const v=new THREE.Vector3(...vector as [number,number,number]),length=v.length();this.blochArrow.visible=length>1e-10;
    if(length>1e-10){this.blochArrow.setDirection(v.normalize());this.blochArrow.setLength(3.2*length,Math.min(.3,length),Math.min(.16,length));}this.invalidate();
  }
  showWeightedCloud(points:number[][],extent:number){
    this.clear(this.orbitals);this.clear(this.nodes);this.clear(this.nucleus);this.displayExtent=extent;this.phase=true;this.complex=true;
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(points.flat().map(v=>v*4/extent),3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(points.length*3),3));geometry.setAttribute('weight',new THREE.Float32BufferAttribute(new Float32Array(points.length),1));
    const material=new THREE.ShaderMaterial({vertexShader:'attribute vec3 color; attribute float weight; varying vec3 tint; varying float alpha; void main(){tint=color;alpha=weight;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(40./(-p.z),2.,5.);}',fragmentShader:'varying vec3 tint; varying float alpha; void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4(tint,alpha*.8*exp(-2.*r*r));}',transparent:true,depthWrite:false});
    this.orbitals.add(new THREE.Points(geometry,material));const marker=new THREE.Mesh(new THREE.SphereGeometry(.05,16,12),new THREE.MeshStandardMaterial({color:0xe57969}));marker.userData.type='proton';this.nucleus.add(marker);this.invalidate();
  }
  updateWeightedCloud(weights:number[],phases:number[]){
    const cloud=this.orbitals.children[0] as THREE.Points;if(!cloud)return;
    const weight=cloud.geometry.getAttribute('weight') as THREE.BufferAttribute,color=cloud.geometry.getAttribute('color') as THREE.BufferAttribute;
    weight.set(weights);weight.needsUpdate=true;color.set(this.colors(phases));color.needsUpdate=true;this.invalidate();
  }
  showNuclearGeometry(centers:number[][],numbers:number[],bonds:{a:number;b:number;order:number}[],reference?:number[][]){
    this.clear(this.orbitals);this.clear(this.nodes);this.clear(this.nucleus);
    const center=centers.reduce((v,p)=>v.add(new THREE.Vector3(...p as [number,number,number])),new THREE.Vector3()).divideScalar(centers.length);
    const extent=Math.max(...[...centers,...(reference??[])].map(p=>new THREE.Vector3(...p as [number,number,number]).distanceTo(center)))+1.5;
    this.structureFrame={center,scale:4/extent};
    const colors:Record<number,number>={1:0xe8e8e4,3:0xb1a1de,5:0xd6a99a,6:0x7c8b95,7:0x629cde,8:0xe57469,9:0x91c99e};
    const add=(xyz:number[][],ghost:boolean)=>{
      const target=ghost?this.nodes:this.nucleus;
      xyz.forEach((p,i)=>{
        const marker=new THREE.Mesh(new THREE.SphereGeometry(numbers[i]===1?.16:.25,22,16),new THREE.MeshStandardMaterial({color:ghost?0x59c8e8:colors[numbers[i]]??0xaaaaaa,transparent:ghost,opacity:ghost?.25:1,depthWrite:!ghost}));
        marker.position.copy(new THREE.Vector3(...p as [number,number,number]).sub(center).multiplyScalar(4/extent));marker.userData={atomIndex:i,type:`atom ${i+1}`};target.add(marker);
      });
      bonds.forEach(b=>{
        const stick=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,1,12),new THREE.MeshStandardMaterial({color:ghost?0x59c8e8:0xefad79,transparent:ghost,opacity:ghost?.25:1,depthWrite:!ghost}));
        stick.userData.bond=b;(ghost?this.nodes:this.orbitals).add(stick);this.placeStick(stick,xyz);
      });
    };
    if(reference)add(reference,true);add(centers,false);this.invalidate();
  }
  private placeStick(stick:THREE.Mesh,centers:number[][]){
    const {center,scale}=this.structureFrame!;const {a,b}=stick.userData.bond;
    const start=new THREE.Vector3(...centers[a] as [number,number,number]).sub(center).multiplyScalar(scale);
    const end=new THREE.Vector3(...centers[b] as [number,number,number]).sub(center).multiplyScalar(scale);
    const direction=end.clone().sub(start);stick.position.copy(start).add(end).multiplyScalar(.5);stick.scale.y=direction.length();
    if(direction.length()>1e-12)stick.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction.normalize());
  }
  updateNuclearGeometry(centers:number[][]){
    if(!this.structureFrame)return;const {center,scale}=this.structureFrame;
    this.nucleus.children.forEach(marker=>{const p=centers[marker.userData.atomIndex];if(p)marker.position.set(p[0],p[1],p[2]).sub(center).multiplyScalar(scale);});
    this.orbitals.children.forEach(stick=>{if(stick.userData.bond)this.placeStick(stick as THREE.Mesh,centers);});this.invalidate();
  }
  showMolecule(data: {extent:number;points:number[][];phases:number[];surfaces:MeshData[];centers_a0:number[][]}) {
    this.displayExtent = data.extent;
    this.phase = true; this.complex = false;
    this.clear(this.orbitals); this.clear(this.nodes); this.clear(this.nucleus);
    this.addOrbital(data);
    for (const center of data.centers_a0) {
      const marker = new THREE.Mesh(new THREE.SphereGeometry(.09,20,16),new THREE.MeshStandardMaterial({color:0xe57969}));
      marker.position.set(center[0],center[1],center[2]).multiplyScalar(4/data.extent);
      marker.userData.type = "proton"; this.nucleus.add(marker);
    }
    this.invalidate();
  }
  setColor(phase: boolean) {
    this.phase = phase;
    if (this.denseCloud) this.denseCloud.material.uniforms.phaseMode.value = phase ? (this.complex ? 2 : 1) : 0;
    for (const child of this.orbitals.children) {
      const obj = child as THREE.Mesh;
      const phases = obj.userData.phases;
      if (phases) {
        const attribute = obj.geometry.getAttribute("color") as THREE.BufferAttribute;
        attribute.set(this.colors(phases, obj.userData.colorIndex));
        attribute.needsUpdate = true;
      }
    }
    this.invalidate();
  }
  setOpacity(value: number) {
    this.opacity = value;
    for (const child of this.orbitals.children) {
      const material = (child as THREE.Mesh).material as THREE.Material;
      if (material instanceof THREE.ShaderMaterial)
        material.uniforms.opacity.value = value;
      else material.opacity = value;
    }
    this.invalidate();
  }
  makeNucleus(atom: Species) {
    const key=`${atom.z}:${atom.a}`;if(this.nucleusKey===key&&this.nucleus.children.length===atom.a)return;this.nucleusKey=key;
    this.clear(this.nucleus);
    // A compact lattice is deliberately schematic, and enlarged independently
    // of the orbital's a₀ scale. Every nucleon remains separately selectable.
    const count = atom.a;
    const candidates: number[][] = [];
    for (let x = -8; x <= 8; x++)
      for (let y = -8; y <= 8; y++)
        for (let z = -8; z <= 8; z++) {
          if ((x + y + z) % 2 === 0) candidates.push([x, y, z]);
        }
    candidates.sort(
      (a, b) =>
        a.reduce((s, v) => s + v * v, 0) - b.reduce((s, v) => s + v * v, 0),
    );
    let protonCount = 0;
    for (let i = 0; i < count; i++) {
      const isProton =
        Math.floor(((i + 1) * atom.protons) / count) > protonCount;
      if (isProton) protonCount++;
      const type = isProton ? "proton" : "neutron";
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(count === 1 ? 0.11 : 0.055, 18, 12),
        new THREE.MeshStandardMaterial({
          color: isProton ? 0xe57969 : 0x87929e,
          roughness: 0.45,
        }),
      );
      mesh.position
        .set(...(candidates[i] as [number, number, number]))
        .multiplyScalar(0.08);
      mesh.userData.type = type;
      this.nucleus.add(mesh);
    }
  }
  /** Schedule only when data, the camera, or visible presentation changes. */
  invalidate = () => {
    if (!this.disposed && !this.frame) this.frame = requestAnimationFrame(this.animate);
  };
  private animate = (now: number) => {
    this.frame = 0;
    if (this.disposed || document.hidden || !this.onScreen || !this.container.getClientRects().length) return;
    this.controls.autoRotate = this.rotation && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.controls.autoRotateSpeed = this.rotationSpeed;
    const changed = this.controls.update();
    const interacting = this.container.classList.contains('interacting');
    this.adaptCloud(now, interacting || changed || this.controls.autoRotate);
    for (const obj of this.orbitals.children) {
      if (obj instanceof THREE.Points && obj !== this.denseCloud) {
        obj.geometry.setDrawRange(0, interacting ? Math.ceil(obj.geometry.attributes.position.count / 2) : Infinity);
      }
    }
    this.updateCloudDrawRange();
    this.draw();
    if (changed || this.controls.autoRotate) this.invalidate();
  };
  screenshot(model = "Quantum Atom Lab", units = "Lengths in a₀; nucleus schematic", legend?:string,scale=1,transparent=false) {
    const size=this.renderer.getSize(new THREE.Vector2()),ratio=this.renderer.getPixelRatio();
    const factor=Math.max(1,Math.min(scale,8192/(size.x*ratio),8192/(size.y*ratio),Math.sqrt(8_000_000/(size.x*size.y*ratio*ratio))));
    try{
    if(factor>1){this.renderer.setPixelRatio(ratio*factor);this.renderer.setSize(size.x,size.y,false);this.syncPointPixelRatio();}
    this.draw();
    const source = this.renderer.domElement;
    const canvas = document.createElement("canvas");
    canvas.width = source.width; canvas.height = source.height + Math.round(100*factor);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#0c0c10"; ctx.fillRect(0, 0, canvas.width, transparent ? Math.round(100*factor) : canvas.height);
    ctx.drawImage(source, 0,100*factor);ctx.scale(factor,factor);
    ctx.fillStyle = "#e3e9ef"; ctx.font = "16px sans-serif";
    ctx.fillText(model, 20, 32, canvas.width/factor - 40);
    ctx.fillStyle = "#a5b6c5"; ctx.font = "14px sans-serif";
    ctx.fillText(units, 20, 62, canvas.width/factor - 40);
    ctx.fillText(legend ?? (this.phase ? "Cyan: +ψ; amber: −ψ in real phase view. Complex view: cyclic phase hue." : "Density view: nonnegative density, without phase coloring."), 20, 84, canvas.width/factor - 40);
    return canvas.toDataURL("image/png");
    }finally{if(factor>1){this.renderer.setPixelRatio(ratio);this.renderer.setSize(size.x,size.y,false);this.syncPointPixelRatio();this.draw();}}
  }
  dispose() {
    if(this.disposed)return;
    this.disposed = true;this.data=null;this.blochArrow=undefined;this.structureFrame=undefined;
    this.cleanupTools?.();this.customRender=undefined;
    cancelAnimationFrame(this.frame);
    this.intersectionObserver.disconnect();
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.resizeObserver.disconnect();
    window.removeEventListener("keydown", this.onKey);
    this.controls.dispose();
    this.clear(this.orbitals);
    this.clear(this.nucleus);
    this.clear(this.nodes);
    this.clear(this.axes);this.clear(this.axisLabels);
    this.renderer.domElement.removeEventListener('pointerdown',this.onPointerDown);
    this.renderer.domElement.removeEventListener('webglcontextrestored',this.invalidate);
    this.renderer.domElement.removeEventListener('click',this.onClick);
    if (this.grid) { this.grid.geometry.dispose(); this.grid.material.dispose(); }
    this.renderer.domElement.remove();this.container.classList.remove('interacting');
    this.renderer.renderLists.dispose();this.renderer.info.reset();
    this.scene.clear();
    if(idleRenderers.length===0)idleRenderers.push(this.renderer);
    else{this.renderer.dispose();this.renderer.forceContextLoss();}
  }
}
