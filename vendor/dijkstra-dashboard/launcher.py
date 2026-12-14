# Starts the Dijkstra Path Visualizer inside the page through its embedding entry point
# (dijkstra_dashboard.web, added by the patch beside this file). Runs in the browser only.
import glob
import json
import sys

sys.path.insert(0, "/app/src")

from PyQt6.QtGui import QFont, QFontDatabase

from dijkstra_dashboard.core.graph import Graph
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


# Seed this window once from the same inputs as the lightweight illustration.
# Qt owns all subsequent edits and the application computes every search.
data = json.loads(panel_input)
graph = Graph(directed=False)
for name, (x, y) in data["nodes"].items():
    graph.add_node(node_id=name, label=name, x=x, y=y)
for a, b, weight in data["edges"]:
    graph.add_edge(a, b, weight)
window.graph_view.set_graph(graph)
controls = window.controls_panel
controls.start_combo.setCurrentIndex(controls.start_combo.findData(data["start"]))
controls.target_combo.setCurrentIndex(controls.target_combo.findData(data["target"]))
previous_choice = None
panel_pause = window.playback.pause


def panel_invoke(command):
    buttons = {"run": controls.run_button, "step": controls.step_button, "reset": controls.reset_button}
    buttons[command].click()


def _ready(*_):
    panel_report("Choose Run or Step.")


def panel_open(choice):
    """Keep app edits and playback position unless the visitor switches goals."""
    global previous_choice
    if choice != previous_choice:
        key = {"fare": "dijkstra", "stops": "bfs"}[choice]
        index = controls.algorithm_combo.findData(key)
        if index < 0:
            raise ValueError("Route algorithm unavailable")
        window.reset_visualization()
        controls.algorithm_combo.setCurrentIndex(index)
        previous_choice = choice
        _ready()


def _finished(summary):
    if summary["error"] or not summary["path"]:
        panel_report(summary["error"] or "No path found.")
        return
    path = " → ".join(window.graph_view.label_lookup(node) for node in summary["path"])
    value = summary["distance"]
    if summary["algorithm"] == "bfs":
        measure = f"{value:g} hop" + ("" if value == 1 else "s")
    else:
        measure = f"cost {value:g}"
    panel_report(f"{path} · {measure}")


def _frame(frame):
    if not frame.is_final and not window.playback.is_playing:
        panel_report(f"Step {frame.index} of {frame.total}")


def _playing(playing):
    if playing:
        panel_report("Running search…")
    elif window.playback.is_loaded:
        panel_report("Playback paused.")


window.playback.frame_changed.connect(_frame)
window.playback.playing_changed.connect(_playing)
window.playback.run_finished.connect(_finished)
window.playback.run_error.connect(panel_report)
window.graph_view.graph_changed.connect(_ready)
controls.reset_button.clicked.connect(_ready)
