import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve, extname, sep} from 'node:path';
const root = resolve(import.meta.dirname);
const port = Number(process.env.PORT || 4173);
const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp'};
createServer(async (request,response)=>{
  try {
    const pathname = decodeURIComponent(new URL(request.url,'http://localhost').pathname);
    const file = resolve(root, '.'+(pathname==='/'?'/index.html':pathname));
    if (!file.startsWith(root+sep)) {response.writeHead(403).end();return;}
    const body = await readFile(file);
    response.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(body);
  } catch {response.writeHead(404).end('Fayl tapılmadı');}
}).listen(port,'127.0.0.1',()=>console.log(`Portfolio: http://127.0.0.1:${port}\nAdmin: http://127.0.0.1:${port}/admin.html`));
