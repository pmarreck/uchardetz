{ pkgs, zig, source, native }:
let
  ghostty = pkgs.fetchurl {
    url = "https://registry.npmjs.org/ghostty-web/-/ghostty-web-0.4.0.tgz";
    hash = "sha256-kL9HO2x/Q6teUu6Y2CleBPscawe5KOl5VInfHoy4gC4=";
  };
  wasm = pkgs.runCommand "uchardet.wasm" { nativeBuildInputs = [ zig ]; } ''
    export XDG_CACHE_HOME="$TMPDIR"
    export ZIG_LOCAL_CACHE_DIR="$TMPDIR/zig-cache"
    cd ${source}
    zig c++ -target wasm32-wasi -mexec-model=reactor -Oz -s -fno-exceptions -Isrc \
      -Wl,--export=malloc,--export=free,--export=uchardet_new,--export=uchardet_delete \
      -Wl,--export=uchardet_handle_data,--export=uchardet_data_end,--export=uchardet_get_charset \
      src/*.cpp src/LangModels/*.cpp -o "$out"
  '';
in pkgs.runCommand "uchardetz-pages" {
  nativeBuildInputs = [ pkgs.nodejs pkgs.pandoc pkgs.librsvg ];
  FONTCONFIG_FILE = pkgs.makeFontsConf { fontDirectories = [ pkgs.dejavu_fonts ]; };
  passthru = { inherit wasm; };
} ''
  export XDG_CACHE_HOME="$TMPDIR"
  tar -xzf ${ghostty}
  node ${./.}/test.mjs ${wasm} ${native}/bin/uchardet
  mkdir "$out"
  z=${zig}/lib/zig
  cat ${../COPYING} package/LICENSE "$z"/libcxx{,abi}/LICENSE.TXT \
    "$z"/libc/wasi/LICENSE* "$z"/libc/wasi/libc-bottom-half/cloudlibc/LICENSE \
    "$z"/libc/wasi/libc-top-half/musl/COPYRIGHT > notices
  node ${./.}/generate.mjs ${../README.md} ${wasm} "$out" ${native}/bin/uchardet
''
