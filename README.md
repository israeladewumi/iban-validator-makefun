[![make.fun bounty](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/competitions/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/israeladewumi/iban-validator-makefun/rank.svg)](https://make.fun/competitions/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/israeladewumi/iban-validator-makefun/reward.svg)](https://make.fun/competitions/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

Bounty: https://make.fun/competitions/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9

# Bulk IBAN checksum validator

Fast bulk IBAN validator in Node. Reads one candidate IBAN per line from the input directory and writes `CC VALID` or `CC INVALID` per line to the output directory (`XX INVALID` when fewer than two leading ASCII letters remain after spaces are stripped).

Method: one pass over the input bytes with byte-class tables, no split, regex or BigInt. Spaces are skipped and lower case upper-cased as bytes arrive; the mod-97 remainder accumulates over the body first and is combined with the first four characters at the newline; a line that is already decided is skipped to its newline with a native memchr. Answers are written as bytes into one preallocated buffer with a single write.
