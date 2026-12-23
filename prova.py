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
def ok(n, c, d=''): print(('OK    ' if c else 'FALHA ') + n, d, flush=True); (None if c else ruim.append(n))
print('android', sh('shell', 'getprop', 'ro.build.version.release').strip(), 'sdk', sh('shell', 'getprop', 'ro.build.version.sdk').strip())
print(sh('install', '-r', 'fio-teste.apk')); sh('shell', 'input', 'keyevent', '82'); sh('shell', 'am', 'start', '-W', '-n', PK + '/.Tela'); time.sleep(3); foto('1_abriu'); T = textos(); ok('abre', 'Teste do aviso' in T, T[:6])
ok('hora certa já vem liberada', T.count('✓ liberado') >= 1, T.count('✓ liberado')); toca('Liberar'); foto('2_pergunta'); ok('pergunta se pode notificar', toca('Allow|Permitir')); T = textos(); ok('notificar liberado', T.count('✓ liberado') >= 2, T.count('✓ liberado'))
toca('Liberar'); time.sleep(1); foto('3_bateria'); toca('Allow|Permitir'); T = textos(); ok('bateria liberada', T.count('✓ liberado') == 3, T.count('✓ liberado')); foto('4_liberado')
ok('marca em 1 minuto', toca('Me avisa em 1 minuto')); marcou = time.time()
sh('shell', 'input', 'swipe', '500', '1500', '500', '500'); time.sleep(1); T = textos(); ok('anota no diário', any('marquei pra' in x for x in T), [x for x in T if 'marquei' in x][:1]); ok('mostra o fio fixo', toca('Mostrar o fio fixo')); foto('5_diario'); time.sleep(1)
sh('shell', 'svc', 'power', 'stayon', 'true'); sh('shell', 'settings', 'put', 'system', 'screen_off_timeout', '600000'); print('senha:', sh('shell', 'locksettings', 'set-pin', PIN).strip()); sh('shell', 'input', 'keyevent', '223'); time.sleep(2); print('dormir:', sh('shell', 'dumpsys', 'battery', 'unplug').strip(), sh('shell', 'dumpsys', 'deviceidle', 'force-idle').strip())
d = ''
while time.time() - marcou < 110:
    d = sh('shell', 'dumpsys', 'notification', '--noredact')
    if 'Foto de teste' in d and PK in d: break
    time.sleep(1)
s = time.time() - marcou; ok('tocou com o celular bloqueado e dormindo', 'Foto de teste' in d, '%.0f s depois de marcar' % s); ok('acordou perto da hora', 55 <= s <= 75, '%.0f s' % s)
time.sleep(2); foto('6_bloqueado_como_ficou'); sh('shell', 'dumpsys', 'deviceidle', 'unforce'); sh('shell', 'input', 'keyevent', '224'); time.sleep(3); foto('7_tela_bloqueada'); T = textos(); ok('aparece na tela bloqueada, com o texto', 'Foto de teste' in T and any('na hora certa' in x or 's depois' in x for x in T), T[:14]); ok('e o fio fixo também', 'Café' in T)
print('promovida:', re.findall(r'(?:PROMOTED_ONGOING|requestPromotedOngoing[^\n]{0,20}|FLAG_PROMOTED[^\s]*)', d)[:4])
def abre_aviso():
    x = tela(); m = re.search(r'resource-id="android:id/expand_button"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', x) or re.search(r'content-desc="Expand"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', x)
    if m: l, c, r, b = map(int, m.groups()); sh('shell', 'input', 'tap', str((l + r) // 2), str((c + b) // 2)); time.sleep(1.5)
    return bool(m)
print('abriu o aviso na tela bloqueada:', abre_aviso()); foto('7a_aberto'); T = textos(); ok('Fiz e +10 min aparecem com o celular bloqueado', all(any(x.lower() == y for x in T) for y in ('fiz', '+10 min')), T[:16])
achou = toca('Fiz') if any(x.lower() == 'fiz' for x in textos()) else False
print('Fiz direto na tela bloqueada:', achou, textos()[:12] if achou else ''); foto('7b_depois_do_toque')
sh('shell', 'input', 'keyevent', '224'); time.sleep(1); sh('shell', 'wm', 'dismiss-keyguard'); time.sleep(2.5); sh('shell', 'input', 'text', PIN); time.sleep(1); sh('shell', 'input', 'keyevent', '66'); time.sleep(2); sh('shell', 'locksettings', 'clear', '--old', PIN); sh('shell', 'cmd', 'statusbar', 'expand-notifications'); time.sleep(3); foto('8_avisos'); print('na cortina:', textos()[:24])
if not achou:
    ok('o aviso tem Fiz e +10 min', all(any(x.lower() == y for x in textos()) for y in ('fiz', '+10 min')), textos()[:20]); ok('toca em Fiz sem abrir o app', toca('Fiz'))
time.sleep(2); ok('o aviso sai', 'Foto de teste' not in textos())
sh('shell', 'cmd', 'statusbar', 'collapse'); time.sleep(1); sh('shell', 'am', 'start', '-W', '-n', PK + '/.Tela'); time.sleep(2); sh('shell', 'input', 'swipe', '500', '1700', '500', '300'); time.sleep(1); T = textos(); foto('9_no_fim'); ok('o diário conta tudo', any('Fiz às' in x and 'tocou' in x for x in T), [x for x in T if 'tocou' in x][:1])
c = sh('logcat', '-d', '-s', 'AndroidRuntime:E'); ok('sem erro no app', PK not in c, c[-1500:] if PK in c else '')
print('RUIM' if ruim else 'TUDO CERTO', ruim); sys.exit(1 if ruim else 0)
