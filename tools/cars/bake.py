"""Writes js/cardata.js. Run: MESHOPT=/dir/with/node_modules/ python3 bake.py [car ids]   (needs numpy scipy scikit-image shapely, npm meshoptimizer)"""
import sys, json, os, importlib
from concurrent.futures import ProcessPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
IDS = ['mx5', 'ctr', 'gt3', 'gtr', 'sup', 'drf', 'mus', 'cin']; OUT = os.path.join(HERE, '../../js/cardata.js')
def one(i): return i, importlib.import_module('car_' + i).Body().bake()
if __name__ == '__main__':
    old = json.loads(open(OUT).read().split('=', 1)[1].rstrip(';\n')) if os.path.exists(OUT) else {}
    with ProcessPoolExecutor(3) as e: old.update(dict(e.map(one, sys.argv[1:] or IDS)))
    open(OUT, 'w').write('window.CARDATA=' + json.dumps({k: old[k] for k in IDS if k in old}, separators=(',', ':')) + ';\n'); print('KB', os.path.getsize(OUT) // 1024)
