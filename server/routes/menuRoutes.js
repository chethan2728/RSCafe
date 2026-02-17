const express = require("express");
const {
  getAllMenuItems,
  getTodaysMenu,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem
} = require("../controllers/menuController");

const router = express.Router();

router.get("/", getAllMenuItems);
router.get("/today", getTodaysMenu);
router.post("/", createMenuItem);
router.put("/:id", updateMenuItem);
router.delete("/:id", deleteMenuItem);

module.exports = router;
