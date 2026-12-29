#!/usr/bin/env python3
"""Prova o app num Android de mentira: abre as telas, traz uma cópia, marca, bloqueia, põe pra dormir, responde pelo aviso e confere o que ficou gravado."""
import json, os, re, subprocess, sys, time, urllib.request
import websocket
PK = 'app.fiodameada'; CASA = 'http://localhost:8000/'; PIN = '1357'; ruim = []; os.makedirs('provas', exist_ok=True)
def sh(*a, t=60): return subprocess.run(['adb'] + list(a), capture_output=True, text=True, timeout=t).stdout
def S(*a, **k): return sh('shell', *a, **k)
def foto(n): open('provas/%s.png' % n, 'wb').write(subprocess.run(['adb', 'exec-out', 'screencap', '-p'], capture_output=True, timeout=60).stdout)
def ok(n, c, d=''): print(('OK    ' if c else 'FALHA ') + n, d if not c or len(str(d)) < 200 else str(d)[:200], flush=True); (None if c else ruim.append(n)); return c
def tela():
    for _ in range(4): # com relógio andando na tela ele às vezes não consegue ler: some com a leitura velha, pra não enganar
        S('rm', '-f', '/sdcard/t.xml'); S('uiautomator', 'dump', '/sdcard/t.xml'); x = S('cat', '/sdcard/t.xml')
        if '<node' in x: return x
        time.sleep(1)
    return ''
def nos(txt=None, rid=None):
    r = []
    for m in re.finditer(r'<node [^>]*>', tela()):
        q = m.group(0); t = re.search(r' text="([^"]*)"', q); i = re.search(r'resource-id="([^"]*)"', q); b = re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', q)
        if b and (txt is None or (t and re.fullmatch(txt, t.group(1), re.I))) and (rid is None or (i and rid in i.group(1))): r.append((tuple(map(int, b.groups())), t.group(1) if t else ''))
    return r
def textos(): return [t for _, t in nos() if t]
def bate(c, e=1.8): S('input', 'tap', str((c[0] + c[2]) // 2), str((c[1] + c[3]) // 2)); time.sleep(e)
def toca(txt, e=1.8):
    a = nos(txt)
    for _ in range(4): # o celular de teste engasgou: espera por ele, não é o app
        w = [] if a else nos('Wait')
        if not w or not any("isn't responding" in x for x in textos()): break
        bate(w[0][0], 6); a = nos(txt)
    (bate(a[0][0], e) if a else print('  não achei', txt, 'em', textos()[:30])); return bool(a)
def abre_aviso(nome):
    a = nos(nome); b = nos(rid='expand_button'); b = min(b, key=lambda c: abs(c[0][1] + c[0][3] - a[0][0][1] - a[0][0][3])) if a and b else None; (bate(b[0]) if b else None); return bool(b)
def botao(bt, nome): # o botão logo abaixo desse nome
    a = nos(nome); f = [c for c, _ in nos(bt) if a and c[1] > a[0][0][1]]; (bate(min(f, key=lambda c: c[1])) if f else None); return bool(f)
def cortina(n): S('cmd', 'statusbar', 'expand-notifications'); time.sleep(2.5); foto(n)
def fecha(): S('cmd', 'statusbar', 'collapse'); time.sleep(1)
def trava(n=None): fecha(); S('input', 'keyevent', '223'); time.sleep(3); acende(n)
def acende(n=None): S('input', 'keyevent', '224'); time.sleep(3); (foto(n) if n else None)
def destrava(): S('input', 'keyevent', '224'); time.sleep(1); S('wm', 'dismiss-keyguard'); time.sleep(2.5); S('input', 'text', PIN); time.sleep(1); S('input', 'keyevent', '66'); time.sleep(2.5)
def abre(casa=False): S('am', 'start', '-W', '-n', PK + '/.Tela', *(['--es', 'casa', CASA] if casa else [])); time.sleep(4)
class Pag: # fala com a tela por dentro
    def __init__(s):
        pid = S('pidof', PK).strip(); sh('forward', 'tcp:9222', 'localabstract:webview_devtools_remote_' + pid); s.n = 0
        for _ in range(20):
            try: l = [x for x in json.load(urllib.request.urlopen('http://localhost:9222/json', timeout=5)) if x.get('type') == 'page']; s.w = websocket.create_connection(l[0]['webSocketDebuggerUrl'], timeout=30, suppress_origin=True); return
            except Exception as e: err = e; time.sleep(1)
        raise err
    def js(s, x):
        s.n += 1; s.w.send(json.dumps({'id': s.n, 'method': 'Runtime.evaluate', 'params': {'expression': x, 'returnByValue': True, 'awaitPromise': True, 'userGesture': True}}))
        while True:
            r = json.loads(s.w.recv())
            if r.get('id') == s.n: r = r['result']; return ('ERRO ' + str(r['exceptionDetails'].get('exception', {}).get('description'))) if 'exceptionDetails' in r else r['result'].get('value')
def evs(p): return p.js("JSON.parse(localStorage.getItem('fio.prototipo.v1')).eventos.filter(e=>/^(passo|periodo)\\./.test(e.t)).map(e=>[e.t,e.pid,e.em])") or []
def bora(n): # o botão limão da primeira tela, lá embaixo
    from PIL import Image
    i = Image.open('provas/%s.png' % n).convert('RGB'); y = int(i.height * .92); return sum(1 for x in range(0, i.width, 10) if max(abs(a - b) for a, b in zip(i.getpixel((x, y)), (199, 242, 73))) < 14) > i.width / 10 * .5
def mata(): S('run-as', PK, 'kill', '-9', S('pidof', PK).strip()); time.sleep(1) # o Android tirou o app da memória
def fila(): m = re.search(r'name="fila">([^<]*)<', S('run-as', PK, 'cat', 'shared_prefs/fio.xml')); return json.loads(m.group(1).replace('&quot;', '"')) if m else []
def alarmes(): return len(re.findall(r'tag=\*walarm\*:toca|\*walarm\*:toca', S('dumpsys', 'alarm')))

srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8000', '--directory', 'tela'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); sh('reverse', 'tcp:8000', 'tcp:8000')
def calma(rotulo, seg): # a tela inicial do celular de teste trava quando ele acaba de ligar: espera assentar
    fim = time.time() + seg; quieto = 0
    while time.time() < fim and quieto < 4:
        if any("isn't responding" in x for x in textos()): w = nos('Wait'); print('engasgo do celular de teste', rotulo); (bate(w[0][0], 8) if w else time.sleep(5)); quieto = 0
        else: quieto += 1; time.sleep(5)
S('settings', 'put', 'global', 'hide_error_dialogs', '1'); S('input', 'keyevent', '82'); S('input', 'keyevent', '3'); time.sleep(25); calma('antes de instalar', 240)
print('android', S('getprop', 'ro.build.version.release').strip(), 'webview', re.findall(r'versionName=(\S+)', S('dumpsys', 'package', 'com.google.android.webview'))[:1]); print(sh('install', '-r', 'fio-prova.apk').strip()[-7:])
S('settings', 'put', 'system', 'time_12_24', '24'); S('svc', 'power', 'stayon', 'true'); S('cmd', 'uimode', 'night', 'yes'); S('input', 'keyevent', '82')
of = (10 - int(time.strftime('%H', time.gmtime())) + 12) % 24 - 12; S('settings', 'put', 'global', 'hide_error_dialogs', '1'); S('settings', 'put', 'global', 'auto_time_zone', '0'); S('cmd', 'alarm', 'set-timezone', 'Etc/GMT%+d' % -of); time.sleep(1); S('input', 'keyevent', '3'); calma('com o fio instalado', 120); foto('00_casa'); print('hora de mentira', S('date').strip()); abre(True); time.sleep(5); foto('01_primeira') # de manhã, seja que hora for

# 1. trazer a cópia pelo escolhedor de arquivo do celular
agora = int(time.time() * 1000); M = 60000; H = lambda ms: time.strftime('%H:%M', time.localtime(ms / 1000)); 
hh = lambda ms: S('date', '-d', '@%d' % (ms // 1000), '+%H:%M').strip(); td = [0, 1, 2, 3, 4, 5, 6]
p = Pag(); print('tela', p.js('[innerWidth,innerHeight,devicePixelRatio,!!window.FioApp,navigator.userAgent.slice(-60)]')); t0 = p.js('Date.now()')
base = json.loads(p.js("localStorage.getItem('fio.prototipo.v1')") or '{}')
if not base: p.js("document.querySelector('#ob-nome').value='Zeca';obNome('Zeca')"); p.js("document.querySelector('[data-a=obNext]').click()"); time.sleep(1); base = json.loads(p.js("localStorage.getItem('fio.prototipo.v1')") or '{}')
cfg = p.js('JSON.parse(JSON.stringify(Motor.config()))'); cfg.update(nome='Zeca', lembretes=[], missoes=[], compromissos=[], kits={'k': {'nome': 'Mochila', 'itens': ['chave', 'crachá', 'marmita']}}, ancoras=[], passos=[
    {'id': 'antes', 'titulo': '🥣 Mingau', 'area': 'casa', 'hora': hh(t0 - 40 * M), 'dias': td, 'dur': 60, 'porque': '', 'passo': ''},
    {'id': 'cafe', 'titulo': '☕ Café', 'area': 'casa', 'hora': hh(t0 + 5 * M), 'dias': td, 'dur': 20, 'porque': 'Comer cedo segura a energia.', 'passo': ''},
    {'id': 'merc', 'titulo': '🛒 Mercado', 'area': 'pessoal', 'hora': hh(t0 + 60 * M), 'dias': td, 'dur': 40, 'porque': 'Casa abastecida.', 'passo': 'só abre a lista'}])
open('fio-dados.json', 'w').write(json.dumps({'app': 'fio', 'guardadoEm': t0, 'dados': {'cfg': cfg, 'eventos': [], 'marcas': {}}})); sh('push', 'fio-dados.json', '/sdcard/Download/fio-dados.json'); S('am', 'broadcast', '-a', 'android.intent.action.MEDIA_SCANNER_SCAN_FILE', '-d', 'file:///sdcard/Download/fio-dados.json')
if p.js("!!document.querySelector('[data-a=obVolta]')"): p.js("document.querySelector('[data-a=obVolta]').click()"); time.sleep(1)
r = p.js("(()=>{const b=document.querySelector('.ob-traz .trazer-arq').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2,devicePixelRatio]})()"); wv = [c for c, _ in nos(rid='') if c[2] - c[0] > 900][:1]
topo = int(re.search(r'top=(\d+)', S('dumpsys', 'window', 'displays') or '') .group(1)) if False else None
v = re.findall(r'class="android.webkit.WebView"[^>]*bounds="\[(\d+),(\d+)\]', tela()); oy = int(v[0][1]) if v else 0; ox = int(v[0][0]) if v else 0
if r and not isinstance(r, str): S('input', 'tap', str(int(ox + r[0] * r[2])), str(int(oy + r[1] * r[2]))); time.sleep(4); foto('02_escolhe')

for _ in range(8):
    if nos('fio-dados.json'): break
    time.sleep(2)
print('escolhedor:', textos()[:12]); achou = toca('fio-dados.json', 4); (None if achou else S('input', 'keyevent', '4')); foto('03_trouxe'); tx = p.js("document.body.innerText") or ''
ok('traz a cópia pelo escolhedor do celular', p.js("JSON.parse(localStorage.getItem('fio.prototipo.v1')||'{}').pronto") is True and p.js("JSON.parse(localStorage.getItem('fio.prototipo.v1')).cfg.nome") == 'Zeca', tx[:160])
if ruim: # sem o escolhedor, segue por dentro pra provar o resto
    p.js("(()=>{const o=" + json.dumps(open('fio-dados.json').read()) + ";const s=JSON.parse(localStorage.getItem('fio.prototipo.v1')||'{}');const d=JSON.parse(o).dados;localStorage.setItem('fio.prototipo.v1',JSON.stringify(Object.assign({v:2,pronto:true,relogio:{sim:0,real:0,vel:1,verdade:true},modoTeste:false,discreto:false,aba:'hoje',kit:'k',dev:false},s,{cfg:d.cfg,eventos:[],pronto:true})));location.reload()})()"); time.sleep(5)

# 2. liberar os avisos pela folha
time.sleep(1); foto('04_libera'); ok('pede pra liberar', 'Deixa eu te chamar?' in (p.js("document.querySelector('#camada').innerText") or ''))
p.js("document.querySelector('.cel-bt[data-v=notificar]').click()"); time.sleep(2.5); foto('05_notificar'); ok('o Android pergunta', toca('Allow|Permitir', 2.5)); ok('liberou notificar', json.loads(p.js('FioApp.estado()'))['notificar'], p.js('FioApp.estado()'))
p.js("(document.querySelector('.cel-bt[data-v=bateria]')||{click(){}}).click()"); time.sleep(2.5); toca('Allow|Permitir', 2.5); ok('tudo liberado', all(json.loads(p.js('FioApp.estado()')).get(k) for k in ('notificar', 'hora', 'bateria')), p.js('FioApp.estado()')); time.sleep(1.5); foto('06_liberado')
p.js("(document.querySelector('[data-a=celPronto].nv-btn')||{click(){}}).click()"); time.sleep(2); foto('07_hoje'); ok('o celular tem o que tocar', alarmes() >= 2, alarmes())

def bilhete_trancado(): S('logcat', '-c'); trava(); (None if nos('Anota aí') else abre_aviso('Hora.*|Mingau.*|Mercado.*')); foto('56b_trava'); achou = toca('Anota aí', 3); foto('56c_trava_senha'); T = textos(); S('input', 'text', PIN); time.sleep(1); S('input', 'keyevent', '66'); time.sleep(4); foto('56d_trava_bilhete'); ok('bloqueado: pede a senha e cai direto no bilhete', achou and bool(nos(rid='id/escreve')), (T[-14:], textos()[:14], [l[-200:] for l in S('logcat', '-d').split('\n') if 'Bilhete' in l][:12])); S('input', 'keyevent', '4'); time.sleep(1); (S('input', 'keyevent', '4') if nos(rid='id/escreve') else None); time.sleep(1); S('input', 'keyevent', '3'); time.sleep(1)
if os.path.exists('app/atalho'): # prova curta, enquanto mexo: só o pedaço novo. Sem o arquivo, prova tudo
    fonte = open(__file__).read(); peda = lambda a, z: exec(compile(fonte[fonte.index('\n' + a) + 1:fonte.index('\n' + z)], 'atalho', 'exec'), globals())
    peda('def cena(', 'vivos ='); peda('BANHO =', 'for nome, fs, ti, tx in'); peda('def noTopo', 'for nome, fs, r, ti in'); peda('def espera', 'ESC ='); peda('def topoCru', 'CINCO ='); peda('# 7f.', 'ag = p.js'); peda('def casa', 'T = casa('); peda('SEG =', 'def limao'); peda('# tô nela', 'v = lambda'); v = lambda: S('dumpsys', 'notification', '--noredact').split('Archive')[0]; abre(); time.sleep(5); p = Pag(); peda('h = p.js', "S('input', 'keyevent', '3'); time.sleep(1); mata(); S('content', 'delete', '--uri', 'content://com.android.calendar/events', '--where', \"\\\"title in ('🏗️ Da tarde','Segunda','Rap"); print('RUIM' if ruim else 'TUDO CERTO', ruim); sys.exit(1) # nunca publica
# 3. o topo
cortina('08_topo'); T = textos(); ok('o fio no topo diz o agora e o que vem', 'Mingau' in T and any(x.startswith('o novelo tá aqui. depois, café às') for x in T), T[:12]); fecha()
# 4. voltar do Android: fecha folha antes de sair, e na última tela vai pra casa
p.js("document.querySelector('nav [data-v=agenda]').click()"); time.sleep(1.2); S('input', 'tap', '540', '900'); time.sleep(.8); S('input', 'keyevent', '4'); time.sleep(1.2); ok('voltar volta de tela', p.js("JSON.parse(localStorage.getItem('fio.prototipo.v1')).aba") == 'hoje', p.js("[JSON.parse(localStorage.getItem('fio.prototipo.v1')).aba,history.length,JSON.stringify(history.state)]"))
f = p.js("(()=>{const b=document.querySelector('nav .fab').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2,devicePixelRatio]})()"); S('input', 'tap', str(int(ox + f[0] * f[2])), str(int(oy + f[1] * f[2]))); time.sleep(2.5); foto('09_teclado'); al = p.js("[innerHeight,!!document.querySelector('#capTexto'),document.documentElement.classList.contains('teclado')]"); ok('o + abre com o teclado', bool(al and al[1]), al)

for _ in range(2):
    if p.js("!!document.querySelector('#capTexto')"): S('input', 'keyevent', '4'); time.sleep(1.4) # com o teclado aberto, o primeiro voltar é dele
ok('voltar fecha a folha', not p.js("!!document.querySelector('#capTexto')")); ok('e o app continua aberto', PK in S('dumpsys', 'activity', 'activities').split('ResumedActivity')[1][:200] if 'ResumedActivity' in S('dumpsys', 'activity', 'activities') else False)
# 5. baixar a cópia
p.js("FioApp.guarda('fio-dados-prova.json','{\"a\":1}')"); time.sleep(1); ok('Baixar cai em Downloads', 'fio-dados-prova.json' in S('ls', '/sdcard/Download')); ok('cópia do dia guardada no app', '.json' in S('run-as', PK, 'ls', 'files/copias'), S('run-as', PK, 'ls', 'files/copias'))

# 6. bloqueado e dormindo: o café toca na hora
print('senha', S('locksettings', 'set-pin', PIN).strip()); S('settings', 'put', 'secure', 'lock_screen_lock_after_timeout', '0'); S('input', 'keyevent', '3'); time.sleep(3); mata(); ok('app fora da memória', S('pidof', PK).strip() == ''); S('input', 'keyevent', '223'); time.sleep(2); S('dumpsys', 'battery', 'unplug'); print(S('dumpsys', 'deviceidle', 'force-idle').strip())
alvo = int(t0 // M * M + 5 * M); d = ''
while time.time() * 1000 < alvo + 90000:
    d = S('dumpsys', 'notification', '--noredact')
    if 'Comer cedo' in d: break
    time.sleep(1)
dif = p_dif = (int(S('date', '+%s').strip()) * 1000 - alvo) / 1000; ok('tocou bloqueado e dormindo, na hora', 'Comer cedo' in d and dif < 15, '%.0f s depois' % dif)
S('dumpsys', 'deviceidle', 'unforce'); S('dumpsys', 'battery', 'reset'); acende('10_trava_tocou'); T = textos(); ok('o aviso e o topo aparecem na tela bloqueada', 'Café' in T and any('depois, mercado às' in x for x in T), T[:14])
if not nos(r'Comer cedo.*') or not nos(r'\+10 min'): abre_aviso('Comer cedo.*')
foto('11_trava_aberto'); T = textos(); ok('Fiz e +10 min no aviso, bloqueado', '+10 min' in T and 'Fiz' in T, T[:16]); f = botao(r'Fiz', r'Comer cedo.*'); time.sleep(1); foto('12_trava_fiz'); T = textos(); ok('Fiz sem desbloquear: o aviso sai e o topo anda', f and not any('Comer cedo' in x for x in T) and 'Mingau' in T and any('depois, mercado' in x for x in T), T[:12])
q = fila(); ok('a resposta ficou guardada pra tela', bool(q) and q[-1]['a'] == 'fiz' and q[-1]['p'] == 'cafe', q)
# 7. abrir o app: a resposta vira Fiz de verdade
destrava(); abre(); time.sleep(3); p = Pag(); foto('13_abriu_depois'); E = evs(p); ok('ao abrir, o Fiz entra com a hora do toque', any(e[0] == 'passo.feito' and e[1] == 'cafe' and abs(e[2] - q[-1]['em']) < 1000 for e in E) if q else False, E); ok('e a fila esvazia', fila() == [], fila())
# 7b. as frases do fio, e o aviso que vai embora sozinho não deixa nada pra trás
def cena(fotos, avisos=(), rede=None):
    p.js("(()=>{const t=Date.now(),d=Motor.chaveDia(t),F=(o)=>Object.assign({d,e:'💼',c:'#7f9fe0',h:'9h',t:'foto',s:'vem',bt:{a:'fiz',t:'Fiz'}},o,{em:t+o.em*6e4,ate:t+o.ate*6e4},o.sai===undefined?{}:{q:t+o.q*6e4,sai:t+o.sai*6e4},o.cr===undefined?{}:{cr:t+o.cr*6e4});FioApp.plano(JSON.stringify({v:1,topo:true,fala:FioAvisos.plano(Motor,[],Motor.config(),t,{emoji:()=>'',cor:()=>'#fff',nome:(s)=>s,hora:(m)=>'',temHora:()=>true,pers:()=>[]}).fala,fila:+localStorage.getItem('fio.celFila')||0,rede:((r)=>r&&Object.assign(r,{ate:t+r.ate*6e4,ch:'respira',l:r.l.map(x=>Object.assign(x,{em:t+x.em*6e4}))}))(" + json.dumps(rede) + "),fotos:" + json.dumps(fotos) + ".map(F),avisos:" + json.dumps(list(avisos)) + ".map(a=>Object.assign({d,e:'📚',c:'#7f9fe0',bts:[{a:'fiz',t:'Fiz'}]},a,{em:t+a.em}))}))})()"); time.sleep(1.5)
vivos = lambda: re.findall(r'NotificationRecord\(\S+ pkg=' + re.escape(PK) + r' [^\n]*?id=(\d+) tag=(\S+)', S('dumpsys', 'notification', '--noredact').split('Archive')[0])
BANHO = {'p': 'ban', 'n': 'Banho', 'e': '🚿', 'h': '9h50', 'em': 170, 'ate': 185}
for nome, fs, ti, tx in (('25_falta', [{'p': 'tr-kit', 'dono': 'tr', 'n': 'Trabalho Presencial', 't': 'sair', 'em': 100, 'ate': 120}, BANHO], 'Trabalho Presencial: sai às 9h', 'fio esticado até lá. depois, banho às 9h50'), ('26_bora', [{'p': 'tr-kit', 'dono': 'tr', 'n': 'Trabalho Presencial', 't': 'sair', 'em': -1, 'ate': 20, 'bt': {'a': 'fiz', 't': 'Saí'}}, BANHO], 'Bora: Trabalho Presencial', 'sai às 9h, o fio vai contigo. depois, banho às 9h50'),
                         ('27_roxo', [{'p': 'tr', 'n': 'Trabalho Presencial', 't': 'per', 's': 'rolando', 'em': -30, 'ate': 60, 'bt': {'a': 'fechei', 't': 'Fechei'}}, BANHO], 'Trabalho Presencial', 'fio roxo até .*. depois, banho às 9h50'), ('28_ultima', [dict(BANHO, em=-1, ate=20)], 'Banho', 'última foto de hoje. depois é só enrolar o fio')):
    cena(fs); cortina(nome); T = textos(); ok('fala como fio: ' + tx, any(re.fullmatch(ti, x) for x in T) and any(re.fullmatch(tx, x) for x in T), T[:12]); fecha()
cena([dict(BANHO, em=-1, ate=20)], [{'id': 'prova1', 'em': 12000, 't': 'foto', 'p': 'ban', 'n': 'Banho', 'ti': 'Banho', 'tx': 'chegou a vez dela no fio', 'some': 20000}]); S('input', 'keyevent', '3'); d = ''
for _ in range(30):
    d = S('dumpsys', 'notification', '--noredact').split('Archive')[0]
    if 'chegou a vez dela' in d: break
    time.sleep(1)
v1 = vivos(); time.sleep(32); v2 = vivos(); cortina('29_sumiu'); T = textos(); fecha(); ok('o aviso que passou da hora some inteiro, sem deixar um "fio" vazio', 'chegou a vez dela' in d and {'1', '3'} <= {i for i, _ in v1} and {i for i, _ in v2} == {'2'}, (v1, v2, T[:12])); abre(); time.sleep(2); p = Pag()
# 7c. só respira: a rede mora no topo
def noTopo(): # o que o aviso do topo diz agora
    for r in S('dumpsys', 'notification', '--noredact').split('Archive')[0].split('NotificationRecord(')[1:]:
        if 'pkg=' + PK in r[:200] and ' id=2 ' in r[:200]: return re.findall(r'android\.(?:title|text)=\S+ \((.*)\)', r)
    return []
JANTA = {'p': 'jan', 'n': 'Janta', 'e': '🍝', 'h': '21h', 'em': 60, 'ate': 90}; TR = {'p': 'tr', 'n': 'Trabalho Presencial', 't': 'per', 's': 'rolando', 'em': -30, 'ate': 160, 'bt': {'a': 'fechei', 't': 'Fechei'}}
for nome, fs, r, ti in (('30_rede_dia', [JANTA], {'l': [{'em': -9, 'ti': 'pega um ventinho.', 'b': .35, 'v': .6, 'a': -1}, {'em': 40, 'ti': 'outra', 'b': 0}]}, 'pega um ventinho.'), ('31_rede_noite', [JANTA], {'l': [{'em': -60, 'ti': 'velha'}, {'em': -9, 'ti': 'baixa a luz. baixa o ritmo.', 'b': -.55, 'v': .2, 'n': 1}]}, 'baixa a luz. baixa o ritmo.'),
                         ('32_rede_estica', [JANTA], {'l': [{'em': -1, 'ti': 'o fio já tá esticando.', 'b': .1, 'v': .6, 'n': 1, 'e': .75}]}, 'o fio já tá esticando.'), ('33_rede_roxa', [TR, JANTA], {'roxo': True, 'l': [{'em': -9, 'ti': 'pausa também é trabalho.', 'b': .6, 'v': .5}]}, 'pausa também é trabalho.')):
    cena(fs, (), dict(r, ate=60, tx='te chamo às 21h, janta')); cortina(nome); T = textos(); ok('a rede no topo: ' + ti, ti in T and 'te chamo às 21h, janta' in T and not any('novelo tá aqui' in x or 'próxima foto' in x for x in T) and 'Fechei' not in T, T[:12]); fecha()
S('cmd', 'uimode', 'night', 'no'); time.sleep(3); abre(); p = Pag()
for nome, r in (('39_clara_dia', {'em': -9, 'ti': 'pega um ventinho.', 'b': .35, 'v': .6, 'a': 1}), ('40_clara_noite', {'em': -9, 'ti': 'olha a lua.', 'b': -.55, 'v': .7, 'n': 1})): cena([JANTA], (), {'ate': 60, 'tx': 'te chamo às 21h, janta', 'l': [r]}); cortina(nome); fecha()
S('cmd', 'uimode', 'night', 'yes'); time.sleep(3); abre(); p = Pag()
cena([dict(BANHO, em=-1, ate=20), JANTA], (), {'ate': 60, 'tx': 'te chamo às 21h, janta', 'l': [{'em': -9, 'ti': 'olha a lua.'}]}); cortina('34_foto_ganha'); T = textos(); fecha(); ok('chegou a hora de uma foto: ela ganha da rede', 'Banho' in T and 'olha a lua.' not in T, T[:12])
cena([JANTA], (), {'ate': 1.6, 'tx': 'te chamo já', 'l': [{'em': -9, 'ti': 'primeira.', 'b': .3}, {'em': .7, 'ti': 'segunda.', 'b': -.3, 'n': 1}]}); S('input', 'keyevent', '3'); time.sleep(2); a1 = noTopo(); troca = ''; a2 = a1
for _ in range(150):
    a2 = noTopo()
    if 'segunda.' in a2: troca = 'sim'
    if any('próxima foto no fio' in x or 'última foto' in x for x in a2): break
    time.sleep(2)
ok('com o app fechado, a rede muda sozinha e no fim volta o fio de sempre', 'primeira.' in a1 and any('próxima foto no fio' in x or 'última foto' in x for x in a2), (troca, a1, a2)); abre(); time.sleep(2); p = Pag()
p.js("emitir('passo.feito',{pid:'antes'})"); time.sleep(1); p.js("location.reload()"); time.sleep(6); p = Pag(); tem = p.js("(()=>{const b=document.querySelector('[data-a=vaoRespira]');if(b)b.click();return !!b})()"); time.sleep(3); foto('35_app_rede'); fr = p.js("(document.querySelector('.car-vao .vg-tempo>span')||{}).innerText") or ''; cortina('36_rede_de_verdade'); T = textos(); ok('só respira no app: a rede aparece no topo (%s)' % fr, tem and fr and fr in T, T[:12])
trava('37_rede_trava'); T = textos(); ok('e na tela bloqueada', bool(fr) and fr in T, T[:12]); destrava(); abre(); p = Pag(); p.js("(document.querySelector('[data-a=vaoVolta]')||{click(){}}).click()"); time.sleep(2.5); cortina('38_saiu_da_rede'); T = textos(); fecha(); ok('saiu da rede: o topo volta ao fio', not any(x.startswith('te chamo às') for x in T) and any('próxima foto no fio' in x or 'última foto' in x or 'novelo tá aqui' in x for x in T), T[:12])
# 7d. a madrugada já vai pronta na véspera, e o feriado pergunta (118)
cena([JANTA], (), {'ate': 60, 'tx': 'o dia começa às 5h', 'l': [{'em': .8, 'ti': 'o novelo tá dormindo.', 'b': .3, 'v': .4, 'n': 1}]}); S('input', 'keyevent', '3'); time.sleep(2); a1 = noTopo(); a2 = a1
for _ in range(150):
    a2 = noTopo()
    if 'o novelo tá dormindo.' in a2: break
    time.sleep(2)
ok('com o app fechado, chega a madrugada e o topo deita sozinho', any('no fio' in x or 'última foto' in x for x in a1) and 'o novelo tá dormindo.' in a2 and 'o dia começa às 5h' in a2, (a1, a2)); cortina('41_madrugada'); fecha(); abre(); time.sleep(2); p = Pag()
VEM = {'p': 'tr', 'n': 'Trabalho Presencial (é feriado)', 't': 'per', 'h': '8h', 'em': .2, 'ate': 160, 'bt': {'a': 'comecei', 't': 'Comecei'}}
cena([VEM, JANTA], [{'id': 'feriado|tr', 'em': 12000, 't': 'comeca', 'p': 'tr', 'n': 'Trabalho Presencial', 'ti': 'Trabalho Presencial', 'tx': 'hoje é feriado. deixo de folga?', 'bts': [{'a': 'fechei', 't': 'Folga'}, {'a': 'comecei', 't': 'Comecei'}]}]); S('input', 'keyevent', '3')
for _ in range(30):
    if 'hoje é feriado. deixo de folga?' in S('dumpsys', 'notification', '--noredact').split('Archive')[0]: break
    time.sleep(2)
cortina('42_feriado'); T = textos(); ok('no feriado o aviso pergunta, em vez de mandar pro trabalho', 'hoje é feriado. deixo de folga?' in T, T[:14])
if 'Folga' not in T: abre_aviso('Trabalho Presencial'); time.sleep(1.5); T = textos()
foto('43_feriado_aberto'); ok('com os botões Folga e Comecei', 'Folga' in T and 'Comecei' in T, T[:20]); toca('Folga'); time.sleep(2); T = textos(); foto('44_folga'); ok('tocou em Folga: o aviso sai, e o trabalho sai do topo', not any('Trabalho Presencial' in x or 'feriado' in x for x in T), T[:14]); fecha(); abre(); time.sleep(2); p = Pag()
# 7e. 20 min antes o topo esquenta, anota aí, e só começar (125)
def espera(f, seg=300):
    fim = time.time() + seg; x = noTopo()
    while time.time() < fim and not f(x): time.sleep(2); x = noTopo()
    return x
def terra(n): # tem terracota de verdade na foto da cortina?
    from PIL import Image
    i = Image.open('provas/%s.png' % n).convert('RGB'); return sum(1 for y in range(0, i.height // 2, 2) for x in range(0, i.width, 2) if max(abs(a - b) for a, b in zip(i.getpixel((x, y)), (224, 104, 63))) < 22)
ESC = {'p': 'esc-kit', 'dono': 'esc', 'n': 'Escola', 'e': '🎒', 'c': '#e8c15a', 't': 'sair', 'h': '7h40', 'em': 7, 'ate': 30, 'q': -7.6, 'sai': 12.4, 'bt': {'a': 'fiz', 't': 'Saí'}, 'bq': {'a': 'fiz', 't': 'Saí'}}
cena([TR, ESC, JANTA]); cortina('45_esquenta'); T = textos(); n1 = terra('45_esquenta'); ok('sair esquenta o topo, mesmo no trabalho', 'Escola' in T and any(re.fullmatch('1[23] min pra sair. depois, janta às 21h', x) for x in T) and n1 > 40, (n1, T[:12])); ok('antes da hora, sem o Saí', 'Saí' not in T); fecha()
S('input', 'keyevent', '3'); a1 = noTopo(); a2 = espera(lambda x: any(re.match('(10|9) min pra sair', y) for y in x), 260); ok('os minutos andam com o app fechado', any(re.match('(10|9) min pra sair', y) for y in a2), (a1, a2)); abre(); time.sleep(1); p = Pag()
cena([dict(ESC, em=16, q=.8, sai=20.8), JANTA]); S('input', 'keyevent', '3'); a1 = noTopo(); a2 = espera(lambda x: any('min pra sair' in y for y in x), 200); ok('esquenta sozinho, com o app fechado', not any('min pra sair' in y for y in a1) and any('min pra sair' in y for y in a2), (a1, a2)); abre(); time.sleep(1); p = Pag()
cena([dict(ESC, em=-1, q=-19, sai=1.2), JANTA], (), {'ate': 60, 'tx': 'te chamo', 'l': [{'em': -9, 'ti': 'olha a lua.'}]}); cortina('46_quase'); T = textos(); fecha(); ok('na reta final ganha até da rede, e já dá pra dizer Saí', 'Escola' in T and 'Saí' in T and 'olha a lua.' not in T, T[:12])
cena([dict(BANHO, n='Reunião', e='💻', h='15h', em=12.4, ate=60, q=-7.6, sai=12.4, firme=True)]); cortina('47_nao_espera'); T = textos(); fecha(); ok('o que não pode esperar também', 'Reunião' in T and any('min pra começar' in x for x in T) and terra('47_nao_espera') > 12, T[:12])
def topoCru(): return next((r for r in S('dumpsys', 'notification', '--noredact').split('Archive')[0].split('NotificationRecord(')[1:] if 'pkg=' + PK in r[:200] and ' id=2 ' in r[:200]), '')
def anda(): r = topoCru(); w = re.search(r'\bwhen=(\d+)', r); return 'android.showChronometer=Boolean (true)' in r, int(w.group(1)) if w else 0, re.findall(r'\[\d+\] "([^"]*)"', r)
CINCO = {'min': .5, 't': 'fim', 'tx': 'foram 5 minutinhos. segue?', 'bts': [{'a': 'sigo', 't': 'Sigo'}, {'a': 'paro', 't': 'Paro por aqui'}]}
def tocou(x, seg=60):
    for _ in range(seg):
        if x in S('dumpsys', 'notification', '--noredact').split('Archive')[0]: return True
        time.sleep(1)
    return False
cena([dict(BANHO, p='cor', n='Correr', e='🏃', c='#7ac79b', em=-1, ate=50), JANTA], [{'id': 'so1', 'em': 8000, 't': 'foto', 'p': 'cor', 'n': 'Correr', 'e': '🏃', 'c': '#7ac79b', 'ti': 'Correr', 'tx': 'só põe o tênis', 'bts': [{'a': 'soComeco', 't': 'Só começar'}, {'a': 'hojeNao', 't': 'Hoje não'}], 'seg': {'soComeco': CINCO}}]); S('input', 'keyevent', '3')
ok('o terceiro aviso diminui a coisa', tocou('põe o tênis')); cortina('48_so_comecar'); (None if nos('Só começar') else abre_aviso('Correr')); foto('49_so_comecar_aberto'); T = textos(); ok('com Só começar e Hoje não', 'Só começar' in T and 'Hoje não' in T, T[:16]); mata(); toca('Só começar'); fecha() # com o app fechado de verdade: aberto, quem manda é a tela, e a tela não conhece essa tarefa inventada

ok('e depois pergunta se segue, com o app fechado', tocou('foram 5 minutinhos. segue?', 90)); cortina('50_segue'); fecha(); T = noTopo(); r = anda(); ok('a pergunta fica no cartão do topo, com Sigo e Paro por aqui', 'foram 5 minutinhos. segue?' in T and r[2][:2] == ['Sigo', 'Paro por aqui'], (T, r)); f = [x for x in S('run-as', PK, 'cat', 'shared_prefs/fio.xml').split('&quot;') if re.fullmatch(r'\d{4}-\d+-\d+', x)][:1]; print('paro', S("run-as %s am broadcast --user 0 -a responde -n %s/.Toca -d 'fio:topo/cor|%s/paro' --es av '{\"p\":\"cor\",\"d\":\"%s\"}'" % (PK, PK, f[0] if f else '', f[0] if f else '')).strip()[:300]); time.sleep(2.5); T = noTopo(); ok('parou: sai do topo', bool(T) and not any('Correr' in x for x in T), T); abre(); time.sleep(3); p = Pag()
# 7f. a agenda do celular e os widgets (126)
S('input', 'keyevent', '3'); time.sleep(1); abre(); p = Pag(); p.js("location.reload()"); time.sleep(6); p = Pag(); p.js("FioApp.pede('agenda')"); time.sleep(2.5); foto('60_agenda_pede'); ok('o Android pergunta da agenda', toca('Allow|Permitir', 2.5)); ok('liberou', json.loads(p.js('FioApp.agendas()')).get('pode') is True, p.js('FioApp.agendas()'))
CT = 'com.microsoft.office.outlook.USER_ACCOUNT'; bind = lambda **k: sum((['--bind', "'%s:%s:%s'" % (n, v[0], str(v[1]).replace(':', '\\:'))] for n, v in k.items()), []) # os dois pontos do valor vão com barra, senão o comando não entende
print('agenda nova', S('content', 'insert', '--uri', "'content://com.android.calendar/calendars?caller_is_syncadapter=true&account_name=prova&account_type=%s'" % CT, *bind(account_name=('s', 'prova'), account_type=('s', CT), name=('s', 'Calendario'), calendar_displayName=('s', 'Calendario'), calendar_color=('i', -16776961), calendar_access_level=('i', 700), ownerAccount=('s', 'prova'), sync_events=('i', 1), visible=('i', 1))).strip())
cal = re.findall(r'_id=(\d+), account_type=' + re.escape(CT), S('content', 'query', '--uri', 'content://com.android.calendar/calendars', '--projection', '_id:account_type')); print('agenda', cal); cal = cal[0] if cal else '1'
def reuniao(nome, em, ate, desc='', **mais): return S('content', 'insert', '--uri', 'content://com.android.calendar/events', *bind(calendar_id=('i', cal), title=('s', nome), dtstart=('l', em), dtend=('l', ate), eventTimezone=('s', 'UTC'), description=('s', desc), **mais)).strip()
ag = p.js('Date.now()') // M * M; TR0 = p.js("(document.querySelector('#tela')||{}).innerText") or ''
S('input', 'keyevent', '3'); time.sleep(2); mata(); ok('app fechado', S('pidof', PK).strip() == ''); print(reuniao('Conversa com cliente', ag + 15 * M, ag + 60 * M, 'Entrar na reuniao: https://teams.microsoft.com/l/meetup-join/prova?a=1 fim')); reuniao('Livre', ag + 12 * M, ag + 60 * M, availability=('i', 1)); reuniao('Canceled: Velha', ag + 11 * M, ag + 60 * M); reuniao('Dia todo', (ag // 86400000) * 86400000, (ag // 86400000 + 1) * 86400000, allDay=('i', 1))
print('na agenda:', S('content', 'query', '--uri', 'content://com.android.calendar/events', '--projection', 'title:description:availability:allDay').strip()[:700]); a2 = espera(lambda x: any('Conversa com cliente' in y for y in x), 90); ok('chegou reunião com o fio fechado: ela vai pro topo sozinha', 'Conversa com cliente' in a2 and any('min pra começar' in y for y in a2), a2)
cortina('61_reuniao_topo'); (None if nos('Tô nela') else abre_aviso('Conversa com cliente')); T = textos(); foto('62_reuniao_aberta'); ok('com o Tô nela', 'Tô nela' in T and 'Anota aí' in T, T[:14]); ok('livre, cancelada e dia inteiro ficam de fora', not any(x in ' '.join(T) for x in ('Livre', 'Velha', 'Dia todo')), T[:14])
S('logcat', '-c'); toca('Tô nela', 4); foto('63_entrar'); l = [x for x in S('logcat', '-d').split('\n') if 'START' in x and 'teams.microsoft.com' in x]; ok('Tô nela não abre nada', not l, l[:1]); fecha(); S('input', 'keyevent', '3'); time.sleep(1.5)
r = topoCru(); ok('e o relógio começa sozinho (134)', 'android.showChronometer=Boolean (true)' in r and re.findall(r'\[\d+\] "([^"]*)"', r)[:2] == ['Saí', 'Já volto'], re.findall(r'\[\d+\] "([^"]*)"', r)); abre(); time.sleep(3); p = Pag(); E = [e for e in evs(p) if str(e[1]).startswith('ag-')]; ok('a tela soube', [e[0] for e in E] == ['passo.comecou'], E); p.js("FioApp.reuniao(%s)" % json.dumps(E[0][1] if E else '')); time.sleep(3); l = [x for x in S('logcat', '-d').split('\n') if 'START' in x and 'teams.microsoft.com' in x]; ok('o link do verso abre a reunião', bool(l), l[:1]); S('input', 'keyevent', '3'); time.sleep(1); abre(); time.sleep(2); p = Pag(); LIMPA = "(()=>{const k='fio.prototipo.v1',s=JSON.parse(localStorage.getItem(k));s.eventos=s.eventos.filter(x=>!String(x.pid).startsWith('ag-'));localStorage.setItem(k,JSON.stringify(s));location.reload()})()"; p.js(LIMPA); time.sleep(6); S('input', 'keyevent', '3'); time.sleep(1.5)
abre(); time.sleep(2); p = Pag(); r = json.loads(p.js('FioApp.agenda()') or '[]'); ok('a tela recebe só ela', [x['n'] for x in r] == ['Conversa com cliente'] and r[0]['b'] == 'Entrar' and r[0]['t'] == 1, r); p.js("window.dispatchEvent(new CustomEvent('fio:abre',{detail:{p:%s}}))" % json.dumps(r[0]['id'] if r else '')); time.sleep(2); tx = p.js("(document.querySelector('#cartao')||{}).innerText") or ''; foto('64_reuniao_no_fio'); ok('e pendura no fio, com Tô nela e Não vou', 'Conversa' in tx and 'Tô nela' in tx and 'Não vou' in tx, tx)
p.js("document.querySelector('.nv-avatar').click()"); time.sleep(1); p.js("document.querySelector('#tela [data-v=ajustes]').click()"); time.sleep(1.2); p.js("document.querySelector('.aj-agenda').scrollIntoView({block:'center'})"); time.sleep(1); foto('65_ajustes_agenda'); ok('em Ajustes, a agenda ligada', '1 reunião nos próximos 7 dias' in (p.js("document.querySelector('.aj-agenda').innerText") or ''), p.js("document.querySelector('.aj-agenda').innerText"))
def poe(k, n):
    p.js("document.querySelector('.aj-widget [data-v=%s]').click()" % k); time.sleep(3.5); foto(n); return toca('Add to home screen|Add automatically|Add|Adicionar.*', 3)
ok('Pôr o fio do dia na tela inicial', poe('varal', '66_poe_varal')); abre(); p = Pag(); p.js("document.querySelector('.aj-widget').scrollIntoView({block:'center'})"); time.sleep(1); ok('e o Anota aí', poe('nota', '67_poe_nota')); S('input', 'keyevent', '3'); time.sleep(3)
def casa(n, tem='Anota aí'): # acha a página da tela inicial onde o widget caiu
    S('input', 'keyevent', '3'); time.sleep(2.5)
    for _ in range(4):
        if nos(tem): break
        S('input', 'swipe', '900', '700', '150', '700', '250'); time.sleep(1.8)
    foto(n); return textos()
T = casa('68_casa'); ok('o widget mostra a reunião quente, com os botões', 'Conversa com cliente' in T and any('min pra começar' in x for x in T) and 'Tô nela' in T and T.count('Anota aí') >= 2 and terra('68_casa') > 100, (terra('68_casa'), T[:20]))
b = nos('Anota aí'); (bate(b[0][0], 3) if b else None); ok('Anota aí do widget abre o bilhete', bool(nos(rid='id/escreve')), textos()[:10]); S('input', 'keyevent', '4'); time.sleep(1); S('input', 'keyevent', '4'); time.sleep(1); T = casa('68b_casa'); b = nos('Anota aí'); (bate(b[-1][0], 3) if b else None); foto('68c_nota'); ok('e o pequeno também', bool(nos(rid='id/escreve')), textos()[:10]); S('input', 'keyevent', '4'); time.sleep(1); S('input', 'keyevent', '4'); time.sleep(1)
mata(); S('content', 'delete', '--uri', 'content://com.android.calendar/events', '--where', "\"title='Conversa com cliente'\""); a2 = espera(lambda x: x and not any('Conversa' in y for y in x), 90); T = casa('69_casa_sem'); ok('cancelou lá, com o fio fechado: some do topo e do widget', bool(a2) and not any('Conversa' in y for y in a2) and not any('Conversa' in y for y in T), (a2, T[:14]))
# a ativa (130): contando o tempo, ela mora no topo e no widget, com o relógio andando. Vai de verdade, pela tela
SEG = lambda q: int(q[0].split(':')[0]) * 60 + int(q[0].split(':')[1])
RL = lambda T: [x for x in T if re.fullmatch(r'\d+:\d\d', x) and x not in (S('date', '+%-H:%M').strip(), S('date', '+%H:%M').strip(), S('date', '+%I:%M').strip().lstrip('0'))]
def limao(n, lado): # toca no botão do widget pelo limão dele: com o relógio andando, o Android de teste não lê a tela direito
    from PIL import Image
    i = Image.open('provas/%s.png' % n).convert('RGB'); ys = [y for y in range(0, i.height // 2, 4) if sum(1 for x in range(0, i.width, 8) if max(abs(a - b) for a, b in zip(i.getpixel((x, y)), (199, 242, 73))) < 14) > i.width // 8 // 6]
    if not ys: print('  sem limão em', n); return False
    S('input', 'tap', str(int(i.width * (.27 if lado == 'e' else .73))), str((ys[0] + ys[-1]) // 2)); time.sleep(2.5); return True
abre(); time.sleep(2); p = Pag(); p.js("(()=>{const k='fio.prototipo.v1',s=JSON.parse(localStorage.getItem(k)),t=Date.now(),h=(x)=>new Date(x).toTimeString().slice(0,5),T=[0,1,2,3,4,5,6];s.cfg.passos.push({id:'atv',titulo:'🍞 Pão na chapa',area:'casa',hora:h(t-12e4),dias:T,dur:8});s.cfg.ancoras.push({id:'trf',nome:'💼 Trabalho Fundo',curto:'o trabalho',hora:h(t-24e5),fim:h(t+36e5),formato:'periodo',inicio:'sozinho',dias:T,area:'trabalho',dur:60,desloc:0});s.eventos.push({id:'pv1',t:'passo.comecou',pid:'atv',em:t-6e4},{id:'pv2',t:'timer.iniciado',tid:'pvt',nome:'Pão',tipo:'cozinha',fim:t+15e5,em:t-1000});localStorage.setItem(k,JSON.stringify(s));location.reload()})()"); time.sleep(7); p = Pag(); foto('84_ativa_no_fio'); atv0 = p.js('Date.now()')
a2 = espera(lambda x: any('Pão' in y for y in x), 40); r = anda(); cortina('85_ativa'); fecha(); ok('a ativa no topo, com o de fundo e o fogo', any('em trabalho Fundo até' in y and 'no fogo: tira às' in y for y in a2), a2); ok('o relógio conta de quando ele tocou, e quem anda é o Android', r[0] and 55000 < atv0 - r[1] < 100000, (r, atv0)); ok('com Fiz, Já volto e Anota aí', r[2][:3] == ['Fiz', 'Já volto', 'Anota aí'], r[2])
casa('86_w_ativa', 'Pão na chapa'); mata(); ok('Já volto no widget, com o app fechado', limao('86_w_ativa', 'd')); foto('87_w_parada'); T = textos(); r1 = RL(T); r = anda(); time.sleep(3); r2 = RL(textos()); ok('o relógio para, e fica Retomar', 'Retomar' in T and 'Pão na chapa' in T and bool(r1) and r1 == r2 and not r[0] and r[2][:2] == ['Retomar', 'Fiz'], (r1, r2, r, T[:12]))
a2 = noTopo(); cortina('88_parada'); fecha(); ok('no topo: parou em', any(re.search(r'parou em \d+:\d\d. em trabalho Fundo', x) for x in a2), a2); hp = S('date', '+%s').strip(); time.sleep(215); ok('parada, não toca', 'terminou?' not in S('dumpsys', 'notification', '--noredact').split('Archive')[0]); S('input', 'keyevent', '224'); casa('89_w_parada', 'Pão na chapa'); toca('Retomar', 2.5); r = anda(); foto('90_w_retomou'); ag1 = int(S('date', '+%s').strip()) * 1000; ok('retomou de onde parou', r[0] and bool(r1) and 0 <= (ag1 - r[1]) / 1000 - SEG(r1) < 12, (r, r1, ag1))
ok('e toca quando dá o tempo, sem contar a parada', any('deu 8 min. terminou?' in S('dumpsys', 'notification', '--noredact').split('Archive')[0] or time.sleep(3) for _ in range(90))); fecha(); a2 = noTopo(); r = anda(); cortina('91a_passou'); fecha(); ok('o cartão do topo vira a pergunta, com Fiz, Mais 10 e Já volto', any('passou dos 8 min. terminou?' in x for x in a2) and r[2] == ['Fiz', 'Mais 10', 'Já volto'] and r[0], (a2, r)); time.sleep(66); v0 = S('dumpsys', 'notification', '--noredact').split('Archive')[0]; ok('e o aviso solto vai embora sozinho', 'deu 8 min. terminou?' not in v0 and 'passou dos 8 min' in v0); casa('91b_w_passou', 'Pão na chapa'); limao('91b_w_passou', 'd'); foto('91c_w_mais'); a2 = noTopo(); r = anda(); ok('Mais 10 pelo widget: segue contando, com o tempo novo', any(re.search(r'contando, de (19|2\d) min', x) for x in a2) and r[0] and r[2][:3] == ['Fiz', 'Já volto', 'Anota aí'], (a2, r)); casa('91_w_antes', 'Pão na chapa'); limao('91_w_antes', 'e'); foto('92_w_fez'); a2 = noTopo(); ok('Fiz: o de fundo volta, ou o que tava esperando', bool(a2) and not any('Pão' in x for x in a2) and not anda()[0], a2)
abre(); time.sleep(4); p = Pag(); E = [e for e in evs(p) if e[1] == 'atv']; ok('e a tela sabe de tudo, na ordem', [e[0] for e in E][-5:] == ['passo.comecou', 'passo.pausado', 'passo.retomado', 'passo.estendido', 'passo.feito'], E); p.js("(()=>{const k='fio.prototipo.v1',s=JSON.parse(localStorage.getItem(k));s.cfg.passos=s.cfg.passos.filter(x=>x.id!=='atv');s.cfg.ancoras=s.cfg.ancoras.filter(x=>x.id!=='trf');s.eventos=s.eventos.filter(x=>x.tid!=='pvt'&&x.pid!=='atv');localStorage.setItem(k,JSON.stringify(s));location.reload()})()"); time.sleep(6)
# a pilha e quem vai (128): duas na mesma hora, que acabam em horas diferentes
abre(); time.sleep(2); p = Pag(); p.js("['cafe','antes'].forEach(k=>emitir('passo.feito',{pid:k}))"); time.sleep(1.5); h = p.js('Date.now()') // M * M; S('input', 'keyevent', '3'); time.sleep(1); mata(); reuniao('Comprida', h - M, h + 90 * M); reuniao('Curtinha', h - M, h + 5 * M)
a2 = espera(lambda x: any('Curtinha' in y for y in x), 90); ok('duas na mesma hora: no topo, a que acaba antes', any('Curtinha' in y for y in a2) and not any('Comprida' in y for y in a2), a2); cortina('76_pilha_topo'); fecha()
ev = re.findall(r'_id=(\d+), title=Comprida', S('content', 'query', '--uri', 'content://com.android.calendar/events', '--projection', '_id:title')); ev = ev[0] if ev else '0'
for nome, mail, rel, st, tp in (('MOTA, Rui (TI)', 'rui@x.com', 1, 1, 1), ('Zuleide Prado', 'zu@x.com', 2, 1, 1), ('', 'joana.dias@x.com', 1, 0, 1), ('Tadeu', 'ta@x.com', 1, 0, 1), ('Recusou', 'nao@x.com', 1, 2, 1), ('Sala 3', 'sala@x.com', 1, 1, 3), ('Eu Mesmo', 'prova', 1, 1, 1)): print('vai', ev, nome, S('content', 'insert', '--uri', 'content://com.android.calendar/attendees', *bind(event_id=('i', ev), attendeeName=('s', nome), attendeeEmail=('s', mail), attendeeRelationship=('i', rel), attendeeStatus=('i', st), attendeeType=('i', tp))).strip()[:200])
a2 = espera(lambda x: any('Comprida' in y for y in x), 420); at = int(S('date', '+%s').strip()) - (h + 5 * M) / 1000; ok('acabou a curta, com o fio fechado: a outra vem pra frente sozinha, na hora', any('Comprida' in y for y in a2) and at < 60, ('%.0f s depois' % at, a2))
reuniao('Do meio', h - M, h + 80 * M); abre(); time.sleep(3); p = Pag(); p.js("(()=>{const k='fio.prototipo.v1',s=JSON.parse(localStorage.getItem(k)),d=new Date(Date.now()+6e4);s.cfg.passos.push({id:'regar',titulo:'🪴 Regar',area:'casa',hora:d.toTimeString().slice(0,5),dias:[0,1,2,3,4,5,6],dur:15});localStorage.setItem(k,JSON.stringify(s));location.reload()})()"); time.sleep(70); p = Pag(); cortina('77a_tarefa_no_meio'); T = textos(); fecha(); ok('uma tarefa chegou no meio: ela na frente no topo', any('Regar' in y for y in T), T[:12]); abre(); p = Pag(); r = {x['n']: x for x in json.loads(p.js('FioApp.agenda()') or '[]')}; x = r.get('Comprida', {}); ok('quem vai: chamou, aceitou, o resto; sem ele, a sala e quem recusou', x.get('q') == ['Zuleide', 'Rui', 'Joana'] and x.get('qn') == 4, x)
ok('e quem vai não fica guardado no celular', 'Zuleide' not in S('run-as', PK, 'sh', '-c', "'cat shared_prefs/*.xml'") and 'Curtinha' in S('run-as', PK, 'sh', '-c', "'cat shared_prefs/*.xml'")); p.js("window.dispatchEvent(new CustomEvent('fio:abre',{detail:{p:%s}}))" % json.dumps(r.get('Do meio', {}).get('id', ''))); time.sleep(2); foto('77_pilha_no_fio'); p.js("(document.querySelector('#cartao [data-a=pilhaAbre]')||{click(){}}).click()"); time.sleep(1.5); foto('78_leque'); n = p.js("document.querySelectorAll('.pl-item').length"); ok('o leque abre com as três', n == 3, n)
p.js("(document.querySelector('.pl-bt[data-p=\"%s\"]')||{click(){}}).click()" % x.get('id', '')); time.sleep(2.5); foto('79_vou_nessa'); cortina('80_topo_escolhida'); T = textos(); ok('vou nessa: ela vai pra frente no topo também', T[:1] != [] and any('Comprida' in y for y in T) and not any('Do meio' in y for y in T), T[:14]); fecha(); abre(); p = Pag(); p.js("(document.querySelector('#cartao [data-a=virar]')||{click(){}}).click()"); time.sleep(1.8); foto('81_verso'); tx = p.js("(document.querySelector('#cartao')||{}).innerText") or ''; ok('no verso, quem vai e o anota aí', 'Zuleide, Rui, Joana e mais 1' in tx and 'anota' in tx.lower(), tx)
p.js("document.querySelector('#reuNota').scrollIntoView({block:'center'})"); time.sleep(.8); f = p.js("(()=>{const b=document.querySelector('#reuNota').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2,devicePixelRatio,innerHeight]})()"); S('input', 'tap', str(int(ox + f[0] * f[2])), str(int(oy + f[1] * f[2]))); time.sleep(2.5); S('input', 'text', 'mandar%sa%splanilha'); time.sleep(1); foto('82_verso_teclado'); vis = p.js("(()=>{const b=document.querySelector('#reuNota').getBoundingClientRect(),v=window.visualViewport;return b.bottom<=v.height+v.offsetTop+1&&b.top>=v.offsetTop})()"); ok('com o teclado aberto dá pra ver o que escreve', vis is True, vis); S('input', 'keyevent', '66'); time.sleep(1.5); foto('83_anotou'); ok('anotou', 'planilha' in (p.js("(document.querySelector('.reu-notas')||{}).innerText") or ''))
S('input', 'keyevent', '4'); time.sleep(1); S('input', 'keyevent', '3'); time.sleep(1); mata(); S('content', 'delete', '--uri', 'content://com.android.calendar/events', '--where', "\"title in ('Comprida','Curtinha','Do meio')\""); a2 = espera(lambda x: x and not any('Comprida' in y or 'meio' in y for y in x), 90); ok('e some quando sai da agenda', bool(a2) and not any('Comprida' in y for y in a2), a2); abre(); time.sleep(2); p = Pag(); p.js("emitir('passo.feito',{pid:'regar'})"); time.sleep(1.5)
# tô nela (134): reunião sem link, contando, e outra que começa no meio
abre(); time.sleep(2); p = Pag(); h = p.js('Date.now()') // M * M; S('input', 'keyevent', '3'); time.sleep(1); mata(); reuniao('🏗️ Da tarde', h - M, h + 90 * M); a2 = espera(lambda x: any('Da tarde' in y for y in x), 90)
cortina('93_to_nela'); (None if nos('Tô nela') else abre_aviso('Da tarde')); foto('94_to_nela_aberta'); ok('sem link, o botão é Tô nela', toca('Tô nela', 2.5)); fecha(); r = anda(); a2 = noTopo(); ok('com o app fechado: o relógio anda, com Saí e Já volto', r[0] and r[2][:2] == ['Saí', 'Já volto'] and any(re.match(r'contando desde \d+h\d*, até \d+h', x) for x in a2), (r, a2)); ok('sem repetir o emoji no nome', a2[:1] == ['Da tarde'], a2); casa('95_w_reuniao', 'Da tarde'); h2 = int(S('date', '+%s').strip()) * 1000 // M * M; reuniao('Segunda', h2 + 4 * M, h2 + 60 * M)
v = lambda: S('dumpsys', 'notification', '--noredact').split('Archive')[0]; ok('começou a outra: ele avisa', any('começa agora. tu tá em da tarde' in v() or time.sleep(4) for _ in range(150))); ok('mas não toma a frente', any('Da tarde' in x for x in noTopo()), noTopo()); cortina('96_comecou_outra'); fecha()
abre(); time.sleep(4); p = Pag(); foto('97_no_fio'); tx = p.js("(document.querySelector('#cartao')||{}).innerText") or ''; ok('no app: contando, e diz da outra', 'Saí ·' in tx and 'já começou: Segunda' in tx, tx); p.js("document.querySelector('#cartao .reu-outra').click()"); time.sleep(1.8); p.js("document.querySelector('#cartao [data-a=reuTo]').click()"); time.sleep(2.5); foto('98_segunda'); r = anda(); ok('entrou na outra: é ela no topo', r[0] and any('Segunda' in x for x in noTopo()), (r, noTopo())); p.js("[...document.querySelectorAll('#cartao button')].find(b=>/^Saí/.test(b.innerText)).click()"); time.sleep(3); a2 = noTopo(); r = anda(); ok('saiu: a primeira volta, parada, com Retomar', any('Da tarde' in x for x in a2) and any('parou em' in x for x in a2) and r[2][:2] == ['Retomar', 'Saí'], (r, a2)); time.sleep(9); foto('99_voltou')
h = p.js('Date.now()') // M * M; S('input', 'keyevent', '3'); time.sleep(1); mata(); reuniao('Rapidinha', h - M, h + 4 * M); a2 = espera(lambda x: any('Rapidinha' in y for y in x), 90); cortina('99b_rapidinha'); (None if nos('Tô nela') else abre_aviso('Rapidinha')); toca('Tô nela', 2.5); fecha(); a2 = espera(lambda x: any('deu a hora. acabou?' in y for y in x), 330); r = anda(); cortina('99c_acabou'); fecha(); v0 = v(); ok('deu a hora da reunião: o cartão pergunta, com Saí e Mais 10', any('deu a hora. acabou?' in y for y in a2) and r[2] == ['Saí', 'Mais 10', 'Anota aí'], (a2, r)); h2 = int(S('date', '+%s').strip()) * 1000; cortina('99d'); (None if nos('Mais 10') else abre_aviso('Rapidinha')); foto('99e'); fecha(); f = [x for x in fila() if x.get('a') == 'tonela'][-1:]; f = f[0] if f else {'p': '', 'd': ''}; S("run-as %s am broadcast --user 0 -a responde -n %s/.Toca -d 'fio:topo/%s|%s/maisTempo' --es av '{\"p\":\"%s\",\"d\":\"%s\"}'" % (PK, PK, f['p'], f['d'], f['p'], f['d'])); time.sleep(2.5); a2 = noTopo(); r = anda(); ok('Mais 10 na reunião: segue contando, até a hora nova', any(re.match(r'contando desde \d+h\d*, até \d+h', x) for x in a2) and r[2][:2] == ['Saí', 'Já volto'], (a2, r, f))
S('input', 'keyevent', '3'); time.sleep(1); mata(); S('content', 'delete', '--uri', 'content://com.android.calendar/events', '--where', "\"title in ('🏗️ Da tarde','Segunda','Rapidinha')\""); time.sleep(8); abre(); time.sleep(3); p = Pag(); p.js(LIMPA); time.sleep(6)
CAF = {'p': 'caf', 'n': 'Café', 'e': '☕', 'c': '#f0b35a', 'h': '10h', 'em': -5, 'ate': 30}; ANT = {'p': 'ant', 'n': 'Banho', 'e': '🚿', 'c': '#8fb7d9', 'h': '9h30', 's': 'ok', 'em': -40, 'ate': -20}; PL = {'p': 'pla', 'n': 'Plantas', 'e': '🪴', 'c': '#7cc08a', 'h': '11h', 'em': 60, 'ate': 80}
for n, fs, r, q in (('70_w_dia', [ANT, CAF, PL, JANTA], None, 'Café'), ('71_w_roxo', [ANT, dict(TR, h='9h'), PL, JANTA], None, 'Trabalho Presencial'), ('72_w_vem', [ANT, PL, JANTA], None, 'Plantas, 11h'), ('73_w_rede', [JANTA], {'ate': 50, 'tx': 'te chamo às 21h, janta', 'l': [{'em': -9, 'ti': 'pega um ventinho.', 'b': .35, 'v': .6, 'a': -1}]}, 'pega um ventinho.'), ('74_w_fim', [ANT], None, 'fio enrolado por hoje.')):
    abre(); p = Pag(); cena(fs, (), r); S('input', 'keyevent', '3'); time.sleep(1); mata(); T = casa(n, 'Anota aí'); ok('widget: ' + q, q in T and ('Fiz' in T) == (n == '70_w_dia'), T[:16])
abre(); p = Pag(); cena([ANT, CAF, PL, JANTA]); casa('75_antes'); mata(); f = toca('Fiz', 3); T = casa('75_w_fiz'); q = fila(); ok('Fiz no widget: anota e o fio anda, sem abrir o app', f and any(x['a'] == 'fiz' and x['p'] == 'caf' for x in q) and 'Plantas, 11h' in T, (q[-1:], T[:12])); abre(); time.sleep(2); p = Pag()
# 8. a mesma resposta pela tela tira o aviso da cortina, e um timer de fogo toca com o app fechado
p.js("(()=>{const k='fio.prototipo.v1',s=JSON.parse(localStorage.getItem(k)),t=Date.now();s.eventos.push(Motor.evento('timer.iniciado',t,{tid:'arroz',nome:'🍚 Arroz',tipo:'cozinha',fim:t+50000}));s.eventos.push(Motor.evento('passo.adiado',t,{pid:'merc',ate:Math.floor(t/1000)*1000+75000}));localStorage.setItem(k,JSON.stringify(s));location.reload()})()"); time.sleep(6); S('input', 'keyevent', '3'); time.sleep(3); mata(); S('input', 'keyevent', '223')
for _ in range(80):
    d = S('dumpsys', 'notification', '--noredact')
    if 'Arroz pronto' in d and 'Casa abastecida' in d: break
    time.sleep(1)
acende('14_trava_fogo'); T = textos(); ok('a panela chama com o app fechado', 'Arroz pronto' in d, T[:16]); ok('e a foto adiada também', 'Casa abastecida' in d); destrava(); cortina('15_cortina_dois'); (None if nos('Tirei') else abre_aviso('Arroz pronto|tira do fogo')); foto('16_panela'); ok('Tirei cala a panela', botao('Tirei', 'Arroz pronto.*|.*tira do fogo.*') and 'Arroz pronto' not in S('dumpsys', 'notification', '--noredact').split('Archive')[0], textos()[:14])
(None if nos(r'\+10 min') else abre_aviso('Casa abastecida.*')); foto('17_mercado'); f = botao(r'\+10 min', r'.*Casa abastecida.*'); time.sleep(1); q = fila(); ok('+10 min marca de novo', f and any(x['a'] == 'mais10' and 'av' in x for x in q), q); fecha(); foto('18_depois')
t10 = time.time(); ok('o app segue fechado', S('pidof', PK).strip() == '' or 'fiodameada' not in S('dumpsys', 'activity', 'activities').split('ResumedActivity')[-1][:200])
cortina('52_anota'); (None if nos('Anota aí') else abre_aviso('Hora.*|Mingau.*|Mercado.*')); T = textos(); ok('o topo tem o Anota aí', 'Anota aí' in T, T[:20]); toca('Anota aí', 3); foto('54_campo'); ok('abre o bilhete, sem abrir o app', bool(nos(rid='id/escreve')) and bool(nos(rid='id/guarda')) and 'Bilhete' in S('dumpsys', 'activity', 'activities').split('ResumedActivity')[-1][:300], textos()[:20])
S('input', 'text', 'comprar%spilha'); time.sleep(1.5); foto('55_escrito'); S('input', 'keyevent', '3'); time.sleep(2); cortina('55b_saiu'); (None if nos('Anota aí') else abre_aviso('Hora.*|Mingau.*|Mercado.*')); toca('Anota aí', 3); ok('saiu no meio: o que tava escrito espera', any('comprar pilha' in x.lower() for x in textos()) and not any(x['a'] == 'anota' for x in fila()), textos()[:12]); b = nos(rid='id/guarda'); (bate(b[0][0], .3) if b else None); foto('56_guardou'); time.sleep(2); q = fila(); ok('foi pra fila, com o texto', [x.get('tx', '').lower() for x in q if x['a'] == 'anota'] == ['comprar pilha'], q); ok('e o topo diz que guardou', any(x.lower() == 'no cesto: comprar pilha' for x in noTopo()), noTopo()); ok('o bilhete some e o app não abriu', PK not in S('dumpsys', 'activity', 'activities').split('ResumedActivity')[-1][:200])
bilhete_trancado()
x = espera(lambda x: x and not any('no cesto' in y for y in x), 200); ok('um minuto depois o fio volta ao normal', bool(x) and not any('no cesto' in y for y in x), x)
d = ''
while time.time() < t10 + 720:
    d = S('dumpsys', 'notification', '--noredact').split('Archive')[0]
    if 'só abre a lista' in d: break
    time.sleep(3)
ok('segundo +10 com o app fechado: o aviso já volta menor', 'só abre a lista' in d, '%.0f s' % (time.time() - t10)); cortina('57_menor'); (None if nos('Só começar') else abre_aviso('Mercado|.*abre a lista.*')); foto('58_menor_aberto'); T = textos(); ok('com os botões trocados', 'Só começar' in T and 'Hoje não' in T and '+10 min' not in T, T[:20]); fecha()
# 9. sem internet
S('svc', 'wifi', 'disable'); S('svc', 'data', 'disable'); sh('reverse', '--remove-all'); srv.kill(); S('am', 'force-stop', PK); time.sleep(2); abre(); time.sleep(4); foto('19_sem_internet'); p = Pag(); ok('o que foi escrito na notificação tá no cesto, uma vez', (p.js("JSON.parse(localStorage.getItem('fio.prototipo.v1')).eventos.filter(e=>e.t==='captura.criada'&&/^comprar pilha$/i.test(e.titulo)&&e.prazo===null).length") == 1)); ok('abre sem internet nenhuma', bool(p.js("!!document.querySelector('nav .fab')")), p.js('document.body.innerText.slice(0,200)')); E = evs(p); ok('e o que foi respondido tá lá', any(e[0] == 'passo.adiado' and e[1] == 'merc' for e in E), E[-4:]); ok('depois de fechar à força, volta a marcar', alarmes() >= 1, alarmes())
# 10. tema claro, e religar o celular
p.js("document.querySelector('.nv-avatar').click()"); time.sleep(1); p.js("document.querySelector('#tela [data-v=ajustes]').click()"); time.sleep(1.5); foto('20_ajustes'); p.js("(document.querySelector('.aj-tema.tema-claro')||{click(){}}).click()"); time.sleep(2); foto('21_claro'); p.js("(document.querySelector('.aj-tema.tema-escuro')||{click(){}}).click()"); time.sleep(1)
S('locksettings', 'clear', '--old', PIN); n0 = alarmes(); sh('reboot'); time.sleep(20); subprocess.run(['adb', 'wait-for-device'], timeout=240)
for _ in range(90):
    if S('getprop', 'sys.boot_completed').strip() == '1': break
    time.sleep(2)

for _ in range(30):
    if alarmes(): break
    time.sleep(3)
ok('religou: os avisos voltam sozinhos', alarmes() >= 1, (n0, alarmes())); S('input', 'keyevent', '82'); S('cmd', 'alarm', 'set-timezone', 'Etc/GMT%+d' % -of); time.sleep(8); print('hora depois de religar', S('date').strip()); doFio = lambda T: 'Hora' in ' '.join(T) or any('depois' in x or 'última' in x or 'às ' in x or 'enrolado' in x for x in T); T = []
for _ in range(8): # o celular de teste acabou de ligar: a cortina demora a obedecer
    calma('depois de religar', 20); cortina('22_religou'); T = textos()
    if doFio(T): break
    fecha(); time.sleep(10)
ok('e o fio volta pro topo', doFio(T), T[:10]); fecha(); T = casa('22b_widget'); ok('e o widget também', T.count('Anota aí') >= 2 and doFio(T), T[:14])
c = sh('logcat', '-d', '-s', 'AndroidRuntime:E'); ok('sem erro no app', PK not in c, c[-1800:]); c = [l for l in sh('logcat', '-d', '-s', 'chromium:I').split('\n') if 'CONSOLE' in l and ('rror' in l)]; print('console:', c[:8])
# 10b. o celular leva a cópia pro Google (aqui, um cofre de mentira do próprio Android), o app some e volta, e o fio volta junto
S('bmgr', 'enable', 'true'); print('cofres:', S('bmgr', 'list', 'transports').split()[:8]); S('settings', 'put', 'secure', 'backup_local_transport_parameters', 'is_encrypted=true'); print(S('bmgr', 'transport', 'com.android.localtransport/.LocalTransport').strip());
abre(); p = Pag(); est = lambda: json.loads(p.js('FioApp.estado()') or '{}'); e0 = est(); ok('antes de ir, ele não diz que foi', e0.get('google') == 0, e0)
S('input', 'keyevent', '3'); time.sleep(4); S('settings', 'put', 'secure', 'backup_local_transport_parameters', 'is_encrypted=false'); b0 = S('bmgr', 'backupnow', PK); print('sem senha:', b0[-300:]); abre(); p = Pag(); e2 = est(); ok('sem senha na tela a cópia não sai, e a tela sabe', e2.get('google') == -2 and not re.search(re.escape(PK) + ' with result: Success', b0), (e2, b0[-300:])); S('settings', 'put', 'secure', 'backup_local_transport_parameters', 'is_encrypted=true'); S('input', 'keyevent', '3'); time.sleep(4); b1 = S('bmgr', 'backupnow', PK); print(b1[-400:]); ok('o celular levou a cópia', PK + ' with result: Success' in b1, b1[-300:]); abre(); p = Pag(); e1 = est(); ok('e a tela sabe a hora que ele veio', (e1.get('google') or 0) > 0, e1); p.js("document.querySelector('.nv-avatar')&&document.querySelector('.nv-avatar').click()"); time.sleep(1); p.js("(document.querySelector('#tela [data-v=ajustes]')||{click(){}}).click()"); time.sleep(1); p.js("(document.querySelector('.dados-google')||{scrollIntoView(){}}).scrollIntoView({block:'center'})"); time.sleep(1); foto('25a_google'); n1 = p.js("JSON.parse(localStorage.getItem('fio.prototipo.v1')).eventos.length")
sh('uninstall', PK); print(sh('install', '-r', 'fio-prova.apk').strip()[-40:]); time.sleep(6); arq = S('run-as', PK, 'ls', 'files/copias'); ok('instalou de novo e a cópia veio junto', '.json' in arq, arq); print('veio:', S('run-as', PK, 'ls', '-R', 'files')[:300]); ok('os avisos velhos não vêm junto', 'fio.xml' not in S('run-as', PK, 'ls', 'shared_prefs'))
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8000', '--directory', 'tela'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); sh('reverse', 'tcp:8000', 'tcp:8000'); abre(casa=True); time.sleep(5); p = Pag(); foto('25b_oi_de_novo'); tx = p.js('document.body.innerText') or ''; ok('aparelho novo: ele acha o fio guardado', 'Oi de novo' in tx and 'Pegar meu fio de volta' in tx, tx[:200])
p.js("(document.querySelector('[data-a=celVolta]')||{click(){}}).click()"); time.sleep(3); foto('25c_voltou'); r = p.js("(()=>{const s=JSON.parse(localStorage.getItem('fio.prototipo.v1')||'{}');return [s.pronto,(s.cfg||{}).nome,(s.eventos||[]).length]})()"); ok('e volta tudo', r and r[0] is True and r[1] == 'Zeca' and r[2] >= (n1 or 0) - 2, (r, n1)); srv.kill()
# 11. o de verdade: assinado com a chave dele, com as telas que estão no ar
if os.path.exists('fio.apk'):
    S('svc', 'wifi', 'enable'); S('svc', 'data', 'enable'); time.sleep(12); fecha(); sh('uninstall', PK); ok('instala o app de verdade', 'Success' in sh('install', 'fio.apk')); S('am', 'start', '-W', '-n', PK + '/.Tela'); time.sleep(14); foto('23_de_verdade')
    for _ in range(6):
        if bora('23_de_verdade'): break
        time.sleep(6); foto('23_de_verdade')
    ok('traz as telas do ar', bora('23_de_verdade'))
    S('svc', 'wifi', 'disable'); S('svc', 'data', 'disable'); S('am', 'force-stop', PK); time.sleep(2); S('am', 'start', '-W', '-n', PK + '/.Tela'); time.sleep(8); foto('24_de_verdade_sem_net'); ok('e abre sem internet depois', bora('24_de_verdade_sem_net'))
print('RUIM' if ruim else 'TUDO CERTO', ruim); sys.exit(1 if ruim else 0)
