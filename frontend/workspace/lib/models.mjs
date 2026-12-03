import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { directionalSurfaces, surfaceRepeat } from './surfaces.mjs';

const up = new T.Vector3(0, 1, 0);
const tau = Math.PI * 2;
const materialCache = new Map();
function material(color, metalness = 0, roughness = .65, finish = 'matte') {
  const key = [finish, color, metalness, roughness].join(' ');
  if (!materialCache.has(key)) materialCache.set(key, new T.MeshStandardMaterial({ name:key, color, metalness, roughness }));
  return materialCache.get(key);
}
const wood = ['#f5ede4','#dcd7cb','#efdfcd','#fff3e4','#c5b9aa'].map(color => material(color,0,.78,'wood'));
const bamboo = ['#c9a571','#bfa881','#a38358','#e2c799','#ceae7f'].map(color => material(color,0,.71,'bamboo'));
const alu = material('#d4d5d3', .94, .52, 'aluminum');
const steel = material('#edefef', .97, .34, 'steel');
const dark = material('#252726', .12, .7);
const plastic = color => material(color, 0, .63, 'plastic');
const random = seed => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
const vector = (x, y, z) => new T.Vector3(x, y, z);

function part(group, geometry, mat, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geometry, mat);
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}
function box(group, mat, w, h, d, x = 0, y = 0, z = 0, radius = 0) {
  const shape = radius ? new RoundedBoxGeometry(w, h, d, 1, radius) : new T.BoxGeometry(w,h,d);
  return part(group, shape, mat, x, y, z);
}
function beam(group, mat, from, to, w, d = w, radius = 0) {
  const start = vector(...from), end = vector(...to), middle = start.clone().lerp(end,.5);
  const mesh = box(group, mat, w, start.distanceTo(end), d, ...middle, radius);
  mesh.quaternion.setFromUnitVectors(up, end.sub(start).normalize());
  return mesh;
}
function cylinder(group, mat, r, h, x, y, z, segments = 16) {
  return part(group, new T.CylinderGeometry(r, r, h, segments), mat, x, y, z);
}
function lathe(group, mat, points, x = 0, y = 0, z = 0, segments = 48) {
  return part(group, new T.LatheGeometry(points.map(([r,h]) => new T.Vector2(r,h)), segments), mat, x, y, z);
}
function ring(group, mat, radius, thickness, x, y, z, segments = 48) {
  const mesh = part(group, new T.TorusGeometry(radius, thickness, 6, segments), mat, x, y, z);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}
function tube(group, mat, points, radius, steps = 12, sides = 6) {
  const path = new T.CatmullRomCurve3(points.map(p => vector(...p)));
  return part(group, new T.TubeGeometry(path, steps, radius, sides, false), mat);
}
function sphere(group, mat, x, y, z, a, b, c, quality = 16) {
  const mesh = part(group, new T.SphereGeometry(1,quality,Math.ceil(quality/2)), mat, x,y,z);
  mesh.scale.set(a,b,c);
  return mesh;
}
function plate(group, mat, width, depth, height, hole) {
  const r = .016, a = width/2, b = depth/2;
  const shape = new T.Shape();
  shape.moveTo(-a+r,-b); shape.lineTo(a-r,-b); shape.quadraticCurveTo(a,-b,a,-b+r);
  shape.lineTo(a,b-r); shape.quadraticCurveTo(a,b,a-r,b); shape.lineTo(-a+r,b);
  shape.quadraticCurveTo(-a,b,-a,b-r); shape.lineTo(-a,-b+r); shape.quadraticCurveTo(-a,-b,-a+r,-b);
  if (hole) {
    const cut = new T.Path();
    cut.absarc(0,0,hole,0,tau,true);
    shape.holes.push(cut);
  }
  const seat = part(group,new T.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,curveSegments:10}),mat);
  seat.rotation.x = -Math.PI/2;
  return seat;
}

function stool(group) {
  const red = plastic('#bd1724'), trim = plastic('#92212b');
  plate(group,red,.267,.267,.016,.023).position.y = .24;
  for (const x of [-1,1]) for (const z of [-1,1]) {
    beam(group,red,[x*.132,.009,z*.132],[x*.105,.242,z*.105],.033,.035,.006);
    box(group,trim,.034,.009,.037,x*.132,.0045,z*.132,.002);

  }
  for (const side of [-1,1]) {
    box(group,red,.216,.032,.012,0,.226,side*.121,.004);
    box(group,red,.012,.032,.216,side*.121,.226,0,.004);
    box(group,red,.247,.022,.012,0,.084,side*.122,.004);
    box(group,red,.012,.022,.247,side*.122,.084,0,.004);
    for (const corner of [-1,1]) {
      beam(group,red,[corner*.096,.176,side*.124],[corner*.071,.227,side*.122],.014,.011,.002);
      beam(group,red,[side*.124,.176,corner*.096],[side*.122,.227,corner*.071],.011,.014,.002);
    }
  }
  for (let xi=-5;xi<=5;xi++) for(let zi=-5;zi<=5;zi++) {
    const x=xi*.019,z=zi*.019;
    if(Math.hypot(x,z)<.036) continue;
    const grip=box(group,red,.011,.0008,.006,x,.2563,z,.0003);
    grip.rotation.y = Math.PI/4;
  }
}

function basket(group) {
  const base=.225, top=.315, h=.105;
  const rnd=random(24);
  for (let i=-15;i<=15;i++) {
    const offset=i*.0145;
    const extent=Math.sqrt(base**2-offset**2);
    for (const turn of [false,true]) {
      const points=Array.from({length:21},(_,j)=>{
        const along=(2*j/20-1)*extent;
        const height=.012 + .0024*Math.sin(along/.0145*Math.PI+i*Math.PI+(turn?Math.PI:0));
        return turn?[along,height,offset]:[offset,height,along];
      });
      tube(group,bamboo[Math.floor(rnd()*5)],points,.004,20,4);
    }
  }
  for(let i=0;i<80;i++){
    const angle=i*tau/80;
    const points=Array.from({length:7},(_,s)=>{
      const t=s/6, radius=base+(top-base)*t+.004*Math.sin((s+i)*Math.PI/2);
      return [Math.cos(angle)*radius,.014+t*(h-.014),Math.sin(angle)*radius];
    });
    tube(group,bamboo[i%5],points,.0047,8,4);
  }
  for(let i=0;i<13;i++){
    const t=i/12;
    ring(group,bamboo[(i+2)%5],base+(top-base)*t,.0042,0,.018+t*.082,0,72);
  }
  ring(group,bamboo[3],top,.010,0,h,0,88);
  ring(group,bamboo[2],base,.008,0,.008,0,72);
  for(let i=0;i<55;i++){
    const a=i*tau/55;
    const mesh=box(group,bamboo[2],.005,.014,.022,top*Math.cos(a),h+.003,top*Math.sin(a),.001);
    mesh.rotation.y=-a-Math.PI/2;
  }
}

function grain(group, w, d, x, y, z, seed, count) {
  const rnd=random(seed);
  for (let i=0;i<count;i++) {
    const width=.025+rnd()*w*.25, offset=(rnd()-.5)*(w-width);
    const streak=box(group,wood[i%wood.length],width,.00055,.0009+rnd()*.003,x+offset,y,z+(rnd()-.5)*d*.94);
    streak.rotation.y=(rnd()-.5)*.035;
  }
}
function nail(group,x,y,z) { cylinder(group,dark,.003,.0009,x,y,z,7); }

function table(group) {
  for(let i=0;i<6;i++){
    const z=(i-2.5)*.119;
    box(group,wood[i%4],1.42-(i%3)*.015,.041,.116,0,.624,z,.004);
    grain(group,1.4,.116,0,.645,z,500+i,26);
    for(const x of [-.62,.62]) nail(group,x,.646,z);
  }
  for(const x of [-.61,.61]) for(const z of [-.287,.287]){
    beam(group,wood[4],[x*1.03,.005,z*1.06],[x,.62,z],.060,.063,.003);
    box(group,wood[1],.06,.064,.66,x,.571,0,.003);
  }
  for(const z of [-.30,.30]){
    box(group,wood[1],1.34,.077,.035,0,.573,z,.003);
    box(group,wood[4],1.28,.045,.036,0,.224,z,.003);
    const rng=random(z<0 ? 806 : 721);
    for(let i=0;i<21;i++) {
      const y=.543+rng()*.058, x=(rng()-.5)*1.09;
      box(group,wood[i%5],.030+rng()*.156,.0016,.0004,x,y,z+Math.sign(z)*.0175);
    }
  }
  for(const x of [-.61,.61]) box(group,wood[3],.037,.045,.60,x,.20,0,.002);
}

function crate(group) {
  const green=plastic('#18654b'), light=plastic('#226b53');
  const w=.568,d=.385,h=.193;
  for(const x of [-w/2,w/2]) for(const z of [-d/2,d/2]) {
    box(group,green,.030,h,.027,x,h*.53,z,.006);
    box(group,green,.045,.014,.040,x,.007,z,.003);
  }
  for(const y of [.027,.105,.19]){
    for(const z of [-d/2,d/2]) box(group,green,w,.017,.023,0,y,z,.004);
    for(const x of [-w/2,w/2]) box(group,green,.023,.017,d,x,y,0,.004);
  }
  for(let i=-8;i<=8;i++){
    const x=i*w/18;
    for(const z of [-d/2,d/2]) box(group,i%3?green:light,.009,.150,.012,x,.111,z,.002);
    box(group,green,.012,.010,d,x,.026,0,.001);
  }
  for(let i=-5;i<=5;i++){
    const z=i*d/12;
    for(const x of [-w/2,w/2]) {
      const handle=Math.abs(i)<=2;
      box(group,green,.012,handle?.077:.15,.009,x,handle?.065:.111,z,.002);
    }
    box(group,green,w,.01,.009,0,.024,z,.001);
  }
}

function shallowMetal(group, mat, radius, height, y = 0) {
  const r=radius,h=height;
  lathe(group,mat,[[0,.003],[r*.71,.003],[r*.76,h*.12],[r*.91,h*.55],[r,h*.91],
    [r,h],[r*.979,h],[r*.891,h*.54],[r*.74,h*.24],[r*.70,h*.17],[0,h*.17]],0,y,0,56);
  ring(group,mat,r*.989,h*.045,0,y+h,0,56);
}
const basin = group => shallowMetal(group,alu,.238,.107);

const gaugeDigits = ['111101101101111','010110010010111','111001111100111',
  '111001111001111','101101111001001','111100111001111'];

function dialDigit(group, digit, mat, x, y, z, size) {
  const pattern = gaugeDigits[digit];
  for (let row = 0; row < 5; row++) {
    for (let column = 0; column < 3; column++) {
      if (pattern[row * 3 + column] === '1') {
        box(group,mat,size,size,.0002,x+(column-1)*size,y+(2-row)*size,z);
      }
    }
  }
}

function scale(group) {
  const green=material('#137b43',.06,.41,'enamel'), ivory=material('#eee8d7',0,.35,'paper'), ink=material('#232323');
  box(group,green,.222,.022,.186,0,.018,0,.012);
  box(group,green,.186,.170,.150,0,.104,-.005,.024);
  const rim=cylinder(group,steel,.087,.010,0,.110,.074,48);
  rim.rotation.x=Math.PI/2;
  const dial=cylinder(group,ivory,.079,.003,0,.110,.081,48);
  dial.rotation.x=Math.PI/2;
  for(let i=0;i<=50;i++) {
    const a=(-.80+i/50*1.60)*Math.PI;
    const tall=i%5===0;
    const tick=box(group,ink,tall?.0022:.0011,tall?.012:.005,.001,Math.sin(a)*.070,.110+Math.cos(a)*.070,.083);
    tick.rotation.z=-a;
  }
  for (let i=0;i<=5;i++) {
    const a=(-.80+i/5*1.60)*Math.PI;
    dialDigit(group,i,ink,Math.sin(a)*.053,.110+Math.cos(a)*.053,.084,.0019);
  }
  dialDigit(group,5,material('#a9342a'),0,.086,.084,.0016);
  const needle=box(group,plastic('#c73637'),.0025,.072,.0015,-.006,.132,.085);
  needle.rotation.z=.23;
  sphere(group,ink,0,.11,.087,.007,.007,.003);
  cylinder(group,green,.028,.036,0,.202,0);
  shallowMetal(group,steel,.137,.025,.219);
}
function kettle(group) {
  lathe(group,alu,[[0,.008],[.092,.008],[.111,.018],[.127,.059],[.122,.097],[.099,.14],
    [.071,.154],[.061,.154],[.058,.146],[.093,.132],[.114,.091],[.116,.039],[0,.016]],0,0,0,48);
  const lid=lathe(group,alu,[[0,.164],[.036,.162],[.062,.154],[.062,.151],[0,.151]]);
  lid.name='Nắp ấm';
  sphere(group,dark,0,.169,0,.015,.010,.015);
  const handle=[[-.1,.113,0],[-.108,.184,0],[-.069,.226,0],[0,.239,0],[.069,.226,0],[.108,.184,0],[.1,.113,0]];
  tube(group,steel,handle,.0035,32,8);
  tube(group,dark,handle.slice(2,5),.011,16,10);
  for(const x of [-.1,.1]) sphere(group,steel,x,.112,0,.009,.009,.007);
  const spout=[[-.04,.056,.099],[-.049,.079,.132],[-.055,.113,.162],[-.064,.133,.191]];
  tube(group,alu,spout,.0175,18,12);
  const mouth=part(group,new T.CircleGeometry(.014,16),dark,...spout.at(-1));
  mouth.lookAt(vector(-.067,.157,.23));
}
function tray(group) {
  const middle=plate(group,steel,.482,.313,.005);
  middle.position.y=.006;
  for(const z of [-.153,.153]) box(group,steel,.480,.035,.008,0,.023,z,.003);
  for(const x of [-.238,.238]) box(group,steel,.008,.035,.313,x,.023,0,.003);
  for(const z of [-.155,.155]) box(group,alu,.494,.008,.014,0,.042,z,.003);
  for(const x of [-.242,.242]) box(group,alu,.013,.008,.316,x,.042,0,.003);
}
function fin(group,mat,points) {
  const geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
  geometry.setIndex([0,1,2,0,2,3,2,1,0,3,2,0]); geometry.computeVertexNormals();
  part(group,geometry,mat);
}
function fish(group) {
  const bodyGroup=new T.Group(); group.add(bodyGroup);
  const silvers=[material('#99a6a6',.48,.34,'fish'),material('#657d82',.32,.41,'fish'),material('#50656c',.22,.46,'fish')];
  const body=lathe(bodyGroup,silvers[0],[[0,-.151],[.008,-.125],[.024,-.09],[.038,-.049],
    [.042,-.011],[.035,.041],[.020,.090],[.008,.123],[.005,.144],[0,.146]],0,0,0,28);
  body.rotation.z=Math.PI/2;
  body.scale.x=.52;
  body.userData.pigment = (x, y, z) => {
    const back = Math.max(0, x / (Math.hypot(x, z) || 1)) ** 1.8;
    const lateral = Math.exp(-(((x + .003) / .008) ** 2)) * (1 - Math.abs(y) * 4);
    return [1 - .56 * back - .13 * lateral, 1 - .37 * back - .10 * lateral,
      1 - .25 * back - .06 * lateral];
  };
  const gray=material('#646d68',.12,.6);
  fin(bodyGroup,gray,[[-.134,0,0],[-.195,.038,0],[-.176,0,0],[-.194,-.03,0]]);
  fin(bodyGroup,gray,[[-.073,.029,0],[-.019,.056,0],[.015,.053,0],[.012,.03,0]]);
  for(const side of [-1,1]){
    sphere(bodyGroup,silvers[2],.101,.004,side*.015,.010,.009,.004,12);
    sphere(bodyGroup,dark,.104,.004,side*.0186,.005,.005,.003,12);
    tube(bodyGroup,silvers[1],[[.079,.019,side*.017],[.062,.003,side*.024],[.076,-.016,side*.017]],.0014,8,5);
    fin(bodyGroup,gray,[[.056,0,side*.024],[.029,-.012,side*.031],[-.001,-.023,side*.047],[.032,-.020,side*.035]]);
  }
  bodyGroup.rotation.x=1.24; bodyGroup.position.y=.033;
}

function board(group) {
  lathe(group,wood[1],[[0,0],[.157,0],[.166,.008],[.167,.042],[.162,.05],[0,.05]]);
  for(let i=1;i<20;i++) ring(group,wood[i%5],i*.008,.0005,.003,.0502,0,48);
  const rnd=random(11);
  for(let i=0;i<42;i++){
    const a=rnd()*tau,r=rnd()*.122;
    const scar=box(group,wood[4],.007+rnd()*.045,.0004,.00055,Math.cos(a)*r,.0504,Math.sin(a)*r);
    scar.rotation.y=rnd()*tau;
  }
  ring(group,steel,.015,.003,0,.029,.172,20);
}
function woodbox(group) {
  for(const x of [-.24,.24]) for(const z of [-.166,.166]) box(group,wood[4],.032,.23,.030,x,.119,z,.002);
  for(let i=0;i<5;i++){
    box(group,wood[i%wood.length],.50,.018,.065,0,.025,(i-2)*.065,.002);
    const y=.048+i*.038;
    for(const z of [-.174,.174]) box(group,wood[i%wood.length],.506,.029,.015,0,y,z,.002);
    for(const x of [-.246,.246]) box(group,wood[(i+1)%wood.length],.015,.029,.337,x,y,0,.002);
    for(const x of [-.22,.22]) for(const z of [-.182,.182]) cylinder(group,dark,.003,.001,x,y,z,7).rotation.x=Math.PI/2;
  }
}
function sack(group) {
  const cloth=material('#e2d9cc',0,.98,'cloth'), thread=material('#71614b',0,1,'cloth');
  const geo=new T.LatheGeometry([[0,.001],[.112,.003],[.135,.031],[.144,.085],[.136,.14],[.11,.211],
    [.070,.248],[.047,.266],[.051,.303],[.026,.307],[0,.294]].map(([r,y])=>new T.Vector2(r,y)),40);
  const positions=geo.attributes.position;
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i), y=positions.getY(i), z=positions.getZ(i);
    const a=Math.atan2(x,z), bulge=1+Math.sin(a*7+y*21)*.06+Math.cos(a*13-y*37)*.033;
    positions.setXYZ(i,x*bulge,y,z*bulge*.79);
  }
  geo.computeVertexNormals();
  part(group,geo,cloth);
  const string=ring(group,thread,.047,.0028,0,.276,0,36);
  string.scale.y=.79;
  tube(group,thread,[[.030,.278,.029],[.063,.271,.051],[.055,.228,.059]],.0017);
  tube(group,thread,[[.035,.277,.029],[.056,.276,.071],[.037,.248,.077]],.0017);
  const rnd=random(481);
  for(let i=0;i<28;i++) {
    const y=.033+i*.0067;
    const r=y<.15?.138:.138-(y-.15)*.70;
    const stitch=box(group,thread,.004,.002,.002,-.024+(rnd()-.5)*.002,y,r*.78);
    stitch.rotation.z=(i%2-.5)*1.0;
  }
}
function fruit(group, lime) {
  const rnd=random(lime?718:415);
  const mats=(lime?['#426c31','#587c32','#6c893a','#3d6c36','#7b913e']:['#a32d22','#bc3825','#ca532f','#b73e2c','#953122'])
    .map(color=>material(color,0,lime?.64:.39,lime?'citrus':'produce'));
  const top=material('#465631');
  const count=lime?10:6;
  for(let i=0;i<count;i++){
    const angle=i/count*tau;
    const x=Math.cos(angle)*(lime?.099:.112), z=Math.sin(angle)*(lime?.067:.073);
    const r=(lime?.028:.043)*(0.88+rnd()*.25);
    const bulb=sphere(group,mats[i%mats.length],x,r*.92,z,r,r*(lime?1.07:.81),r*.95,20);
    bulb.userData.pigment = (x, y, z) => {
      const blush = Math.max(0, .31 * Math.sin((i + 2) * 1.7 + x * 2.4) + y * .46 + z * .33);
      const stem = Math.max(0,y) ** 9;
      return lime ? [1 - .31 * blush, 1 - .12 * blush, 1 - .43 * blush]
        : [1 - .22 * stem, 1 - .37 * blush, 1 - .48 * blush - .18 * stem];
    };
    const pos=bulb.geometry.attributes.position;
    for(let p=0;p<pos.count;p++){
      const a=Math.atan2(pos.getX(p),pos.getZ(p)), yy=pos.getY(p);
      const shape=1+Math.cos(a*(lime?3:5))*Math.sqrt(Math.max(0,1-yy*yy))*(lime?.025:.043);
      pos.setXYZ(p,pos.getX(p)*shape,yy,pos.getZ(p)*shape);
    }
    bulb.geometry.computeVertexNormals();
    if(!lime){
      for(let j=0;j<5;j++){
        const a=j*tau/5, tip=[x+Math.cos(a)*r*.49,r*1.71,z+Math.sin(a)*r*.49];
        const stem=beam(group,top,[x,r*1.74,z],tip,.004,.002);
        stem.rotation.y += a;
      }
    } else sphere(group,top,x,r*1.99,z,.003,.0016,.003,8);
  }
}
function colander(group) {
  const blue=plastic('#266a91'), older=plastic('#25576d');
  const r=.163, base=.096, h=.095;
  ring(group,blue,r,.008,0,h,0,64);
  ring(group,older,base,.006,0,.012,0,48);
  for(let i=0;i<38;i++) {
    const a=i*tau/38, x=Math.cos(a), z=Math.sin(a);
    beam(group,blue,[x*base,.013,z*base],[x*r,h,z*r],.005);
  }
  for(let i=1;i<7;i++){
    const t=i/7;
    ring(group,blue,base+(r-base)*t,.0027,0,.013+t*(h-.013),0,64);
  }
  for(let i=-6;i<=6;i++){
    const offset=i*.014, length=Math.sqrt(base*base-offset*offset)*2;
    box(group,older,.005,.006,length,offset,.012,0,.001);
    box(group,blue,length,.004,.005,0,.014,offset,.001);
  }
  for(const side of [-1,1]) tube(group,blue,[[side*.156,.091,-.035],[side*.194,.097,-.030],[side*.194,.097,.030],[side*.156,.091,.035]],.007,14,8);
}
function canopy(group) {
  const frame=material('#7a817d',.68,.51,'steel'), cord=material('#b0a28b',0,.88,'cloth');
  const tarpMats=['#3e6077','#476d86','#688292','#45657a','#3f657d'].map(c=>material(c,0,.87,'tarp'));
  const w=1.14,d=.74;
  for(const x of [-w,w]) for(const z of [-d,d]){
    beam(group,frame,[x,.006,z],[x,1.87,z],.035,.035,.003);
    box(group,frame,.056,.016,.055,x,.009,z,.003);
  }
  for(const x of [-w,w]){
    beam(group,frame,[x,1.87,-d],[x,2.16,0],.026);
    beam(group,frame,[x,2.16,0],[x,1.87,d],.026);
  }
  beam(group,frame,[-w,2.16,0],[w,2.16,0],.028);
  for(const z of [-d,d]) beam(group,frame,[-w,1.87,z],[w,1.87,z],.026);
  const span=2.42/8;
  for(let stripe=0;stripe<8;stripe++){
    const geo=new T.PlaneGeometry(1,1,10,18), pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=(stripe+pos.getX(i)+.5)*span-1.21, z=pos.getY(i)*1.62;
      const y=2.16-Math.abs(z)*.39-Math.sin((x+1.21)/2.42*Math.PI)*.047+Math.sin(x*15+z*4)*.010;
      pos.setXYZ(i,x,y,z);
    }
    geo.computeVertexNormals();
    const mat=tarpMats[stripe%5];
    mat.side=T.DoubleSide;
    part(group,geo,mat);
  }
  for(const x of [-w,w]) for(const z of [-d,d]){
    tube(group,cord,[[x,1.90,z],[x*1.05,1.78,z*1.10],[x,1.77,z]],.003,7,5);
  }
}

function bowl(group) {
  const ceramic=material('#eae5d9',0,.24,'ceramic'), glaze=material('#356a79',0,.25,'ceramic');
  lathe(group,ceramic,[[0,.004],[.059,.004],[.060,.008],[.057,.012],[.094,.033],[.114,.061],
    [.123,.085],[.122,.088],[.119,.087],[.108,.060],[.089,.035],[.054,.021],[0,.020]],0,0,0,64);
  ring(group,glaze,.121,.0016,0,.085,0,64);
  ring(group,glaze,.118,.0010,0,.075,0,64);
}
function ladle(group) {
  lathe(group,steel,[[0,.002],[.018,.004],[.033,.014],[.042,.028],[.045,.042],
    [.044,.043],[.042,.040],[.040,.028],[.031,.015],[.016,.006],[0,.005]],0,0,0,48);
  tube(group,steel,[[0,.029,-.040],[.003,.051,-.105],[.004,.048,-.208],
    [0,.040,-.307],[0,.047,-.329]],.006,23,8);
  ring(group,steel,.008,.0024,0,.046,-.337,20);
  for(const z of [-.036,-.042]) sphere(group,alu,0,.033,z,.003,.0016,.003,10);
}
function chopsticks(group) {
  for(const [i,z] of [[0,-.009],[1,.009]]){
    const finish=material(i?'#614532':'#4d3526',0,.60,'wood');
    const grip=box(group,finish,.088,.007,.007,-.069,.004,z,.0012);
    grip.rotation.y=(i-.5)*.08;
    const tip=lathe(group,finish,[[0,0],[.0024,0],[.0033,.14],[0,.14]],.042,.004,z,12);
    tip.rotation.z=Math.PI/2;
    for(let j=0;j<4;j++) box(group,wood[2],.001,.0007,.0065,-.101+j*.003,.0077,z,.0002);
  }
}
function eggs(group) {
  const pulp=material('#a19984',0,.94,'paper');
  const shells=['#d2aa82','#eee3c8','#ddbca0','#b98e70','#e7d4af'].map(c=>material(c,0,.73,'paper'));
  box(group,pulp,.264,.014,.164,0,.011,0,.009);
  for(let x=0;x<4;x++) for(let z=0;z<2;z++){
    const east=(x-1.5)*.059, north=(z-.5)*.073;
    lathe(group,pulp,[[.018,0],[.028,.027],[.026,.028],[.018,.010]],east,.012,north,14);
    const r=.0216+(x%3)*.0014;
    const egg=sphere(group,shells[(x+z*3)%5],east,.048,north,r,r*1.36,r,20);
    const pos=egg.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      const y=pos.getY(i);
      pos.setX(i,pos.getX(i)*(1-y*.15));
      pos.setZ(i,pos.getZ(i)*(1-y*.15));
    }
    egg.geometry.computeVertexNormals();
    egg.rotation.set((x%3-1)*.14,0,(z-.5)*.36);
  }
  for(let i=-1;i<=1;i++) sphere(group,pulp,i*.06,.022,0,.013,.032,.013,10);
}
function garlic(group) {
  const skin=['#e1ccb0','#e8d5bd','#eedec9','#d6c1aa','#bda78f'].map(c=>material(c,0,.90,'paper'));
  const roots=material('#977856',0,.93);
  for(const [x,z,scale] of [[-.045,0,1],[.044,-.010,.84],[.013,.070,.73]]){
    const bulb=new T.Group(); bulb.position.set(x,0,z); bulb.scale.setScalar(scale); group.add(bulb);
    for(let i=0;i<8;i++){
      const a=i/8*tau;
      const clove=sphere(bulb,skin[i%5],Math.cos(a)*.016,.025,Math.sin(a)*.016,.014,.026,.013,16);
      clove.rotation.set(Math.sin(a)*.21,0,-Math.cos(a)*.21);
    }
    tube(bulb,skin[2],[[0,.032,0],[.001,.053,0],[-.003,.066,.001]],.009,8,7);
    for(let i=0;i<13;i++){
      const a=i/13*tau;
      tube(bulb,roots,[[0,.006,0],[Math.cos(a)*.010,.004,Math.sin(a)*.010],
        [Math.cos(a)*.018,.002,Math.sin(a)*.018]],.00065,4,4);
    }
  }
}
function ginger(group) {
  const flesh=['#bd9b68','#a98250','#caac7e'].map(c=>material(c,0,.83,'produce'));
  const crease=material('#9c744b',0,.95);
  const branches=[
    [[-.070,.023,.012],[0,.028,0],[.073,.026,-.015]],
    [[-.036,.021,.005],[-.059,.021,-.046],[-.070,.018,-.075]],
    [[.013,.024,-.008],[.037,.024,-.051],[.060,.018,-.066]],
    [[.040,.026,0],[.057,.023,.035],[.084,.020,.060]],
    [[-.010,.028,.010],[-.030,.022,.057],[-.021,.024,.082]],
  ];
  branches.forEach((points,i)=>{
    const r=i===0?.022:.015;
    tube(group,flesh[i%3],points,r,15,10);
    sphere(group,flesh[i%3],...points.at(-1),r,r,r,14);
    const curve=new T.CatmullRomCurve3(points.map(p=>vector(...p)));
    for(const t of [.35,.68,.84]){
      const p=curve.getPoint(t),axis=curve.getTangent(t);
      const band=ring(group,crease,r*.98,.0014,...p,14);
      band.quaternion.setFromUnitVectors(vector(0,0,1),axis);
    }
  });
}
function chili(group) {
  const reds=['#962c1c','#b63323','#ce4931','#cf6043','#9f3227'].map(c=>material(c,0,.42,'produce'));
  const stems=material('#5f6b36');
  for(let i=0;i<7;i++){
    const pepper=new T.Group(); group.add(pepper);
    pepper.position.set((i%3-1)*.040,.012+(i>4?.014:0),(Math.floor(i/3)-1)*.039);
    pepper.rotation.y=i*2.26;
    const surface=new T.LatheGeometry([[0,-.046],[.002,-.043],[.005,-.029],[.008,-.013],
      [.010,.006],[.009,.025],[.005,.037],[0,.039]].map(p=>new T.Vector2(...p)),18);
    const pos=surface.attributes.position;
    for(let j=0;j<pos.count;j++){
      const y=pos.getY(j);
      pos.setXYZ(j,pos.getX(j)+(y-.03)**2*4.2,pos.getZ(j)+.001,y);
    }
    surface.computeVertexNormals();
    surface.rotateX(Math.PI/2);
    part(pepper,surface,reds[i%5]);
    tube(pepper,stems,[[0,.001,.036],[-.002,.005,.048],[-.010,.010,.052]],.0017,10,6);
  }
}
function cup(group) {
  lathe(group,alu,[[0,.004],[.040,.004],[.043,.008],[.044,.084],[.045,.088],[.042,.089],
    [.040,.085],[.038,.013],[0,.013]],0,0,0,40);
  ring(group,steel,.043,.0016,0,.088,0,40);
  tube(group,alu,[[.042,.076,0],[.069,.073,0],[.074,.051,0],[.068,.031,0],[.043,.026,0]],.0048,20,8);
  for(const h of [.076,.026]) sphere(group,steel,.044,h,0,.0028,.0031,.0031,10);
}

const models={stool,basket,table,crate,scale,basin,kettle,tray,fish,board,woodbox,sack,
  tomatoes:group=>fruit(group,false),lime:group=>fruit(group,true),colander,canopy,bowl,ladle,chopsticks,eggs,garlic,ginger,chili,cup};

function projectUVs(geometry, finish, offset) {
  geometry.computeBoundingBox();
  const size = geometry.boundingBox.getSize(new T.Vector3()).toArray();
  const position = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  const repeat = surfaceRepeat[finish];
  const directional = directionalSurfaces.has(finish);
  const uv = new Float32Array(position.count * 2);
  const values = [index => position.getX(index), index => position.getY(index), index => position.getZ(index)];
  const sides = [[2,1],[0,2],[0,1]];
  for(let face=0;face<position.count;face+=3) {
    const average = [
      Math.abs(normal.getX(face)+normal.getX(face+1)+normal.getX(face+2)),
      Math.abs(normal.getY(face)+normal.getY(face+1)+normal.getY(face+2)),
      Math.abs(normal.getZ(face)+normal.getZ(face+1)+normal.getZ(face+2)),
    ];
    const axis = average.indexOf(Math.max(...average));
    let [u,v] = sides[axis];
    if (directional && size[v] > size[u]) [u,v] = [v,u];
    for (let index=face;index<face+3;index++) {
      uv[index*2] = values[u](index)/repeat + offset;
      uv[index*2+1] = values[v](index)/repeat + offset*.73;
    }
  }
  geometry.setAttribute('uv', new T.BufferAttribute(uv,2));
}

export function createAsset(id){
  const source=new T.Group(), out=new T.Group();
  models[id](source);
  source.updateMatrixWorld(true);
  const batches=new Map();
  const pigmented = new Map();
  let variation = 0;
  source.traverse(object=>{
    if(!object.isMesh) return;
    const mat=object.material;
    const geometry=object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone();
    const pigment = object.userData.pigment;
    let batchMaterial = mat;
    if (pigment) {
      const position = geometry.attributes.position;
      const rgb = new Float32Array(position.count * 3);
      for (let index=0;index<position.count;index++) {
        rgb.set(pigment(position.getX(index),position.getY(index),position.getZ(index)),index*3);
      }
      geometry.setAttribute('color', new T.BufferAttribute(rgb,3));
      if (!pigmented.has(mat)) {
        const tinted = mat.clone();
        tinted.vertexColors = true;
        pigmented.set(mat,tinted);
      }
      batchMaterial = pigmented.get(mat);
    }
    projectUVs(geometry, mat.name.split(' ')[0], variation++ * .173);
    geometry.applyMatrix4(object.matrixWorld);
    geometry.normalizeNormals();
    if(!batches.has(batchMaterial)) batches.set(batchMaterial,[]);
    batches.get(batchMaterial).push(geometry);
    object.geometry.dispose();
  });
  for(const [mat,geometries] of batches){
    const merged = mergeGeometries(geometries);
    const compact = mergeVertices(merged);
    const normals = compact.attributes.normal;
    for(let index=0;index<normals.count;index++) {
      if (!normals.getX(index) && !normals.getY(index) && !normals.getZ(index)) normals.setY(index,1);
    }
    out.add(new T.Mesh(compact,mat));
    merged.dispose();
    geometries.forEach(geometry=>geometry.dispose());
  }
  out.name=id;
  return out;
}
