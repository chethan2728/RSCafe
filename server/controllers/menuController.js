const MenuItem = require("../models/MenuItem");

const getAllMenuItems = async (_req, res) => {
  try {
    const items = await MenuItem.find().sort({ createdAt: -1 });
    return res.status(200).json(items);
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch menu items." });
  }
};

const getTodaysMenu = async (_req, res) => {
  try {
    const items = await MenuItem.find({ availableToday: true }).sort({ category: 1, name: 1 });
    return res.status(200).json(items);
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch today's menu." });
  }
};

const createMenuItem = async (req, res) => {
  try {
    const newItem = await MenuItem.create(req.body);
    return res.status(201).json(newItem);
  } catch (error) {
    return res.status(400).json({ message: "Failed to create menu item.", error: error.message });
  }
};

const updateMenuItem = async (req, res) => {
  try {
    const { id } = req.params;
    const updatedItem = await MenuItem.findByIdAndUpdate(id, req.body, {
      new: true,
      runValidators: true
    });

    if (!updatedItem) {
      return res.status(404).json({ message: "Menu item not found." });
    }

    return res.status(200).json(updatedItem);
  } catch (error) {
    return res.status(400).json({ message: "Failed to update menu item.", error: error.message });
  }
};

const deleteMenuItem = async (req, res) => {
  try {
    const { id } = req.params;
    const deletedItem = await MenuItem.findByIdAndDelete(id);

    if (!deletedItem) {
      return res.status(404).json({ message: "Menu item not found." });
    }

    return res.status(200).json({ message: "Menu item deleted successfully." });
  } catch (error) {
    return res.status(500).json({ message: "Failed to delete menu item." });
  }
};

module.exports = {
  getAllMenuItems,
  getTodaysMenu,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem
};
