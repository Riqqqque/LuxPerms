// Set CALCITE_SITE to a Calcite site checkout with its Bun dependencies installed.
// Run: bun run art/draw.ts. Uses the same dither, PNG, font and ImageResponse
// tools as the site's banner script. Writes Store assets here and matching website images in site/.
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const home = import.meta.dir;
const site = resolve(process.env.CALCITE_SITE || join(home, '../../../Calcite/site'));
const load = createRequire(join(site, 'package.json'));
const { ImageResponse } = load('next/og');
const { createElement: el } = load('react');
const sharp = load('sharp');
const { bitsToPNG } = load('./src/lib/png.ts');
const { INK, PAPER, rng } = load('./src/lib/dither/math.ts');
sharp.concurrency(1);
sharp.cache(false);

const NAVY = '#0b1d78', DEEP = '#102796', BLUE = '#4165e5', GLAZE = '#6385f2';
const ICE = '#90adff', LIGHT = '#c6d6ff', GOLD = '#ffd35c', AMBER = '#f2a33a';
const roll = rng(2768);
const rand = (n: number) => Math.floor(roll() * n);
const bayer = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
function dot(x: number, y: number, blend: number) {
  return bayer[(x & 3) + (y & 3)*4] < blend * 16;
}

// Keep each colour on its own integer grid until after the final scale.
class Frame {
  px: string[];
  constructor(public w: number, public h: number) {
    this.px = Array(w * h).fill(INK);
  }
  rect(x: number, y: number, w: number, h: number, c: string) {
    const l = Math.max(0,x), r = Math.min(this.w,x+w);
    if (l >= r) return;
    for (let j = Math.max(y,0); j < Math.min(this.h,y+h); j++)
      this.px.fill(c, j*this.w+l, j*this.w+r);
  }
  pt(x: number,y: number,c: string) { this.rect(x,y,1,1,c); }
  star(x: number, y: number, r: number, c: string) {
    for (let j=1-r; j<r; j++) {
      const dx = Math.floor((r-Math.abs(j))*.43);
      this.rect(x-dx,y+j,dx*2+1,1,c);
    }
    this.rect(x-r,y,2*r+1,1,c);
    this.rect(x,y-r,1,2*r+1,c);
  }
  async render(k: number) {
    const [bottom,...layers] = new Set(this.px);
    return sharp({create: {width:this.w*k, height:this.h*k, channels:3, background:bottom}})
      .composite(layers.map(ink => ({
        input: bitsToPNG(Uint8Array.from(this.px, (p: string) => +(p===ink)), this.w, this.h, k, ink, null),
      }))).png().toBuffer();
  }
}

// The teeth and collar use coordinates along and across the stem.
function icon() {
  const f = new Frame(64,64);
  const outline='#291832', brown='#83381d', bronze='#cb601e', shine='#fff4ab';
  function gold(x:number,y:number) {
    const u=x-y, v=x+y-62;
    const a=Math.max(Math.abs(x-41),Math.abs(y-21),Math.abs(x-41)+Math.abs(y-21)-7);
    if (a<=16) {
      const d=Math.hypot(x-41,y-19);
      const slot=Math.abs(x-41)<=2 && y>=18 && y<=26;
      const foot=Math.abs(x-41)<=3 && y>=24 && y<=27;
      if(d<=5 || slot || foot) return d<=3.7 || slot || foot ? DEEP : NAVY;
      if(d<6.3 || Math.abs(x-41)<=4 && y>=20 && y<=28) return v>1 ? shine : brown;
      if(a>=15) return v<0?shine:bronze;
      if(a>=12) return v<-8?PAPER:v<2?shine:v<9?AMBER:bronze;
      if(a===11) return v<0?bronze:shine;
      return v<-7 ? GOLD : v<2 ? '#ffe788' : v<8 ? GOLD : AMBER;
    }
    if (u>=-14 && u<=-6 && Math.abs(v)<=10) return u===-14 || u===-6?brown:v<-3?shine:v<=3?GOLD:bronze;
    if (u< -45 || u>4 || v< -5) return '';
    if (v<=5) return v< -3?shine:v<=-1?GOLD:v<=2?AMBER:bronze;
    if ((u>=-38 && u<=-32 && v<15) || (u>=-27 && u<=-21 && v<13))
      return (u===-32 || u===-21)?bronze:v<9?AMBER:GOLD;
    return '';
  }
  for(let y=0;y<64;y++) for(let x=0;x<64;x++) {
    const c=gold(x,y);
    if(c && c!==DEEP && c!==NAVY) {
      if(x-y < -16) f.rect(x-1,y-1,3,5,outline);
      else f.rect(x-2,y-2,5,7,outline);
    }
  }
  for(let y=0;y<64;y++) for(let x=0;x<64;x++)
    if(gold(x,y)) f.pt(x,y+2,brown);
  for(let y=0;y<64;y++) for(let x=0;x<64;x++){
    const c=gold(x,y);
    if(c) f.pt(x,y,c);
  }
  f.star(30,12,5,PAPER);
  f.star(12,20,4,GOLD);
  f.star(50,48,4,PAPER);
  f.star(57,55,1,GOLD);
  f.star(18,13,1,PAPER);
  return f;
}

function scenery(){
  const f=new Frame(240,135);
  for(let n=0;n<185;n++){
    const x=rand(240),y=rand(90);
    if(x>6 && x<130 && y>11 && y<59) continue;
    f.pt(x,y,n%4===0?LIGHT:BLUE);
  }
  for(const [x,y,r] of [[131,19,2],[24,67,2],[111,64,1],[220,10,1],[9,6,1],[143,6,1],[196,35,2]])
    f.star(x,y,r,LIGHT);
  // Layered valleys and the approach to the castle.
  for(let n=0;n<3;n++){
    for(let x=0;x<240;x++){
      const t=Math.round(75+n*10+8*Math.cos(x/14+n)+4*Math.sin(x/6+n)+rand(2));
      const base=[BLUE,DEEP,NAVY][n];
      f.rect(x,t,1,135-t,base);
      for(let y=t;y<t+19;y++) if(dot(x,y,(1-(y-t)/19)*.65))
        f.pt(x,y,[GLAZE,INK,DEEP][n]);
    }
  }
  for(let y=0;y<105;y++)for(let x=115;x<235;x++){
    const r=Math.hypot(x-171,y-52);
    if(dot(x,y,1-r/54)) f.pt(x,y,r<28?ICE:GLAZE);
  }
  // The gatehouse battlements.
  function wall(x:number,y:number,w:number,h:number){
    f.rect(x,y,w,h,NAVY);
    f.rect(x+1,y,w-2,h,DEEP);
    for(let j=0;j<h;j+=4){
      for(let i=1+(j%8);i<w-7;i+=8)
        f.rect(x+i,y+j,7,3,roll()<.65?INK:BLUE);
    }
    f.rect(x,y,w,2,LIGHT);
    for(let i=0;i<w;i+=7){
      f.rect(x+i,y-4,4,4,BLUE);
      f.rect(x+i,y-4,4,1,LIGHT);
    }
  }
  function tower(x:number,y:number){
    wall(x-10,y,21,123-y);
    f.rect(x+3,y,7,123-y,NAVY);
    f.rect(x-10,y,2,120-y,GLAZE);
    for(let a=y+10;a<110;a+=14){
      f.rect(x-5,a,3,7,NAVY); f.rect(x-4,a+1,1,4,GOLD);
    }
    wall(x-12,y-4,25,6);
    f.rect(x,y-24,1,18,LIGHT);
    for(let i=1;i<17;i++){
      let row=y-24+Math.round(Math.sin(i/4)*1.2);
      f.rect(x+i,row,1,Math.ceil((17-i)/2),i<7?GOLD:AMBER);
    }
  }
  wall(0,102,240,33);
  wall(126,88,89,40);
  tower(129,70); tower(213,70);
  tower(49,92);
  tower(14,81);
  for(let i=-19;i<=19;i++){
    const top=93+Math.floor(Math.abs(i)*.68);
    f.rect(171+i,top,1,124-top,LIGHT);
    f.rect(171+i,top+3,1,124-top,NAVY);
    if(Math.abs(i)<16) f.rect(171+i,top+6,1,123-top, i%5===0?GOLD:AMBER);
  }
  for(let j=0;j<6;j++){
    const x=151-j*5, w=41+j*10,y=118+j*3;
    f.rect(x,y,w,3,BLUE);
    f.rect(x,y,w,1,LIGHT);
    f.rect(x,y,2,2,GOLD); f.rect(x+w-2,y,2,2,GOLD);
  }
  for(const [x,y,r] of [[72,74,2],[125,39,2],[146,30,1],[205,29,2],[226,83,2],[154,91,1]])
    f.star(x,y,r,GOLD);
  const key=icon();
  for(const size of [3,1]) for(let j=0;j<64;j++)for(let i=0;i<64;i++){
    const c=key.px[j*64+i];
    if(c!==INK) f.rect(139+i-(size>>1),19+j-(size>>1),size,size,size===3?LIGHT:c);
  }
  return f;
}
async function cover() {
  const font=(file:string) => readFileSync(join(site,'src/app/fonts',file));
  const bg=await scenery().render(8);
  const title=el('div',{style:{
    display:'flex',position:'absolute',left:94,top:111,fontSize:196,lineHeight:1,
    fontWeight:800,letterSpacing:'-0.022em',
  }}, el('span',{style:{color:GOLD,marginRight:1}},'Lux'),el('span',null,'Perms'));
  const tagline=el('div',{style:{
    display:'flex',position:'absolute',left:104,top:323,fontSize:64,lineHeight:1,fontWeight:400,
  }},'Choose who holds the keys.');
  const picture=new ImageResponse(el('div',{style:{
    display:'flex',width:1920,height:1080,color:PAPER,fontFamily:'Bricolage',position:'relative',
  }},title,tagline), {
    width:1920,height:1080,fonts:[
      {name:'Bricolage',data:font('BricolageGrotesque-ExtraBold.ttf'),weight:800,style:'normal'},
      {name:'Bricolage',data:font('BricolageGrotesque-Regular.woff'),weight:400,style:'normal'},
    ],
  });
  return sharp(bg).composite([{input:Buffer.from(await picture.arrayBuffer())}]).removeAlpha().png().toBuffer();
}

async function review(icon:Buffer,cover:Buffer) {
  const layers=[];
  for(const [left,top,width,height] of [[16,16,440,248],[480,16,300,169],[800,16,144,81],[16,297,440,220]]) {
    const input=await sharp(cover).resize(width,height,{fit:'cover',position:'center'}).png().toBuffer();
    layers.push({left,top,input});
  }
  for(const [left,size] of [[480,160],[660,115],[795,64],[880,40],[927,24],[880,16]]) {
    const input=await sharp(icon).resize(size,size).png().toBuffer();
    layers.push({left,top:size===16?355:297,input});
  }
  return sharp({create:{width:960,height:540,channels:3,background:PAPER}})
    .composite(layers).png().toBuffer();
}

const sprite=icon();
for(let i=0;i<64;i++) {
  for(let j=0;j<3;j++) {
    for(const n of [i+64*j,i+64*(63-j),j+64*i,63-j+64*i]) assert.equal(sprite.px[n],INK);
  }
}
const badge=await sprite.render(8), banner=await cover();
const alt=JSON.parse(readFileSync(join(home,'alt.json'),'utf8').replace(/^\uFEFF/,''));
for(const [name,data,w,h,limit] of [
  ['icon',badge,512,512,2],['cover',banner,1920,1080,8],
] as const) {
  const {width,height,format}=await sharp(data).metadata();
  assert.equal(format,'png'); assert.equal(width,w); assert.equal(height,h);
  assert(data.length<=limit*1024*1024 && alt[name].length>0 && alt[name].length<=200);
  writeFileSync(join(home,name+'.png'),data);
  console.log(name,w,h,data.length);
}
writeFileSync(join(home,'store-preview.png'),await review(badge,banner));
const web=join(home,'../site');
writeFileSync(join(web,'icon.png'),badge);
writeFileSync(join(web,'banner.png'),banner);
writeFileSync(join(web,'favicon.png'),await sharp(badge).resize(32,32).png().toBuffer());
// Group horizontal runs by colour for a recolourable, transparent emblem.
const paths=new Map<string,string[]>();
for(let y=0;y<64;y++){
  for(let x=0;x<64;){
    const c=sprite.px[64*y+x];
    let end=x+1;
    while(end<64 && sprite.px[64*y+end]===c) end++;
    if(c!==INK){
      if(!paths.has(c)) paths.set(c,[]);
      paths.get(c)!.push(`M${x} ${y}h${end-x}v1H${x}Z`);
    }
    x=end;
  }
}
const svg=[
  '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 64 64" shape-rendering="crispEdges">',
  ...Array.from(paths,([c,runs]) => `  <path fill="${c}" d="${runs.join('')}"/>`),
  '</svg>','',
].join('\n');
writeFileSync(join(home,'key.svg'),svg);
const key=await sharp(Buffer.from(svg)).png().toBuffer();
assert((await sharp(key).metadata()).hasAlpha);
writeFileSync(join(home,'key.png'),key);