/** Supported axes correspond to inputs actually consumed by each authoritative grader. */
export const sweepAxes: Readonly<Record<string,Readonly<Record<string,readonly number[]>>>> = {
  'A05-code': {stride:[1,4,16,32]},
  'B05-code': {tile_size:[4,8,16]},
  'D02-code': {world_size:[2,3,4]},
  'D04-code': {world_size:[2,3,4]},
  'D05-code': {world_size:[2,3,4]},
  'E01-code': {seq_len:[16,48,96]},
  'F01-code': {batch_size:[1,4,16,32]},
}
