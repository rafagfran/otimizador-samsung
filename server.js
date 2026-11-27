const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { BLOAT, AJUSTES, ACOES, bloqueado } = require('./lib/catalogo');

const PORT = 4823;
const ROOT = __dirname;
const DATA = path.join(ROOT, 'dados');
const TOOLS = path.join(ROOT, 'ferramentas');
const ADB = path.join(TOOLS, 'platform-tools', 'adb.exe');
const HIST = path.join(DATA, 'historico.json');
const LOGF = path.join(DATA, 'log.txt');
fs.mkdirSync(DATA, { recursive: true });
fs.mkdirSync(TOOLS, { recursive: true });

const PKG_RE = /^[a-zA-Z0-9_.]+$/;

// ---------- eventos ao vivo (SSE) ----------
const clientes = new Set();
function emitir(ev) {
  const s = `data: ${JSON.stringify(ev)}\n\n`;
  for (const c of clientes) c.write(s);
}
function log(nivel, msg) {
  const linha = `[${new Date().toLocaleString('pt-BR')}] ${nivel.toUpperCase()} ${msg}`;
  fs.appendFileSync(LOGF, linha + '\n');
  emitir({ tipo: 'log', nivel, msg, hora: new Date().toLocaleTimeString('pt-BR') });
}

// ---------- histórico ----------
const lerHist = () => { try { return JSON.parse(fs.readFileSync(HIST, 'utf8')); } catch { return []; } };
const salvarHist = (h) => fs.writeFileSync(HIST, JSON.stringify(h, null, 2));
function registrar(entrada) {
  const h = lerHist();
  h.push({ id: Date.now() + '-' + Math.random().toString(36).slice(2, 7), hora: new Date().toISOString(), desfeito: false, ...entrada });
  salvarHist(h);
}

// ---------- adb ----------
function run(cmd, args, { stream = false, timeout = 120000 } = {}) {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { windowsHide: true });
    let out = '', err = '';
    const t = setTimeout(() => p.kill(), timeout);
    p.stdout.on('data', (d) => { out += d; if (stream) String(d).split(/\r?\n/).filter(Boolean).forEach((l) => log('saida', l)); });
    p.stderr.on('data', (d) => { err += d; });
    p.on('close', (code) => { clearTimeout(t); resolve({ code, out: out.trim(), err: err.trim() }); });
    p.on('error', (e) => { clearTimeout(t); resolve({ code: -1, out: '', err: e.message }); });
  });
}
const adb = (args, o) => run(ADB, args, o);
const sh = async (c, o) => (await adb(['shell', c], o)).out;

async function instalarAdb() {
  if (fs.existsSync(ADB)) return true;
  log('info', 'Baixando Android Platform Tools (ADB) do Google...');
  const zip = path.join(TOOLS, 'pt.zip');
  const r = await fetch('https://dl.google.com/android/repository/platform-tools-latest-windows.zip');
  if (!r.ok) { log('erro', 'Falha no download: HTTP ' + r.status); return false; }
  fs.writeFileSync(zip, Buffer.from(await r.arrayBuffer()));
  log('info', 'Extraindo...');
  const x = await run(path.join(process.env.SystemRoot || 'C:/Windows', 'System32', 'tar.exe'), ['-xf', zip, '-C', TOOLS], { timeout: 300000 });
  if (x.code !== 0) log('erro', 'tar: ' + x.err);
  fs.rmSync(zip, { force: true });
  const ok = fs.existsSync(ADB);
  log(ok ? 'ok' : 'erro', ok ? 'ADB instalado.' : 'Não foi possível extrair o ADB.');
  return ok;
}

async function estado() {
  if (!fs.existsSync(ADB)) return { adb: false, estado: 'sem-adb' };
  const r = await adb(['devices']);
  const linhas = r.out.split(/\r?\n/).slice(1).filter((l) => l.trim());
  if (!linhas.length) return { adb: true, estado: 'desconectado' };
  if (linhas.length > 1) return { adb: true, estado: 'varios' };
  const st = linhas[0].split(/\s+/)[1];
  return { adb: true, estado: st === 'device' ? 'conectado' : st }; // unauthorized / offline
}

// ---------- diagnóstico ----------
async function pacotes(flag = '') {
  const o = await sh(`pm list packages ${flag}`);
  return new Set(o.split(/\r?\n/).map((l) => l.replace('package:', '').trim()).filter(Boolean));
}
async function diagnostico() {
  const [modelo, android, oneui, mem, df, bat, up, meminfo] = await Promise.all([
    sh('getprop ro.product.model'), sh('getprop ro.build.version.release'), sh('getprop ro.build.version.oneui'),
    sh('cat /proc/meminfo'), sh('df /data'), sh('dumpsys battery'), sh('cat /proc/uptime'), sh('dumpsys meminfo', { timeout: 60000 }),
  ]);
  const kb = (k) => +((mem.match(new RegExp(k + ':\\s+(\\d+)')) || [])[1] || 0);
  const dfl = df.split(/\r?\n/).pop().trim().split(/\s+/);
  const ou = +oneui;
  const top = [];
  let dentro = false;
  for (const l of meminfo.split(/\r?\n/)) {
    if (/Total (PSS|RSS) by process/.test(l)) { dentro = true; continue; }
    if (dentro) {
      if (!l.trim()) { if (top.length) break; continue; }
      const m = l.match(/^\s*([\d,]+)K: (\S+) \(pid/);
      if (m) top.push({ proc: m[2], mb: Math.round(+m[1].replace(/,/g, '') / 1024) });
    }
  }
  const terceiros = await pacotes('-3');
  const pesados = [];
  const vistos = new Set();
  for (const t of top) {
    const pkg = t.proc.split(':')[0];
    if (!terceiros.has(pkg) || vistos.has(pkg)) continue;
    vistos.add(pkg);
    pesados.push({ pkg, mb: t.mb });
    if (pesados.length >= 15) break;
  }
  return {
    modelo, android, oneui: ou ? `${Math.floor(ou / 10000)}.${Math.floor(ou / 100) % 100}` : '?',
    ramTotalMb: Math.round(kb('MemTotal') / 1024), ramLivreMb: Math.round(kb('MemAvailable') / 1024),
    swapTotalMb: Math.round(kb('SwapTotal') / 1024), swapUsadoMb: Math.round((kb('SwapTotal') - kb('SwapFree')) / 1024),
    armTotalGb: +(dfl[1] / 1048576).toFixed(1), armLivreGb: +(dfl[3] / 1048576).toFixed(1),
    bateria: +((bat.match(/level: (\d+)/) || [])[1] || 0),
    horasLigado: Math.round(+up.split(' ')[0] / 3600),
    topProcessos: top.slice(0, 12), appsPesados: pesados, qtdApps: (await pacotes()).size, qtdTerceiros: terceiros.size,
  };
}

async function catalogo() {
  const inst = await pacotes();
  const bloat = BLOAT.map((b) => ({ ...b, instalado: inst.has(b.pkg) }));
  const ajustes = [];
  for (const a of AJUSTES) {
    const atuais = [];
    for (const [ns, k, v] of a.sets) atuais.push(await sh(`settings get ${ns} ${k}`));
    const aplicado = a.sets.every(([, , v], i) => atuais[i] === v);
    ajustes.push({ ...a, atuais, aplicado, inexistente: a.id === 'ramplus' && atuais[0] === 'null' });
  }
  return { bloat, ajustes, acoes: ACOES };
}

// ---------- backup ----------
async function backup() {
  const f = path.join(DATA, `backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  const ajustes = {};
  for (const a of AJUSTES) for (const [ns, k] of a.sets) ajustes[`${ns}/${k}`] = await sh(`settings get ${ns} ${k}`);
  const dados = { data: new Date().toISOString(), instalados: [...(await pacotes())], todos: [...(await pacotes('-u'))], ajustes };
  fs.writeFileSync(f, JSON.stringify(dados, null, 2));
  log('ok', `Backup salvo: ${path.basename(f)} (${dados.instalados.length} apps, ${Object.keys(ajustes).length} ajustes)`);
}

// ---------- execução ----------
let ocupado = false;
async function executar(itens) {
  ocupado = true;
  emitir({ tipo: 'inicio', total: itens.length });
  try {
    await backup();
    if (!fs.existsSync(path.join(DATA, 'antes.json'))) {
      fs.writeFileSync(path.join(DATA, 'antes.json'), JSON.stringify(await diagnostico(), null, 2));
      log('info', 'Fotografia "antes" do celular salva para comparação.');
    }
    let feitos = 0;
    for (const it of itens) {
      try { await aplicar(it); } catch (e) { log('erro', `${it.id}: ${e.message}`); }
      emitir({ tipo: 'progresso', feitos: ++feitos, total: itens.length });
    }
    log('ok', 'Concluído. Recomendado: reiniciar o celular.');
  } finally { ocupado = false; emitir({ tipo: 'fim' }); }
}

async function aplicar(it) {
  const [tipo, alvo] = it.id.split(':');
  if (tipo === 'bloat' || tipo === 'bg') {
    if (!PKG_RE.test(alvo) || bloqueado(alvo)) return log('erro', `BLOQUEADO por segurança: ${alvo}`);
  }
  if (tipo === 'bloat') {
    if (!BLOAT.some((b) => b.pkg === alvo)) return log('erro', `Fora da lista curada, ignorado: ${alvo}`);
    log('cmd', `pm uninstall -k --user 0 ${alvo}`);
    const o = await sh(`pm uninstall -k --user 0 ${alvo}`);
    const ok = /Success/.test(o);
    log(ok ? 'ok' : 'erro', `${ok ? 'Removido' : 'Falhou'}: ${alvo} ${ok ? '' : o}`);
    if (ok) registrar({ tipo: 'bloat', alvo, desc: `Removeu ${BLOAT.find((b) => b.pkg === alvo).nome}` });
  } else if (tipo === 'bg') {
    log('cmd', `cmd appops set ${alvo} RUN_ANY_IN_BACKGROUND ignore`);
    const antes = (await sh(`cmd appops get ${alvo} RUN_ANY_IN_BACKGROUND`)).match(/: (\w+)/)?.[1] || 'allow';
    await sh(`cmd appops set ${alvo} RUN_ANY_IN_BACKGROUND ignore`);
    log('ok', `Segundo plano restrito: ${alvo}`);
    registrar({ tipo: 'bg', alvo, anterior: antes, desc: `Restringiu segundo plano de ${alvo}` });
  } else if (tipo === 'ajuste') {
    const a = AJUSTES.find((x) => x.id === alvo);
    const anteriores = [];
    for (const [ns, k, v] of a.sets) {
      const ant = await sh(`settings get ${ns} ${k}`);
      anteriores.push(ant);
      log('cmd', `settings put ${ns} ${k} ${v}   (antes: ${ant})`);
      await sh(`settings put ${ns} ${k} ${v}`);
    }
    log('ok', `Aplicado: ${a.nome}`);
    registrar({ tipo: 'ajuste', alvo, anteriores, desc: a.nome });
  } else if (tipo === 'acao') {
    if (alvo === 'compile') {
      log('info', 'Recompilando apps... isso demora. Não desconecte o cabo.');
      // Lista lida agora (após remoções): só apps realmente instalados entram na fila.
      const lista = [...(await pacotes())].filter((p) => PKG_RE.test(p)).sort();
      log('info', `${lista.length} apps instalados serão recompilados um a um.`);
      let ok = 0; const falhas = [];
      for (let i = 0; i < lista.length; i++) {
        const p = lista[i];
        const r = await adb(['shell', `cmd package compile -m speed-profile ${p}`], { timeout: 600000 });
        const sucesso = /Success/.test(r.out);
        if (sucesso) ok++; else falhas.push(p);
        log(sucesso ? 'saida' : 'erro', `${i + 1}/${lista.length} ${p} ${sucesso ? 'ok' : 'falhou: ' + (r.out || r.err)}`);
      }
      log(falhas.length ? 'erro' : 'ok', `Recompilação concluída: ${ok} de ${lista.length} apps otimizados` + (falhas.length ? `, ${falhas.length} falha(s): ${falhas.join(', ')}` : '.'));
    } else if (alvo === 'cache') {
      const antes = await diagnostico().then((d) => d.armLivreGb).catch(() => null);
      log('cmd', 'pm trim-caches 999G');
      await sh('pm trim-caches 999G', { timeout: 600000 });
      const depois = await diagnostico().then((d) => d.armLivreGb).catch(() => null);
      log('ok', `Cache limpo. Livre: ${antes} GB → ${depois} GB`);
    } else if (alvo === 'killall') {
      log('cmd', 'am kill-all');
      await sh('am kill-all');
      log('ok', 'Processos em segundo plano encerrados.');
    }
    registrar({ tipo: 'acao', alvo, desc: ACOES.find((x) => x.id === alvo).nome, semDesfazer: true });
  }
}

async function desfazer(e) {
  if (e.tipo === 'bloat') {
    log('cmd', `cmd package install-existing ${e.alvo}`);
    const o = await sh(`cmd package install-existing ${e.alvo}`);
    const ok = /installed|Success/i.test(o);
    log(ok ? 'ok' : 'erro', `${ok ? 'Restaurado' : 'Falhou restaurar'}: ${e.alvo} ${o}`);
    return ok;
  }
  if (e.tipo === 'bg') {
    log('cmd', `cmd appops set ${e.alvo} RUN_ANY_IN_BACKGROUND ${e.anterior}`);
    await sh(`cmd appops set ${e.alvo} RUN_ANY_IN_BACKGROUND ${e.anterior}`);
    log('ok', `Segundo plano liberado: ${e.alvo}`);
    return true;
  }
  if (e.tipo === 'ajuste') {
    const a = AJUSTES.find((x) => x.id === e.alvo);
    for (let i = 0; i < a.sets.length; i++) {
      const [ns, k] = a.sets[i]; const ant = e.anteriores[i];
      const c = ant === 'null' ? `settings delete ${ns} ${k}` : `settings put ${ns} ${k} ${ant}`;
      log('cmd', c); await sh(c);
    }
    log('ok', `Revertido: ${a.nome}`);
    return true;
  }
  return false;
}

// ---------- http ----------
const json = (res, obj, code = 200) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(obj)); };
const corpo = (req) => new Promise((r) => { let b = ''; req.on('data', (d) => (b += d)); req.on('end', () => { try { r(JSON.parse(b || '{}')); } catch { r({}); } }); });

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  try {
    if (u.pathname === '/') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(fs.readFileSync(path.join(ROOT, 'public', 'index.html'))); }
    if (u.pathname === '/eventos') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
      res.write(': ok\n\n'); clientes.add(res); req.on('close', () => clientes.delete(res)); return;
    }
    if (u.pathname === '/api/estado') return json(res, { ...(await estado()), ocupado });
    if (u.pathname === '/api/instalar-adb' && req.method === 'POST') return json(res, { ok: await instalarAdb() });
    if (u.pathname === '/api/diagnostico') {
      const d = await diagnostico();
      let antes = null; try { antes = JSON.parse(fs.readFileSync(path.join(DATA, 'antes.json'), 'utf8')); } catch {}
      return json(res, { atual: d, antes });
    }
    if (u.pathname === '/api/catalogo') return json(res, await catalogo());
    if (u.pathname === '/api/historico') return json(res, lerHist().reverse());
    if (u.pathname === '/api/aplicar' && req.method === 'POST') {
      if (ocupado) return json(res, { erro: 'Já existe uma execução em andamento.' }, 409);
      const { itens = [] } = await corpo(req);
      executar(itens); return json(res, { ok: true });
    }
    if (u.pathname === '/api/desfazer' && req.method === 'POST') {
      if (ocupado) return json(res, { erro: 'Aguarde a execução atual.' }, 409);
      const { id, todos } = await corpo(req);
      const h = lerHist();
      const alvos = h.filter((e) => !e.desfeito && !e.semDesfazer && (todos || e.id === id));
      ocupado = true; emitir({ tipo: 'inicio', total: alvos.length });
      (async () => {
        let n = 0;
        for (const e of alvos.reverse()) {
          try { if (await desfazer(e)) e.desfeito = true; } catch (x) { log('erro', x.message); }
          salvarHist(h); emitir({ tipo: 'progresso', feitos: ++n, total: alvos.length });
        }
        ocupado = false; emitir({ tipo: 'fim' });
      })();
      return json(res, { ok: true });
    }
    if (u.pathname === '/api/reiniciar' && req.method === 'POST') { log('cmd', 'adb reboot'); await adb(['reboot']); log('ok', 'Celular reiniciando...'); return json(res, { ok: true }); }
    res.writeHead(404); res.end();
  } catch (e) { log('erro', e.message); json(res, { erro: e.message }, 500); }
}).listen(PORT, '127.0.0.1', () => {
  console.log(`Otimizador Samsung rodando em http://localhost:${PORT}`);
  spawn('cmd', ['/c', 'start', `http://localhost:${PORT}`], { windowsHide: true });
});
