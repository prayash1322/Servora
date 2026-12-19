export const normalizeAddress = value => value.normalize('NFC').trim().replace(/\s+/gu, ' ')

export function addressError(value) {
  const line = normalizeAddress(value)
  if (!line || line.length > 300 || !/^[\p{L}\p{M}\p{Nd} ,.'’()/#&:+\-–]+$/u.test(line)) {
    return 'Use letters, numbers and address punctuation only.'
  }
  const words = line.toLowerCase().match(/\p{L}[\p{L}\p{M}]*/gu) ?? []
  const names = words.filter(word => !/^(flat|house|room|plot|unit|no|number|floor|block|apt|road|street|near)$/u.test(word)
    && new Set(word.match(/\p{L}/gu)).size >= 2)
  const numbered = /\p{Nd}/u.test(line)
  if (line.length < 8 || !names.length || (!numbered && (words.length < 3 || new Set(names).size < 2))) {
    return 'Add your flat or house number and building or street name. For a named home, include the locality.'
  }
  return ''
}

export function cityError(value) {
  const city = normalizeAddress(value)
  return city.length <= 80 && /^\p{L}[\p{L}\p{M} .’'-]*$/u.test(city)
    && new Set(city.toLowerCase().match(/\p{L}/gu)).size >= 2 ? '' : 'Enter a valid city name.'
}

export function pinError(value) {
  return /^[1-9][0-9]{5}$/.test(value) ? '' : 'Enter a six-digit PIN code starting with 1 to 9.'
}
