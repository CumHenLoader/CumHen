import numpy as np
import sys

path = r'C:\Users\caleb\Downloads\CumHen\Leaked New Pup\kernel-14.04.bin'
data = np.fromfile(path, dtype=np.uint8)
n = len(data)
base = 0xffffffffca688000

targets = [int(x, 0) for x in sys.argv[1:]] if len(sys.argv) > 1 else [0x1a635a0]

for tgt in targets:
    hits = []
    for ln in (5, 6, 7, 8, 9, 10):
        if n <= ln + 4:
            continue
        s = np.arange(0, n - ln - 4, dtype=np.uint32)
        p = s + np.uint32(ln - 4)
        u = (data[p].astype(np.uint32)
             | (data[p + 1].astype(np.uint32) << 8)
             | (data[p + 2].astype(np.uint32) << 16)
             | (data[p + 3].astype(np.uint32) << 24))
        expect = (np.uint32(tgt) - (s + np.uint32(ln))).astype(np.uint32)
        ok = u == expect
        for v in s[ok][:20]:
            hits.append((int(v), ln))
    print(f'target {tgt:#x}: {len(hits)} hits')
    for s, ln in hits:
        print(f'  file {s:#x} vaddr {base+s:#x} len {ln}')
