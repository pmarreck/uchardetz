// Only the detector's C API is called. No host files, clocks or stdio.
export async function detector(bytes) {
  const unavailable = () => { throw new Error('Unexpected WASI call') }
  const { instance } = await WebAssembly.instantiate(bytes, {
    wasi_snapshot_preview1: {
      fd_write: unavailable, fd_seek: unavailable, fd_close: unavailable, proc_exit: unavailable,
    },
  })
  const api = instance.exports
  api._initialize?.()
  return input => {
    const p = api.malloc(input.length)
    const handle = api.uchardet_new()
    try {
      new Uint8Array(api.memory.buffer, p, input.length).set(input)
      if (api.uchardet_handle_data(handle, p, input.length)) throw Error('Detection failed')
      api.uchardet_data_end(handle)
      const label = new Uint8Array(api.memory.buffer, api.uchardet_get_charset(handle))
      return new TextDecoder().decode(label.subarray(0, label.indexOf(0))) || 'unknown'
    } finally {
      api.uchardet_delete(handle)
      api.free(p)
    }
  }
}
