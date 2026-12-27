import {runAtlas,ValidationError} from '../lib/orchestrator.js';
const MAX_BODY=256*1024;
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'Use POST.'});}
  try{
    if(!String(req.headers['content-type']||'').includes('application/json'))return res.status(415).json({error:'Use application/json.'});
    if(Number(req.headers['content-length']||0)>MAX_BODY)return res.status(413).json({error:'Request is too large.'});
    let body=req.body;
    if(typeof body==='string')body=JSON.parse(body);
    if(body===undefined){
      const chunks=[];let size=0;
      for await(const chunk of req){size+=chunk.length;if(size>MAX_BODY)return res.status(413).json({error:'Request is too large.'});chunks.push(chunk);}
      body=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    }
    if(Buffer.byteLength(JSON.stringify(body??null))>MAX_BODY)return res.status(413).json({error:'Request is too large.'});
    return res.status(200).json(await runAtlas(body));
  }catch(error){
    if(error instanceof ValidationError||error instanceof SyntaxError)return res.status(400).json({error:error instanceof SyntaxError?'Invalid JSON.':error.message});
    return res.status(500).json({error:'Workflow execution failed.'});
  }
}
