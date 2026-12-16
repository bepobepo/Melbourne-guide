// Fixed QR Model 2, version 4-M, byte mode. The longest public walk URL
// fits in 62 bytes. The two 32-byte blocks each get 18 parity bytes.
function multiply(a, b) {
  let out = 0
  while (b) {
    if (b & 1) out ^= a
    a = (a << 1) ^ (a & 128 ? 0x11d : 0)
    b >>= 1
  }
  return out
}

function parity(block) {
  let divisor = [1]
  for (let i = 0, root = 1; i < 18; i++, root = multiply(root, 2)) {
    divisor = [...divisor, 0].map((x, j) => j ? x ^ multiply(divisor[j-1], root) : x)
  }
  const work = block.concat(Array(18).fill(0))
  for (let i = 0; i < block.length; i++) {
    const lead = work[i]
    divisor.forEach((k, j) => { work[i + j] ^= multiply(k, lead) })
  }
  return work.slice(block.length)
}

function codewords(url) {
  const bytes = new TextEncoder().encode(url)
  if (bytes.length > 62) throw new RangeError('Route exceeds QR capacity')
  // Four mode bits, eight length bits, payload and four zero end bits.
  const data = [0x40 | bytes.length >> 4]
  let previous = bytes.length
  for (const byte of bytes) {
    data.push((previous & 15) << 4 | byte >> 4)
    previous = byte
  }
  data.push((previous & 15) << 4)
  for (let pad = 0; data.length < 64; pad++) data.push(pad % 2 ? 0x11 : 0xec)
  const a = data.slice(0, 32), b = data.slice(32)
  const left = a.concat(parity(a)), right = b.concat(parity(b))
  return left.flatMap((x,i) => [x, right[i]])
}

export function matrix(url) {
  const bytes = codewords(url)
  const cells = Array.from({length:33}, () => Array(33).fill(null))
  for (let n = 0; n < 33; n++) cells[n][6] = cells[6][n] = n % 2 === 0
  // Three finder patterns with white separators, one alignment pattern.
  for (const [x,y,size] of [[3,3,4],[29,3,4],[3,29,4],[26,26,2]]) {
    for (let i = -size; i <= size; i++) for (let j = -size; j <= size; j++) {
      const d = Math.max(Math.abs(i),Math.abs(j))
      if (cells[y+i] && x+j >= 0 && x+j < 33) {
        cells[y+i][x+j] = size === 4 ? d !== 4 && d !== 2 : d !== 1
      }
    }
  }
  // Format bits for level M, mask zero.
  for (let n = 0; n < 15; n++) {
    const bit = Boolean((0x5412 >> n) & 1)
    if (n < 8) cells[8][32-n] = bit
    else cells[18+n][8] = bit
    if (n < 8) cells[n < 6 ? n : n+1][8] = bit
    else cells[8][n === 8 ? 7 : 14-n] = bit
  }
  cells[25][8] = true
  let index = 0, upward = true
  for (let right = 32; right > 0; right -= 2) {
    if (right === 6) right--
    for (let row = 0; row < 33; row++) {
      const y = upward ? 32-row : row
      for (const x of [right,right-1]) {
        if (cells[y][x] !== null) continue
        const bit = (bytes[index >> 3] >> (7 - index % 8)) & 1
        cells[y][x] = Boolean(bit) !== ((y+x) % 2 === 0)
        index++
      }
    }
    upward = !upward
  }
  return cells
}

export function qr(url) {
  const path = matrix(url).map((row,y) =>
    row.map((on,x) => on ? `M${x} ${y}h1v1h-1z` : '').join('')
  ).join('')
  return `<svg aria-hidden="true" viewBox="-4 -4 41 41" width="164" height="164" shape-rendering="crispEdges"><rect x="-4" y="-4" width="41" height="41" fill="white"/><path d="${path}" fill="#10271e"/></svg>`
}
