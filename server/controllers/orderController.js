const MenuItem = require("../models/MenuItem");
const Order = require("../models/Order");
const CafeConfig = require("../models/CafeConfig");

const getDateKey = () => new Date().toISOString().slice(0, 10);
const getConfiguredTotalTables = async () => {
  const defaultTables = Number(process.env.TOTAL_TABLES || 12);
  const config = await CafeConfig.findOne({ name: "main" }).lean();
  return Number(config?.totalTables || defaultTables);
};

const recalculateOrderTotals = (order) => {
  const subtotal = order.items.reduce((acc, item) => acc + item.price * item.quantity, 0);
  order.subtotal = Number(subtotal.toFixed(2));
  order.total = Number(subtotal.toFixed(2));
};

const openOrder = async (req, res) => {
  try {
    const tableNumber = Number(req.body.tableNumber);
    const totalTables = await getConfiguredTotalTables();

    if (!tableNumber || tableNumber < 1) {
      return res.status(400).json({ message: "A valid table number is required." });
    }
    if (tableNumber > totalTables) {
      return res.status(400).json({
        message: `Only tables 1 to ${totalTables} can be booked based on current table settings.`
      });
    }

    const alreadyOpen = await Order.findOne({ tableNumber, status: "OPEN" });
    if (alreadyOpen) {
      return res.status(409).json({ message: `Table ${tableNumber} already has an active order.` });
    }

    const orderDateKey = getDateKey();
    const todayOrderCount = await Order.countDocuments({ orderDateKey });

    const order = await Order.create({
      orderNumber: todayOrderCount + 1,
      orderDateKey,
      tableNumber,
      status: "OPEN"
    });

    return res.status(201).json(order);
  } catch (error) {
    return res.status(500).json({ message: "Failed to open new order." });
  }
};

const getActiveOrders = async (_req, res) => {
  try {
    const orders = await Order.find({ status: "OPEN" }).sort({ createdAt: -1 });
    return res.status(200).json(orders);
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch active orders." });
  }
};

const getOrderSummary = async (_req, res) => {
  try {
    const totalTables = await getConfiguredTotalTables();
    const orderDateKey = getDateKey();

    const [occupiedTablesSet, todayOrders, incomeResult] = await Promise.all([
      Order.distinct("tableNumber", { status: "OPEN" }),
      Order.countDocuments({ orderDateKey }),
      Order.aggregate([
        { $match: { orderDateKey, status: "COMPLETED" } },
        { $group: { _id: null, totalIncome: { $sum: "$total" } } }
      ])
    ]);

    const occupiedTables = occupiedTablesSet.length;
    const availableTables = Math.max(totalTables - occupiedTables, 0);
    const todayIncome = Number((incomeResult?.[0]?.totalIncome || 0).toFixed(2));

    return res.status(200).json({
      totalTables,
      occupiedTables,
      availableTables,
      todayOrders,
      todayIncome
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch order summary." });
  }
};

const updateTotalTables = async (req, res) => {
  try {
    const totalTables = Number(req.body.totalTables);

    if (!Number.isInteger(totalTables) || totalTables < 1) {
      return res.status(400).json({ message: "totalTables must be an integer greater than 0." });
    }

    const config = await CafeConfig.findOneAndUpdate(
      { name: "main" },
      { name: "main", totalTables },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
        runValidators: true
      }
    );

    return res.status(200).json({
      totalTables: config.totalTables
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to update total tables." });
  }
};

const getIncomeByDayList = async (_req, res) => {
  try {
    const [dailyRows, overviewRow] = await Promise.all([
      Order.aggregate([
        { $match: { status: "COMPLETED" } },
        {
          $project: {
            orderDateKey: 1,
            total: 1,
            itemQuantity: {
              $sum: {
                $map: {
                  input: "$items",
                  as: "item",
                  in: "$$item.quantity"
                }
              }
            }
          }
        },
        {
          $group: {
            _id: "$orderDateKey",
            totalIncome: { $sum: "$total" },
            ordersCount: { $sum: 1 },
            itemsSold: { $sum: "$itemQuantity" }
          }
        },
        { $sort: { _id: -1 } }
      ]),
      Order.aggregate([
        { $match: { status: "COMPLETED" } },
        {
          $group: {
            _id: null,
            totalIncome: { $sum: "$total" },
            totalCompletedOrders: { $sum: 1 }
          }
        }
      ])
    ]);

    const days = dailyRows.map((row) => ({
      dateKey: row._id,
      totalIncome: Number((row.totalIncome || 0).toFixed(2)),
      ordersCount: row.ordersCount || 0,
      itemsSold: row.itemsSold || 0
    }));

    return res.status(200).json({
      totalIncome: Number((overviewRow?.[0]?.totalIncome || 0).toFixed(2)),
      totalCompletedOrders: overviewRow?.[0]?.totalCompletedOrders || 0,
      days
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch day-wise income." });
  }
};

const getIncomeByDate = async (req, res) => {
  try {
    const { dateKey } = req.params;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      return res.status(400).json({ message: "dateKey must be in YYYY-MM-DD format." });
    }

    const [orders, itemsAgg] = await Promise.all([
      Order.find({ status: "COMPLETED", orderDateKey: dateKey }).sort({ closedAt: -1 }),
      Order.aggregate([
        { $match: { status: "COMPLETED", orderDateKey: dateKey } },
        { $unwind: "$items" },
        {
          $group: {
            _id: "$items.name",
            quantity: { $sum: "$items.quantity" },
            revenue: { $sum: { $multiply: ["$items.price", "$items.quantity"] } },
            orderIds: { $addToSet: "$_id" }
          }
        },
        {
          $project: {
            _id: 0,
            name: "$_id",
            quantity: 1,
            revenue: 1,
            orders: { $size: "$orderIds" }
          }
        },
        { $sort: { revenue: -1 } }
      ])
    ]);

    const totalIncome = Number(
      orders.reduce((acc, order) => acc + (Number(order.total) || 0), 0).toFixed(2)
    );
    const itemsSold = orders.reduce(
      (acc, order) =>
        acc + order.items.reduce((innerAcc, item) => innerAcc + (Number(item.quantity) || 0), 0),
      0
    );

    return res.status(200).json({
      dateKey,
      totalIncome,
      ordersCount: orders.length,
      itemsSold,
      items: itemsAgg.map((row) => ({
        name: row.name,
        quantity: row.quantity || 0,
        revenue: Number((row.revenue || 0).toFixed(2)),
        orders: row.orders || 0
      })),
      orders
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch income details for selected day." });
  }
};

const getItemsPerformance = async (_req, res) => {
  try {
    const [overallRow, items] = await Promise.all([
      Order.aggregate([
        { $match: { status: "COMPLETED" } },
        {
          $group: {
            _id: null,
            totalIncome: { $sum: "$total" },
            totalOrders: { $sum: 1 }
          }
        }
      ]),
      Order.aggregate([
        { $match: { status: "COMPLETED" } },
        { $unwind: "$items" },
        {
          $group: {
            _id: {
              menuItem: "$items.menuItem",
              name: "$items.name"
            },
            quantity: { $sum: "$items.quantity" },
            revenue: { $sum: { $multiply: ["$items.price", "$items.quantity"] } },
            orderIds: { $addToSet: "$_id" }
          }
        },
        {
          $lookup: {
            from: "menuitems",
            localField: "_id.menuItem",
            foreignField: "_id",
            as: "menuMeta"
          }
        },
        {
          $project: {
            _id: 0,
            name: "$_id.name",
            category: {
              $ifNull: [{ $arrayElemAt: ["$menuMeta.category", 0] }, "General"]
            },
            quantity: 1,
            revenue: 1,
            orders: { $size: "$orderIds" }
          }
        },
        { $sort: { quantity: -1, revenue: -1 } }
      ])
    ]);

    const totalItemsSold = items.reduce((acc, item) => acc + (item.quantity || 0), 0);
    const categoryBreakdownMap = items.reduce((acc, item) => {
      const category = item.category || "General";
      const current = acc.get(category) || { category, quantity: 0, revenue: 0 };
      current.quantity += item.quantity || 0;
      current.revenue += item.revenue || 0;
      acc.set(category, current);
      return acc;
    }, new Map());

    const categoryBreakdown = Array.from(categoryBreakdownMap.values())
      .map((row) => ({
        category: row.category,
        quantity: row.quantity,
        revenue: Number((row.revenue || 0).toFixed(2))
      }))
      .sort((a, b) => b.quantity - a.quantity);

    return res.status(200).json({
      totalIncome: Number((overallRow?.[0]?.totalIncome || 0).toFixed(2)),
      totalOrders: overallRow?.[0]?.totalOrders || 0,
      totalItemsSold,
      items: items.map((item) => ({
        name: item.name,
        category: item.category || "General",
        quantity: item.quantity || 0,
        revenue: Number((item.revenue || 0).toFixed(2)),
        orders: item.orders || 0
      })),
      categoryBreakdown
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch item performance summary." });
  }
};

const addOrderItem = async (req, res) => {
  try {
    const { id } = req.params;
    const { menuItemId, quantity = 1 } = req.body;

    if (!menuItemId) {
      return res.status(400).json({ message: "menuItemId is required." });
    }

    const menuItem = await MenuItem.findById(menuItemId);
    if (!menuItem || !menuItem.availableToday) {
      return res.status(400).json({ message: "Menu item is not available today." });
    }

    const order = await Order.findOne({ _id: id, status: "OPEN" });
    if (!order) {
      return res.status(404).json({ message: "Active order not found." });
    }

    const qty = Number(quantity) > 0 ? Number(quantity) : 1;
    const existing = order.items.find((item) => String(item.menuItem) === String(menuItemId));

    if (existing) {
      existing.quantity += qty;
      existing.status = "PENDING";
    } else {
      order.items.push({
        menuItem: menuItem._id,
        name: menuItem.name,
        price: menuItem.price,
        quantity: qty,
        status: "PENDING"
      });
    }

    recalculateOrderTotals(order);
    await order.save();

    return res.status(200).json(order);
  } catch (error) {
    return res.status(500).json({ message: "Failed to add item to order." });
  }
};

const updateOrderItemStatus = async (req, res) => {
  try {
    const { id, itemId } = req.params;
    const { status } = req.body;

    if (!["PENDING", "DONE"].includes(status)) {
      return res.status(400).json({ message: "Status must be PENDING or DONE." });
    }

    const order = await Order.findOne({ _id: id, status: "OPEN" });
    if (!order) {
      return res.status(404).json({ message: "Active order not found." });
    }

    const orderItem = order.items.id(itemId);
    if (!orderItem) {
      return res.status(404).json({ message: "Order item not found." });
    }

    orderItem.status = status;
    recalculateOrderTotals(order);
    await order.save();

    return res.status(200).json(order);
  } catch (error) {
    return res.status(500).json({ message: "Failed to update item status." });
  }
};

const cancelOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const order = await Order.findOne({ _id: id, status: "OPEN" });

    if (!order) {
      return res.status(404).json({ message: "Active order not found." });
    }

    order.status = "CANCELED";
    order.closedAt = new Date();
    await order.save();

    return res.status(200).json(order);
  } catch (error) {
    return res.status(500).json({ message: "Failed to cancel order." });
  }
};

const completeOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const order = await Order.findOne({ _id: id, status: "OPEN" });

    if (!order) {
      return res.status(404).json({ message: "Active order not found." });
    }

    if (!order.items.length) {
      return res.status(400).json({ message: "Cannot complete an empty order." });
    }

    const allItemsDone = order.items.every((item) => item.status === "DONE");
    if (!allItemsDone) {
      return res.status(400).json({
        message: "All items must be marked DONE before bill generation."
      });
    }

    recalculateOrderTotals(order);
    order.status = "COMPLETED";
    order.closedAt = new Date();
    await order.save();

    return res.status(200).json(order);
  } catch (error) {
    return res.status(500).json({ message: "Failed to complete order." });
  }
};

const getOrderById = async (req, res) => {
  try {
    const { id } = req.params;
    const order = await Order.findById(id);

    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }

    return res.status(200).json(order);
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch order." });
  }
};

module.exports = {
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
};
