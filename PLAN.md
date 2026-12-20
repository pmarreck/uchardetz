# PLAN

## Detector accuracy
- Compare whole files with 1, 7, 4096 and 65536 byte chunks before changing streaming behavior. Check split UTF-16 BOMs and clear provisional ASCII when high bytes arrive after 64 KiB. (impact: 5, exposure: 5, upfront: 5, carrying: 2, id: 01a293cc89807097b1d38a6a6d3672fe)
- Evaluate strict UTF-8 preference on short Turkish text and accidental UTF-8 in legacy encodings against the chardetz accuracy corpus before changing outputs. (impact: 5, exposure: 5, upfront: 6, carrying: 3, id: 01a293cc8a7d7823a68b8cacc6947de1)
