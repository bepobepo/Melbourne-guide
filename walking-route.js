// One short CBD loop. The explore page and the static route page both read this
// list so the stops cannot drift apart. returnsTo is the closing instruction,
// not an extra place.
export const walkingLoop = Object.freeze({
  stops: Object.freeze(['flinders', 'federation', 'hosier', 'cathedral']),
  returnsTo: 'flinders',
});
