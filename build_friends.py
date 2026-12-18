# Erzeugt friends/index.html aus index.html (versteckte Testseite, volle Version).
# Nach jeder Änderung an index.html ausführen: python3 build_friends.py
import re
h = open("index.html", encoding="utf-8").read()
for a in ['src="img/', 'src="config.js', 'src="site.js', 'href="site.css', 'href="icon-192.png', 'href="owner-agreement.pdf']:
    h = h.replace(a, a[:a.index('"') + 1] + "../" + a[a.index('"') + 1:])
h = h.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="robots" content="noindex, nofollow">', 1)
open("friends/index.html", "w", encoding="utf-8").write(h)
print("friends/index.html aktualisiert")
