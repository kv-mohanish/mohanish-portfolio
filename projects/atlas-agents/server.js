import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import handler from './api/run.js';
const paths=new Map([['/',['index.html','text/html']],['/style.css',['style.css','text/css']],['/app.js',['app.js','text/javascript']],['/scenarios.js',['scenarios.js','text/javascript']]]);
export function createServer(){
  return http.createServer(async(req,res)=>{
    const url=new URL(req.url,'http://localhost');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    if(url.pathname==='/api/run'){
      res.status=code=>{res.statusCode=code;return res;};
      res.json=body=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(body));};
      return handler(req,res);
    }
    if(req.method==='GET'&&paths.has(url.pathname)){
      const [name,type]=paths.get(url.pathname);
      try{const content=await readFile(new URL('./public/'+name,import.meta.url));res.writeHead(200,{'Content-Type':type+'; charset=utf-8'});res.end(content);}
      catch{res.writeHead(500);res.end('Unable to load asset');}
      return;
    }
    res.writeHead(404);res.end('Not found');
  });
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
  const port=Number(process.env.PORT)||3000;
  createServer().listen(port,'127.0.0.1',()=>console.log('Atlas Agents running at http://127.0.0.1:'+port));
}
