

import './styles.css'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader'
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js"
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js'

import gsap from 'gsap'

import * as dat from 'lil-gui'
import vertex from './shaders/vertex.glsl'
import fragment from './shaders/fragment.glsl'
import { Expo } from 'gsap/all'

// Constants 
const sizes = { width: innerWidth, height: innerHeight }
const isAndroid = /Mobi|Android/i.test(navigator.userAgent) && !window.MSStream
const isIOS = /iPad|iPhone|iPod/i.test(navigator.userAgent) && !window.MSStream
const isMobileDevice = isAndroid || isIOS
const mouse = new THREE.Vector3(), gyro = new THREE.Vector2(), clock = new THREE.Clock()

const fps = { value: 60, current: 0, frame: 0, time: clock.getElapsedTime() }
fps.interval = 1 / fps.value

// Variables 
let delta = 0
let time = 0

let scene, renderer, composer, gui, manager, controls, gltfLoader, rgbeLoader, textureLoader, raycaster, camera, planeGeometry, mixer, shaderPlane

let group

function init() {

  // Debug
  gui = new dat.GUI()

  // Scene
  scene = new THREE.Scene()
  scene.fog = new THREE.Fog('#002D3E', .01, 10)

  // Loading Manager
  manager = new THREE.LoadingManager()

  // GLTF Loader
  gltfLoader = new GLTFLoader(manager)

  // Draco Loader
  const draco = new DRACOLoader(manager)
  draco.setDecoderConfig({ type: 'js' })
  draco.setDecoderPath('https://www.gstatic.com/draco/v1/decoders/')
  gltfLoader.setDRACOLoader(draco)

  // RGBE Loader
  rgbeLoader = new RGBELoader(manager)

  // Texture Loader
  textureLoader = new THREE.TextureLoader(manager)


  // Environment
  environmentSetup()


  // Raycaster
  raycaster = new THREE.Raycaster()

  //FPS
  gui && fpsDebug()

  // Camera
  camera = new THREE.PerspectiveCamera(70, sizes.width / sizes.height, 0.01, 1000)
  camera.position.set(5, 0, 1)
  scene.add(camera)


  // Renderer
  renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ReinhardToneMapping
  document.body.append(renderer.domElement)
  postprocessing()
  resize()

  // // Controls
  // controls = new OrbitControls(camera, renderer.domElement)
  // controls.enableDamping = true

  //Geometry
  planeGeometry = new THREE.PlaneGeometry(1, 1, 46, 64)

  //Group
  group = new THREE.Group()
  scene.add(group)

  shaderPlane = createShaderPlane()
  shaderPlane.rotation.y = THREE.MathUtils.degToRad(90)
  shaderPlane.scale.y = -1.874
  shaderPlane.scale.x = 2.501

  shaderPlane.position.set(-4.036, 0.950, -1.326)
  gui && createObjectDebug(shaderPlane, 'Shader Plane')
  gui && createObjectDebug(camera, 'Camera  ')
  const rotation = gui.addFolder('Cam Rotation')

  createDebug(rotation, { x: 0 }, "x", "Rotation X", -180, 180).onChange((x) => camera.rotation.x = THREE.MathUtils.degToRad(x))
  createDebug(rotation, { x: 0 }, "x", "Rotation Y", -180, 180).onChange((x) => camera.rotation.y = THREE.MathUtils.degToRad(x))
  createDebug(rotation, { x: 0 }, "x", "Rotation Z", -180, 180).onChange((x) => camera.rotation.z = THREE.MathUtils.degToRad(x))

  gsap.to(camera.rotation, {
    delay: 2,
    y: THREE.MathUtils.degToRad(90),
    duration: 5
  })

  const tl = gsap.timeline()

  tl.to(camera.position, {
    delay: 2,
    x: 2,
    y: .3,
    z: -1,
    duration: 5
  })
  tl.to(camera.position, {
    delay: -2,
    x: 0,
    y: .5,
    z: -1.5,
    duration: 10
  })

  group.add(shaderPlane)
  group.position.y = -.25

  loadModel()

  eventListeners()
  loop()
}

function environmentSetup() {
  rgbeLoader.load('https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/kloppenheim_07_puresky_2k.hdr', (texture) => {
    texture.colorSpace = THREE.SRGBColorSpace
    texture.mapping = THREE.EquirectangularReflectionMapping
    scene.environment = texture
    const bgTexture = texture
    scene.background = texture
  })
}

function postprocessing() {

  const renderTarget = new THREE.WebGLRenderTarget(sizes.width, sizes.height, {
    samples: 4,
    type: THREE.FloatType,
  })

  const renderScene = new RenderPass(scene, camera)
  composer = new EffectComposer(renderer, renderTarget)

  const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.25, 0.5, 1)
  if (gui) {
    const bloom = gui.addFolder('Bloom')

    bloom.add(bloomPass, 'enabled')
    bloom.add(bloomPass, 'strength').min(-1.5).max(1.5)
    bloom.add(bloomPass, 'radius').min(-1.5).max(1.5)
    bloom.add(bloomPass, 'threshold').min(-1.5).max(1.5)
    bloom.close()
  }

  const outputPass = new OutputPass()

  if (renderer.getPixelRatio() === 1 && !renderer.capabilities.isWebGL2) {
    const smaaPass = new SMAAPass()
    composer.addPass(smaaPass)
  }

  composer.addPass(renderScene)
  composer.addPass(bloomPass)
  composer.addPass(outputPass)
}

function createShaderPlane() {

  // Material
  const material = new THREE.ShaderMaterial({
    side: 2,
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      uTime: {
        value: time
      },
      offset: {
        value: -1
      },
      scale: {
        value: 10
      },
      blur: {
        value: 1
      },
      height: {
        value: 1
      },
      padding: {
        value: 0.001
      }
    }
  })

  const shader = gui.addFolder("ShaderUniforms")
  shader.add(material.uniforms.padding, 'value').name('Padding').step(.0001).min(0).max(1)
  shader.add(material.uniforms.offset, 'value').name('Offset').step(.1).min(-1).max(1)
  shader.add(material.uniforms.blur, 'value').name('Blur').step(.01).min(0).max(1)
  shader.add(material.uniforms.scale, 'value').name('Scale').step(.01).min(-100).max(100)
  shader.add(material.uniforms.height, 'value').name('Height').step(.01).min(1).max(10)



  // Mesh
  const shaderPlane = new THREE.Mesh(planeGeometry, material)

  return shaderPlane


}

function createBasicPlane() {

  // Material
  const material = new THREE.MeshBasicMaterial({
    side: THREE.DoubleSide,
    color: 'black'
  })

  // Mesh
  const basicPlane = new THREE.Mesh(planeGeometry, material)

  return basicPlane
}

function createGlassBox() {
  //Geometry
  const boxGeometry = new THREE.BoxGeometry(1, 1, 1, 16, 16, 16)


  // Material
  const material = new THREE.MeshPhysicalMaterial({
    transmission: 1,
    thickness: 1.27,
    ior: 1.5,
    roughness: 0.,
  })

  // Mesh
  const box = new THREE.Mesh(boxGeometry, material)

  return box
}

function loadModel() {
  gltfLoader.load('./untitled.glb', (glb) => {
    const model = glb.scene
    model.traverse((obj) => {
      if (obj.material && obj.material.name.includes('constant1')) {
        console.log(obj.material)
        obj.material.emissive = new THREE.Color('red')
      }

      if (obj.isMesh) {
        obj.material.emissiveIntensity = 9
        obj.material.side = 2
        obj.material.transparent = false
      }
    })

    //Loading model animations
    mixer = new THREE.AnimationMixer(model)
    const clip = glb.animations[0]
    mixer.clipAction(clip.optimize()).play()

    group.add(model)
  })

}

function createObjectDebug(object, title) {
  const debug = gui.addFolder(title)

  createDebug(debug, object, "visible", "Visible")

  const position = debug.addFolder('Position')
  createDebug(position, object.position, "x", "Position X")
  createDebug(position, object.position, "y", "Position Y")
  createDebug(position, object.position, "z", "Position Z")

  const rotation = debug.addFolder('Rotation')
  createDebug(rotation, object.rotation, "x", "Rotation X")
  createDebug(rotation, object.rotation, "y", "Rotation Y")
  createDebug(rotation, object.rotation, "z", "Rotation Z")

  const scale = debug.addFolder('Rotation')
  createDebug(scale, object.scale, "x", "scale X")
  createDebug(scale, object.scale, "y", "scale Y")
  createDebug(scale, object.scale, "z", "scale Z")
}

function createDebug(debug = gui, obj, target, name, min = -5, max = 5, step = .001) {
  debug.close()
  return debug.add(obj, target).min(min).max(max).step(step).name(name)
}

function eventListeners() {

  addEventListener('resize', resize)
  addEventListener('mousemove', setMouse)
  window.DeviceMotionEvent && addEventListener('devicemotion', setGyro)

}

function setMouse(e) {
  mouse.set(e.clientX / innerWidth, e.clientY / innerHeight)
}

function setGyro(event) {
  gyro.x = THREE.MathUtils.clamp(event.accelerationIncludingGravity.x, -.5, .5)
  gyro.y = THREE.MathUtils.clamp(event.accelerationIncludingGravity.y, 0, 5) * (isIOS ? -1 : 1)
}

function resize() {
  sizes.width = innerWidth
  sizes.height = innerHeight
  camera.aspect = sizes.width / sizes.height
  camera.updateProjectionMatrix()
  renderer.setSize(sizes.width, sizes.height)
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  composer.setSize(sizes.width, sizes.height)
  composer.setPixelRatio(Math.min(devicePixelRatio, 2))

}

function fpsDebug() {
  const debug = gui.addFolder("FPS")
  debug.add(fps, 'current').name('FPS Display').listen()
  debug.add(fps, 'value').min(1).max(300).name('FPS Limit').onChange(() => fps.interval = 1 / fps.value)
}

function updateFPS() {
  var currentTime = clock.getElapsedTime()
  if (currentTime - fps.time >= 1) {
    fps.time = currentTime
    fps.current = fps.frame
    fps.frame = 0
  }
  fps.frame++
}

const loop = () => {

  delta += clock.getDelta()

  time = clock.getElapsedTime()

  shaderPlane.material.uniforms.uTime.value = time

  if (delta > fps.interval) {

    gui && updateFPS() // FPS Display Update

    // controls.update() // Orbit Control Update

    composer.render() // Composer Update

    mixer && mixer.update(delta) // Model Animation Update

    // renderer.render(scene, camera) // Renderer Update

    delta = delta % fps.interval

  }
  requestAnimationFrame(loop)
}

init()

