/* What Drivel uses of three.js r160 (lib/three.min.js), as types for inty. tools/types.js loads it before the game's files.

   Written after three's own published types. inty has no subclasses, so whatever hangs in a scene has one shape, Object3D: a group, a mesh, a light, a camera and the
   scene itself, with the fields of all of them. A field the object at hand has not got reads as undefined when the game runs. The same holds for textures,
   geometries, attributes and materials. A ShaderMaterial keeps the type of its own uniforms.
   userData lists what the game itself hangs on the things in a scene. Not here: a texture's image, which holds something else each time.
   A new name goes in with its three.js type; what is not here is reported as unknown. */

/** type Vector2 = {
  x: Number, y: Number, width: Number, height: Number, readonly isVector2: Boolean,
  set: (this: Vector2, x: Number, y: Number) => Vector2, setScalar: (this: Vector2, s: Number) => Vector2,
  clone: (this: Vector2) => Vector2, copy: (this: Vector2, v: Vector2) => Vector2,
  add: (this: Vector2, v: Vector2) => Vector2, sub: (this: Vector2, v: Vector2) => Vector2,
  multiplyScalar: (this: Vector2, s: Number) => Vector2, divideScalar: (this: Vector2, s: Number) => Vector2,
  dot: (this: Vector2, v: Vector2) => Number, cross: (this: Vector2, v: Vector2) => Number,
  length: (this: Vector2) => Number, lengthSq: (this: Vector2) => Number, normalize: (this: Vector2) => Vector2, distanceTo: (this: Vector2, v: Vector2) => Number,
  lerp: (this: Vector2, v: Vector2, t: Number) => Vector2, equals: (this: Vector2, v: Vector2) => Boolean, toArray: (this: Vector2) => Number[]
} */

/** type Vector3 = {
  x: Number, y: Number, z: Number, readonly isVector3: Boolean,
  set: (this: Vector3, x: Number, y: Number, z: Number) => Vector3, setScalar: (this: Vector3, s: Number) => Vector3,
  clone: (this: Vector3) => Vector3, copy: (this: Vector3, v: Vector3) => Vector3,
  add: (this: Vector3, v: Vector3) => Vector3, addScalar: (this: Vector3, s: Number) => Vector3, addVectors: (this: Vector3, a: Vector3, b: Vector3) => Vector3,
  addScaledVector: (this: Vector3, v: Vector3, s: Number) => Vector3,
  sub: (this: Vector3, v: Vector3) => Vector3, subVectors: (this: Vector3, a: Vector3, b: Vector3) => Vector3,
  multiply: (this: Vector3, v: Vector3) => Vector3, multiplyScalar: (this: Vector3, s: Number) => Vector3, divideScalar: (this: Vector3, s: Number) => Vector3,
  applyEuler: (this: Vector3, e: Euler) => Vector3, applyAxisAngle: (this: Vector3, axis: Vector3, angle: Number) => Vector3,
  applyMatrix4: (this: Vector3, m: Matrix4) => Vector3, applyQuaternion: (this: Vector3, q: Quaternion) => Vector3,
  transformDirection: (this: Vector3, m: Matrix4) => Vector3, setFromMatrixPosition: (this: Vector3, m: Matrix4) => Vector3,
  project: (this: Vector3, camera: Object3D) => Vector3, unproject: (this: Vector3, camera: Object3D) => Vector3,
  min: (this: Vector3, v: Vector3) => Vector3, max: (this: Vector3, v: Vector3) => Vector3, clamp: (this: Vector3, min: Vector3, max: Vector3) => Vector3,
  negate: (this: Vector3) => Vector3, dot: (this: Vector3, v: Vector3) => Number, cross: (this: Vector3, v: Vector3) => Vector3,
  crossVectors: (this: Vector3, a: Vector3, b: Vector3) => Vector3,
  length: (this: Vector3) => Number, lengthSq: (this: Vector3) => Number, normalize: (this: Vector3) => Vector3, distanceTo: (this: Vector3, v: Vector3) => Number,
  lerp: (this: Vector3, v: Vector3, t: Number) => Vector3, lerpVectors: (this: Vector3, a: Vector3, b: Vector3, t: Number) => Vector3,
  equals: (this: Vector3, v: Vector3) => Boolean, fromArray: (this: Vector3, a: Number[] | Float32Array, offset?: Number) => Vector3,
  fromBufferAttribute: (this: Vector3, a: BufferAttribute, i: Number) => Vector3, toArray: (this: Vector3) => Number[]
} */

/** type Vector4 = {
  x: Number, y: Number, z: Number, w: Number, width: Number, height: Number, readonly isVector4: Boolean,
  set: (this: Vector4, x: Number, y: Number, z: Number, w: Number) => Vector4, setScalar: (this: Vector4, s: Number) => Vector4,
  setX: (this: Vector4, x: Number) => Vector4, setY: (this: Vector4, y: Number) => Vector4, setZ: (this: Vector4, z: Number) => Vector4, setW: (this: Vector4, w: Number) => Vector4,
  clone: (this: Vector4) => Vector4, copy: (this: Vector4, v: Vector4) => Vector4, add: (this: Vector4, v: Vector4) => Vector4, sub: (this: Vector4, v: Vector4) => Vector4,
  multiplyScalar: (this: Vector4, s: Number) => Vector4, applyMatrix4: (this: Vector4, m: Matrix4) => Vector4, dot: (this: Vector4, v: Vector4) => Number,
  length: (this: Vector4) => Number, normalize: (this: Vector4) => Vector4, lerp: (this: Vector4, v: Vector4, t: Number) => Vector4,
  equals: (this: Vector4, v: Vector4) => Boolean, toArray: (this: Vector4) => Number[]
} */

/** type Quaternion = {
  x: Number, y: Number, z: Number, w: Number, readonly isQuaternion: Boolean,
  set: (this: Quaternion, x: Number, y: Number, z: Number, w: Number) => Quaternion, identity: (this: Quaternion) => Quaternion,
  clone: (this: Quaternion) => Quaternion, copy: (this: Quaternion, q: Quaternion) => Quaternion,
  setFromEuler: (this: Quaternion, e: Euler) => Quaternion, setFromAxisAngle: (this: Quaternion, axis: Vector3, angle: Number) => Quaternion,
  setFromUnitVectors: (this: Quaternion, from: Vector3, to: Vector3) => Quaternion, setFromRotationMatrix: (this: Quaternion, m: Matrix4) => Quaternion,
  invert: (this: Quaternion) => Quaternion, multiply: (this: Quaternion, q: Quaternion) => Quaternion, premultiply: (this: Quaternion, q: Quaternion) => Quaternion,
  slerp: (this: Quaternion, q: Quaternion, t: Number) => Quaternion, normalize: (this: Quaternion) => Quaternion, dot: (this: Quaternion, q: Quaternion) => Number,
  fromArray: (this: Quaternion, a: Number[] | Float32Array, offset?: Number) => Quaternion, toArray: (this: Quaternion) => Number[]
} */

/** type Euler = {
  x: Number, y: Number, z: Number, order: String, readonly isEuler: Boolean,
  set: (this: Euler, x: Number, y: Number, z: Number, order?: String) => Euler, clone: (this: Euler) => Euler, copy: (this: Euler, e: Euler) => Euler,
  setFromQuaternion: (this: Euler, q: Quaternion, order?: String) => Euler, setFromRotationMatrix: (this: Euler, m: Matrix4, order?: String) => Euler
} */

/** type Matrix4 = {
  elements: Number[], readonly isMatrix4: Boolean,
  identity: (this: Matrix4) => Matrix4, clone: (this: Matrix4) => Matrix4, copy: (this: Matrix4, m: Matrix4) => Matrix4,
  makeBasis: (this: Matrix4, x: Vector3, y: Vector3, z: Vector3) => Matrix4, makeTranslation: (this: Matrix4, x: Number, y: Number, z: Number) => Matrix4,
  makeScale: (this: Matrix4, x: Number, y: Number, z: Number) => Matrix4, makeRotationX: (this: Matrix4, a: Number) => Matrix4,
  makeRotationY: (this: Matrix4, a: Number) => Matrix4, makeRotationZ: (this: Matrix4, a: Number) => Matrix4,
  makeRotationFromEuler: (this: Matrix4, e: Euler) => Matrix4, makeRotationFromQuaternion: (this: Matrix4, q: Quaternion) => Matrix4,
  makeRotationAxis: (this: Matrix4, axis: Vector3, a: Number) => Matrix4,
  compose: (this: Matrix4, p: Vector3, q: Quaternion, s: Vector3) => Matrix4, decompose: (this: Matrix4, p: Vector3, q: Quaternion, s: Vector3) => Matrix4,
  setPosition: (this: Matrix4, x: Number | Vector3, y?: Number, z?: Number) => Matrix4, scale: (this: Matrix4, v: Vector3) => Matrix4,
  lookAt: (this: Matrix4, eye: Vector3, target: Vector3, up: Vector3) => Matrix4,
  multiply: (this: Matrix4, m: Matrix4) => Matrix4, premultiply: (this: Matrix4, m: Matrix4) => Matrix4, multiplyMatrices: (this: Matrix4, a: Matrix4, b: Matrix4) => Matrix4,
  invert: (this: Matrix4) => Matrix4, transpose: (this: Matrix4) => Matrix4, determinant: (this: Matrix4) => Number,
  fromArray: (this: Matrix4, a: Number[] | Float32Array, offset?: Number) => Matrix4, toArray: (this: Matrix4) => Number[]
} */

/** type Color = {
  r: Number, g: Number, b: Number, readonly isColor: Boolean,
  set: (this: Color, r: Number | String | Color, g?: Number, b?: Number) => Color, setScalar: (this: Color, s: Number) => Color,
  setHex: (this: Color, hex: Number, space?: String) => Color, setRGB: (this: Color, r: Number, g: Number, b: Number, space?: String) => Color,
  setHSL: (this: Color, h: Number, s: Number, l: Number, space?: String) => Color, offsetHSL: (this: Color, h: Number, s: Number, l: Number) => Color,
  clone: (this: Color) => Color, copy: (this: Color, c: Color) => Color, add: (this: Color, c: Color) => Color, sub: (this: Color, c: Color) => Color,
  multiply: (this: Color, c: Color) => Color, multiplyScalar: (this: Color, s: Number) => Color, lerp: (this: Color, c: Color, t: Number) => Color,
  lerpColors: (this: Color, a: Color, b: Color, t: Number) => Color, getHex: (this: Color, space?: String) => Number, getHexString: (this: Color, space?: String) => String,
  addScalar: (this: Color, Number) => Color, addScalar: (this: Color, Number) => Color, addScalar: (this: Color, Number) => Color, addScalar: (this: Color, Number) => Color, addScalar: (this: Color, Number) => Color, equals: (this: Color, c: Color) => Boolean, fromArray: (this: Color, a: Number[] | Float32Array, offset?: Number) => Color, toArray: (this: Color) => Number[]
} */

/** type Sphere = {
  center: Vector3, radius: Number,
  set: (this: Sphere, center: Vector3, radius: Number) => Sphere, clone: (this: Sphere) => Sphere, copy: (this: Sphere, s: Sphere) => Sphere,
  expandByPoint: (this: Sphere, p: Vector3) => Sphere, containsPoint: (this: Sphere, p: Vector3) => Boolean
} */
/** type Box3 = {
  min: Vector3, max: Vector3, readonly isBox3: Boolean,
  set: (this: Box3, min: Vector3, max: Vector3) => Box3, clone: (this: Box3) => Box3, copy: (this: Box3, b: Box3) => Box3, makeEmpty: (this: Box3) => Box3, isEmpty: (this: Box3) => Boolean,
  setFromObject: (this: Box3, o: Object3D, precise?: Boolean) => Box3, setFromBufferAttribute: (this: Box3, a: BufferAttribute) => Box3,
  expandByPoint: (this: Box3, p: Vector3) => Box3, union: (this: Box3, b: Box3) => Box3, containsPoint: (this: Box3, p: Vector3) => Boolean,
  getCenter: (this: Box3, out: Vector3) => Vector3, getSize: (this: Box3, out: Vector3) => Vector3, getBoundingSphere: (this: Box3, out: Sphere) => Sphere
} */

// ---- geometry

/** type Numbers = Number[] | Int8Array | Uint8Array | Int16Array | Uint16Array | Int32Array | Uint32Array | Float32Array */

// The shared data of interleaved attributes.
/** type InterleavedBuffer = {
  array: Float32Array, stride: Number, readonly count: Number, needsUpdate: Boolean, readonly isInterleavedBuffer: Boolean,
  setUsage: (this: InterleavedBuffer, usage: Number) => InterleavedBuffer, addUpdateRange: (this: InterleavedBuffer, start: Number, count: Number) => Undefined,
  clearUpdateRanges: (this: InterleavedBuffer) => Undefined
} */

// Plain, instanced or interleaved. The array is typed as a Float32Array; one of whole numbers keeps whole numbers only.
/** type BufferAttribute = {
  name: String, array: Float32Array, itemSize: Number, count: Number, normalized: Boolean, needsUpdate: Boolean, usage: Number,
  readonly isBufferAttribute: Boolean, meshPerAttribute: Number, data: InterleavedBuffer, offset: Number,
  setUsage: (this: BufferAttribute, usage: Number) => BufferAttribute, addUpdateRange: (this: BufferAttribute, start: Number, count: Number) => Undefined,
  clearUpdateRanges: (this: BufferAttribute) => Undefined, clone: (this: BufferAttribute) => BufferAttribute, copy: (this: BufferAttribute, a: BufferAttribute) => BufferAttribute,
  set: (this: BufferAttribute, values: Numbers, offset?: Number) => BufferAttribute, applyMatrix4: (this: BufferAttribute, m: Matrix4) => BufferAttribute,
  getComponent: (this: BufferAttribute, i: Number, k: Number) => Number, setComponent: (this: BufferAttribute, i: Number, k: Number, v: Number) => BufferAttribute,
  getX: (this: BufferAttribute, i: Number) => Number, getY: (this: BufferAttribute, i: Number) => Number, getZ: (this: BufferAttribute, i: Number) => Number, getW: (this: BufferAttribute, i: Number) => Number,
  setX: (this: BufferAttribute, i: Number, x: Number) => BufferAttribute, setY: (this: BufferAttribute, i: Number, y: Number) => BufferAttribute,
  setZ: (this: BufferAttribute, i: Number, z: Number) => BufferAttribute, setW: (this: BufferAttribute, i: Number, w: Number) => BufferAttribute,
  setXY: (this: BufferAttribute, i: Number, x: Number, y: Number) => BufferAttribute, setXYZ: (this: BufferAttribute, i: Number, x: Number, y: Number, z: Number) => BufferAttribute,
  setXYZW: (this: BufferAttribute, i: Number, x: Number, y: Number, z: Number, w: Number) => BufferAttribute
} */

// `attributes` holds what setAttribute put in: a name may not be there.
/** type BufferGeometry = {
  readonly id: Number, uuid: String, name: String, readonly isBufferGeometry: Boolean,
  attributes: Dict<BufferAttribute>, index: BufferAttribute | Null, instanceCount: Number,
  groups: {start: Number, count: Number, materialIndex?: Number}[], drawRange: {start: Number, count: Number},
  boundingBox: Box3 | Null, boundingSphere: Sphere | Null,
  setAttribute: (this: BufferGeometry, name: String, a: BufferAttribute) => BufferGeometry, getAttribute: (this: BufferGeometry, name: String) => BufferAttribute | Undefined,
  deleteAttribute: (this: BufferGeometry, name: String) => BufferGeometry, hasAttribute: (this: BufferGeometry, name: String) => Boolean,
  setIndex: (this: BufferGeometry, index: Number[] | BufferAttribute | Null) => BufferGeometry, getIndex: (this: BufferGeometry) => BufferAttribute | Null,
  addGroup: (this: BufferGeometry, start: Number, count: Number, material?: Number) => Undefined, clearGroups: (this: BufferGeometry) => Undefined,
  setDrawRange: (this: BufferGeometry, start: Number, count: Number) => Undefined,
  applyMatrix4: (this: BufferGeometry, m: Matrix4) => BufferGeometry, rotateX: (this: BufferGeometry, a: Number) => BufferGeometry, rotateY: (this: BufferGeometry, a: Number) => BufferGeometry,
  rotateZ: (this: BufferGeometry, a: Number) => BufferGeometry, translate: (this: BufferGeometry, x: Number, y: Number, z: Number) => BufferGeometry,
  scale: (this: BufferGeometry, x: Number, y: Number, z: Number) => BufferGeometry, lookAt: (this: BufferGeometry, v: Vector3) => BufferGeometry, center: (this: BufferGeometry) => BufferGeometry,
  computeBoundingBox: (this: BufferGeometry) => Undefined, computeBoundingSphere: (this: BufferGeometry) => Undefined, computeVertexNormals: (this: BufferGeometry) => Undefined,
  normalizeNormals: (this: BufferGeometry) => Undefined, toNonIndexed: (this: BufferGeometry) => BufferGeometry,
  clone: (this: BufferGeometry) => BufferGeometry, copy: (this: BufferGeometry, g: BufferGeometry) => BufferGeometry, dispose: (this: BufferGeometry) => Undefined
} */

/** type Curve3 = {
  points: Vector3[], closed: Boolean, tension: Number,
  getPoint: (this: Curve3, t: Number, out?: Vector3) => Vector3, getPointAt: (this: Curve3, u: Number, out?: Vector3) => Vector3, getPoints: (this: Curve3, n?: Number) => Vector3[],
  getSpacedPoints: (this: Curve3, n?: Number) => Vector3[], getLength: (this: Curve3) => Number, getTangent: (this: Curve3, t: Number, out?: Vector3) => Vector3
} */
// A Path, or a Shape, which has holes.
/** type Shape = {
  holes: Shape[], currentPoint: Vector2,
  moveTo: (this: Shape, x: Number, y: Number) => Shape, lineTo: (this: Shape, x: Number, y: Number) => Shape,
  quadraticCurveTo: (this: Shape, cx: Number, cy: Number, x: Number, y: Number) => Shape,
  bezierCurveTo: (this: Shape, ax: Number, ay: Number, bx: Number, by: Number, x: Number, y: Number) => Shape,
  arc: (this: Shape, x: Number, y: Number, r: Number, start: Number, end: Number, clockwise?: Boolean) => Shape,
  absarc: (this: Shape, x: Number, y: Number, r: Number, start: Number, end: Number, clockwise?: Boolean) => Shape,
  absellipse: (this: Shape, x: Number, y: Number, rx: Number, ry: Number, start: Number, end: Number, clockwise?: Boolean, turn?: Number) => Shape,
  closePath: (this: Shape) => Undefined, setFromPoints: (this: Shape, points: Vector2[]) => Shape, getPoints: (this: Shape, n?: Number) => Vector2[]
} */

// ---- textures and materials

/** type Texture = {
  readonly id: Number, uuid: String, name: String, readonly isTexture: Boolean, needsUpdate: Boolean, version: Number,
  mapping: Number, wrapS: Number, wrapT: Number, magFilter: Number, minFilter: Number, anisotropy: Number, format: Number, internalFormat: String | Null, type: Number, colorSpace: String,
  offset: Vector2, repeat: Vector2, center: Vector2, rotation: Number, generateMipmaps: Boolean, premultiplyAlpha: Boolean, flipY: Boolean, unpackAlignment: Number,
  clone: (this: Texture) => Texture, dispose: (this: Texture) => Undefined
} */
/** type RenderTargetOptions = {
  wrapS?: Number, wrapT?: Number, magFilter?: Number, minFilter?: Number, format?: Number, type?: Number, internalFormat?: String, anisotropy?: Number,
  depthBuffer?: Boolean, stencilBuffer?: Boolean, generateMipmaps?: Boolean, colorSpace?: String, samples?: Number
} */
/** type RenderTarget = {
  width: Number, height: Number, depth: Number, scissor: Vector4, scissorTest: Boolean, viewport: Vector4, texture: Texture, depthBuffer: Boolean, samples: Number, isXRRenderTarget: Boolean | Undefined,
  readonly isWebGLRenderTarget: Boolean, setSize: (this: RenderTarget, w: Number, h: Number, depth?: Number) => Undefined, clone: (this: RenderTarget) => RenderTarget, dispose: (this: RenderTarget) => Undefined
} */

// The program's text, for onBeforeCompile to change.
/** type ShaderText = {vertexShader: String, fragmentShader: String, uniforms: {}} */

/** type Material = {
  readonly id: Number, uuid: String, name: String, type: String, readonly isMaterial: Boolean, needsUpdate: Boolean, version: Number,
  side: Number, shadowSide: Number | Null, visible: Boolean, transparent: Boolean, opacity: Number, alphaTest: Number, blending: Number, blendSrc: Number, blendDst: Number, blendEquation: Number, blendSrcAlpha: Number | Null, blendDstAlpha: Number | Null, alphaToCoverage: Boolean,
  depthTest: Boolean, depthWrite: Boolean, colorWrite: Boolean, polygonOffset: Boolean, polygonOffsetFactor: Number, polygonOffsetUnits: Number,
  dithering: Boolean, toneMapped: Boolean, vertexColors: Boolean, forceSinglePass: Boolean, fog: Boolean, wireframe: Boolean, flatShading: Boolean,
  color: Color, map: Texture | Null, alphaMap: Texture | Null, envMap: Texture | Null, emissive: Color, emissiveMap: Texture | Null, emissiveIntensity: Number,
  normalMap: Texture | Null, normalScale: Vector2, bumpMap: Texture | Null, bumpScale: Number, aoMap: Texture | Null, aoMapIntensity: Number,
  roughness: Number, roughnessMap: Texture | Null, metalness: Number, metalnessMap: Texture | Null, envMapIntensity: Number, clearcoat: Number, clearcoatRoughness: Number,
  defines: Dict<String | Number>,
  onBeforeCompile: (ShaderText) => Undefined, customProgramCacheKey: () => String,
  addEventListener: (this: Material, String, () => Undefined) => Undefined,
  clone: (this: Material) => Material, copy: (this: Material, m: Material) => Material, dispose: (this: Material) => Undefined
} */
/** type MaterialOptions = {
  name?: String, side?: Number, shadowSide?: Number, visible?: Boolean, transparent?: Boolean, opacity?: Number, alphaTest?: Number, blending?: Number, blendSrc?: Number, blendDst?: Number, blendEquation?: Number, blendSrcAlpha?: Number, blendDstAlpha?: Number, alphaToCoverage?: Boolean,
  depthTest?: Boolean, depthWrite?: Boolean, colorWrite?: Boolean, polygonOffset?: Boolean, polygonOffsetFactor?: Number, polygonOffsetUnits?: Number,
  dithering?: Boolean, premultipliedAlpha?: Boolean, toneMapped?: Boolean, vertexColors?: Boolean, forceSinglePass?: Boolean, fog?: Boolean, wireframe?: Boolean, flatShading?: Boolean,
  color?: Number | String | Color, map?: Texture | Null, alphaMap?: Texture | Null, envMap?: Texture | Null, emissive?: Number | String | Color, emissiveMap?: Texture | Null, emissiveIntensity?: Number,
  normalMap?: Texture | Null, normalScale?: Vector2, bumpMap?: Texture | Null, bumpScale?: Number, aoMap?: Texture | Null, aoMapIntensity?: Number,
  roughness?: Number, roughnessMap?: Texture | Null, metalness?: Number, metalnessMap?: Texture | Null, envMapIntensity?: Number, clearcoat?: Number, clearcoatRoughness?: Number,
  depthPacking?: Number
} */
/** type ShaderMaterial<U> = {
  readonly id: Number, uuid: String, name: String, type: String, readonly isMaterial: Boolean, needsUpdate: Boolean, version: Number,
  side: Number, visible: Boolean, transparent: Boolean, opacity: Number, alphaTest: Number, blending: Number, blendSrc: Number, blendDst: Number, blendEquation: Number, blendSrcAlpha: Number | Null, blendDstAlpha: Number | Null, alphaToCoverage: Boolean,
  depthTest: Boolean, depthWrite: Boolean, colorWrite: Boolean, polygonOffset: Boolean, polygonOffsetFactor: Number, polygonOffsetUnits: Number,
  toneMapped: Boolean, vertexColors: Boolean, forceSinglePass: Boolean, fog: Boolean, wireframe: Boolean,
  uniforms: U, vertexShader: String, fragmentShader: String, defines: Dict<String | Number>,
  onBeforeCompile: (ShaderText) => Undefined, customProgramCacheKey: () => String,
  clone: (this: ShaderMaterial<U>) => ShaderMaterial<U>, dispose: (this: ShaderMaterial<U>) => Undefined
} */

// ---- the scene

/** type Layers = {mask: Number, set: (this: Layers, n: Number) => Undefined, enable: (this: Layers, n: Number) => Undefined, disable: (this: Layers, n: Number) => Undefined, test: (this: Layers, l: Layers) => Boolean} */
/** type Fog = {name: String, color: Color, near: Number, far: Number, readonly isFog: Boolean} */
/** type LightShadow = {
  camera: Object3D, bias: Number, normalBias: Number, radius: Number, blurSamples: Number, mapSize: Vector2, map: RenderTarget | Null, autoUpdate: Boolean, needsUpdate: Boolean,
  dispose: (this: LightShadow) => Undefined
} */
// `material` is a mesh's one material, without the uniforms of a ShaderMaterial: keep those by the material itself.
/** type Object3D = {
  readonly id: Number, uuid: String, name: String, type: String, readonly isObject3D: Boolean, parent: Object3D | Null, children: Object3D[],
  userData: { moves: Boolean | Undefined, shared: Boolean | Undefined, c: Vector3 | Undefined, r: Number | Undefined },
  up: Vector3, readonly position: Vector3, readonly rotation: Euler, readonly quaternion: Quaternion, readonly scale: Vector3,
  matrix: Matrix4, matrixWorld: Matrix4, matrixAutoUpdate: Boolean, matrixWorldAutoUpdate: Boolean, matrixWorldNeedsUpdate: Boolean,
  layers: Layers, visible: Boolean, castShadow: Boolean, receiveShadow: Boolean, frustumCulled: Boolean, renderOrder: Number,
  customDepthMaterial: Material | Undefined,
  onBeforeRender: (Renderer, Object3D, Object3D, BufferGeometry, Material) => Undefined, onAfterRender: (Renderer, Object3D, Object3D, BufferGeometry, Material) => Undefined,
  add: (this: Object3D, a: Object3D, b?: Object3D, c?: Object3D, d?: Object3D, e?: Object3D, f?: Object3D) => Object3D,
  remove: (this: Object3D, a: Object3D, b?: Object3D, c?: Object3D, d?: Object3D) => Object3D, removeFromParent: (this: Object3D) => Object3D, clear: (this: Object3D) => Object3D,
  attach: (this: Object3D, o: Object3D) => Object3D, traverse: (this: Object3D, (Object3D) => Undefined) => Undefined, traverseVisible: (this: Object3D, (Object3D) => Undefined) => Undefined,
  getObjectByName: (this: Object3D, name: String) => Object3D | Undefined,
  rotateX: (this: Object3D, a: Number) => Object3D, rotateY: (this: Object3D, a: Number) => Object3D, rotateZ: (this: Object3D, a: Number) => Object3D,
  lookAt: (this: Object3D, x: Vector3 | Number, y?: Number, z?: Number) => Undefined, applyMatrix4: (this: Object3D, m: Matrix4) => Undefined,
  localToWorld: (this: Object3D, v: Vector3) => Vector3, worldToLocal: (this: Object3D, v: Vector3) => Vector3,
  getWorldPosition: (this: Object3D, out: Vector3) => Vector3, getWorldDirection: (this: Object3D, out: Vector3) => Vector3, getWorldQuaternion: (this: Object3D, out: Quaternion) => Quaternion,
  updateMatrix: (this: Object3D) => Undefined, updateMatrixWorld: (this: Object3D, force?: Boolean) => Undefined, updateWorldMatrix: (this: Object3D, parents: Boolean, children: Boolean) => Undefined,
  clone: (this: Object3D, deep?: Boolean) => Object3D, copy: (this: Object3D, o: Object3D, deep?: Boolean) => Object3D,

  geometry: BufferGeometry, material: Material, readonly isMesh: Boolean,

  readonly isInstancedMesh: Boolean, count: Number, instanceMatrix: BufferAttribute, instanceColor: BufferAttribute | Null, boundingSphere: Sphere | Null,
  setMatrixAt: (this: Object3D, i: Number, m: Matrix4) => Undefined, getMatrixAt: (this: Object3D, i: Number, m: Matrix4) => Undefined,
  setColorAt: (this: Object3D, i: Number, c: Color) => Undefined, computeBoundingSphere: (this: Object3D) => Undefined, dispose: (this: Object3D) => Undefined,

  readonly isCamera: Boolean, fov: Number, aspect: Number, near: Number, far: Number, zoom: Number, left: Number, right: Number, top: Number, bottom: Number, coordinateSystem: Number,
  projectionMatrix: Matrix4, projectionMatrixInverse: Matrix4, matrixWorldInverse: Matrix4, updateProjectionMatrix: (this: Object3D) => Undefined,
  setViewOffset: (this: Object3D, fullWidth: Number, fullHeight: Number, x: Number, y: Number, w: Number, h: Number) => Undefined, clearViewOffset: (this: Object3D) => Undefined,

  readonly isLight: Boolean, color: Color, groundColor: Color, intensity: Number, target: Object3D, shadow: LightShadow,

  background: Color | Texture | Null, environment: Texture | Null, fog: Fog | Null, overrideMaterial: Material | Null
} */
/** type CubeCamera = {
  children: Object3D[], renderTarget: RenderTarget, coordinateSystem: Number | Null, readonly position: Vector3, layers: Layers, parent: Object3D | Null,
  update: (this: CubeCamera, renderer: Renderer, scene: Object3D) => Undefined, updateCoordinateSystem: (this: CubeCamera) => Undefined,
  updateMatrixWorld: (this: CubeCamera, force?: Boolean) => Undefined
} */

/** type Renderer = {
  autoClear: Boolean, autoClearColor: Boolean, autoClearDepth: Boolean, sortObjects: Boolean, outputColorSpace: String, toneMapping: Number, toneMappingExposure: Number, readonly coordinateSystem: Number,
  shadowMap: {enabled: Boolean, autoUpdate: Boolean, needsUpdate: Boolean, type: Number}, debug: {checkShaderErrors: Boolean},
  capabilities: {maxTextureSize: Number, maxTextures: Number, maxSamples: Number, isWebGL2: Boolean, precision: String, getMaxAnisotropy: () => Number},
  info: {autoReset: Boolean, reset: () => Undefined, memory: {geometries: Number, textures: Number}, render: {frame: Number, calls: Number, triangles: Number, points: Number, lines: Number}},
  getPixelRatio: () => Number, setPixelRatio: (r: Number) => Undefined, getSize: (Vector2) => Vector2, setSize: (w: Number, h: Number, style?: Boolean) => Undefined,
  getDrawingBufferSize: (Vector2) => Vector2, setViewport: (x: Number, y: Number, w: Number, h: Number) => Undefined, setScissor: (x: Number, y: Number, w: Number, h: Number) => Undefined,
  setScissorTest: (Boolean) => Undefined, getClearColor: (Color) => Color, setClearColor: (c: Color | Number | String, alpha?: Number) => Undefined, getClearAlpha: () => Number, setClearAlpha: (Number) => Undefined,
  clear: (color?: Boolean, depth?: Boolean, stencil?: Boolean) => Undefined, clearDepth: () => Undefined,
  render: (scene: Object3D, camera: Object3D) => Undefined, compile: (scene: Object3D, camera: Object3D, target?: Object3D | Null) => Undefined,
  extensions: { has: (name: String) => Boolean }, compileAsync: (scene: Object3D, camera: Object3D, target?: Object3D | Null) => Promise<Object3D>,
  getRenderTarget: () => RenderTarget | Null, setRenderTarget: (t: RenderTarget | Null, face?: Number, level?: Number) => Undefined,
  readRenderTargetPixels: (t: RenderTarget, x: Number, y: Number, w: Number, h: Number, out: Uint8Array | Uint16Array | Float32Array, face?: Number) => Undefined,
  dispose: () => Undefined, forceContextLoss: () => Undefined
} */
/** type PMREMGenerator = {
  fromScene: (this: PMREMGenerator, scene: Object3D, sigma?: Number, near?: Number, far?: Number) => RenderTarget,
  fromEquirectangular: (this: PMREMGenerator, t: Texture, out?: RenderTarget) => RenderTarget, fromCubemap: (this: PMREMGenerator, t: Texture, out?: RenderTarget) => RenderTarget,
  compileCubemapShader: (this: PMREMGenerator) => Undefined, dispose: (this: PMREMGenerator) => Undefined
} */

/** const THREE: <U, C, V, M, E> where C has {width: Number, height: Number}, M has {isMaterial: Boolean} => {
  readonly REVISION: String,
  readonly BackSide: Number, readonly DoubleSide: Number, readonly FrontSide: Number,
  readonly NoBlending: Number, readonly NormalBlending: Number, readonly AdditiveBlending: Number, readonly CustomBlending: Number, readonly ZeroFactor: Number, readonly OneFactor: Number,
  readonly NoToneMapping: Number, readonly ACESFilmicToneMapping: Number, readonly PCFShadowMap: Number, readonly PCFSoftShadowMap: Number, readonly RGBADepthPacking: Number,
  readonly RepeatWrapping: Number, readonly ClampToEdgeWrapping: Number, readonly NearestFilter: Number, readonly LinearFilter: Number, readonly LinearMipmapLinearFilter: Number,
  readonly UnsignedByteType: Number, readonly HalfFloatType: Number, readonly FloatType: Number, readonly RedFormat: Number, readonly RGFormat: Number, readonly RGBAFormat: Number,
  readonly DynamicDrawUsage: Number, readonly StaticDrawUsage: Number, readonly SRGBColorSpace: String, readonly LinearSRGBColorSpace: String, readonly NoColorSpace: String,

  Vector2: new (x?: Number, y?: Number) => Vector2, Vector3: new (x?: Number, y?: Number, z?: Number) => Vector3, Vector4: new (x?: Number, y?: Number, z?: Number, w?: Number) => Vector4,
  Quaternion: new (x?: Number, y?: Number, z?: Number, w?: Number) => Quaternion, Euler: new (x?: Number, y?: Number, z?: Number, order?: String) => Euler, Matrix4: new () => Matrix4,
  Color: new (r?: Number | String | Color, g?: Number, b?: Number) => Color, Sphere: new (center?: Vector3, radius?: Number) => Sphere, Box3: new (min?: Vector3, max?: Vector3) => Box3,

  BufferAttribute: new (array: Numbers, itemSize: Number, normalized?: Boolean) => BufferAttribute, Float32BufferAttribute: new (array: Numbers, itemSize: Number, normalized?: Boolean) => BufferAttribute,
  InstancedBufferAttribute: new (array: Numbers, itemSize: Number, normalized?: Boolean, perInstance?: Number) => BufferAttribute,
  InterleavedBuffer: new (array: Numbers, stride: Number) => InterleavedBuffer,
  InterleavedBufferAttribute: new (data: InterleavedBuffer, itemSize: Number, offset: Number, normalized?: Boolean) => BufferAttribute,
  BufferGeometry: new () => BufferGeometry, InstancedBufferGeometry: new () => BufferGeometry,
  BoxGeometry: new (w?: Number, h?: Number, d?: Number, wSegments?: Number, hSegments?: Number, dSegments?: Number) => BufferGeometry,
  CapsuleGeometry: new (r?: Number, length?: Number, capSegments?: Number, radialSegments?: Number) => BufferGeometry,
  CircleGeometry: new (r?: Number, segments?: Number, start?: Number, sweep?: Number) => BufferGeometry,
  ConeGeometry: new (r?: Number, h?: Number, radial?: Number, segments?: Number, open?: Boolean, start?: Number, sweep?: Number) => BufferGeometry,
  CylinderGeometry: new (top?: Number, bottom?: Number, h?: Number, radial?: Number, segments?: Number, open?: Boolean, start?: Number, sweep?: Number) => BufferGeometry,
  IcosahedronGeometry: new (r?: Number, detail?: Number) => BufferGeometry, LatheGeometry: new (points?: Vector2[], segments?: Number, start?: Number, sweep?: Number) => BufferGeometry,
  PlaneGeometry: new (w?: Number, h?: Number, wSegments?: Number, hSegments?: Number) => BufferGeometry,
  SphereGeometry: new (r?: Number, wSegments?: Number, hSegments?: Number, phiStart?: Number, phiSweep?: Number, thetaStart?: Number, thetaSweep?: Number) => BufferGeometry,
  TorusGeometry: new (r?: Number, tube?: Number, radial?: Number, tubular?: Number, arc?: Number) => BufferGeometry,
  TubeGeometry: new (path?: Curve3, segments?: Number, r?: Number, radial?: Number, closed?: Boolean) => BufferGeometry,
  ShapeGeometry: new (shape?: Shape | Shape[], curveSegments?: Number) => BufferGeometry,
  ExtrudeGeometry: new (shape?: Shape | Shape[], options?: {curveSegments?: Number, steps?: Number, depth?: Number, bevelEnabled?: Boolean, bevelThickness?: Number, bevelSize?: Number, bevelOffset?: Number, bevelSegments?: Number}) => BufferGeometry,
  CatmullRomCurve3: new (points?: Vector3[], closed?: Boolean, kind?: String, tension?: Number) => Curve3, Path: new (points?: Vector2[]) => Shape, Shape: new (points?: Vector2[]) => Shape,

  Texture: new (image?: E) => Texture, CanvasTexture: new (canvas: C) => Texture,
  DataTexture: new (data?: Numbers | Null, w?: Number, h?: Number, format?: Number, type?: Number) => Texture,
  Data3DTexture: new (data?: Numbers | Null, w?: Number, h?: Number, depth?: Number) => Texture,
  DataArrayTexture: new (data?: Numbers | Null, w?: Number, h?: Number, depth?: Number) => Texture,
  WebGLRenderTarget: new (w?: Number, h?: Number, options?: RenderTargetOptions) => RenderTarget, WebGLCubeRenderTarget: new (size?: Number, options?: RenderTargetOptions) => RenderTarget,

  MeshBasicMaterial: new (options?: MaterialOptions) => Material, MeshLambertMaterial: new (options?: MaterialOptions) => Material,
  MeshStandardMaterial: new (options?: MaterialOptions) => Material, MeshPhysicalMaterial: new (options?: MaterialOptions) => Material,
  MeshDepthMaterial: new (options?: MaterialOptions) => Material, LineBasicMaterial: new (options?: MaterialOptions) => Material,
  ShaderMaterial: new (options: {
    uniforms: U, vertexShader: String, fragmentShader: String, defines?: Dict<String | Number>, name?: String,
    side?: Number, visible?: Boolean, transparent?: Boolean, opacity?: Number, alphaTest?: Number, blending?: Number, blendSrc?: Number, blendDst?: Number, blendEquation?: Number, blendSrcAlpha?: Number, blendDstAlpha?: Number, alphaToCoverage?: Boolean,
    depthTest?: Boolean, depthWrite?: Boolean, colorWrite?: Boolean, polygonOffset?: Boolean, polygonOffsetFactor?: Number, polygonOffsetUnits?: Number,
    toneMapped?: Boolean, vertexColors?: Boolean, forceSinglePass?: Boolean, fog?: Boolean, wireframe?: Boolean
  }) => ShaderMaterial<U>,

  Group: new () => Object3D, Scene: new () => Object3D, Mesh: new (geometry?: BufferGeometry, material?: M) => Object3D, Points: new (geometry?: BufferGeometry, material?: M) => Object3D,
  LineSegments: new (geometry?: BufferGeometry, material?: M) => Object3D, InstancedMesh: new (geometry: BufferGeometry, material: M, count: Number) => Object3D,
  Camera: new () => Object3D, PerspectiveCamera: new (fov?: Number, aspect?: Number, near?: Number, far?: Number) => Object3D,
  OrthographicCamera: new (left?: Number, right?: Number, top?: Number, bottom?: Number, near?: Number, far?: Number) => Object3D,
  CubeCamera: new (near: Number, far: Number, target: RenderTarget) => CubeCamera,
  DirectionalLight: new (color?: Number | String | Color, intensity?: Number) => Object3D, HemisphereLight: new (sky?: Number | String | Color, ground?: Number | String | Color, intensity?: Number) => Object3D,
  Fog: new (color: Number | String | Color, near?: Number, far?: Number) => Fog,
  WebGLRenderer: new (options?: {canvas?: V, antialias?: Boolean, alpha?: Boolean, depth?: Boolean, stencil?: Boolean, powerPreference?: String, preserveDrawingBuffer?: Boolean, precision?: String}) => Renderer,
  PMREMGenerator: new (Renderer) => PMREMGenerator,
  ShaderChunk: Dict<String>, ShaderLib: Dict<{uniforms: {}}>
} */
const THREE;
