const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = __dirname;
const port = Number(process.env.PORT || 4173);
const types = {'.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webp': 'image/webp', '.mp3':'audio/mpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json; charset=utf-8'};
types['.mp4']='video/mp4';
const server = http.createServer((request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) { response.writeHead(405); response.end(); return; }
  let pathname;
  try { pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); }
  catch { response.writeHead(400); response.end('Bad request'); return; }
  const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
  if (!file.startsWith(root + path.sep) || !types[path.extname(file)] || pathname.split('/').some((part) => part.startsWith('.'))) {
    response.writeHead(404); response.end('Not found'); return;
  }
  fs.stat(file, (error, stat) => {
    if (error || !stat.isFile()) { response.writeHead(404); response.end('Not found'); return; }
    const headers={'Content-Type':types[path.extname(file)],'Content-Length':stat.size,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
    const video=file.endsWith('.mp4');
    if(video)headers['Accept-Ranges']='bytes';
    const range=video && request.method==='GET' && /^bytes=(\d+)-(\d*)$/.exec(request.headers.range||'');
    if(range){
      const start=Number(range[1]),end=Math.min(stat.size-1,Number(range[2]||stat.size-1));
      if(start>end){response.writeHead(416,{'Content-Range':'bytes */'+stat.size});response.end();return;}
      response.writeHead(206,{...headers,'Content-Length':end-start+1,'Content-Range':'bytes '+start+'-'+end+'/'+stat.size});
      fs.createReadStream(file,{start,end}).pipe(response);
      return;
    }
    response.writeHead(200,headers);
    if (request.method === 'HEAD') response.end(); else fs.createReadStream(file).pipe(response);
  });
});
server.listen(port, '127.0.0.1', () => console.log(`花间小公主已就绪：http://127.0.0.1:${port}`));
server.on('error', (error) => { console.error(error.code === 'EADDRINUSE' ? `端口 ${port} 已被占用，请设置 PORT 后重试。` : error.message); process.exitCode = 1; });
