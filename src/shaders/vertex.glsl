    
    varying vec2 vuv;
    uniform float uTime;
    uniform float blur;
    uniform float offset;
    uniform float scale;
    uniform float height;
    uniform float padding;
    
    vec3 hash3(vec2 p)
    {
        vec3 q=vec3(dot(p,vec2(127.1,311.7)),
        dot(p,vec2(269.5,183.3)),
        dot(p,vec2(419.2,371.9)));
        return fract(sin(q)*43758.5453);
    }
    
    float voronoise(in vec2 p,float u,float v)
    {
        float k=1.+63.*pow(1.-v,6.);
        
        vec2 i=floor(p);
        vec2 f=fract(p);
        
        vec2 a=vec2(0.,0.);
        for(int y=-2;y<=2;y++)
        for(int x=-2;x<=2;x++)
        {
            vec2 g=vec2(x,y);
            vec3 o=hash3(i+g)*vec3(u,u,1.);
            vec2 d=g-f+o.xy;
            float w=pow(1.-smoothstep(0.,1.414,length(d)),k);
            a+=vec2(o.z*w,w);
        }
        
        return a.x/a.y;
    }
    void main()
    {
        
        float distanceFromCenterX=abs(position.x);
        float distanceFromCenterY=abs(position.y);
    
        float padding =padding/2. -.0000001;
    
        bool insideBorder=distanceFromCenterX<(.5-padding)&&distanceFromCenterY<(.5-padding);
        
        float bump=insideBorder?voronoise(uv*scale,offset*sin(uTime),blur)*height:0.;
        
        vec4 modelPosition=modelMatrix*vec4(position.xy,bump,1.);
        vec4 viewPosition=viewMatrix*modelPosition;
        vec4 projectedPosition=projectionMatrix*viewPosition;
        gl_Position=projectedPosition;
        
        vuv=uv;
    }