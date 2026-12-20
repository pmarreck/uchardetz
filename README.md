# uchardetz

Find a text file’s likely encoding before you open or convert it. Run `uchardet` on files or standard input, or link the C library from Zig. This fork builds both with Zig 0.16. Try the five UTF-8 bytes for “Café” after `nix build`.

```console
$ printf 'Caf\303\251' | ./result/bin/uchardet
UTF-8
```

The last two bytes, `C3 A9`, encode **é**. A single `E9` can spell the same letter in several legacy encodings. Treat the result as a guess. Check the decoded text against a known word before converting a file.

[Try the interactive README](https://pmarreck.github.io/uchardetz/README.html) — compare six sample files and see how the guess changes one byte at a time.

[![Mechatron Prime CI](https://img.shields.io/endpoint?url=https%3A%2F%2Fthelio-nixos.tail66c90.ts.net%2Fbadges%2Fuchardetz.json&style=for-the-badge)](https://thelio-nixos.tail66c90.ts.net/mechatron-prime/)

## Build and run

From a clone with Nix flakes enabled, build the CLI and libraries and run the native tests.

```sh
nix build
./result/bin/uchardet test/ja/utf-8.txt
./result/bin/uchardet --help
```

For development, run `nix develop`, then `zig build` or `zig build test`. Zig installs to `zig-out/`. The Nix build exposes the same files under `result/`, including `lib/libuchardet-static.a`, the shared library and `include/uchardet/uchardet.h`. Cross-compile with `nix build .#aarch64-macos`, or choose `aarch64-linux`, `x86_64-linux`, `aarch64-windows` or `x86_64-windows`.

## Link from Zig

Replace `<commit>` with a full commit ID. Zig records the dependency and its content hash in your project’s `build.zig.zon`.

```sh
zig fetch --save=uchardetz 'https://github.com/pmarreck/uchardetz/archive/<commit>.tar.gz'
```

Link the static artifact in your `build.zig`.

```zig
const dep = b.dependency("uchardetz", .{
    .target = target,
    .optimize = optimize,
});
your_module.linkLibrary(dep.artifact("uchardet-static"));
```

The [C API](src/uchardet.h) returns an empty string when it cannot identify an encoding. Feed the first block together when possible. Splitting a byte order mark across calls can change the result.

[Build the interactive README locally](doc/pages.md) with `nix build .#pages`.

## About this fork

[Peter Marreck](https://github.com/pmarreck) added Zig and Nix builds, localized CLI messages and detection fixes to [BYVoid/uchardet](https://github.com/BYVoid/uchardet). The upstream project moved to [freedesktop.org](https://www.freedesktop.org/wiki/Software/uchardet/). See [COPYING](COPYING) and the license notices in the source files.

<details>
<summary>Detection fixes and test cases</summary>

| Test | Was returning | Root cause | Fix |
|------|--------------|------------|-----|
| `da/iso-8859-1` | `ISO-8859-15` | Identical confidence scores; ISO-8859-15 prober ran first, winning ties | Swapped Danish prober order so ISO-8859-1 (older, more common) wins ties |
| `da/iso-8859-15` | *(skipped)* | Byte `0xA4` (Euro sign in 8859-15, currency sign in 8859-1) mapped to `SYM` in both models, so they scored identically | Marked `0xA4` as `ILL` in the ISO-8859-1 map -- the currency sign (¤) is essentially never used in real text. When `0xA4` appears, the 8859-1 prober now bails, letting 8859-15 win |
| `es/iso-8859-15` | `ISO-8859-1` | Same `0xA4` ambiguity as Danish | Same `ILL` fix applied to the Spanish ISO-8859-1 map (also applied proactively to French and German maps) |
| `he/iso-8859-8` | `WINDOWS-1255` | **The test data itself was wrong.** It contained logically-ordered Hebrew (final-form letters at word endings), which the prober correctly identifies as Windows-1255. ISO-8859-8 is a *visual* encoding | Replaced test file with visually-ordered Hebrew (byte-reversed runs within lines), giving the final-letter analyzer a clear visual-order signal |
| `ja/utf-16le` | `unknown` | No BOM present. The detector only recognized UTF-16 via BOM (`FE FF` / `FF FE`). Without one, data fell through to charset probers that all scored below threshold | Added a heuristic null-byte pattern detector: scans the first 256 bytes for alternating nulls. >20% nulls at even byte positions with <5% at odd = UTF-16BE; the inverse = UTF-16LE |
| `ja/utf-16be` | `unknown` | Same as above | Same heuristic, opposite null-byte pattern |

</details>

## Translations

[English](README.md) | [العربية](i18n/README.ar.md) | [Azərbaycan](i18n/README.az.md) | [বাংলা](i18n/README.bn.md) | [Deutsch](i18n/README.de.md) | [Ελληνικά](i18n/README.el.md) | [Español](i18n/README.es.md) | [فارسی](i18n/README.fa.md) | [Français](i18n/README.fr.md) | [עברית](i18n/README.he.md) | [हिन्दी](i18n/README.hi.md) | [Magyar](i18n/README.hu.md) | [Italiano](i18n/README.it.md) | [日本語](i18n/README.ja.md) | [ភាសាខ្មែរ](i18n/README.km.md) | [한국어](i18n/README.ko.md) | [ਪੰਜਾਬੀ](i18n/README.pa.md) | [Polski](i18n/README.pl.md) | [پښتو](i18n/README.ps.md) | [Português (BR)](i18n/README.pt_br.md) | [Română](i18n/README.ro.md) | [Русский](i18n/README.ru.md) | [Kiswahili](i18n/README.sw.md) | [தமிழ்](i18n/README.ta.md) | [ไทย](i18n/README.th.md) | [Türkçe](i18n/README.tr.md) | [Українська](i18n/README.uk.md) | [اردو](i18n/README.ur.md) | [Tiếng Việt](i18n/README.vi.md) | [简体中文](i18n/README.zh_hans.md)
