import mongoose from "mongoose";

// A Mongoose schema is the blueprint for ONE saved Common Ground profile.
const profileSchema = new mongoose.Schema({
  // browserId identifies a local test browser. This is NOT secure authentication.
  browserId: { type: String, required: true, unique: true, trim: true },
  name: { type: String, required: true, trim: true, maxlength: 30 },
  emoji: { type: String, required: true },
  foods: {
    type: [String],
    required: true,
    validate: {
      validator: a => Array.isArray(a) && a.length === 3 &&
        a.every(x => typeof x === "string" && x.trim().length > 0 && x.trim().length <= 40) &&
        new Set(a.map(x => x.trim().toLocaleLowerCase())).size === 3,
      message: "Choose three different foods (40 characters or fewer each)."
    }
  }
}, { timestamps: true });

export default mongoose.model("Profile", profileSchema);
