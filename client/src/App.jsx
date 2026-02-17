import { useEffect, useMemo, useState } from "react";
import {
  addOrderItem,
  cancelOrder,
  completeOrder,
  createMenuItem,
  deleteMenuItem,
  fetchActiveOrders,
  fetchAllMenuItems,
  fetchIncomeByDate,
  fetchIncomeDays,
  fetchItemPerformance,
  fetchOrderSummary,
  fetchTodaysMenu,
  openOrder,
  updateTotalTables,
  updateMenuItem,
  updateOrderItemStatus
} from "./api/menuApi";

const fallbackSummary = {
  totalTables: 12,
  occupiedTables: 0,
  availableTables: 12,
  todayOrders: 0,
  todayIncome: 0
};

const getCurrentPage = () => {
  if (window.location.pathname.startsWith("/items")) return "items";
  if (window.location.pathname.startsWith("/income")) return "income";
  if (window.location.pathname.startsWith("/performance")) return "performance";
  return "orders";
};

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(
    value || 0
  );

const formatDateLabel = (dateKey) =>
  new Date(`${dateKey}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  });

const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.readAsDataURL(file);
  });

function App() {
  const [currentPage, setCurrentPage] = useState(getCurrentPage());
  const [menuItems, setMenuItems] = useState([]);
  const [adminItems, setAdminItems] = useState([]);
  const [incomeDays, setIncomeDays] = useState([]);
  const [performanceData, setPerformanceData] = useState({
    totalIncome: 0,
    totalOrders: 0,
    totalItemsSold: 0,
    items: [],
    categoryBreakdown: []
  });
  const [incomeOverview, setIncomeOverview] = useState({
    totalIncome: 0,
    totalCompletedOrders: 0
  });
  const [selectedIncomeDay, setSelectedIncomeDay] = useState("");
  const [selectedIncomeDetail, setSelectedIncomeDetail] = useState(null);
  const [activeOrders, setActiveOrders] = useState([]);
  const [summary, setSummary] = useState(fallbackSummary);
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [tableInput, setTableInput] = useState("");
  const [totalTablesInput, setTotalTablesInput] = useState("");
  const [latestBill, setLatestBill] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [logoLoadFailed, setLogoLoadFailed] = useState(false);
  const [itemForm, setItemForm] = useState({
    name: "",
    description: "",
    price: "",
    category: "",
    availableToday: true,
    imageUrl: ""
  });
  const [editingItemId, setEditingItemId] = useState("");

  const selectedOrder = useMemo(
    () => activeOrders.find((order) => order._id === selectedOrderId) || null,
    [activeOrders, selectedOrderId]
  );

  const refreshOrdersData = async () => {
    setLoading(true);
    setError("");

    try {
      const [menu, orders, orderSummary] = await Promise.all([
        fetchTodaysMenu(),
        fetchActiveOrders(),
        fetchOrderSummary()
      ]);

      setMenuItems(menu);
      setActiveOrders(orders);
      setSummary({ ...fallbackSummary, ...(orderSummary || {}) });

      if (orders.length && !orders.some((order) => order._id === selectedOrderId)) {
        setSelectedOrderId(orders[0]._id);
      }

      if (!orders.length) {
        setSelectedOrderId("");
      }
    } catch (err) {
      setError(err?.response?.data?.message || "Unable to connect to backend API.");
    } finally {
      setLoading(false);
    }
  };

  const refreshItemData = async () => {
    setLoading(true);
    setError("");

    try {
      const [items, orderSummary] = await Promise.all([fetchAllMenuItems(), fetchOrderSummary()]);
      setAdminItems(items);
      setSummary({ ...fallbackSummary, ...(orderSummary || {}) });
    } catch (err) {
      setError(err?.response?.data?.message || "Unable to fetch menu items.");
    } finally {
      setLoading(false);
    }
  };

  const refreshIncomeData = async () => {
    setLoading(true);
    setError("");

    try {
      const [incomeData, orderSummary] = await Promise.all([fetchIncomeDays(), fetchOrderSummary()]);
      const days = incomeData?.days || [];
      setIncomeOverview({
        totalIncome: incomeData?.totalIncome || 0,
        totalCompletedOrders: incomeData?.totalCompletedOrders || 0
      });
      setIncomeDays(days);
      setSummary({ ...fallbackSummary, ...(orderSummary || {}) });

      if (!days.length) {
        setSelectedIncomeDay("");
        setSelectedIncomeDetail(null);
        return;
      }

      const dayToLoad = selectedIncomeDay && days.some((day) => day.dateKey === selectedIncomeDay)
        ? selectedIncomeDay
        : days[0].dateKey;
      setSelectedIncomeDay(dayToLoad);

      const detail = await fetchIncomeByDate(dayToLoad);
      setSelectedIncomeDetail(detail);
    } catch (err) {
      setError(err?.response?.data?.message || "Unable to fetch income data.");
    } finally {
      setLoading(false);
    }
  };

  const refreshPerformanceData = async () => {
    setLoading(true);
    setError("");

    try {
      const data = await fetchItemPerformance();
      setPerformanceData({
        totalIncome: data?.totalIncome || 0,
        totalOrders: data?.totalOrders || 0,
        totalItemsSold: data?.totalItemsSold || 0,
        items: data?.items || [],
        categoryBreakdown: data?.categoryBreakdown || []
      });
    } catch (err) {
      setError(err?.response?.data?.message || "Unable to fetch performance summary.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const onPopState = () => setCurrentPage(getCurrentPage());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (currentPage === "items") {
      refreshItemData();
      return;
    }
    if (currentPage === "income") {
      refreshIncomeData();
      return;
    }
    if (currentPage === "performance") {
      refreshPerformanceData();
      return;
    }
    refreshOrdersData();
  }, [currentPage]);

  useEffect(() => {
    if (!summary.totalTables) return;
    setTotalTablesInput(String(summary.totalTables));
  }, [summary.totalTables]);

  useEffect(() => {
    if (currentPage !== "orders") return;
    const cards = document.querySelectorAll(".slide-card");
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
          }
        });
      },
      { threshold: 0.2 }
    );

    cards.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [menuItems, currentPage]);

  const navigateTo = (path) => (event) => {
    event.preventDefault();
    if (window.location.pathname === path && !window.location.hash) return;
    window.history.pushState({}, "", path);
    setCurrentPage(getCurrentPage());
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleIncomeDayClick = async (dateKey) => {
    if (!dateKey || dateKey === selectedIncomeDay) return;

    try {
      setBusy(true);
      setError("");
      setSelectedIncomeDay(dateKey);
      const detail = await fetchIncomeByDate(dateKey);
      setSelectedIncomeDetail(detail);
    } catch (err) {
      setError(err?.response?.data?.message || "Unable to fetch selected day summary.");
    } finally {
      setBusy(false);
    }
  };

  const handleOpenOrder = async (event) => {
    event.preventDefault();

    const tableNumber = Number(tableInput);
    if (!tableNumber) {
      setError("Please enter a valid table number.");
      return;
    }

    try {
      setBusy(true);
      const order = await openOrder(tableNumber);
      setSelectedOrderId(order._id);
      setTableInput("");
      await refreshOrdersData();
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to open order.");
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateTotalTables = async (event) => {
    event.preventDefault();
    const nextTotal = Number(totalTablesInput);

    if (!Number.isInteger(nextTotal) || nextTotal < 1) {
      setError("Total tables must be an integer greater than 0.");
      return;
    }

    try {
      setBusy(true);
      setError("");
      await updateTotalTables(nextTotal);
      await refreshOrdersData();
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to update total tables.");
    } finally {
      setBusy(false);
    }
  };

  const handleAddItem = async (menuItemId) => {
    if (!selectedOrderId) {
      setError("Open/select an order before adding items.");
      return;
    }

    try {
      setBusy(true);
      await addOrderItem(selectedOrderId, menuItemId, 1);
      await refreshOrdersData();
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to add item.");
    } finally {
      setBusy(false);
    }
  };

  const handleItemStatus = async (itemId, status) => {
    if (!selectedOrderId) return;

    try {
      setBusy(true);
      await updateOrderItemStatus(selectedOrderId, itemId, status);
      await refreshOrdersData();
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to update item.");
    } finally {
      setBusy(false);
    }
  };

  const handleCancelOrder = async () => {
    if (!selectedOrderId) return;
    if (!window.confirm("Cancel this order?")) return;

    try {
      setBusy(true);
      await cancelOrder(selectedOrderId);
      setSelectedOrderId("");
      await refreshOrdersData();
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to cancel order.");
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteOrder = async () => {
    if (!selectedOrderId) return;

    try {
      setBusy(true);
      const completed = await completeOrder(selectedOrderId);
      setLatestBill(completed);
      setSelectedOrderId("");
      await refreshOrdersData();
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to complete order.");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateMenuItem = async (event) => {
    event.preventDefault();
    const parsedPrice = Number(itemForm.price);

    if (
      !itemForm.name.trim() ||
      !itemForm.description.trim() ||
      !itemForm.category.trim() ||
      parsedPrice <= 0
    ) {
      setError("Name, description, category, and a valid price are required.");
      return;
    }

    try {
      setBusy(true);
      setError("");
      const payload = {
        name: itemForm.name.trim(),
        description: itemForm.description.trim(),
        category: itemForm.category.trim(),
        price: parsedPrice,
        availableToday: itemForm.availableToday,
        imageUrl: itemForm.imageUrl || ""
      };

      if (editingItemId) {
        await updateMenuItem(editingItemId, payload);
      } else {
        await createMenuItem(payload);
      }

      setItemForm({
        name: "",
        description: "",
        price: "",
        category: "",
        availableToday: true,
        imageUrl: ""
      });
      setEditingItemId("");
      await refreshItemData();
    } catch (err) {
      setError(
        err?.response?.data?.error ||
          err?.response?.data?.message ||
          (editingItemId ? "Failed to update item." : "Failed to create item.")
      );
    } finally {
      setBusy(false);
    }
  };

  const handleImageUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please choose a valid image file.");
      return;
    }

    if (file.size > 1.5 * 1024 * 1024) {
      setError("Image must be under 1.5MB.");
      return;
    }

    try {
      setError("");
      const imageUrl = await fileToDataUrl(file);
      setItemForm((prev) => ({ ...prev, imageUrl }));
    } catch (_err) {
      setError("Failed to process image.");
    }
  };

  const handleDeleteMenuItem = async (itemId) => {
    if (!window.confirm("Delete this menu item?")) return;

    try {
      setBusy(true);
      setError("");
      await deleteMenuItem(itemId);
      if (editingItemId === itemId) {
        handleCancelEdit();
      }
      await refreshItemData();
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to delete item.");
    } finally {
      setBusy(false);
    }
  };

  const handleStartEditItem = (item) => {
    setEditingItemId(item._id);
    setItemForm({
      name: item.name || "",
      description: item.description || "",
      price: item.price ? String(item.price) : "",
      category: item.category || "",
      availableToday: Boolean(item.availableToday),
      imageUrl: item.imageUrl || ""
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCancelEdit = () => {
    setEditingItemId("");
    setItemForm({
      name: "",
      description: "",
      price: "",
      category: "",
      availableToday: true,
      imageUrl: ""
    });
  };

  return (
    <div className="admin-app">
      <header className="top-shell">
        <nav className="glass-nav">
          <div className="brand-row">
            {!logoLoadFailed ? (
              <img
                src="/logo-rs-cafe.jpg"
                alt="RS Cafe logo"
                className="brand-logo"
                onError={() => setLogoLoadFailed(true)}
              />
            ) : (
              <div className="logo-fallback">RS</div>
            )}
            <div>
              <p className="kicker">RS Cafe</p>
              <h1>Admin Dashboard</h1>
            </div>
          </div>

          <div className="nav-links">
            <a
              href="/"
              onClick={navigateTo("/")}
              className={currentPage === "orders" ? "nav-active" : ""}
            >
              Orders
            </a>
            <a
              href="/items"
              onClick={navigateTo("/items")}
              className={currentPage === "items" ? "nav-active" : ""}
            >
              Item
            </a>
            <a
              href="/income"
              onClick={navigateTo("/income")}
              className={currentPage === "income" ? "nav-active" : ""}
            >
              Total Income
            </a>
            <a
              href="/performance"
              onClick={navigateTo("/performance")}
              className={currentPage === "performance" ? "nav-active" : ""}
            >
              Performance
            </a>
          </div>
        </nav>
      </header>

      {error && <p className="error-msg">{error}</p>}
      {loading && <p className="info-msg">Refreshing dashboard...</p>}

      {currentPage === "orders" && (
        <>
          <section className="hero-glass">
            <div className="hero-copy">
              <h2>Live service board with fast table flow.</h2>
              <p>
                Open a table, add items, track prep status, and complete only when all items are done.
              </p>
            </div>

            <form className="open-order" onSubmit={handleOpenOrder}>
              <label htmlFor="tableNo">Open New Table</label>
              <div>
                <input
                  id="tableNo"
                  type="number"
                  min="1"
                  value={tableInput}
                  onChange={(event) => setTableInput(event.target.value)}
                  placeholder="Table no"
                />
                <button type="submit" disabled={busy}>
                  Create Order
                </button>
              </div>
            </form>
          </section>

          <section className="panel table-update-panel">
            <div className="panel-head">
              <h2>Table Settings</h2>
              <span>Update total available tables</span>
            </div>
            <form className="table-update-form" onSubmit={handleUpdateTotalTables}>
              <input
                type="number"
                min="1"
                step="1"
                value={totalTablesInput}
                onChange={(event) => setTotalTablesInput(event.target.value)}
                placeholder="Total tables"
              />
              <button type="submit" disabled={busy}>
                Save Tables
              </button>
            </form>
          </section>

          <section className="stats-grid" id="income-section">
            <article className="stat-card">
              <p>Total Tables</p>
              <strong>{summary.totalTables}</strong>
            </article>
            <article className="stat-card">
              <p>Available Tables</p>
              <strong>{summary.availableTables}</strong>
            </article>
            <article className="stat-card">
              <p>Orders Today</p>
              <strong>{summary.todayOrders}</strong>
            </article>
            <article className="stat-card income">
              <p>Total Income (Today)</p>
              <strong>{formatCurrency(summary.todayIncome)}</strong>
            </article>
          </section>

          <main className="board-layout">
            <section className="panel order-panel" id="orders-section">
              <div className="panel-head">
                <h2>Orders</h2>
                <span>{activeOrders.length} active</span>
              </div>

              <div className="order-chip-list">
                {activeOrders.map((order) => (
                  <button
                    key={order._id}
                    className={`order-chip ${selectedOrderId === order._id ? "active" : ""}`}
                    onClick={() => setSelectedOrderId(order._id)}
                  >
                    #{order.orderNumber} | Table {order.tableNumber}
                  </button>
                ))}
              </div>

              {!selectedOrder && <p className="info-msg">Select an active order to continue.</p>}

              {selectedOrder && (
                <div className="order-detail">
                  <div className="order-heading">
                    <h3>
                      Order #{selectedOrder.orderNumber} - Table {selectedOrder.tableNumber}
                    </h3>
                    <p>Keep order open until all items are done. Cancel anytime if needed.</p>
                  </div>

                  <div className="order-items">
                    {!selectedOrder.items.length && <p className="info-msg">No items added yet.</p>}

                    {selectedOrder.items.map((item) => (
                      <article key={item._id} className="order-item-row">
                        <div>
                          <p>
                            {item.name} x {item.quantity}
                          </p>
                          <small>{formatCurrency(item.price * item.quantity)}</small>
                        </div>

                        <div className="row-actions">
                          <button
                            className={`ghost ${item.status === "PENDING" ? "selected" : ""}`}
                            onClick={() => handleItemStatus(item._id, "PENDING")}
                            disabled={busy}
                          >
                            Pending
                          </button>
                          <button
                            className={`ghost ${item.status === "DONE" ? "selected done" : ""}`}
                            onClick={() => handleItemStatus(item._id, "DONE")}
                            disabled={busy}
                          >
                            Done
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>

                  <div className="totals">
                    <p>Total Bill</p>
                    <strong>{formatCurrency(selectedOrder.total)}</strong>
                  </div>

                  <div className="footer-actions">
                    <button className="danger" onClick={handleCancelOrder} disabled={busy}>
                      Cancel Order
                    </button>
                    <button onClick={handleCompleteOrder} disabled={busy || !selectedOrder.items.length}>
                      Complete + Generate Bill
                    </button>
                  </div>
                </div>
              )}
            </section>

            <section className="panel menu-panel" id="items-section">
              <div className="panel-head">
                <h2>Items</h2>
                <span>{menuItems.length} available</span>
              </div>

              <div className="menu-scroll-list">
                {menuItems.map((item, index) => (
                  <article
                    key={item._id}
                    className="slide-card"
                    style={{ transitionDelay: `${Math.min(index * 45, 260)}ms` }}
                  >
                    {item.imageUrl ? (
                      <img src={item.imageUrl} alt={item.name} className="menu-item-thumb" />
                    ) : (
                      <div className="menu-item-thumb menu-item-thumb-fallback">RS</div>
                    )}
                    <div>
                      <p className="item-category">{item.category || "General"}</p>
                      <h3>{item.name}</h3>
                    </div>
                    <div className="item-actions">
                      <strong>{formatCurrency(item.price)}</strong>
                      <button onClick={() => handleAddItem(item._id)} disabled={busy || !selectedOrderId}>
                        Add to Order
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </main>

          {latestBill && (
            <section className="panel bill-panel" id="printBill">
              <div className="panel-head">
                <h2>Bill Ready</h2>
                <button onClick={() => window.print()}>Print Bill</button>
              </div>

              <p>
                Order #{latestBill.orderNumber} | Table {latestBill.tableNumber}
              </p>

              <div className="bill-items">
                {latestBill.items.map((item) => (
                  <div key={item._id} className="bill-row">
                    <span>
                      {item.name} x {item.quantity}
                    </span>
                    <strong>{formatCurrency(item.price * item.quantity)}</strong>
                  </div>
                ))}
              </div>

              <div className="bill-total">
                <span>Total</span>
                <strong>{formatCurrency(latestBill.total)}</strong>
              </div>
            </section>
          )}
        </>
      )}

      {currentPage === "items" && (
        <section className="items-page-shell">
          <section className="hero-glass">
            <div className="hero-copy">
              <h2>Item Management</h2>
              <p>Add, edit, or remove menu items from this dedicated page.</p>
            </div>
          </section>

          <main className="items-layout">
            <section className="panel">
              <div className="panel-head">
                <h2>{editingItemId ? "Edit Item" : "Add New Item"}</h2>
              </div>

              <form className="item-form" onSubmit={handleCreateMenuItem}>
                <label>
                  Name
                  <input
                    value={itemForm.name}
                    onChange={(event) => setItemForm((prev) => ({ ...prev, name: event.target.value }))}
                    placeholder="Masala Dosa"
                    required
                  />
                </label>

                <label>
                  Category
                  <input
                    value={itemForm.category}
                    onChange={(event) => setItemForm((prev) => ({ ...prev, category: event.target.value }))}
                    placeholder="Breakfast"
                    required
                  />
                </label>

                <label>
                  Description
                  <input
                    value={itemForm.description}
                    onChange={(event) =>
                      setItemForm((prev) => ({ ...prev, description: event.target.value }))
                    }
                    placeholder="Crispy dosa with potato masala"
                    required
                  />
                </label>

                <label>
                  Price
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={itemForm.price}
                    onChange={(event) => setItemForm((prev) => ({ ...prev, price: event.target.value }))}
                    placeholder="120"
                    required
                  />
                </label>

                <label>
                  Product Image
                  <input type="file" accept="image/*" onChange={handleImageUpload} />
                </label>

                {itemForm.imageUrl && (
                  <div className="item-upload-preview">
                    <img src={itemForm.imageUrl} alt="Item preview" />
                  </div>
                )}

                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={itemForm.availableToday}
                    onChange={(event) =>
                      setItemForm((prev) => ({ ...prev, availableToday: event.target.checked }))
                    }
                  />
                  Available today
                </label>

                <div className="form-actions">
                  <button type="submit" disabled={busy}>
                    {editingItemId ? "Update Item" : "Add Item"}
                  </button>
                  {editingItemId && (
                    <button type="button" className="ghost" onClick={handleCancelEdit} disabled={busy}>
                      Cancel Edit
                    </button>
                  )}
                </div>
              </form>
            </section>

            <section className="panel">
              <div className="panel-head">
                <h2>All Items</h2>
                <span>{adminItems.length} total</span>
              </div>

              <div className="admin-item-list">
                {adminItems.map((item) => (
                  <article key={item._id} className="admin-item-row">
                    {item.imageUrl ? (
                      <img src={item.imageUrl} alt={item.name} className="admin-item-thumb" />
                    ) : (
                      <div className="admin-item-thumb admin-item-thumb-fallback">RS</div>
                    )}
                    <div>
                      <h3>{item.name}</h3>
                      <p>
                        {item.category} | {formatCurrency(item.price)}
                      </p>
                      <small>{item.description}</small>
                      <small>{item.availableToday ? "Available today" : "Not available today"}</small>
                    </div>
                    <div className="row-actions">
                      <button className="ghost" onClick={() => handleStartEditItem(item)} disabled={busy}>
                        Edit
                      </button>
                      <button className="danger" onClick={() => handleDeleteMenuItem(item._id)} disabled={busy}>
                        Delete
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </main>
        </section>
      )}

      {currentPage === "income" && (
        <section className="items-page-shell">
          <section className="hero-glass">
            <div className="hero-copy">
              <h2>Total Income Dashboard</h2>
              <p>Check overall earnings, day-wise income, and click any date for complete sold-item summary.</p>
            </div>
            <article className="stat-card income item-income-card">
              <p>All-Time Completed Income</p>
              <strong>{formatCurrency(incomeOverview.totalIncome)}</strong>
              <small>{incomeOverview.totalCompletedOrders} completed orders</small>
            </article>
          </section>

          <main className="income-layout">
            <section className="panel">
              <div className="panel-head">
                <h2>Each Day Income</h2>
                <span>{incomeDays.length} days</span>
              </div>

              <div className="income-day-list">
                {!incomeDays.length && <p className="info-msg">No completed-order income yet.</p>}
                {incomeDays.map((day) => (
                  <button
                    key={day.dateKey}
                    className={`income-day-chip ${selectedIncomeDay === day.dateKey ? "active" : ""}`}
                    onClick={() => handleIncomeDayClick(day.dateKey)}
                    disabled={busy}
                  >
                    <div>
                      <strong>{formatDateLabel(day.dateKey)}</strong>
                      <p>
                        {day.ordersCount} orders | {day.itemsSold} items
                      </p>
                    </div>
                    <span>{formatCurrency(day.totalIncome)}</span>
                  </button>
                ))}
              </div>
            </section>

            <section className="panel">
              <div className="panel-head">
                <h2>Day Summary</h2>
                <span>{selectedIncomeDetail?.dateKey ? formatDateLabel(selectedIncomeDetail.dateKey) : "-"}</span>
              </div>

              {!selectedIncomeDetail && <p className="info-msg">Select a day to view sales summary.</p>}

              {selectedIncomeDetail && (
                <div className="income-detail">
                  <section className="income-kpis">
                    <article className="stat-card">
                      <p>Day Income</p>
                      <strong>{formatCurrency(selectedIncomeDetail.totalIncome)}</strong>
                    </article>
                    <article className="stat-card">
                      <p>Orders</p>
                      <strong>{selectedIncomeDetail.ordersCount}</strong>
                    </article>
                    <article className="stat-card">
                      <p>Items Sold</p>
                      <strong>{selectedIncomeDetail.itemsSold}</strong>
                    </article>
                  </section>

                  <section className="income-table-wrap">
                    <h3>Sold Items</h3>
                    <div className="income-table">
                      <div className="income-row income-head-row">
                        <span>Item</span>
                        <span>Qty</span>
                        <span>Orders</span>
                        <span>Revenue</span>
                      </div>
                      {(selectedIncomeDetail.items || []).map((item) => (
                        <div key={`${selectedIncomeDetail.dateKey}-${item.name}`} className="income-row">
                          <span>{item.name}</span>
                          <span>{item.quantity}</span>
                          <span>{item.orders}</span>
                          <span>{formatCurrency(item.revenue)}</span>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="income-table-wrap">
                    <h3>Completed Orders</h3>
                    <div className="income-table">
                      <div className="income-row income-head-row">
                        <span>Order</span>
                        <span>Table</span>
                        <span>Items</span>
                        <span>Total</span>
                      </div>
                      {(selectedIncomeDetail.orders || []).map((order) => (
                        <div key={order._id} className="income-row">
                          <span>#{order.orderNumber}</span>
                          <span>{order.tableNumber}</span>
                          <span>{order.items.length}</span>
                          <span>{formatCurrency(order.total)}</span>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              )}
            </section>
          </main>
        </section>
      )}

      {currentPage === "performance" && (
        <section className="items-page-shell">
          <section className="hero-glass">
            <div className="hero-copy">
              <h2>Overall Item Performance</h2>
              <p>Track how many of each item sold overall and how much revenue each item/category generated.</p>
            </div>
          </section>

          <section className="stats-grid performance-stats">
            <article className="stat-card">
              <p>Total Items Sold</p>
              <strong>{performanceData.totalItemsSold}</strong>
            </article>
            <article className="stat-card">
              <p>Total Completed Orders</p>
              <strong>{performanceData.totalOrders}</strong>
            </article>
            <article className="stat-card income">
              <p>Total Revenue</p>
              <strong>{formatCurrency(performanceData.totalIncome)}</strong>
            </article>
          </section>

          <main className="income-layout">
            <section className="panel">
              <div className="panel-head">
                <h2>Category Totals</h2>
                <span>{performanceData.categoryBreakdown.length} categories</span>
              </div>
              <div className="income-table">
                <div className="income-row income-head-row income-row-three">
                  <span>Category</span>
                  <span>Qty</span>
                  <span>Revenue</span>
                </div>
                {performanceData.categoryBreakdown.map((category) => (
                  <div key={category.category} className="income-row income-row-three">
                    <span>{category.category}</span>
                    <span>{category.quantity}</span>
                    <span>{formatCurrency(category.revenue)}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="panel">
              <div className="panel-head">
                <h2>Item Totals</h2>
                <span>{performanceData.items.length} items</span>
              </div>

              <div className="income-table">
                <div className="income-row income-head-row">
                  <span>Item</span>
                  <span>Qty</span>
                  <span>Orders</span>
                  <span>Revenue</span>
                </div>
                {performanceData.items.map((item) => (
                  <div key={`${item.name}-${item.category}`} className="income-row">
                    <span>
                      {item.name}
                      <small className="cell-sub">{item.category}</small>
                    </span>
                    <span>{item.quantity}</span>
                    <span>{item.orders}</span>
                    <span>{formatCurrency(item.revenue)}</span>
                  </div>
                ))}
              </div>
            </section>
          </main>
        </section>
      )}
    </div>
  );
}

export default App;
