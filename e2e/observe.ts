import { createScene } from '../src/view/scene'
export const canvas = document.createElement('canvas')
canvas.width = 640
canvas.height = 360
export const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
export const draw = createScene(gl)
