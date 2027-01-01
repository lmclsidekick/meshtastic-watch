# Builds the speech codec of Codec2 (LGPL-2.1, https://github.com/drowe67/codec2) to WebAssembly, for voice clips:
# public/vendor/codec2/codec2.wasm. Only needed to rebuild it; Watch itself needs nothing extra.
#
#   python -m pip install --user ziglang        (the Zig C compiler, used for both steps below)
#   git clone --depth 1 --branch 1.2.0 https://github.com/drowe67/codec2.git codec2-src
#   python scripts/build-codec2.py codec2-src public/vendor/codec2 1.2.0
#
# Steps, as Codec2's own CMake build does them: compile generate_codebook for this PC and make the codebook tables
# from src/codebook/*.txt; write codec2/version.h; then compile the speech codec's sources (no modems) as a WASI
# reactor that exports the codec2_* calls the page uses (public/codec2-voice.js).
import os, re, subprocess, sys, tempfile

src, out = sys.argv[1], sys.argv[2]
version = sys.argv[3] if len(sys.argv) > 3 else "1.2.0"
S = os.path.join(src, "src"); D = os.path.join(src, "src", "codebook")
gen = tempfile.mkdtemp(prefix="codec2-gen-")
zig = [sys.executable, "-m", "ziglang"]

# 1. The codebook tables
cm = open(os.path.join(S, "CMakeLists.txt"), encoding="utf-8").read()
sets = {m.group(1): m.group(2).split() for m in re.finditer(r"set\((CODEBOOKS\w*)\s+([^)]*)\)", cm)}
exe = os.path.join(gen, "generate_codebook.exe")
subprocess.run(zig + ["cc", "-O2", "-o", exe, os.path.join(S, "generate_codebook.c")], check=True)
jobs = [("codebook.c", "lsp_cb", "CODEBOOKS"), ("codebookd.c", "lsp_cbd", "CODEBOOKSD"), ("codebookjmv.c", "lsp_cbjmv", "CODEBOOKSJMV"),
        ("codebookge.c", "ge_cb", "CODEBOOKSGE"), ("codebooknewamp1.c", "newamp1vq_cb", "CODEBOOKSNEWAMP1"),
        ("codebooknewamp1_energy.c", "newamp1_energy_cb", "CODEBOOKSNEWAMP1_ENERGY"),
        ("codebooknewamp2.c", "newamp2vq_cb", "CODEBOOKSNEWAMP2"), ("codebooknewamp2_energy.c", "newamp2_energy_cb", "CODEBOOKSNEWAMP2_ENERGY")]
for name, sym, key in jobs:
    files = [f.replace("${D}", D) for f in sets[key]]
    with open(os.path.join(gen, name), "w", encoding="utf-8") as f:
        subprocess.run([exe, sym, *files], check=True, stdout=f)

# 2. codec2/version.h, from cmake/version.h.in
tpl = open(os.path.join(src, "cmake", "version.h.in"), encoding="utf-8").read().replace("#cmakedefine", "#define")
for k, v in zip(("MAJOR", "MINOR", "PATCH"), version.split(".")):
    tpl = tpl.replace(f"@CODEC2_VERSION_{k}@", v)
tpl = tpl.replace("@CODEC2_VERSION@", version)
os.makedirs(os.path.join(gen, "codec2"), exist_ok=True)
open(os.path.join(gen, "codec2", "version.h"), "w", encoding="utf-8").write(tpl)

# 3. The speech codec, as WebAssembly
core = ["codec2.c", "lpc.c", "nlp.c", "postfilter.c", "sine.c", "codec2_fft.c", "kiss_fft.c", "kiss_fftr.c", "interp.c",
        "lsp.c", "mbest.c", "newamp1.c", "newamp2.c", "phase.c", "quantise.c", "pack.c"]
core = [os.path.join(S, c) for c in core if os.path.exists(os.path.join(S, c))]
exports = ["codec2_create", "codec2_destroy", "codec2_encode", "codec2_decode", "codec2_bytes_per_frame",
           "codec2_samples_per_frame", "malloc", "free"]
os.makedirs(out, exist_ok=True)
wasm = os.path.join(out, "codec2.wasm")
subprocess.run(zig + ["cc", "-target", "wasm32-wasi", "-mexec-model=reactor", "-O2", "-DNDEBUG", "-w", "-I", S, "-I", gen,
    *core, *[os.path.join(gen, n) for n, _, _ in jobs], "-o", wasm, "-Wl,--strip-all",
    *[f"-Wl,--export={e}" for e in exports]], check=True)
print("built", wasm, os.path.getsize(wasm), "bytes")
