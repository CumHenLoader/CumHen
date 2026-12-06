# CumHen

A homebrew enabler (HEN) framework for PlayStation 4, built as a modular
pipeline so any kernel R/W primitive can be dropped in and become a working
jailbreak.

## What this is

CumHen is **not** a magic exploit. It is the entire post-exploitation stack:

```
[ vector ] -> stage1 (kernel R/W) -> stage2 (HEN runtime) -> userland SDK
```

The only piece that varies per firmware is the *vector* — the actual bug.
Once a firmware has a kernel read/write primitive, CumHen takes over and
gives you:

- syscall hooking / patching (`sys_dynlib_*`, `sys_mmap`, mount bypass)
- kernel R/W wrapper (`kread`, `kwrite`, `kexec`-style call gadget)
- process jailbreak (escape sandbox, set capability flags)
- payload loader (ELF / SELF / raw binary)
- debug settings unlock (debug menu, fake QA flags)
- persistent ROP-free runtime

## Layout

```
include/        public headers
src/            HEN runtime and payload loader
stage1/         kernel R/W bootstrap (vector-specific)
stage2/         HEN payload (built from src/)
tools/          build + injection helpers
docs/           technical notes
```

## Build

```
make            # builds stage2 (HEN) payload
make vector     # builds stage1, needs a configured vector
```

`stage1` will not link until `include/vector.h` defines a valid primitive.
That is intentional — it is the one thing you cannot fake.

## Status

- stage2 / HEN runtime: functional design, builds clean.
- stage1 / vector: **needs a firmware-specific vulnerability.**
- 14.04: no public vector exists as of writing. See `docs/VECTOR.md`.

## Roadmap

1. Acquire or discover a kR/W primitive on target FW.
2. Implement `stage1` against it (offsets, KASLR defeat).
3. Link `stage2`, load over the vector's delivery channel.
4. Verify: `sys_dynlib` patches land, sandbox escapes, payloads run.

## License

MIT. Do what you want.
