const mongoose = require("mongoose");

function connectDB(uri) {
  return mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
}

module.exports = connectDB;
