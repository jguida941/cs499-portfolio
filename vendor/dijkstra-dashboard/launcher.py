# Starts the Dijkstra Path Visualizer inside the page through its embedding entry point
# (dijkstra_dashboard.web, added by the patch beside this file). Runs in the browser only.
import glob
import sys

sys.path.insert(0, "/app/src")

from PyQt6.QtGui import QFont, QFontDatabase

from dijkstra_dashboard.web import start_embedded


def _fonts(app):
    # The browser build has no system fonts. Fonts are added only when Qt reports none of its own.
    if QFontDatabase.families():
        return
    added = []
    for path in sorted(glob.glob("/app/fonts/*.ttf")):
        added.extend(QFontDatabase.applicationFontFamilies(QFontDatabase.addApplicationFont(path)))
    if "DejaVu Sans" in added:
        app.setFont(QFont("DejaVu Sans", 10))


app, window = start_embedded(before_window=_fonts)
