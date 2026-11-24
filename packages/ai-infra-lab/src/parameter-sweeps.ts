/** Parameters consumed by the corresponding authoritative exercise oracle. */
export const sweepAxes: Readonly<Record<string,Readonly<Record<string,readonly number[]>>>> = {
  'A05-code': {stride:[1,4,16,32]},
  'B05-code': {tile_size:[4,8,16]},
  'D02-code': {world_size:[2,3,4]},
  'D04-code': {world_size:[2,3,4]},
  'D05-code': {world_size:[2,3,4]},
  'E01-code': {seq_len:[16,48,96]},
  'N01-code': {chunk_size:[8,16,32,64]},
  'P03-code': {num_sms:[32,64,80,108]},
  'T03-code': {max_regs:[8,12,16,24]},
  'W02-code': {nprobe:[1,2,4,8]},
  'I03-code': {group_size:[32,64,128]},
  'J01-code': {draft_gamma:[1,3,5,7]},
  'K01-code': {pack_capacity:[64,128,256]},
  'L04-code': {block_m:[16,32,64]},
  'F01-code': {batch_size:[1,4,16,32]},
}
