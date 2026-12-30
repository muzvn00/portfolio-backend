const mongoose = require("mongoose");

// One collection each, one row for each thing the site shows.
const collections = ["projects", "skills", "about"];

const last = (row) => (typeof row.order === "number" ? row.order : Infinity);
// Rows without an order come last, in the order they were added.
const byOrder = (a, b) => (last(a) === last(b) ? 0 : last(a) - last(b));

module.exports = {
  getContent: async (req, res) => {
    try {
      const rows = await Promise.all(
        collections.map((name) =>
          mongoose.connection.db.collection(name).find().sort({ _id: 1 }).limit(200).toArray()
        )
      );
      const content = {};
      collections.forEach((name, index) => {
        content[name] = rows[index].sort(byOrder).map(({ _id, order, ...row }) => row);
      });
      return res.json(content);
    } catch (error) {
      console.log("Could not read the content", error.name);
      return res.status(503).json({ message: "The content is unavailable." });
    }
  },
};
