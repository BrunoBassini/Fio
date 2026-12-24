#!/usr/bin/env python3
"""Prova o app num Android de mentira: libera, marca, bloqueia, põe pra dormir e vê se toca."""
import subprocess, time, re, sys, os
PK = 'app.fiodameada.teste'; os.makedirs('provas', exist_ok=True); ruim = []; PIN = '1357'
def sh(*a, t=60): return subprocess.run(['adb'] + list(a), capture_output=True, text=True, timeout=t).stdout
def foto(n): open('provas/%s.png' % n, 'wb').write(subprocess.run(['adb', 'exec-out', 'screencap', '-p'], capture_output=True, timeout=60).stdout)
def tela():
    for _ in range(4):
        sh('shell', 'uiautomator', 'dump', '/sdcard/t.xml'); x = sh('shell', 'cat', '/sdcard/t.xml')
        if '<node' in x: return x
        time.sleep(1)
    return ''
def textos(): return [m for m in re.findall(r'text="([^"]*)"', tela()) if m]
def toca(txt, qual=0):
    x = tela(); a = [m for m in re.finditer(r'text="([^"]*)"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', x) if re.fullmatch(txt, m.group(1), re.I)]
    if len(a) <= qual: print('  não achei', txt, 'em', textos()[:40]); return False
    _, l, c, r, b = a[qual].groups(); sh('shell', 'input', 'tap', str((int(l) + int(r)) // 2), str((int(c) + int(b)) // 2)); time.sleep(1.5); return True
def caixas(txt=None, rid=None):
    x = tela(); r = []
    for m in re.finditer(r'<node [^>]*>', x):
        q = m.group(0); t = re.search(r' text="([^"]*)"', q); i = re.search(r'resource-id="([^"]*)"', q); b = re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', q)
        if b and (txt is None or (t and re.fullmatch(txt, t.group(1), re.I))) and (rid is None or (i and rid in i.group(1))): r.append(tuple(map(int, b.groups())))
    return r
def bate(c): sh('shell', 'input', 'tap', str((c[0] + c[2]) // 2), str((c[1] + c[3]) // 2)); time.sleep(1.8)
def perto(alvos, ref): return min(alvos, key=lambda c: abs((c[1] + c[3]) - (ref[1] + ref[3]))) if alvos and ref else None
def ok(n, c, d=''): print(('OK    ' if c else 'FALHA ') + n, d, flush=True); (None if c else ruim.append(n))
print('android', sh('shell', 'getprop', 'ro.build.version.release').strip(), 'sdk', sh('shell', 'getprop', 'ro.build.version.sdk').strip())
if os.path.exists('velho.apk'): # a pessoa já tem a versão anterior, com um aviso marcado: atualizar não pode perder nada
    print('velho:', sh('install', '-r', 'velho.apk').strip()[-7:]); sh('shell', 'am', 'start', '-W', '-n', PK + '/.Tela'); time.sleep(3); toca('Me avisa amanhã às 7h'); a0 = PK in sh('shell', 'dumpsys', 'alarm')
    r = subprocess.run(['adb', 'install', '-r', 'fio-teste.apk'], capture_output=True, text=True, timeout=90); ok('atualiza por cima da versão que tá no celular', 'Success' in r.stdout, (r.stdout + r.stderr).strip()[-120:]); time.sleep(3); sh('shell', 'am', 'start', '-W', '-n', PK + '/.Tela'); time.sleep(2)
    al = sh('shell', 'dumpsys', 'alarm'); ok('o aviso das 7h continua marcado depois de atualizar', a0 and re.search(r'RTC_WAKEUP[^\n]*' + re.escape(PK), al)); sh('shell', 'input', 'swipe', '500', '1700', '500', '300'); time.sleep(1); ok('e a tela diz que tá esperando', any('esperando: 07:00' in x for x in textos()), [x for x in textos() if 'esper' in x or 'atualizado' in x]); foto('0_atualizou'); sh('shell', 'am', 'force-stop', PK)
else: print(sh('install', '-r', 'fio-teste.apk'))
sh('shell', 'input', 'keyevent', '82'); sh('shell', 'am', 'start', '-W', '-n', PK + '/.Tela'); time.sleep(3); foto('1_abriu'); T = textos(); ok('abre', 'Teste do aviso' in T, T[:6])
ok('hora certa já vem liberada', T.count('✓ liberado') >= 1, T.count('✓ liberado')); toca('Liberar'); foto('2_pergunta'); ok('pergunta se pode notificar', toca('Allow|Permitir')); T = textos(); ok('notificar liberado', T.count('✓ liberado') >= 2, T.count('✓ liberado'))
toca('Liberar'); time.sleep(1); foto('3_bateria'); toca('Allow|Permitir'); T = textos(); ok('bateria liberada', T.count('✓ liberado') == 3, T.count('✓ liberado')); foto('4_liberado')
ok('marca em 1 minuto', toca('Me avisa em 1 minuto')); marcou = time.time()
sh('shell', 'input', 'swipe', '500', '1500', '500', '500'); time.sleep(1); T = textos(); ok('anota no diário', any('marquei pra' in x for x in T), [x for x in T if 'marquei' in x][:1]); ok('mostra o fio desenhado', toca('Mostrar o fio desenhado')); foto('5_diario'); time.sleep(1)
sh('shell', 'svc', 'power', 'stayon', 'true'); sh('shell', 'settings', 'put', 'system', 'screen_off_timeout', '600000'); print('senha:', sh('shell', 'locksettings', 'set-pin', PIN).strip()); sh('shell', 'input', 'keyevent', '223'); time.sleep(2); print('dormir:', sh('shell', 'dumpsys', 'battery', 'unplug').strip(), sh('shell', 'dumpsys', 'deviceidle', 'force-idle').strip())
d = ''
while time.time() - marcou < 110:
    d = sh('shell', 'dumpsys', 'notification', '--noredact')
    if 'Foto de teste' in d and PK in d: break
    time.sleep(1)
s = time.time() - marcou; ok('tocou com o celular bloqueado e dormindo', 'Foto de teste' in d, '%.0f s depois de marcar' % s); ok('acordou perto da hora', 55 <= s <= 75, '%.0f s' % s)
time.sleep(2); foto('6_bloqueado_como_ficou'); sh('shell', 'dumpsys', 'deviceidle', 'unforce'); sh('shell', 'dumpsys', 'battery', 'reset'); sh('shell', 'input', 'keyevent', '224'); time.sleep(3); foto('7_tela_bloqueada'); T = textos(); ok('aparece na tela bloqueada, com o texto', 'Foto de teste' in T and any('na hora certa' in x or 's depois' in x for x in T), T[:14]); print('o fio desenhado aparece na trava:', any('10h mercado' in x or 'depois, mercado às 10h' in x for x in T), T[:14]); ok('os dois não viram um monte só', 'Aggregate' not in str(re.findall(r'groupKey=[^\n]*' + re.escape(PK) + r'[^\n]*', sh('shell', 'dumpsys', 'notification', '--noredact')))); print('grupos:', re.findall(r'groupKey=[^\n]*fiodameada[^\n]*', sh('shell', 'dumpsys', 'notification', '--noredact'))[:8])
print('promovida:', re.findall(r'(?:PROMOTED_ONGOING|requestPromotedOngoing[^\n]{0,20}|FLAG_PROMOTED[^\s]*)', d)[:4])
def abre_aviso(nome):
    ref = caixas(nome); b = perto(caixas(rid='expand_button'), ref[0] if ref else None); (bate(b) if b else None); return bool(b)
def fiz_de(nome): # o Fiz logo abaixo desse nome
    ref = caixas(nome); f = [c for c in caixas('Fiz') if ref and c[1] > ref[0][1]]; b = min(f, key=lambda c: c[1]) if f else None; (bate(b) if b else None); return bool(b)
print('abriu o aviso na tela bloqueada:', abre_aviso('Foto de teste')); time.sleep(1); foto('7a_aberto'); T = textos(); ok('Fiz e +10 min aparecem com o celular bloqueado', all(any(x.lower() == y for x in T) for y in ('fiz', '+10 min')), T[:16])
achou = fiz_de('Foto de teste')
print('Fiz direto na tela bloqueada:', achou, textos()[:12] if achou else ''); foto('7b_depois_do_toque')
sh('shell', 'input', 'keyevent', '224'); time.sleep(1); sh('shell', 'wm', 'dismiss-keyguard'); time.sleep(2.5); sh('shell', 'input', 'text', PIN); time.sleep(1); sh('shell', 'input', 'keyevent', '66'); time.sleep(2); sh('shell', 'locksettings', 'clear', '--old', PIN); sh('shell', 'cmd', 'statusbar', 'expand-notifications'); time.sleep(3); foto('8_avisos'); print('na cortina:', textos()[:24])
if not achou:
    ok('o aviso tem Fiz e +10 min', all(any(x.lower() == y for x in textos()) for y in ('fiz', '+10 min')), textos()[:20]); ok('toca em Fiz sem abrir o app', toca('Fiz'))
time.sleep(2); ok('o aviso sai', 'Foto de teste' not in textos())
sh('shell', 'cmd', 'statusbar', 'collapse'); time.sleep(1); sh('shell', 'am', 'start', '-W', '-n', PK + '/.Tela'); time.sleep(2); sh('shell', 'input', 'swipe', '500', '1700', '500', '300'); time.sleep(1); T = textos(); foto('9_no_fim'); ok('o diário conta tudo', any('Fiz às' in x and 'tocou' in x for x in T), [x for x in T if 'tocou' in x][:1])
# a cara do fio: claro e escuro, os dois jeitos, fechado e aberto
def cortina(n): sh('shell', 'cmd', 'statusbar', 'expand-notifications'); time.sleep(2.5); foto(n)
sh('shell', 'cmd', 'uimode', 'night', 'yes'); time.sleep(2); sh('shell', 'am', 'start', '-W', '-n', PK + '/.Tela'); time.sleep(2); sh('shell', 'input', 'swipe', '500', '1500', '500', '900'); time.sleep(1)
if toca('Tirar o fio desenhado'): toca('Mostrar o fio desenhado')
cortina('a_escuro_desenhado'); T = textos(); ab = None
if not any('depois, mercado às 10h' in x for x in T): ab = abre_aviso('Café|10h mercado')
foto('b_escuro_aberto'); f = fiz_de('depois, mercado às 10h'); foto('c_depois_do_fiz'); ok('Fiz no fio anda pra próxima foto', any('depois, almoço às 12h' in x or '12h almoço' in x for x in textos()), textos()[:12])
sh('shell', 'locksettings', 'set-pin', PIN); sh('shell', 'settings', 'put', 'secure', 'lock_screen_lock_after_timeout', '0')
def trava(n): sh('shell', 'cmd', 'statusbar', 'collapse'); sh('shell', 'input', 'keyevent', '223'); time.sleep(4); sh('shell', 'input', 'keyevent', '224'); time.sleep(3); foto(n)
def destrava(): sh('shell', 'wm', 'dismiss-keyguard'); time.sleep(2.5); sh('shell', 'input', 'text', PIN); time.sleep(1); sh('shell', 'input', 'keyevent', '66'); time.sleep(2); sh('shell', 'am', 'start', '-W', '-n', PK + '/.Tela'); time.sleep(2)
trava('d_trava_desenhado'); v = any('12h almoço' in x or 'depois, almoço às 12h' in x for x in textos()); print('o desenhado fica inteiro na trava depois de visto:', v); (None if v else (sh('shell', 'cmd', 'statusbar', 'expand-notifications'), time.sleep(2.5))); print('abre na trava:', abre_aviso('Mercado|12h almoço') if not caixas('depois, almoço às 12h') else 'já aberto'); foto('e_trava_desenhado_aberto'); f = fiz_de('depois, almoço às 12h'); foto('e2_trava_fiz'); ok('Fiz do fio funciona bloqueado', f and any('depois, violão às 17h' in x or '17h violão' in x for x in textos()), textos()[:12]); destrava()
sh('shell', 'input', 'swipe', '500', '900', '500', '1500'); time.sleep(1); toca('Tirar o fio desenhado'); ok('liga o do topo', toca('Mostrar o fio no topo')); cortina('f_escuro_topo'); trava('g_trava_topo'); print('o do topo fica inteiro na trava depois de visto:', any('depois, ' in x for x in textos()), textos()[:10]); destrava(); sh('shell', 'locksettings', 'clear', '--old', PIN)
ns = re.findall(r'NotificationRecord\([^\n]*' + re.escape(PK) + r'[^\n]*id=(\d+)', sh('shell', 'dumpsys', 'notification', '--noredact')); ok('não sobra capa sozinha', '4' not in ns and '5' not in ns, ns)
c = sh('logcat', '-d', '-s', 'AndroidRuntime:E'); ok('sem erro no app', PK not in c, c[-1500:] if PK in c else '')
print('RUIM' if ruim else 'TUDO CERTO', ruim); sys.exit(1 if ruim else 0)
