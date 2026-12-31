import {checkTemplate} from './template.mjs';
// Read-only playback. The network option exposes only the viewer and the
// manifest's own recordings. No checkout, paths, game saves or review notes.
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {pipeline} from 'node:stream';
import {readCards} from './cards.mjs';
import {pictureType} from './library.js';

const here=path.dirname(fileURLToPath(import.meta.url));
const modules=['app','portable','review','reviewTools','inspector','clean','compare','pair','library','guide','record',
  'rig','surface','detail','timeline','takes','retarget','constraints','home','search'];
const styles=['motion','clean','tools','library','home'];
const types={'.svg':'image/svg+xml','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.html':'text/html; charset=utf-8','.frames':'application/octet-stream','.jpg':'image/jpeg',
  '.json':'application/json; charset=utf-8','.gz':'application/json; charset=utf-8'};

// (the first bytes of a picture inside a recording)
function peek(file,at){
  const head=Buffer.alloc(12),fd=fs.openSync(file);
  try{fs.readSync(fd,head,0,12,at)}finally{fs.closeSync(fd)}
  return head;
}

export function createReview(dir){
  checkTemplate(false);
  const root=fs.realpathSync.native(dir);
  const file=path.join(root,'library.json');
  const manifest=JSON.parse(fs.readFileSync(file,'utf8'));
  const films=new Set(manifest.takes.flatMap(t=>Object.values(t.angles).flat()));
  const files=new Map([['/',path.join(here,'home.html')],['/lab.html',path.join(here,'index.html')],['/library.json',file]]);
  files.set('/portable.html',path.join(here,'portable.html'));
  files.set('/motion.svg',path.join(here,'motion.svg'));
  for(const name of modules)files.set('/'+name+'.js',path.join(here,name+'.js'));
  for(const name of styles)files.set('/'+name+'.css',path.join(here,name+'.css'));
  for(const id of films) {
    if(!/^[a-z0-9_-]+$/i.test(id))throw Error('Bad clip name');
    for(const ext of ['.frames','.json.gz'])files.set('/'+id+ext,path.join(root,id+ext));
  }
  const cards=readCards(root,manifest);
  if(cards){
    for(const ext of ['js','css','html'])files.set('/frames.'+ext,path.join(here,'frames.'+ext));
    cards.forEach(({file},i)=>files.set('/cards/'+i+'.jpg',file));
  }
  const index=JSON.stringify(cards?.map(({index,cam})=>({index,cam}))??null);
  return http.createServer((req,res)=>{
    const end=status=>{res.writeHead(status);res.end()};
    if(!['GET','HEAD'].includes(req.method))return end(405);
    try{
      const key=new URL(req.url,'http://localhost').pathname;
      if(key==='/frames.json'){
        res.writeHead(200,{'Content-Type':types['.json'],'Content-Length':Buffer.byteLength(index),
          'Cross-Origin-Resource-Policy':'same-origin','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
        return res.end(req.method==='HEAD'?undefined:index);
      }
      let src=files.get(key),start=0,length;
      const poster=/^\/still\/([a-zA-Z0-9_-]+)\/(\d+)\.jpg$/.exec(key);
      if(poster&&films.has(poster[1])){
        const info=files.get('/'+poster[1]+'.json.gz');
        if(fs.lstatSync(info).isSymbolicLink())return end(403);
        const {sizes}=JSON.parse(gunzipSync(fs.readFileSync(info)));
        const f=Number(poster[2]);
        if(!(f>=0&&f<sizes.length))return end(404);
        src=files.get('/'+poster[1]+'.frames');
        start=sizes.slice(0,f).reduce((x,y)=>x+y,0);
        length=sizes[f];
      }
      if(!src)return end(404);
      const st=fs.lstatSync(src);
      if(!st.isFile())return end(403);
      length??=st.size;
      const ext=poster?'.jpg':path.extname(src);
      const headers={
        'Content-Type':poster?pictureType(peek(src,start)):types[ext],'Content-Length':length,
        'Cache-Control':ext==='.frames'?'private, max-age=0, must-revalidate':'no-store',
        'Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff',
        'Content-Security-Policy':"default-src 'self'; object-src 'none'; frame-ancestors 'none'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; connect-src 'self' blob:; base-uri 'none'"
      };
      // Returning to a previous camera can otherwise transfer both full
      // films again. Only revalidate private footage. saveClip installs a
      // new file on replacement, even when its byte count is identical.
      if(ext==='.frames'){
        const tag='W/"'+[st.ino,st.size,st.mtimeMs,st.ctimeMs].join('-')+'"';
        headers.ETag=tag;
        if(req.headers['if-none-match']===tag){
          delete headers['Content-Length'];
          res.writeHead(304,headers);
          return res.end();
        }
      }
      if(ext==='.gz')headers['Content-Encoding']='gzip';
      res.writeHead(200,headers);
      if(req.method==='HEAD')return res.end();
      pipeline(fs.createReadStream(src,{start,end:start+length-1}),res,()=>{});
    }catch{if(!res.headersSent)end(404);else res.destroy()}
  });
}

if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const dir=process.argv.slice(2).find(arg=>!arg.startsWith('--'))??'.moves/motion';
  const lan=process.argv.includes('--lan');
  const port=Number(process.argv.find(a=>a.startsWith('--port='))?.slice(7)??5364);
  const server=createReview(dir);
  server.listen(port,lan?'0.0.0.0':'127.0.0.1',()=>{
    console.log('Motion Lab at http://127.0.0.1:'+port+'/');
    if(lan)for(const [name,addresses] of Object.entries(os.networkInterfaces())){
      for(const a of addresses??[])if(!a.internal&&a.family==='IPv4')console.log(name,'http://'+a.address+':'+port+'/');
    }
  });
}
