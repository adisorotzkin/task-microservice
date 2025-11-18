function validateTask(req, res, next) {
  const task = req.body;

  if (!task || typeof task.message !== "string") {
    return res.status(400).json({ error: "Invalid task format" });
  }

  next();
}

module.exports = validateTask;
