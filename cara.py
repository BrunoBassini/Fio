#!/usr/bin/env python3
"""Só tira foto das caras do fio no aviso, sem provar o resto. Roda quando a mensagem do commit tem [cara]."""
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

print(sh('install', '-r', 'fio-teste.apk')); sh('shell', 'pm', 'grant', PK, 'android.permission.POST_NOTIFICATIONS'); sh('shell', 'svc', 'power', 'stayon', 'true'); sh('shell', 'cmd', 'uimode', 'night', 'yes'); sh('shell', 'input', 'keyevent', '82')
sh('shell', 'am', 'start', '-W', '-n', PK + '/.Tela'); time.sleep(4)
def poe(m): sh('shell', 'cmd', 'statusbar', 'collapse'); time.sleep(1); sh('shell', 'am', 'start', '-W', '-n', PK + '/.Tela', '--ei', 'caras', str(m)); time.sleep(3)
def cortina(n): sh('shell', 'cmd', 'statusbar', 'expand-notifications'); time.sleep(3); foto(n)
poe(2 + 4); cortina('1_foto_no_canto'); poe(8 + 16 + 32); cortina('2_linha_torcida')
for m in range(1, 6): poe(1 << m); cortina('cara%d' % m)
print(re.findall(r'flags=[^\n]*PROMOTED[^\n]*', sh('shell', 'dumpsys', 'notification', '--noredact'))[:3])
print('senha:', sh('shell', 'locksettings', 'set-pin', PIN).strip()); sh('shell', 'settings', 'put', 'secure', 'lock_screen_lock_after_timeout', '0')
poe(2); cortina('x'); sh('shell', 'cmd', 'statusbar', 'collapse'); sh('shell', 'input', 'keyevent', '223'); time.sleep(4); sh('shell', 'input', 'keyevent', '224'); time.sleep(3); foto('trava1')
c = sh('logcat', '-d', '-s', 'AndroidRuntime:E'); print(c[-1500:])
