"""Rebuilds every diagram: python3 docs/diagrams/source/build_all.py"""
import glob, os, runpy
here = os.path.dirname(os.path.abspath(__file__))
for script in sorted(glob.glob(os.path.join(here, "build_*.py"))):
    if os.path.basename(script) != "build_all.py":
        runpy.run_path(script, run_name="__main__")
        print("built", os.path.basename(script)[6:-3])
