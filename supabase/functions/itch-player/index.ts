const portal = 'https://jo13337.github.io';
const repo = 'https://api.github.com/repos/jo13337/igri-onlain';

Deno.serve(async request => {
  const origin = request.headers.get('origin');
  if (origin !== portal && origin !== 'http://localhost:8765' && origin !== 'http://127.0.0.1:8765') {
    return new Response(null,{status:403});
  }
  const headers = {
    'Access-Control-Allow-Origin':origin,
    'Access-Control-Allow-Methods':'POST, OPTIONS',
    'Access-Control-Allow-Headers':'Content-Type, X-Admin-Token',
    'Cache-Control':'no-store',
    'Vary':'Origin'
  };
  const reply = (status:number, upload?:string) => Response.json({upload},{status,headers});
  if (request.method==='OPTIONS') return new Response(null,{headers});
  if (request.method!=='POST' || Number(request.headers.get('content-length') || Infinity)>1024) return reply(400);
  const token = request.headers.get('X-Admin-Token');
  if (!token?.startsWith('github_pat_')) return reply(403);
  const data = await request.json().catch(()=>null);
  if (typeof data?.page!=='string' || !/^https:\/\/[a-z0-9][a-z0-9-]{0,62}\.itch\.io\/[a-z0-9_-]+\/?$/i.test(data.page)) return reply(400);
  try {
    const access = await fetch(repo,{
      redirect:'error',signal:AbortSignal.timeout(5000),
      headers:{Authorization:'Bearer '+token,'User-Agent':'igri-admin'}
    });
    if (!access.ok || !(await access.json()).permissions?.admin) return reply(403);

    const page = await fetch(data.page,{redirect:'error',signal:AbortSignal.timeout(7000)});
    if (!page.ok) return reply(422);
    const html = await page.text();
    const frame = html.match(/data-iframe="[^"]*https:\/\/html(?:-classic)?\.itch\.zone\/html\/(\d+)\/index\.html/i);
    if (!frame) return reply(422);
    const embed = await fetch('https://itch.io/embed-upload/'+frame[1],{
      redirect:'error',signal:AbortSignal.timeout(5000)
    });
    if (!embed.ok || !(await embed.text()).includes('/html/'+frame[1]+'/')) return reply(422);
    return reply(200,frame[1]);
  } catch {
    return reply(503);
  }
});
