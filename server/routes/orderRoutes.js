const express = require("express");
const {
  openOrder,
  getActiveOrders,
  getOrderSummary,
  updateTotalTables,
  getIncomeByDayList,
  getIncomeByDate,
  getItemsPerformance,
  addOrderItem,
  updateOrderItemStatus,
  cancelOrder,
  completeOrder,
  getOrderById
} = require("../controllers/orderController");

const router = express.Router();

router.get("/active", getActiveOrders);
router.get("/summary", getOrderSummary);
router.patch("/tables", updateTotalTables);
router.get("/income/days", getIncomeByDayList);
router.get("/income/day/:dateKey", getIncomeByDate);
router.get("/performance/items", getItemsPerformance);
router.get("/:id", getOrderById);
router.post("/open", openOrder);
router.post("/:id/items", addOrderItem);
router.patch("/:id/items/:itemId/status", updateOrderItemStatus);
router.patch("/:id/cancel", cancelOrder);
router.patch("/:id/complete", completeOrder);

module.exports = router;
