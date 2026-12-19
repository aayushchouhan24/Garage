
    varying vec2 vuv;
    uniform float uTime;
    
    void main(){
        gl_FragColor=vec4(vuv.x*3.,vuv.y*3.,clamp(sin(uTime/10.),.1,.9)*3.,1.);
    }   
    