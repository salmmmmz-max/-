"""Second look at every region, by eye, before any model was run on these photos.
Keys are photo.region. A region the second look could not confirm becomes 'unsure' and is used nowhere."""
SECOND = {
 # not confirmed at this resolution, too dark, blurred, or could be two things
 **{k: 'unsure' for k in '''28.0 28.1 48.3 7.2 74.0 80.1 80.2 5.1 20.0 20.1 30.0 30.1 41.0 66.1 69.1 81.2
    5.2 20.2 44.1 45.2 53.0 26.0 16.0 20.3 15.0 11.1 51.2 52.2 67.2 68.1 69.0 75.0 75.1 14.2'''.split()},
 '53.2': 'damp',      # run-off streaks, no lifted film
}
# plaster or stone lost to depth. The photo cannot tell old stone walls from concrete, so 'peel' is accepted too.
ACCEPT = {'peel': ['peel'], 'crack': ['crack'], 'damp': ['stain', 'efflorescence', 'mold'], 'spall': ['spall', 'peel'], 'sound': []}
# impact marks on Failaka walls: a visible defect, but not one of the five classes in this batch
IMPACT = '44.0 44.2 46.0 46.1 49.0 49.1'.split()
VILLAGE = {34: 'qa-jumail', 63: 'qa-jumail', 77: 'om-salalah', 80: 'om-salalah', 36: 'qa-ummsalal', 56: 'qa-ummsalal', 14: 'qa-ummsalal'}
