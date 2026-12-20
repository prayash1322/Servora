function matches(document, filter) {
  return Object.entries(filter).every(([key, value]) => {
    if (key === "$or") return value.some(branch => matches(document, branch));
    if (key.includes(".")) return matches({ field: key.split(".").reduce((row, part) => row?.[part], document) }, { field: value });
    if (value?.$gt) return document[key] > value.$gt;
    if (value?.$lte) return document[key] <= value.$lte;
    if (value?.$in) return value.$in.includes(document[key]);
    return value === null ? document[key] == null : document[key] === value;
  });
}

function bookingStore(bookings) {
  return {
    async findById(id) { return bookings.find((booking) => booking._id === id); },
    findOne(filter) {
      return {
        select() { return this; },
        async lean() { return bookings.find((booking) => matches(booking, filter)); },
      };
    },
    async findOneAndUpdate(filter, update) {
      const booking = bookings.find((item) => matches(item, filter));
      if (!booking) return null;
      Object.assign(booking, update.$set);
      for (const key of Object.keys(update.$unset ?? {})) delete booking[key];
      const history = update.$push?.statusHistory;
      if (history) (booking.statusHistory ??= []).push(...(history.$each || [history]));
      return booking;
    },
    find(filter) {
      const matching = bookings.filter((booking) => matches(booking, filter));
      let skip = 0;
      let limit = matching.length;
      return {
        select() { return this; },
        sort() { matching.sort((a, b) => b._id.localeCompare(a._id)); return this; },
        skip(value) { skip = value; return this; },
        limit(value) { limit = value; return this; },
        async lean() { return matching.slice(skip, skip + limit); },
      };
    },
    async countDocuments(filter) { return bookings.filter((booking) => matches(booking, filter)).length; },
  };
}

module.exports = bookingStore;
