// js/modules/salon.js
import { db } from '../firebase.js';
import { collection, addDoc, query, where, serverTimestamp, doc, updateDoc, deleteDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.14.0/firebase-firestore.js";
import { state, esc, escJs, money, todayStr, thisMonthStr, thisYearStr, showToast } from '../core.js';

// ═══════════════════════════════════════════
// 🌐 LOCAL STATE (የዚህ ሞጁል ብቻ)
// ═══════════════════════════════════════════
let allBranches = [];
let allServices = [];
let allSales = [];
let allExpenses = [];
let allStaff = [];
let cart = [];

let editingServiceId = null;
let editingStaffId = null;
let currentStaffId = null;
let editingOrderId = null;
let editingExpenseId = null;
let staffProfilePeriod = 'month';
let staffProfileMonth = thisMonthStr();

let servicePage = 1, ordersPage = 1, staffPage = 1, expensesPage = 1;
let servicePerPage = 10, ordersPerPage = 10, staffPerPage = 10, expensesPerPage = 10;

let openCategories = new Set();
let orderDateFilter = 'recent';
let expenseDateFilter = 'recent';
let reportType = 'daily';

let unsubBranches = null, unsubServices = null, unsubSales = null, unsubExpenses = null, unsubStaff = null;

const SERVICE_MODAL_ID = 'salonServiceModal';
const STAFF_MODAL_ID = 'salonStaffModal';
const STAFF_PROFILE_MODAL_ID = 'staffProfileModal';
const EDIT_ORDER_MODAL_ID = 'salonEditOrderModal';
const EDIT_EXPENSE_MODAL_ID = 'salonEditExpenseModal';

const SALON_MODALS_HTML = `
<div class="modal-overlay" id="${SERVICE_MODAL_ID}">
  <div class="modal-content">
    <div class="modal-header">
      <h3 id="salonServiceModalTitle">➕ Add Service</h3>
      <button class="modal-close" onclick="window.closeSalonServiceModal()">×</button>
    </div>
    <div class="modal-body">
      <div id="salonSvcBranchSection" style="display:none;">
        <label class="field-label" style="margin-top:0;">🏢 Branch *</label>
        <select id="salonSvcBranch"></select>
      </div>
      <label class="field-label" style="margin-top:0;">📁 Category *</label>
      <input list="salonCategoryList" id="salonSvcCategory" placeholder="e.g. Haircut, Add-ons / Extras, Beauty">
      <datalist id="salonCategoryList">
        <option value="Haircut & Styling">
        <option value="Barber & Beard">
        <option value="Add-ons / Extras (Scrub, Gel, etc.)">
        <option value="Makeup & Facial">
        <option value="Manicure & Pedicure">
        <option value="Braiding & Treatment">
      </datalist>
      <label class="field-label">💇 Service Name *</label>
      <input type="text" id="salonSvcName" placeholder="e.g. ሙሉ-ፀጉር እና ፂም / ስክራብ / ጄል">
      <label class="field-label">👨‍🎨 Default Stylist / Staff (Optional)</label>
      <select id="salonSvcStylist">
        <option value="">-- No Default --</option>
      </select>
      <label class="field-label">💰 Base Price (ዋና ዋጋ - ETB) *</label>
      <input type="number" id="salonSvcPrice" placeholder="0.00" step="any">
      <label class="field-label">🧴 Wash Price (የእጥበት ተጨማሪ ዋጋ - ETB, 0 if none)</label>
      <input type="number" id="salonSvcWashPrice" placeholder="0.00 (Optional)" step="any" value="0">
      <button class="btn btn-success" onclick="window.saveSalonService()" id="saveSalonSvcBtn" style="margin-top:14px;">💾 Save</button>
    </div>
  </div>
</div>

<div class="modal-overlay" id="${STAFF_MODAL_ID}">
  <div class="modal-content">
    <div class="modal-header">
      <h3 id="salonStaffModalTitle">➕ Add Staff Member</h3>
      <button class="modal-close" onclick="window.closeStaffModal()">×</button>
    </div>
    <div class="modal-body">
      <div id="staffBranchSection" style="display:none;">
        <label class="field-label" style="margin-top:0;">🏢 Branch *</label>
        <select id="staffBranch"></select>
      </div>
      <label class="field-label" style="margin-top:0;">👤 Staff Name *</label>
      <input type="text" id="staffNameInput" placeholder="e.g. Dawit / Selam">
      <label class="field-label">📞 Phone</label>
      <input type="text" id="staffPhoneInput" placeholder="+251...">
      <label class="field-label">🎭 Role / Specialty</label>
      <input list="staffRoleList" id="staffRoleInput" placeholder="e.g. Stylist, Barber, Washer, Nail Tech">
      <datalist id="staffRoleList">
        <option value="Stylist / Barber">
        <option value="Hair Stylist">
        <option value="Barber">
        <option value="Washer / Assistant">
        <option value="Makeup Artist">
        <option value="Nail Technician">
      </datalist>
      <label class="field-label">💵 Monthly Base Salary (ወርሃዊ ዋና ደመወዝ - ETB)</label>
      <input type="number" id="staffBaseSalaryInput" placeholder="0.00 (0 if commission only)" min="0" step="any" value="0">
      <label class="field-label">🤝 Contract Type (የኮሚሽን ውል)</label>
      <select id="staffHasCommission" onchange="window.toggleStaffCommissionFields()">
        <option value="yes">✅ Commission Based (በኮሚሽን ውል)</option>
        <option value="no">❌ No Commission (ኮሚሽን የለውም)</option>
      </select>
      <div id="staffCommissionFields">
        <label class="field-label">✂️ Service Commission % (ዋና ስራ / Add-on ሲሰራ)</label>
        <input type="number" id="staffServicePct" placeholder="e.g. 40 or 50 (0 if none)" min="0" max="100" step="any" value="0">
        <label class="field-label">🧴 Wash Commission % (ከእጥበት ዋጋ ላይ የሚያገኘው %)</label>
        <input type="number" id="staffWashPct" placeholder="e.g. 50 or 100 (0 if none)" min="0" max="100" step="any" value="0">
      </div>
      <button class="btn btn-success" onclick="window.saveStaffMember()" id="saveStaffBtn" style="margin-top:14px;">💾 Save Staff</button>
    </div>
  </div>
</div>

<div class="modal-overlay" id="${STAFF_PROFILE_MODAL_ID}">
  <div class="modal-content">
    <div class="modal-header">
      <h3>👨‍🎨 Staff Salary & Commission</h3>
      <button class="modal-close" onclick="window.closeStaffProfile()">×</button>
    </div>
    <div class="modal-body" id="staffProfileBody"></div>
  </div>
</div>

<div class="modal-overlay" id="${EDIT_ORDER_MODAL_ID}">
  <div class="modal-content">
    <div class="modal-header">
      <h3>✏️ Edit Sale</h3>
      <button class="modal-close" onclick="window.closeEditOrderModal()">×</button>
    </div>
    <div class="modal-body">
      <label class="field-label" style="margin-top:0;">👤 Customer</label>
      <input type="text" id="editOrderCustomer" placeholder="Walk-in">
      <label class="field-label">📞 Phone</label>
      <input type="text" id="editOrderPhone" placeholder="+251...">
      <label class="field-label">📅 Date *</label>
      <input type="date" id="editOrderDate">
      <label class="field-label">💳 Payment Type</label>
      <select id="editOrderPaymentType">
        <option value="cash">💵 Cash</option>
        <option value="transfer">🏦 Transfer</option>
      </select>
      <label class="field-label">💰 Total (ETB) *</label>
      <input type="number" id="editOrderTotal" step="any">
      <label class="field-label">✅ Paid Amount (ETB)</label>
      <input type="number" id="editOrderPaid" step="any">
      <button class="btn btn-success" onclick="window.saveEditedOrder()" style="margin-top:14px;">💾 Update Sale</button>
    </div>
  </div>
</div>

<div class="modal-overlay" id="${EDIT_EXPENSE_MODAL_ID}">
  <div class="modal-content">
    <div class="modal-header">
      <h3>✏️ Edit Expense</h3>
      <button class="modal-close" onclick="window.closeEditExpenseModal()">×</button>
    </div>
    <div class="modal-body">
      <label class="field-label" style="margin-top:0;">📁 Category *</label>
      <input list="expenseCategoryList" id="editExpCategory" placeholder="Category">
      <label class="field-label">💰 Amount (ETB) *</label>
      <input type="number" id="editExpAmount" step="any">
      <label class="field-label">📅 Date *</label>
      <input type="date" id="editExpDate">
      <label class="field-label">📝 Note</label>
      <input type="text" id="editExpNote" placeholder="Additional details...">
      <button class="btn btn-success" onclick="window.saveEditedExpense()" style="margin-top:14px;">💾 Update Expense</button>
    </div>
  </div>
</div>
`;

// ═══════════════════════════════════════════
// 🧩 MODULE DEFINITION
// ═══════════════════════════════════════════
export const SalonModule = {
  name: 'Salon & Beauty',
  icon: '💇‍♀️',
  navItems: [
    { id: 'panelMobileHome', label: 'Home', icon: '🏠', default: true },
    { id: 'panel2', label: 'Sell', icon: '✂️' },
    { id: 'panel3', label: 'Sales', icon: '📜' },
    { id: 'panelStaff', label: 'Staff', icon: '👨‍🎨' },
    { id: 'panel8', label: 'More', icon: '⚙️' },
    { id: 'panel1', label: 'Services', icon: '💇‍♀️' },
    { id: 'panel4', label: 'Expenses', icon: '💸' },
    { id: 'panel6', label: 'Reports', icon: '📊' }
  ],
  panels: [
    { id: 'panelMobileHome', html: `
      <div class="mobile-summary-card">
        <div style="font-size: 13px; font-weight: 700; margin-bottom: 16px; opacity: 0.9;">📅 Today's Summary</div>
        <div class="mobile-summary-row">
          <div class="mobile-summary-item"><div class="lbl">Sales</div><div class="val green" id="mobTodaySales">0.00</div></div>
          <div class="mobile-summary-item"><div class="lbl">Expenses</div><div class="val red" id="mobTodayExpenses">0.00</div></div>
          <div class="mobile-summary-item"><div class="lbl">Profit</div><div class="val blue" id="mobTodayProfit">0.00</div></div>
        </div>
      </div>
      <h3 style="font-size: 16px; font-weight: 800; color: var(--text-main); margin-bottom: 16px;">⚡ Quick Actions</h3>
      <div class="qa-grid">
        <div class="qa-card" onclick="switchPage('panel2', null)"><div class="qa-icon" style="background:rgba(245,158,11,0.1); color:var(--warning);">✂️</div><div class="qa-title">New Service Sale</div></div>
        <div class="qa-card" onclick="switchPage('panel1', null)"><div class="qa-icon" style="background:rgba(59,130,246,0.1); color:var(--info);">💇‍♀️</div><div class="qa-title">Services</div></div>
        <div class="qa-card" onclick="switchPage('panel3', null)"><div class="qa-icon" style="background:rgba(16,185,129,0.1); color:var(--success);">📜</div><div class="qa-title">Sales</div></div>
        <div class="qa-card" onclick="switchPage('panelStaff', null)"><div class="qa-icon" style="background:rgba(139,92,246,0.1); color:#8b5cf6;">👨‍🎨</div><div class="qa-title">Staff & Payroll</div></div>
        <div class="qa-card" onclick="switchPage('panel4', null)"><div class="qa-icon" style="background:rgba(239,68,68,0.1); color:var(--danger);">💸</div><div class="qa-title">Expenses</div></div>
        <div class="qa-card" onclick="switchPage('panel6', null)"><div class="qa-icon" style="background:rgba(59,130,246,0.1); color:var(--info);">📊</div><div class="qa-title">Reports</div></div>
      </div>
    `},
    { id: 'panel1', html: `
      <div class="card">
        <div class="card-title"><span>💇‍♀️ Salon & Beauty Services</span><button class="btn btn-primary btn-sm" onclick="window.openSalonServiceModal()">➕ Add Service</button></div>
        <div class="filter-bar"><input type="text" id="searchSalonService" placeholder="🔍 Search service, stylist, category..." oninput="window.slServiceSearch()"></div>
        <div id="salonServiceListContainer"></div>
        <div class="pagination-controls" id="salonServicePagination"></div>
      </div>
    `},
    { id: 'panel2', html: `
      <div class="pos-layout">
        <div class="pos-cart">
          <div class="pos-cart-header">
            <div id="posBranchSection" style="display:none; margin-bottom:12px;"><label class="field-label" style="margin-top:0;">🏢 Branch *</label><select id="orderBranch" style="margin-bottom:8px;"></select></div>
            <label class="field-label" style="margin-top:0;">👤 Customer (Optional)</label>
            <input type="text" id="orderCustomer" placeholder="Walk-in (or enter name)" style="margin-bottom:8px;">
            <label class="field-label">📞 Phone (Optional)</label>
            <input type="text" id="orderPhone" placeholder="+251..." style="margin-bottom:8px;">
            <label class="field-label">📅 Date *</label>
            <input type="date" id="orderDate" style="margin-bottom:8px;">
            <label class="field-label">💳 Payment Type</label>
            <select id="orderPaymentType" style="margin-bottom:8px;"><option value="cash">💵 Cash</option><option value="transfer">🏦 Transfer</option></select>
          </div>
          <div class="pos-cart-items" id="cartList"></div>
          <div class="pos-cart-footer">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;"><span style="font-size:14px; font-weight:700;">Total:</span><span id="cartTotal" style="font-size:20px; font-weight:800; color:var(--primary);">0.00 ETB</span></div>
            <label class="field-label" style="margin-top:0;">💰 Paid Amount</label><input type="number" id="orderPaid" placeholder="Leave empty for full amount" step="any" oninput="window.updateUnpaidDisplay()" style="margin-bottom:12px;">
            <div style="font-size:13px; color:var(--danger); font-weight:600; margin-bottom:12px;" id="unpaidDisplay">📝 Unpaid: 0.00 ETB</div>
            <button class="btn btn-success" onclick="window.completeOrder()">💸 Complete Sale</button>
            <button class="btn btn-outline" onclick="window.clearCart()">🗑️ Clear</button>
          </div>
        </div>
        <div class="pos-products">
          <div class="pos-products-header"><input type="text" id="searchProduct" placeholder="🔍 Search service, scrub, gel, stylist..." oninput="window.renderPOSProducts()" style="padding:12px 16px;"></div>
          <div class="pos-products-grid" id="sellProductList"></div>
        </div>
      </div>
    `},
    { id: 'panel3', html: `
      <div class="card">
        <div class="card-title">
          <span>📜 Sales History</span>
          <button class="btn btn-danger btn-sm" onclick="window.deleteAllOrders()" style="width:auto; margin:0; padding:6px 12px; font-size:12px;">🗑️ Delete All</button>
        </div>
        <div class="filter-bar"><input type="text" id="searchOrders" placeholder="🔍 Search staff, service, customer..." oninput="window.slOrdersSearch()"><select id="orderBranchFilter" onchange="window.slOrdersSearch()" style="display:none; width:auto;"><option value="all">📊 All Branches</option></select></div>
        <div class="date-filter-chips" id="orderDateChips">
          <button class="date-chip active" onclick="window.setOrderDateFilter('recent', this)">Recent</button>
          <button class="date-chip" onclick="window.setOrderDateFilter('date', this)">Date</button>
          <button class="date-chip" onclick="window.setOrderDateFilter('month', this)">Month</button>
          <button class="date-chip" onclick="window.setOrderDateFilter('all', this)">All</button>
        </div>
        <div id="orderDatePicker" style="display:none; margin-bottom:12px;"><input type="date" id="orderFilterDate" onchange="window.slOrdersSearch()"><input type="month" id="orderFilterMonth" onchange="window.slOrdersSearch()" style="display:none;"></div>
        <div id="ordersList"></div>
        <div class="pagination-controls" id="ordersPagination"></div>
      </div>
    `},
    { id: 'panelStaff', html: `
      <div class="card">
        <div class="card-title">
          <span>👨‍🎨 Staff Salary & Commission</span>
          <button class="btn btn-primary btn-sm" onclick="window.openStaffModal()">➕ Add Staff</button>
        </div>
        <div class="filter-bar">
          <input type="text" id="searchStaff" placeholder="🔍 Search staff name or role..." oninput="window.slStaffSearch()">
          <input type="month" id="staffMonthFilter" onchange="window.renderStaffList()" style="width:auto;">
          <select id="staffBranchFilter" onchange="window.slStaffSearch()" style="display:none; width:auto;"><option value="all">📊 All Branches</option></select>
        </div>
        <div id="staffListContainer"></div>
        <div class="pagination-controls" id="staffPagination"></div>
      </div>
    `},
    { id: 'panel4', html: `
      <div class="card">
        <div class="card-title"><span>💸 Expenses</span></div>
        <div style="background:var(--bg); padding:16px; border-radius:8px; margin-bottom:20px; border:1px solid var(--border);">
          <h4 style="font-size:14px; font-weight:700; margin-bottom:12px;">➕ Add Expense</h4>
          <div id="expBranchSection" style="display:none; margin-bottom:12px;"><label class="field-label" style="margin-top:0;">🏢 Branch *</label><select id="expBranch"></select></div>
          <label class="field-label" style="margin-top:0;">📁 Category *</label>
          <input list="expenseCategoryList" id="expCategory" placeholder="e.g. 🏠 Rent, 🧴 Salon Supplies, 👥 Staff Salary / Commission">
          <datalist id="expenseCategoryList"><option value="🏠 Rent"><option value="⚡ Electricity"><option value="💧 Water"><option value="🧴 Salon Supplies"><option value="👥 Staff Salary / Commission"><option value="📱 Phone"></datalist>
          <label class="field-label">💰 Amount (ETB) *</label><input type="number" id="expAmount" placeholder="0.00" step="any">
          <label class="field-label">📅 Date *</label><input type="date" id="expDate">
          <label class="field-label">📝 Note</label><input type="text" id="expNote" placeholder="Additional details...">
          <button class="btn btn-danger" onclick="window.addExpense()" style="margin-top:16px;">💾 Save Expense</button>
        </div>
        <h4 style="font-size:14px; font-weight:700; margin-bottom:12px;">📋 Recent Expenses</h4>
        <div class="filter-bar"><input type="text" id="searchExpense" placeholder="🔍 Search..." oninput="window.slExpensesSearch()"></div>
        <div class="date-filter-chips">
          <button class="date-chip active" onclick="window.setExpenseDateFilter('recent', this)">Recent</button>
          <button class="date-chip" onclick="window.setExpenseDateFilter('date', this)">Date</button>
          <button class="date-chip" onclick="window.setExpenseDateFilter('month', this)">Month</button>
          <button class="date-chip" onclick="window.setExpenseDateFilter('all', this)">All</button>
        </div>
        <div id="expenseDatePicker" style="display:none; margin-bottom:12px;"><input type="date" id="expenseFilterDate" oninput="window.slExpensesSearch()"><input type="month" id="expenseFilterMonth" oninput="window.slExpensesSearch()" style="display:none;"></div>
        <div id="expenseList"></div>
        <div class="pagination-controls" id="expensesPagination"></div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:20px;">
          <div class="summary-box red" style="margin-bottom:0;"><div class="label">Filtered / Today</div><div class="value" id="expMonthTotal" style="font-size:20px;">0.00</div></div>
          <div class="summary-box red" style="margin-bottom:0;"><div class="label">All Time</div><div class="value" id="expAllTotal" style="font-size:20px;">0.00</div></div>
        </div>
      </div>
    `},
    { id: 'panel6', html: `
      <div class="card">
        <div class="card-title"><span>📊 Reports</span></div>
        <div class="report-type-tabs">
          <button class="report-type-tab active" onclick="window.setReportType('daily', this)">📅 Daily</button>
          <button class="report-type-tab" onclick="window.setReportType('monthly', this)">📆 Monthly</button>
          <button class="report-type-tab" onclick="window.setReportType('yearly', this)">📊 Yearly</button>
        </div>
        <div id="reportHeader" style="text-align:center; font-size:13px; font-weight:700; color:var(--text-muted); margin-bottom:8px;">Daily</div>
        <div id="reportDateContainer" style="margin-bottom:16px;"><input type="date" id="reportDate" oninput="window.renderReports()"><input type="month" id="reportMonth" oninput="window.renderReports()" style="display:none;"><input type="number" id="reportYear" placeholder="2026" min="2000" max="2100" oninput="if(this.value.length >= 4) window.renderReports()" style="display:none;"></div>
        <div id="reportBranchSection" style="display:none; margin-bottom:16px;"><label class="field-label" style="margin-top:0;">🏢 Branch Filter</label><select id="reportBranch" onchange="window.renderReports()"><option value="all">📊 All Branches</option></select></div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:12px;">
          <div class="summary-box green" style="margin-bottom:0;"><div class="label">Revenue</div><div class="value" id="repRevenue" style="font-size:20px;">0.00</div></div>
          <div class="summary-box red" style="margin-bottom:0;"><div class="label">Expenses</div><div class="value" id="repExpenses" style="font-size:20px;">0.00</div></div>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:16px;">
          <div class="summary-box blue" style="margin-bottom:0;"><div class="label">Profit</div><div class="value" id="repProfit" style="font-size:20px;">0.00</div></div>
          <div class="summary-box orange" style="margin-bottom:0;"><div class="label">Staff Commissions</div><div class="value" id="repCommissions" style="font-size:20px;">0.00</div></div>
        </div>
        <div class="payment-breakdown">
          <div class="payment-breakdown-item cash"><div class="label">💵 Cash</div><div class="value" id="repCash">0.00</div></div>
          <div class="payment-breakdown-item transfer"><div class="label">🏦 Transfer</div><div class="value" id="repTransfer">0.00</div></div>
        </div>
      </div>
    `},
    { id: 'panel8', html: `
      <div class="card">
        <div class="card-title"><span>⚙️ Settings</span></div>
        <label class="field-label" style="margin-top:0;">🏢 Business Name</label><input type="text" id="settingBizName" placeholder="Business name">
        <label class="field-label">📞 Phone</label><input type="text" id="settingBizPhone" placeholder="+251...">
        <button class="btn btn-primary" onclick="window.saveSettings()">💾 Save Settings</button>
      </div>
      <div class="card" id="branchSettingsCard" style="display:none;">
        <div class="card-title"><span>🏢 Branches <span class="role-badge" style="background:var(--success); border-color:var(--success); margin-left:6px;">PRO</span></span></div>
        <div id="branchAddSection" style="display:flex; gap:10px; margin-bottom:16px;"><input type="text" id="newBranchName" placeholder="New branch name..." style="margin:0;"><button class="btn btn-primary" onclick="window.addBranch()" style="width:auto; margin-top:0; padding:0 16px;">➕ Add</button></div>
        <div id="branchesList" style="display:flex; flex-wrap:wrap; gap:8px;"></div>
      </div>
      <div class="card">
        <div class="card-title"><span>🎨 Theme</span></div>
        <div style="display:flex; gap:10px;"><button class="btn btn-outline" onclick="window.toggleDarkMode(false)" style="margin-top:0;">☀️ Light</button><button class="btn btn-outline" onclick="window.toggleDarkMode(true)" style="margin-top:0;">🌙 Dark</button></div>
      </div>
      <div class="card">
        <div class="card-title"><span>🚪 Account</span></div>
        <button class="btn btn-danger" onclick="window.logout()">Sign Out</button>
      </div>
    `}
  ],

  // ═══════════════════════════════════════════
  // 🚀 INIT
  // ═══════════════════════════════════════════
  init: async (appState) => {
    const modalHost = document.getElementById('globalModalContainer');
    if (modalHost) {
      if (
        !document.getElementById(SERVICE_MODAL_ID) ||
        !document.getElementById(STAFF_MODAL_ID) ||
        !document.getElementById(STAFF_PROFILE_MODAL_ID) ||
        !document.getElementById(EDIT_ORDER_MODAL_ID) ||
        !document.getElementById(EDIT_EXPENSE_MODAL_ID)
      ) {
        modalHost.insertAdjacentHTML('beforeend', SALON_MODALS_HTML);
      }
    }

    window.openSalonServiceModal = openSalonServiceModal;
    window.closeSalonServiceModal = closeSalonServiceModal;
    window.saveSalonService = saveSalonService;
    window.deleteSalonService = deleteSalonService;
    window.toggleCategory = toggleCategory;
    window.renderSalonServiceList = renderSalonServiceList;

    window.renderPOSProducts = renderPOSProducts;
    window.addToCart = addToCart;
    window.updateCartQty = updateCartQty;
    window.toggleCartItemWash = toggleCartItemWash;
    window.updateCartItemStylist = updateCartItemStylist;
    window.updateCartItemWasher = updateCartItemWasher;
    window.removeFromCart = removeFromCart;
    window.clearCart = clearCart;
    window.updateUnpaidDisplay = updateUnpaidDisplay;
    window.completeOrder = completeOrder;

    window.setOrderDateFilter = setOrderDateFilter;
    window.renderOrders = renderOrders;
    window.openEditOrderModal = openEditOrderModal;
    window.closeEditOrderModal = closeEditOrderModal;
    window.saveEditedOrder = saveEditedOrder;
    window.deleteOrder = deleteOrder;
    window.deleteAllOrders = deleteAllOrders;

    window.openStaffModal = openStaffModal;
    window.closeStaffModal = closeStaffModal;
    window.toggleStaffCommissionFields = toggleStaffCommissionFields;
    window.saveStaffMember = saveStaffMember;
    window.deleteStaffMember = deleteStaffMember;
    window.renderStaffList = renderStaffList;
    window.showStaffProfile = showStaffProfile;
    window.closeStaffProfile = closeStaffProfile;
    window.setStaffProfilePeriod = setStaffProfilePeriod;
    window.changeStaffProfileMonth = changeStaffProfileMonth;
    window.payStaffBalance = payStaffBalance;

    window.addExpense = addExpense;
    window.setExpenseDateFilter = setExpenseDateFilter;
    window.renderExpenses = renderExpenses;
    window.openEditExpenseModal = openEditExpenseModal;
    window.closeEditExpenseModal = closeEditExpenseModal;
    window.saveEditedExpense = saveEditedExpense;
    window.deleteExpense = deleteExpense;

    window.setReportType = setReportType;
    window.renderReports = renderReports;
    window.saveSettings = saveSettings;
    window.addBranch = addBranch;
    window.deleteBranch = deleteBranch;

    window.slServiceSearch = () => { servicePage = 1; renderSalonServiceList(); };
    window.slOrdersSearch = () => { ordersPage = 1; renderOrders(); };
    window.slStaffSearch = () => { staffPage = 1; renderStaffList(); };
    window.slExpensesSearch = () => { expensesPage = 1; renderExpenses(); };

    const today = todayStr();
    const curMonth = thisMonthStr();
    staffProfileMonth = curMonth;
    if (document.getElementById('orderDate')) document.getElementById('orderDate').value = today;
    if (document.getElementById('expDate')) document.getElementById('expDate').value = today;
    if (document.getElementById('reportDate')) document.getElementById('reportDate').value = today;
    if (document.getElementById('reportMonth')) document.getElementById('reportMonth').value = curMonth;
    if (document.getElementById('reportYear')) document.getElementById('reportYear').value = thisYearStr();
    if (document.getElementById('orderFilterDate')) document.getElementById('orderFilterDate').value = today;
    if (document.getElementById('orderFilterMonth')) document.getElementById('orderFilterMonth').value = curMonth;
    if (document.getElementById('expenseFilterDate')) document.getElementById('expenseFilterDate').value = today;
    if (document.getElementById('expenseFilterMonth')) document.getElementById('expenseFilterMonth').value = curMonth;
    if (document.getElementById('staffMonthFilter')) document.getElementById('staffMonthFilter').value = curMonth;

    await loadAllData(appState);
  },

  onPageChange: (panelId) => {
    if (panelId === 'panel1') renderSalonServiceList();
    if (panelId === 'panel2') { renderPOSProducts(); renderCart(); }
    if (panelId === 'panel3') renderOrders();
    if (panelId === 'panelStaff') renderStaffList();
    if (panelId === 'panel4') renderExpenses();
    if (panelId === 'panel6') renderReports();
    if (panelId === 'panelMobileHome') updateMobileHome();
  },

  cleanup: () => {
    if (unsubBranches) unsubBranches();
    if (unsubServices) unsubServices();
    if (unsubSales) unsubSales();
    if (unsubExpenses) unsubExpenses();
    if (unsubStaff) unsubStaff();
    unsubBranches = unsubServices = unsubSales = unsubExpenses = unsubStaff = null;

    document.getElementById(SERVICE_MODAL_ID)?.remove();
    document.getElementById(STAFF_MODAL_ID)?.remove();
    document.getElementById(STAFF_PROFILE_MODAL_ID)?.remove();
    document.getElementById(EDIT_ORDER_MODAL_ID)?.remove();
    document.getElementById(EDIT_EXPENSE_MODAL_ID)?.remove();

    allBranches = []; allServices = []; allSales = []; allExpenses = []; allStaff = []; cart = [];
    editingServiceId = null; editingStaffId = null; currentStaffId = null;
    editingOrderId = null; editingExpenseId = null;
    servicePage = 1; ordersPage = 1; staffPage = 1; expensesPage = 1;
    openCategories = new Set(); orderDateFilter = 'recent'; expenseDateFilter = 'recent'; reportType = 'daily';

    const fnNames = [
      'openSalonServiceModal', 'closeSalonServiceModal', 'saveSalonService', 'deleteSalonService',
      'toggleCategory', 'renderSalonServiceList', 'renderPOSProducts', 'addToCart', 'updateCartQty',
      'toggleCartItemWash', 'updateCartItemStylist', 'updateCartItemWasher', 'removeFromCart', 'clearCart',
      'updateUnpaidDisplay', 'completeOrder', 'setOrderDateFilter', 'renderOrders',
      'openEditOrderModal', 'closeEditOrderModal', 'saveEditedOrder', 'deleteOrder', 'deleteAllOrders',
      'openStaffModal', 'closeStaffModal', 'toggleStaffCommissionFields', 'saveStaffMember',
      'deleteStaffMember', 'renderStaffList', 'showStaffProfile', 'closeStaffProfile',
      'setStaffProfilePeriod', 'changeStaffProfileMonth', 'payStaffBalance',
      'addExpense', 'setExpenseDateFilter', 'renderExpenses',
      'openEditExpenseModal', 'closeEditExpenseModal', 'saveEditedExpense',
      'deleteExpense', 'setReportType', 'renderReports', 'saveSettings', 'addBranch',
      'deleteBranch', 'slServiceSearch', 'slOrdersSearch', 'slStaffSearch', 'slExpensesSearch'
    ];
    fnNames.forEach(fn => delete window[fn]);
  }
};

// ═══════════════════════════════════════════
// 📥 DATA LOADING
// ═══════════════════════════════════════════
async function loadAllData(appState) {
  const tenantId = appState?.tenantId || state.tenantId;
  if (!tenantId) return;

  unsubBranches = onSnapshot(query(collection(db, 'branches'), where('tenantId', '==', tenantId)), snap => {
    allBranches = []; snap.forEach(d => allBranches.push({ id: d.id, ...d.data() }));
    renderBranchSettings();
    updateBranchDropdowns();
  });
  unsubStaff = onSnapshot(query(collection(db, 'staff'), where('tenantId', '==', tenantId)), snap => {
    allStaff = []; snap.forEach(d => allStaff.push({ id: d.id, ...d.data() }));
    allStaff.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    updateServiceStaffDropdown();
    renderCart();
    renderStaffList();
    if (currentStaffId) showStaffProfile(currentStaffId);
    renderReports();
  });
  unsubServices = onSnapshot(query(collection(db, 'products'), where('tenantId', '==', tenantId)), snap => {
    allServices = []; snap.forEach(d => allServices.push({ id: d.id, ...d.data() }));
    allServices.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    renderSalonServiceList(); renderPOSProducts(); updateSalonCategories();
  });
  unsubSales = onSnapshot(query(collection(db, 'sales'), where('tenantId', '==', tenantId)), snap => {
    allSales = []; snap.forEach(d => allSales.push({ id: d.id, ...d.data() }));
    allSales.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    renderOrders(); renderStaffList();
    if (currentStaffId) showStaffProfile(currentStaffId);
    renderReports(); updateMobileHome();
  });
  unsubExpenses = onSnapshot(query(collection(db, 'expenses'), where('tenantId', '==', tenantId)), snap => {
    allExpenses = []; snap.forEach(d => allExpenses.push({ id: d.id, ...d.data() }));
    renderExpenses(); renderStaffList();
    if (currentStaffId) showStaffProfile(currentStaffId);
    renderReports(); updateMobileHome();
  });
}

// ═══════════════════════════════════════════
// 🧠 HELPERS & BRANCHES
// ═══════════════════════════════════════════
function updateMobileHome() {
  const today = todayStr();
  const todaySales = allSales.filter(s => s.date === today).reduce((s, o) => s + (Number(o.paidAmount) || 0), 0);
  const todayExpenses = allExpenses.filter(e => e.date === today).reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const todayProfit = todaySales - todayExpenses;
  const el1 = document.getElementById('mobTodaySales'); if (el1) el1.textContent = money(todaySales);
  const el2 = document.getElementById('mobTodayExpenses'); if (el2) el2.textContent = money(todayExpenses);
  const el3 = document.getElementById('mobTodayProfit'); if (el3) el3.textContent = money(todayProfit);
}

function updateServiceStaffDropdown() {
  const sel = document.getElementById('salonSvcStylist');
  if (!sel) return;
  const cur = sel.value;
  sel.innerHTML = `<option value="">-- No Default --</option>` +
    allStaff.map(st => `<option value="${esc(st.name)}">${esc(st.name)}${st.role ? ` (${esc(st.role)})` : ''}</option>`).join('');
  if (cur) sel.value = cur;
}

function updateSalonCategories() {
  const cats = [...new Set(allServices.map(s => s.category).filter(Boolean))];
  const dl = document.getElementById('salonCategoryList');
  if (dl && cats.length > 0) dl.innerHTML = cats.map(c => `<option value="${esc(c)}">`).join('');
}

function renderBranchSettings() {
  const card = document.getElementById('branchSettingsCard');
  if (!card) return;
  if (state.plan !== 'pro') { card.style.display = 'none'; return; }
  card.style.display = 'block';
  const list = document.getElementById('branchesList');
  if (!list) return;
  if (allBranches.length === 0) { list.innerHTML = '<p style="color:var(--text-muted); font-size:13px;">ምንም ቅርንጫፍ የለም</p>'; return; }
  list.innerHTML = allBranches.map(b => `
    <div style="display:flex; align-items:center; gap:8px; background:var(--bg); padding:8px 12px; border-radius:8px; border:1px solid var(--border);">
      <span style="font-weight:600; font-size:13px;">🏢 ${esc(b.name)}</span>
      ${b.name === 'Main' ? '' : `<button onclick="window.deleteBranch('${b.id}', '${escJs(b.name)}')" style="background:none; border:none; color:var(--danger); cursor:pointer; font-size:14px; padding:0;">×</button>`}
    </div>
  `).join('');
}

function updateBranchDropdowns() {
  const hasBranches = state.plan === 'pro' && allBranches.length > 0;
  const options = allBranches.map(b => `<option value="${esc(b.name)}">${esc(b.name)}</option>`).join('');
  const sections = ['posBranchSection', 'salonSvcBranchSection', 'staffBranchSection', 'expBranchSection', 'reportBranchSection', 'orderBranchFilter', 'staffBranchFilter'];
  sections.forEach(id => { const el = document.getElementById(id); if (el) el.style.display = hasBranches ? 'block' : 'none'; });
  const selects = ['orderBranch', 'salonSvcBranch', 'staffBranch', 'expBranch', 'reportBranch', 'orderBranchFilter', 'staffBranchFilter'];
  selects.forEach(id => {
    const el = document.getElementById(id);
    if (el && hasBranches) {
      const currentVal = el.value;
      const isAllOption = id === 'reportBranch' || id === 'orderBranchFilter' || id === 'staffBranchFilter';
      el.innerHTML = (isAllOption ? '<option value="all">📊 All Branches</option>' : '') + options;
      if (currentVal) el.value = currentVal;
    }
  });
}

async function addBranch() {
  if (state.plan !== 'pro') return showToast('Pro plan ብቻ!', 'error');
  const name = document.getElementById('newBranchName').value.trim();
  if (!name) return showToast('የቅርንጫፍ ስም ያስፈልጋል', 'error');
  if (allBranches.find(b => b.name.toLowerCase() === name.toLowerCase())) return showToast('ይህ ቅርንጫፍ አስቀድሞ አለ', 'error');
  try {
    await addDoc(collection(db, 'branches'), { tenantId: state.tenantId, name, createdAt: serverTimestamp() });
    document.getElementById('newBranchName').value = '';
    showToast('✅ ቅርንጫፍ ተጨምሯል');
  } catch (e) { showToast('❌ ስህተት: ' + e.message, 'error'); }
}

async function deleteBranch(id, name) {
  if (name === 'Main') return showToast('Main ማጥፋት አይቻልም', 'error');
  if (!confirm(`"${name}" ቅርንጫፍን ማጥፋት?`)) return;
  try { await deleteDoc(doc(db, 'branches', id)); showToast('✅ ተጠፍቷል'); } catch (e) { showToast('❌ ስህተት', 'error'); }
}

// ═══════════════════════════════════════════
// 💇‍♀️ SERVICES
// ═══════════════════════════════════════════
function openSalonServiceModal(id = null) {
  editingServiceId = id;
  updateSalonCategories();
  updateServiceStaffDropdown();
  if (id) {
    const s = allServices.find(x => x.id === id);
    if (!s) return;
    document.getElementById('salonServiceModalTitle').textContent = '✏️ Edit Service';
    document.getElementById('salonSvcCategory').value = s.category || '';
    document.getElementById('salonSvcName').value = s.name || '';
    document.getElementById('salonSvcStylist').value = s.stylist || '';
    document.getElementById('salonSvcPrice').value = s.price || '';
    document.getElementById('salonSvcWashPrice').value = s.washPrice ?? 0;
    if (state.plan === 'pro' && s.branch && document.getElementById('salonSvcBranch')) {
      document.getElementById('salonSvcBranch').value = s.branch;
    }
    document.getElementById('saveSalonSvcBtn').textContent = '💾 Update';
  } else {
    document.getElementById('salonServiceModalTitle').textContent = '➕ Add Service';
    document.getElementById('salonSvcCategory').value = '';
    document.getElementById('salonSvcName').value = '';
    document.getElementById('salonSvcStylist').value = '';
    document.getElementById('salonSvcPrice').value = '';
    document.getElementById('salonSvcWashPrice').value = '0';
    document.getElementById('saveSalonSvcBtn').textContent = '💾 Save';
  }
  document.getElementById(SERVICE_MODAL_ID)?.classList.add('open');
}

function closeSalonServiceModal() {
  document.getElementById(SERVICE_MODAL_ID)?.classList.remove('open');
  editingServiceId = null;
}

async function saveSalonService() {
  const category = document.getElementById('salonSvcCategory').value.trim();
  const name = document.getElementById('salonSvcName').value.trim();
  const stylist = document.getElementById('salonSvcStylist').value.trim();
  const price = parseFloat(document.getElementById('salonSvcPrice').value);
  const washPrice = parseFloat(document.getElementById('salonSvcWashPrice').value) || 0;
  const branch = state.plan === 'pro' ? (document.getElementById('salonSvcBranch')?.value || 'Main') : 'Main';

  if (!category) return showToast('Category ያስፈልጋል', 'error');
  if (!name) return showToast('የአገልግሎት ስም ያስፈልጋል', 'error');
  if (isNaN(price) || price <= 0) return showToast('ትክክል ያለው ዋጋ ያስፈልጋል', 'error');
  if (washPrice < 0) return showToast('የእጥበት ዋጋ ከ 0 ማነስ አይችልም', 'error');

  try {
    if (editingServiceId) {
      await updateDoc(doc(db, 'products', editingServiceId), { category, name, stylist, price, washPrice, branch });
      showToast('✅ ተሻሽሏል');
    } else {
      await addDoc(collection(db, 'products'), { tenantId: state.tenantId, category, name, stylist, price, washPrice, branch, serviceType: 'salon', createdAt: serverTimestamp() });
      showToast('✅ አገልግሎት ተጨምሯል');
    }
    closeSalonServiceModal();
  } catch (e) { showToast('❌ ስህተት: ' + e.message, 'error'); }
}

async function deleteSalonService(id) {
  const s = allServices.find(x => x.id === id);
  if (!confirm(`"${s?.name}" ን ማጥፋት?`)) return;
  try { await deleteDoc(doc(db, 'products', id)); showToast('✅ ተጠፍቷል'); } catch (e) { showToast('❌ ስህተት', 'error'); }
}

function toggleCategory(catName) {
  if (openCategories.has(catName)) openCategories.delete(catName);
  else openCategories.add(catName);
  renderSalonServiceList();
}

function renderSalonServiceList() {
  const container = document.getElementById('salonServiceListContainer');
  if (!container) return;
  const search = (document.getElementById('searchSalonService')?.value || '').toLowerCase();
  let filtered = allServices;
  if (search) {
    filtered = filtered.filter(s =>
      (s.name || '').toLowerCase().includes(search) ||
      (s.category || '').toLowerCase().includes(search) ||
      (s.stylist || '').toLowerCase().includes(search)
    );
  }

  if (filtered.length === 0) {
    container.innerHTML = `<div style="text-align:center; padding:40px; color:var(--text-muted);"><div style="font-size:48px; margin-bottom:12px;">💇‍♀️</div><div style="font-weight:600;">ምንም አገልግሎት የለም</div></div>`;
    renderPagination('salonServicePagination', 0, servicePage, servicePerPage, (p) => { servicePage = p; renderSalonServiceList(); }, (pp) => { servicePerPage = pp; servicePage = 1; renderSalonServiceList(); });
    return;
  }

  const totalPages = Math.ceil(filtered.length / servicePerPage);
  if (servicePage > totalPages) servicePage = totalPages;
  const start = (servicePage - 1) * servicePerPage;
  const paginated = filtered.slice(start, start + servicePerPage);

  const grouped = {};
  paginated.forEach(s => { const cat = s.category || 'Other'; if (!grouped[cat]) grouped[cat] = []; grouped[cat].push(s); });

  container.innerHTML = Object.keys(grouped).sort().map(cat => {
    const items = grouped[cat].sort((a, b) => a.name.localeCompare(b.name));
    const isOpen = openCategories.has(cat) || (search && search.length > 0);
    return `<div class="category-collapsible ${isOpen ? 'open' : ''}"><div class="category-header" onclick="window.toggleCategory('${escJs(cat)}')"><div class="category-header-left"><span class="category-arrow">▶</span><span class="category-name">📁 ${esc(cat)}</span><span class="category-count">${items.length}</span></div></div><div class="category-body">${items.map(s => `<div class="item-row"><div class="item-row-name">✂️ ${esc(s.name)} ${s.stylist ? `<small style="font-size:11px; color:var(--text-muted);">• 👨‍🎨 ${esc(s.stylist)}</small>` : ''}${(s.washPrice || 0) > 0 ? ` <small style="font-size:11px; color:var(--info); font-weight:700;">• 🧴 Wash +${money(s.washPrice)}</small>` : ''}</div><div class="item-row-price">${money(s.price)} ETB</div><div style="display:flex; gap:4px;"><button class="action-btn btn-edit" onclick="event.stopPropagation(); window.openSalonServiceModal('${s.id}')" style="background:rgba(59,130,246,0.1); color:var(--info); padding:4px 8px; border-radius:6px; border:none; cursor:pointer;">✏️</button><button class="action-btn btn-delete" onclick="event.stopPropagation(); window.deleteSalonService('${s.id}')" style="background:rgba(239,68,68,0.1); color:var(--danger); padding:4px 8px; border-radius:6px; border:none; cursor:pointer;">🗑️</button></div></div>`).join('')}</div></div>`;
  }).join('');

  renderPagination('salonServicePagination', filtered.length, servicePage, servicePerPage, (p) => { servicePage = p; renderSalonServiceList(); }, (pp) => { servicePerPage = pp; servicePage = 1; renderSalonServiceList(); });
}

// ═══════════════════════════════════════════
// 🛒 POS / SELL (WITH WASH OPTION & ADD-ONS)
// ═══════════════════════════════════════════
function renderPOSProducts() {
  const listEl = document.getElementById('sellProductList');
  if (!listEl) return;
  const search = (document.getElementById('searchProduct')?.value || '').toLowerCase();
  let filtered = allServices;
  if (search) {
    filtered = filtered.filter(s =>
      (s.name || '').toLowerCase().includes(search) ||
      (s.category || '').toLowerCase().includes(search) ||
      (s.stylist || '').toLowerCase().includes(search)
    );
  }
  if (filtered.length === 0) { listEl.innerHTML = '<div style="grid-column:1/-1; text-align:center; padding:20px; color:var(--text-muted);">ምንም አገልግሎት የለም</div>'; return; }

  listEl.innerHTML = filtered.sort((a, b) => a.name.localeCompare(b.name)).map(s => `
    <div class="product-card" onclick="window.addToCart('${s.id}')">
      <div>
        <div class="p-name">${esc(s.name)}</div>
        <div style="font-size:11px; color:var(--text-muted); margin-top:2px;">
          ${esc(s.category || '')}${(s.washPrice || 0) > 0 ? ` • 🧴 +${money(s.washPrice)}` : ''}
        </div>
      </div>
      <div class="p-price">${money(s.price)}</div>
    </div>
  `).join('');
}

function addToCart(id) {
  const s = allServices.find(x => x.id === id);
  if (!s) return;
  const matchedStaff = s.stylist ? allStaff.find(st => st.name.toLowerCase() === s.stylist.toLowerCase()) : null;
  cart.push({
    id,
    name: s.name,
    basePrice: parseFloat(s.price) || 0,
    washPrice: parseFloat(s.washPrice) || 0,
    hasWash: false,
    qty: 1,
    stylistId: matchedStaff ? matchedStaff.id : '',
    stylistName: matchedStaff ? matchedStaff.name : (s.stylist || ''),
    washerId: '',
    washerName: ''
  });
  renderCart();
}

function updateCartQty(i, delta) {
  const item = cart[i]; if (!item) return;
  const newQty = item.qty + delta;
  if (newQty <= 0) { cart.splice(i, 1); renderCart(); return; }
  item.qty = newQty;
  renderCart();
}

function toggleCartItemWash(i, checked) {
  const item = cart[i]; if (!item) return;
  item.hasWash = Boolean(checked);
  if (!item.hasWash) {
    item.washerId = '';
    item.washerName = '';
  }
  renderCart();
}

function updateCartItemStylist(i, staffId) {
  const item = cart[i]; if (!item) return;
  const st = allStaff.find(x => x.id === staffId);
  item.stylistId = st ? st.id : '';
  item.stylistName = st ? st.name : '';
}

function updateCartItemWasher(i, staffId) {
  const item = cart[i]; if (!item) return;
  const st = allStaff.find(x => x.id === staffId);
  item.washerId = st ? st.id : '';
  item.washerName = st ? st.name : '';
  if (item.washerId && !item.hasWash) {
    item.hasWash = true;
    renderCart();
  }
}

function removeFromCart(i) { cart.splice(i, 1); renderCart(); }
function clearCart() { cart = []; renderCart(); }

function getCartItemUnitTotal(c) {
  return (c.basePrice || 0) + (c.hasWash ? (c.washPrice || 0) : 0);
}

function renderCart() {
  const el = document.getElementById('cartList'); if (!el) return;
  if (cart.length === 0) {
    el.innerHTML = '<div style="text-align:center; color:var(--text-muted); padding:40px 0;">🛒 Cart is empty</div>';
    document.getElementById('cartTotal').textContent = '0.00 ETB';
    updateUnpaidDisplay();
    return;
  }

  let total = 0;
  el.innerHTML = cart.map((c, i) => {
    const unitPrice = getCartItemUnitTotal(c);
    const lineTotal = unitPrice * c.qty;
    total += lineTotal;

    const stylistOpts = `<option value="">-- ሰራተኛ ይምረጡ --</option>` +
      allStaff.map(st => `<option value="${esc(st.id)}" ${c.stylistId === st.id ? 'selected' : ''}>${esc(st.name)}${st.role ? ` (${esc(st.role)})` : ''}</option>`).join('');
    const washerOpts = `<option value="">-- አጣቢ ይምረጡ --</option>` +
      allStaff.map(st => `<option value="${esc(st.id)}" ${c.washerId === st.id ? 'selected' : ''}>${esc(st.name)}${st.role ? ` (${esc(st.role)})` : ''}</option>`).join('');

    const hasWashOption = (c.washPrice || 0) > 0;

    return `
      <div class="cart-item" style="flex-direction:column; align-items:stretch; gap:8px; padding:11px; border-bottom:1px solid var(--border);">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
          <div class="ci-info">
            <div class="ci-name">${esc(c.name)} ${c.hasWash ? `<span style="font-size:11px; color:var(--info); font-weight:700;">(+እጥበት)</span>` : ''}</div>
            <div class="ci-price">${money(c.basePrice)}${c.hasWash ? ` + ${money(c.washPrice)} wash` : ''} ETB</div>
          </div>
          <div class="ci-qty"><button onclick="window.updateCartQty(${i}, -1)">−</button><span>${c.qty}</span><button onclick="window.updateCartQty(${i}, 1)">+</button></div>
          <div class="ci-total">${money(lineTotal)}</div>
          <div class="ci-del" onclick="window.removeFromCart(${i})">✕</div>
        </div>

        ${hasWashOption ? `
          <label style="display:flex; align-items:center; gap:8px; background:rgba(59,130,246,0.08); border:1px solid rgba(59,130,246,0.25); padding:7px 10px; border-radius:8px; cursor:pointer; font-size:12.5px; font-weight:700; color:var(--text-main); margin:0;">
            <input type="checkbox" ${c.hasWash ? 'checked' : ''} onchange="window.toggleCartItemWash(${i}, this.checked)" style="width:16px; height:16px; margin:0; cursor:pointer;">
            <span>🧴 እጥበት አለው (+${money(c.washPrice)} ETB)</span>
          </label>
        ` : ''}

        <div style="display:grid; grid-template-columns:${c.hasWash ? '1fr 1fr' : '1fr'}; gap:6px;">
          <div>
            <div style="font-size:10px; font-weight:700; color:var(--text-muted); margin-bottom:2px;">👨‍🎨 ዋና ሰራተኛ (Stylist)</div>
            <select onchange="window.updateCartItemStylist(${i}, this.value)" style="padding:6px 8px; font-size:12px; margin:0;">${stylistOpts}</select>
          </div>
          ${c.hasWash ? `
            <div>
              <div style="font-size:10px; font-weight:700; color:var(--info); margin-bottom:2px;">🧴 አጣቢ ሰራተኛ (Washer)</div>
              <select onchange="window.updateCartItemWasher(${i}, this.value)" style="padding:6px 8px; font-size:12px; margin:0; border-color:rgba(59,130,246,0.45);">${washerOpts}</select>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }).join('');

  document.getElementById('cartTotal').textContent = money(total) + ' ETB';
  updateUnpaidDisplay();
}

function updateUnpaidDisplay() {
  const total = cart.reduce((s, c) => s + (getCartItemUnitTotal(c) * c.qty), 0);
  const paidRaw = document.getElementById('orderPaid')?.value;
  const paid = (paidRaw === '' || paidRaw === null || paidRaw === undefined) ? total : (parseFloat(paidRaw) || 0);
  const unpaid = Math.max(0, total - paid);
  const el = document.getElementById('unpaidDisplay');
  if (el) el.textContent = `📝 Unpaid: ${money(unpaid)} ETB`;
}

async function completeOrder() {
  const customer = document.getElementById('orderCustomer').value.trim() || 'Walk-in';
  const phone = document.getElementById('orderPhone').value.trim();
  const orderDate = document.getElementById('orderDate').value;
  const total = cart.reduce((s, c) => s + (getCartItemUnitTotal(c) * c.qty), 0);
  const paidRaw = document.getElementById('orderPaid').value;
  const paid = (paidRaw === '' || paidRaw === null) ? total : (parseFloat(paidRaw) || 0);
  const paymentType = document.getElementById('orderPaymentType').value;
  const branch = state.plan === 'pro' ? (document.getElementById('orderBranch')?.value || 'Main') : 'Main';

  if (!orderDate) return showToast('ቀን ያስፈልጋል', 'error');
  if (cart.length === 0) return showToast('Cart ባዶ ነው', 'error');
  if (paid > total) return showToast('የተከፈለው ከጠቅላላ መብለጥ አይችልም', 'error');

  if (allStaff.length > 0 && cart.some(c => !c.stylistId && !c.stylistName)) {
    return showToast('እባክዎ ለእያንዳንዱ አገልግሎት ዋና ሰራተኛ ይምረጡ', 'error');
  }
  if (allStaff.length > 0 && cart.some(c => c.hasWash && !c.washerId && !c.washerName)) {
    return showToast('እጥበት ስለተመረጠ እባክዎ አጣቢ ሰራተኛ (Washer) ይምረጡ', 'error');
  }

  try {
    const items = cart.map(c => {
      const baseLineTotal = (c.basePrice || 0) * c.qty;
      const washLineTotal = c.hasWash ? ((c.washPrice || 0) * c.qty) : 0;
      const lineTotal = baseLineTotal + washLineTotal;

      const stylistObj = allStaff.find(s => s.id === c.stylistId || s.name === c.stylistName);
      const washerObj = c.hasWash ? allStaff.find(s => s.id === c.washerId || s.name === c.washerName) : null;

      const stylistPct = (stylistObj && stylistObj.hasCommission) ? (parseFloat(stylistObj.serviceCommissionPct) || 0) : 0;
      const stylistCommission = Math.round(baseLineTotal * (stylistPct / 100) * 100) / 100;

      const washerPct = (washerObj && washerObj.hasCommission) ? (parseFloat(washerObj.washCommissionPct) || 0) : 0;
      const washerCommission = c.hasWash ? (Math.round(washLineTotal * (washerPct / 100) * 100) / 100) : 0;

      return {
        id: c.id,
        name: c.name,
        basePrice: c.basePrice || 0,
        washPrice: c.hasWash ? (c.washPrice || 0) : 0,
        hasWash: Boolean(c.hasWash),
        price: getCartItemUnitTotal(c),
        qty: c.qty,
        baseTotal: baseLineTotal,
        washTotal: washLineTotal,
        total: lineTotal,
        stylistId: stylistObj?.id || c.stylistId || '',
        stylistName: stylistObj?.name || c.stylistName || '',
        stylistCommissionPct: stylistPct,
        stylistCommission,
        washerId: c.hasWash ? (washerObj?.id || c.washerId || '') : '',
        washerName: c.hasWash ? (washerObj?.name || c.washerName || '') : '',
        washerCommissionPct: washerPct,
        washerCommission
      };
    });

    const totalCommission = items.reduce((s, it) => s + (it.stylistCommission || 0) + (it.washerCommission || 0), 0);
    const staffSummary = [...new Set(items.flatMap(it => [it.stylistName, it.washerName]).filter(Boolean))].join(', ');

    await addDoc(collection(db, 'sales'), {
      tenantId: state.tenantId,
      customer,
      customerPhone: phone,
      stylist: staffSummary,
      date: orderDate,
      items,
      total,
      paidAmount: paid,
      unpaidAmount: total - paid,
      totalCommission,
      paymentType,
      branch,
      status: 'completed',
      createdAt: serverTimestamp()
    });

    showToast('✅ ሽያጭ ተመዝግቧል');
    cart = []; renderCart();
    document.getElementById('orderCustomer').value = '';
    document.getElementById('orderPhone').value = '';
    document.getElementById('orderPaid').value = '';
    document.getElementById('orderDate').value = todayStr();
    document.getElementById('orderPaymentType').value = 'cash';
  } catch (e) { showToast('❌ ስህተት: ' + e.message, 'error'); }
}

// ═══════════════════════════════════════════
// 📜 SALES HISTORY
// ═══════════════════════════════════════════
function getFilteredOrders() {
  const search = (document.getElementById('searchOrders')?.value || '').toLowerCase();
  let filtered = allSales.filter(o => !o.orderDeleted);
  const branchFilter = state.plan === 'pro' ? (document.getElementById('orderBranchFilter')?.value || 'all') : 'all';
  if (branchFilter !== 'all') filtered = filtered.filter(o => o.branch === branchFilter);
  if (orderDateFilter === 'recent') {
    const today = todayStr();
    const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split('T')[0];
    filtered = filtered.filter(o => o.date === today || o.date === yesterdayStr);
  } else if (orderDateFilter === 'date') {
    const d = document.getElementById('orderFilterDate')?.value;
    if (d) filtered = filtered.filter(o => o.date === d);
  } else if (orderDateFilter === 'month') {
    const m = document.getElementById('orderFilterMonth')?.value;
    if (m) filtered = filtered.filter(o => (o.date || '').startsWith(m));
  }
  if (search) {
    filtered = filtered.filter(o => {
      const itemsText = (o.items || []).map(i => `${i.name} ${i.stylistName || ''} ${i.washerName || ''}`).join(' ');
      return `${o.customer || ''} ${o.stylist || ''} ${itemsText}`.toLowerCase().includes(search);
    });
  }
  return filtered;
}

function setOrderDateFilter(filter, btn) {
  orderDateFilter = filter;
  document.querySelectorAll('#orderDateChips .date-chip').forEach(c => c.classList.remove('active'));
  btn.classList.add('active');
  const picker = document.getElementById('orderDatePicker');
  const dateInput = document.getElementById('orderFilterDate');
  const monthInput = document.getElementById('orderFilterMonth');
  if (filter === 'date') { picker.style.display = 'block'; dateInput.style.display = 'block'; monthInput.style.display = 'none'; }
  else if (filter === 'month') { picker.style.display = 'block'; dateInput.style.display = 'none'; monthInput.style.display = 'block'; }
  else { picker.style.display = 'none'; }
  ordersPage = 1;
  renderOrders();
}

function renderOrders() {
  const el = document.getElementById('ordersList');
  if (!el) return;
  const filtered = getFilteredOrders();

  if (filtered.length === 0) {
    el.innerHTML = '<div style="text-align:center; padding:40px; color:var(--text-muted);">📜 ምንም ሽያጭ የለም</div>';
    renderPagination('ordersPagination', 0, ordersPage, ordersPerPage, (p) => { ordersPage = p; renderOrders(); }, (pp) => { ordersPerPage = pp; ordersPage = 1; renderOrders(); });
    return;
  }

  const totalPages = Math.ceil(filtered.length / ordersPerPage);
  if (ordersPage > totalPages) ordersPage = totalPages;
  const start = (ordersPage - 1) * ordersPerPage;
  const paginated = filtered.slice(start, start + ordersPerPage);

  el.innerHTML = paginated.map(o => {
    const itemsList = (o.items || []).map(i => {
      const washTag = i.hasWash ? ` + 🧴 እጥበት (${money(i.washTotal ?? i.washPrice ?? 0)})` : '';
      const stInfo = i.stylistName ? ` • 👨‍🎨 ${esc(i.stylistName)}${i.stylistCommission > 0 ? ` (${money(i.stylistCommission)})` : ''}` : '';
      const wsInfo = (i.hasWash && i.washerName) ? ` • 🧴 ${esc(i.washerName)}${i.washerCommission > 0 ? ` (${money(i.washerCommission)})` : ''}` : '';
      return `${esc(i.name)} × ${i.qty}${washTag} = ${money(i.total)} ETB${stInfo}${wsInfo}`;
    }).join('<br>');
    const unpaid = Math.max(0, (Number(o.total) || 0) - (Number(o.paidAmount) || 0));
    return `<div class="order-card" style="border-left: 4px solid var(--primary);">
      <div class="order-card-header">
        <div>
          <div class="order-card-customer">👤 ${esc(o.customer || 'Walk-in')}</div>
          <div class="order-card-phone">${o.customerPhone ? `📞 ${esc(o.customerPhone)} • ` : ''}${o.stylist ? `👨‍🎨 ${esc(o.stylist)}` : ''}</div>
          ${o.branch ? `<div style="font-size:11px; color:var(--text-muted); margin-top:2px;">🏢 ${esc(o.branch)}</div>` : ''}
        </div>
        <div style="display:flex; flex-direction:column; align-items:flex-end; gap:6px;">
          <div style="display:flex; align-items:center; gap:6px;">
            <div class="order-card-pickup">📅 ${esc(o.date || '-')}</div>
            <button onclick="window.openEditOrderModal('${o.id}')" title="Edit Sale" style="background:rgba(59,130,246,0.12); color:var(--info); padding:4px 8px; border-radius:6px; border:none; cursor:pointer; font-size:12px;">✏️</button>
            <button onclick="window.deleteOrder('${o.id}')" title="Delete Sale" style="background:rgba(239,68,68,0.12); color:var(--danger); padding:4px 8px; border-radius:6px; border:none; cursor:pointer; font-size:12px;">🗑️</button>
          </div>
        </div>
      </div>
      <div class="order-card-items">${itemsList}</div>
      <div class="order-card-footer">
        <div>
          <span class="order-card-total">Total: ${money(o.total)} ETB</span>
          <div style="margin-top:4px;">
            <span class="order-card-paid">✅ Paid: ${money(o.paidAmount || 0)}</span>
            <span style="font-size:11px; color:var(--text-muted); margin-left:8px;">${o.paymentType === 'transfer' ? '🏦 Transfer' : '💵 Cash'}</span>
            ${(o.totalCommission || 0) > 0 ? `<span style="font-size:11px; color:var(--warning); font-weight:700; margin-left:8px;">🤝 Comm: ${money(o.totalCommission)}</span>` : ''}
            ${unpaid > 0.01 ? `<br><span class="order-card-unpaid">⚠️ Unpaid: ${money(unpaid)}</span>` : ''}
          </div>
        </div>
      </div>
    </div>`;
  }).join('');

  renderPagination('ordersPagination', filtered.length, ordersPage, ordersPerPage, (p) => { ordersPage = p; renderOrders(); }, (pp) => { ordersPerPage = pp; ordersPage = 1; renderOrders(); });
}

function openEditOrderModal(id) {
  const order = allSales.find(o => o.id === id);
  if (!order) return;
  editingOrderId = id;
  document.getElementById('editOrderCustomer').value = order.customer || 'Walk-in';
  document.getElementById('editOrderPhone').value = order.customerPhone || '';
  document.getElementById('editOrderDate').value = order.date || todayStr();
  document.getElementById('editOrderPaymentType').value = order.paymentType || 'cash';
  document.getElementById('editOrderTotal').value = Number(order.total) || 0;
  document.getElementById('editOrderPaid').value = Number(order.paidAmount) || 0;
  document.getElementById(EDIT_ORDER_MODAL_ID)?.classList.add('open');
}

function closeEditOrderModal() {
  document.getElementById(EDIT_ORDER_MODAL_ID)?.classList.remove('open');
  editingOrderId = null;
}

async function saveEditedOrder() {
  if (!editingOrderId) return;
  const customer = document.getElementById('editOrderCustomer').value.trim() || 'Walk-in';
  const customerPhone = document.getElementById('editOrderPhone').value.trim();
  const date = document.getElementById('editOrderDate').value;
  const paymentType = document.getElementById('editOrderPaymentType').value;
  const total = parseFloat(document.getElementById('editOrderTotal').value);
  const paidAmount = parseFloat(document.getElementById('editOrderPaid').value) || 0;

  if (!date) return showToast('ቀን ያስፈልጋል', 'error');
  if (isNaN(total) || total < 0) return showToast('ትክክል ያለው Total ያስፈልጋል', 'error');
  if (paidAmount < 0 || paidAmount > total) return showToast('የተከፈለው መጠን ከ 0 እስከ Total መሆን አለበት', 'error');

  const unpaidAmount = Math.max(0, total - paidAmount);
  try {
    await updateDoc(doc(db, 'sales', editingOrderId), { customer, customerPhone, date, paymentType, total, paidAmount, unpaidAmount });
    showToast('✅ ሽያጭ ተሻሽሏል');
    closeEditOrderModal();
  } catch (e) { showToast('❌ ስህተት: ' + e.message, 'error'); }
}

async function deleteOrder(id) {
  const order = allSales.find(o => o.id === id);
  if (!confirm(`የ "${order?.customer || 'Sale'}" ሽያጭ ከዝርዝር ማጥፋት? (የሪፖርት ድምር አይቀንስም)`)) return;
  try {
    await updateDoc(doc(db, 'sales', id), { orderDeleted: true, deletedAt: serverTimestamp() });
    allSales = allSales.map(o => o.id === id ? { ...o, orderDeleted: true } : o);
    showToast('✅ ሽያጭ ከዝርዝር ተወግዷል (ሪፖርት ተጠብቋል)');
    renderOrders();
    renderReports();
    updateMobileHome();
  } catch (e) { showToast('❌ ስህተት: ' + e.message, 'error'); }
}

async function deleteAllOrders() {
  const targets = getFilteredOrders();
  if (targets.length === 0) return showToast('የሚጠፋ ሽያጭ የለም', 'error');
  if (!confirm(`የተጣሩትን ${targets.length} Sales ከዝርዝር ማጥፋት? (የሪፖርት ድምር አይቀንስም)`)) return;

  try {
    const targetIds = new Set(targets.map(o => o.id));
    for (const o of targets) {
      await updateDoc(doc(db, 'sales', o.id), { orderDeleted: true, deletedAt: serverTimestamp() });
    }
    allSales = allSales.map(o => targetIds.has(o.id) ? { ...o, orderDeleted: true } : o);
    ordersPage = 1;
    showToast(`✅ ${targets.length} Sales ከዝርዝር ተወግደዋል (ሪፖርት ተጠብቋል)`);
    renderOrders();
    renderReports();
    updateMobileHome();
  } catch (e) { showToast('❌ ስህተት: ' + e.message, 'error'); }
}

// ═══════════════════════════════════════════
// 👨‍🎨 STAFF SALARY, COMMISSION & PAYOUT
// ═══════════════════════════════════════════
function openStaffModal(id = null) {
  editingStaffId = id;
  if (id) {
    const st = allStaff.find(x => x.id === id);
    if (!st) return;
    document.getElementById('salonStaffModalTitle').textContent = '✏️ Edit Staff Member';
    document.getElementById('staffNameInput').value = st.name || '';
    document.getElementById('staffPhoneInput').value = st.phone || '';
    document.getElementById('staffRoleInput').value = st.role || '';
    document.getElementById('staffBaseSalaryInput').value = st.baseSalary ?? 0;
    document.getElementById('staffHasCommission').value = st.hasCommission ? 'yes' : 'no';
    document.getElementById('staffServicePct').value = st.serviceCommissionPct ?? 0;
    document.getElementById('staffWashPct').value = st.washCommissionPct ?? 0;
    if (state.plan === 'pro' && st.branch && document.getElementById('staffBranch')) {
      document.getElementById('staffBranch').value = st.branch;
    }
    document.getElementById('saveStaffBtn').textContent = '💾 Update Staff';
  } else {
    document.getElementById('salonStaffModalTitle').textContent = '➕ Add Staff Member';
    document.getElementById('staffNameInput').value = '';
    document.getElementById('staffPhoneInput').value = '';
    document.getElementById('staffRoleInput').value = '';
    document.getElementById('staffBaseSalaryInput').value = '0';
    document.getElementById('staffHasCommission').value = 'yes';
    document.getElementById('staffServicePct').value = '0';
    document.getElementById('staffWashPct').value = '0';
    document.getElementById('saveStaffBtn').textContent = '💾 Save Staff';
  }
  toggleStaffCommissionFields();
  document.getElementById(STAFF_MODAL_ID)?.classList.add('open');
}

function closeStaffModal() {
  document.getElementById(STAFF_MODAL_ID)?.classList.remove('open');
  editingStaffId = null;
}

function toggleStaffCommissionFields() {
  const hasComm = document.getElementById('staffHasCommission')?.value === 'yes';
  const box = document.getElementById('staffCommissionFields');
  if (box) box.style.display = hasComm ? 'block' : 'none';
}

async function saveStaffMember() {
  const name = document.getElementById('staffNameInput').value.trim();
  const phone = document.getElementById('staffPhoneInput').value.trim();
  const role = document.getElementById('staffRoleInput').value.trim() || 'Stylist';
  const baseSalary = parseFloat(document.getElementById('staffBaseSalaryInput').value) || 0;
  const hasCommission = document.getElementById('staffHasCommission').value === 'yes';
  const serviceCommissionPct = hasCommission ? (parseFloat(document.getElementById('staffServicePct').value) || 0) : 0;
  const washCommissionPct = hasCommission ? (parseFloat(document.getElementById('staffWashPct').value) || 0) : 0;
  const branch = state.plan === 'pro' ? (document.getElementById('staffBranch')?.value || 'Main') : 'Main';

  if (!name) return showToast('የሰራተኛ ስም ያስፈልጋል', 'error');
  if (baseSalary < 0) return showToast('ዋና ደመወዝ ከ 0 ማነስ አይችልም', 'error');
  if (serviceCommissionPct < 0 || serviceCommissionPct > 100 || washCommissionPct < 0 || washCommissionPct > 100) {
    return showToast('የኮሚሽን መቶኛ ከ 0 እስከ 100 መሆን አለበት', 'error');
  }

  try {
    const payload = { tenantId: state.tenantId, name, phone, role, baseSalary, hasCommission, serviceCommissionPct, washCommissionPct, branch };
    if (editingStaffId) {
      await updateDoc(doc(db, 'staff', editingStaffId), payload);
      showToast('✅ የሰራተኛ መረጃ ተሻሽሏል');
    } else {
      await addDoc(collection(db, 'staff'), { ...payload, createdAt: serverTimestamp() });
      showToast('✅ ሰራተኛ ተጨምሯል');
    }
    closeStaffModal();
  } catch (e) { showToast('❌ ስህተት: ' + e.message, 'error'); }
}

async function deleteStaffMember(id, name) {
  if (!confirm(`"${name}" ን ከሰራተኞች ዝርዝር ማጥፋት? (የቀድሞ የሽያጭ ታሪክ አይጠፋም)`)) return;
  try {
    await deleteDoc(doc(db, 'staff', id));
    showToast('✅ ተጠፍቷል');
    closeStaffProfile();
  } catch (e) { showToast('❌ ስህተት: ' + e.message, 'error'); }
}

function getStaffStats(staffObj, period = 'month', targetMonth = thisMonthStr()) {
  const today = todayStr();
  const periodSales = allSales.filter(s => {
    if (period === 'today') return s.date === today;
    if (period === 'month') return (s.date || '').startsWith(targetMonth);
    return true;
  });

  let mainJobs = 0, washJobs = 0, mainRevenue = 0, washRevenue = 0, totalCommission = 0;
  const logs = [];

  periodSales.forEach(sale => {
    (sale.items || []).forEach(item => {
      const isStylist = (item.stylistId && item.stylistId === staffObj.id) ||
        (!item.stylistId && item.stylistName && item.stylistName.toLowerCase() === staffObj.name.toLowerCase());
      const isWasher = item.hasWash && (
        (item.washerId && item.washerId === staffObj.id) ||
        (!item.washerId && item.washerName && item.washerName.toLowerCase() === staffObj.name.toLowerCase())
      );

      if (isStylist) {
        const qty = Number(item.qty) || 1;
        const baseAmt = item.baseTotal !== undefined ? Number(item.baseTotal) : (Number(item.total) || 0);
        const comm = item.stylistCommission !== undefined
          ? Number(item.stylistCommission)
          : (staffObj.hasCommission ? Math.round(baseAmt * ((staffObj.serviceCommissionPct || 0) / 100) * 100) / 100 : 0);
        mainJobs += qty; mainRevenue += baseAmt; totalCommission += comm;
        logs.push({ date: sale.date, serviceName: item.name, qty, roleDone: '✂️ ዋና ስራ (Service)', amount: baseAmt, commission: comm, customer: sale.customer || 'Walk-in' });
      }

      if (isWasher) {
        const qty = Number(item.qty) || 1;
        const washAmt = item.washTotal !== undefined ? Number(item.washTotal) : ((Number(item.washPrice) || 0) * qty);
        const comm = item.washerCommission !== undefined
          ? Number(item.washerCommission)
          : (staffObj.hasCommission ? Math.round(washAmt * ((staffObj.washCommissionPct || 0) / 100) * 100) / 100 : 0);
        washJobs += qty; washRevenue += washAmt; totalCommission += comm;
        logs.push({ date: sale.date, serviceName: `${item.name} (እጥበት)`, qty, roleDone: '🧴 እጥበት ብቻ (Wash)', amount: washAmt, commission: comm, customer: sale.customer || 'Walk-in' });
      }
    });
  });

  const baseSalary = period === 'month' ? (parseFloat(staffObj.baseSalary) || 0) : 0;
  const grossPay = baseSalary + totalCommission;
  const paidExpenses = period === 'month'
    ? allExpenses.filter(e => (e.staffId === staffObj.id && (e.payrollMonth === targetMonth || (!e.payrollMonth && (e.date || '').startsWith(targetMonth)))))
    : [];
  const paidOut = paidExpenses.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);
  const remainingBalance = Math.max(0, grossPay - paidOut);

  return {
    mainJobs, washJobs, totalJobs: mainJobs + washJobs, mainRevenue, washRevenue,
    totalGenerated: mainRevenue + washRevenue, baseSalary, totalCommission, grossPay,
    paidOut, remainingBalance, paidExpenses, logs: logs.sort((a, b) => (b.date || '').localeCompare(a.date || ''))
  };
}

function renderStaffList() {
  const el = document.getElementById('staffListContainer');
  if (!el) return;
  const search = (document.getElementById('searchStaff')?.value || '').toLowerCase();
  const selectedMonth = document.getElementById('staffMonthFilter')?.value || thisMonthStr();
  staffProfileMonth = selectedMonth;
  const branchFilter = state.plan === 'pro' ? (document.getElementById('staffBranchFilter')?.value || 'all') : 'all';

  let list = [...allStaff];
  if (branchFilter !== 'all') list = list.filter(st => (st.branch || 'Main') === branchFilter);
  if (search) {
    list = list.filter(st =>
      (st.name || '').toLowerCase().includes(search) ||
      (st.role || '').toLowerCase().includes(search) ||
      (st.phone || '').toLowerCase().includes(search)
    );
  }

  if (list.length === 0) {
    el.innerHTML = `<div style="text-align:center; padding:40px; color:var(--text-muted);"><div style="font-size:44px; margin-bottom:10px;">👨‍🎨</div><div style="font-weight:700;">ምንም ሰራተኛ አልተመዘገበም</div></div>`;
    renderPagination('staffPagination', 0, staffPage, staffPerPage, (p) => { staffPage = p; renderStaffList(); }, (pp) => { staffPerPage = pp; staffPage = 1; renderStaffList(); });
    return;
  }

  const totalPages = Math.ceil(list.length / staffPerPage);
  if (staffPage > totalPages) staffPage = totalPages;
  const start = (staffPage - 1) * staffPerPage;
  const paginated = list.slice(start, start + staffPerPage);

  el.innerHTML = paginated.map(st => {
    const stats = getStaffStats(st, 'month', selectedMonth);
    const contractBadge = st.hasCommission
      ? `<span style="font-size:11px; background:rgba(245,158,11,0.14); color:var(--warning); padding:2px 8px; border-radius:8px; font-weight:700;">✂️ ${st.serviceCommissionPct || 0}% | 🧴 ${st.washCommissionPct || 0}%</span>`
      : `<span style="font-size:11px; background:rgba(148,163,184,0.16); color:var(--text-muted); padding:2px 8px; border-radius:8px; font-weight:700;">Fixed Salary</span>`;
    const isFullyPaid = stats.grossPay > 0 && stats.remainingBalance <= 0.01;

    return `
      <div class="customer-card" onclick="window.showStaffProfile('${st.id}')" style="cursor:pointer;">
        <div class="customer-row">
          <div class="customer-info">
            <div class="customer-name">👨‍🎨 ${esc(st.name)} <small style="font-size:11.5px; color:var(--text-muted); font-weight:600;">(${esc(st.role || 'Staff')})</small></div>
            <div class="customer-meta" style="margin-top:4px;">💵 ደመወዝ: <b>${money(stats.baseSalary)}</b> • 🤝 ኮሚሽን: <b>${money(stats.totalCommission)}</b></div>
            <div style="margin-top:6px; display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
              ${contractBadge}
              ${isFullyPaid ? `<span style="font-size:11px; background:rgba(16,185,129,0.15); color:var(--success); padding:2px 8px; border-radius:8px; font-weight:700;">✅ Paid</span>` : ''}
            </div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:10.5px; color:var(--text-muted); font-weight:700;">TOTAL BALANCE</div>
            <div style="font-size:15px; font-weight:800; color:${isFullyPaid ? 'var(--success)' : 'var(--primary)'};">${money(stats.remainingBalance)} ETB</div>
            <div style="font-size:10.5px; color:var(--text-muted);">ጠቅላላ: ${money(stats.grossPay)}</div>
          </div>
        </div>
      </div>
    `;
  }).join('');

  renderPagination('staffPagination', list.length, staffPage, staffPerPage, (p) => { staffPage = p; renderStaffList(); }, (pp) => { staffPerPage = pp; staffPage = 1; renderStaffList(); });
}

function setStaffProfilePeriod(period) { staffProfilePeriod = period; if (currentStaffId) showStaffProfile(currentStaffId); }
function changeStaffProfileMonth(monthVal) {
  if (!monthVal) return;
  staffProfileMonth = monthVal; staffProfilePeriod = 'month';
  if (document.getElementById('staffMonthFilter')) document.getElementById('staffMonthFilter').value = monthVal;
  if (currentStaffId) showStaffProfile(currentStaffId);
}

async function payStaffBalance(staffId) {
  const st = allStaff.find(x => x.id === staffId);
  if (!st) return;
  const stats = getStaffStats(st, 'month', staffProfileMonth);
  const rawAmt = document.getElementById('staffPayAmountInput')?.value;
  const payAmt = rawAmt !== '' && rawAmt !== undefined ? parseFloat(rawAmt) : stats.remainingBalance;
  if (isNaN(payAmt) || payAmt <= 0) return showToast('የሚከፈል ትክክለኛ መጠን ያስገቡ', 'error');
  const branch = state.plan === 'pro' ? (st.branch || 'Main') : 'Main';
  const noteText = `${st.name} (${staffProfileMonth}) - ደመወዝ: ${money(stats.baseSalary)} + ኮሚሽን: ${money(stats.totalCommission)}`;
  try {
    await addDoc(collection(db, 'expenses'), {
      tenantId: state.tenantId, category: '👥 Staff Salary / Commission', amount: payAmt, date: todayStr(),
      note: noteText, branch, staffId: st.id, staffName: st.name, payrollMonth: staffProfileMonth, createdAt: serverTimestamp()
    });
    showToast(`✅ ${money(payAmt)} ETB ተከፍሎ ወደ Expenses ተመዝግቧል`);
  } catch (e) { showToast('❌ ስህተት: ' + e.message, 'error'); }
}

function showStaffProfile(staffId) {
  currentStaffId = staffId;
  const st = allStaff.find(x => x.id === staffId);
  if (!st) return;
  const stats = getStaffStats(st, staffProfilePeriod, staffProfileMonth);
  const logsHtml = stats.logs.length === 0
    ? '<p style="text-align:center; color:var(--text-muted); padding:20px;">በዚህ ጊዜ ውስጥ የተመዘገበ ስራ የለም</p>'
    : stats.logs.map(l => `
      <div class="history-item">
        <div class="history-row"><span class="history-date">📅 ${esc(l.date)} • ${esc(l.roleDone)}</span><span class="history-amount" style="color:var(--primary);">${money(l.amount)} ETB</span></div>
        <div class="history-items">${esc(l.serviceName)} × ${l.qty} (👤 ${esc(l.customer)})</div>
        <div class="history-badge"><span style="color:${st.hasCommission ? 'var(--success)' : 'var(--text-muted)'}; font-weight:700;">🤝 Commission: ${money(l.commission)} ETB</span></div>
      </div>
    `).join('');

  const payrollBoxHtml = staffProfilePeriod === 'month' ? `
    <div style="background:var(--bg); border:1px solid var(--border); border-radius:12px; padding:14px; margin-bottom:16px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
        <span style="font-size:13px; font-weight:800;">💰 የወሩ ሂሳብ (${esc(staffProfileMonth)})</span>
        <input type="month" value="${esc(staffProfileMonth)}" onchange="window.changeStaffProfileMonth(this.value)" style="width:auto; padding:4px 8px; font-size:12px; margin:0;">
      </div>
      <div style="display:flex; justify-content:space-between; font-size:13px; margin-bottom:6px;"><span style="color:var(--text-muted);">💵 ዋና ደመወዝ (Base Salary):</span><b>${money(stats.baseSalary)} ETB</b></div>
      <div style="display:flex; justify-content:space-between; font-size:13px; margin-bottom:6px;"><span style="color:var(--text-muted);">🤝 የወሩ ኮሚሽን (Commission):</span><b>${money(stats.totalCommission)} ETB</b></div>
      <div style="display:flex; justify-content:space-between; font-size:14px; padding-top:8px; border-top:1px dashed var(--border); margin-bottom:6px;"><span style="font-weight:700;">📊 ጠቅላላ (Total Earned):</span><b style="color:var(--primary);">${money(stats.grossPay)} ETB</b></div>
      <div style="display:flex; justify-content:space-between; font-size:13px; margin-bottom:6px;"><span style="color:var(--success);">✅ የተከፈለ (Paid to Expense):</span><b style="color:var(--success);">${money(stats.paidOut)} ETB</b></div>
      <div style="display:flex; justify-content:space-between; font-size:15px; padding-top:8px; border-top:1px solid var(--border); margin-bottom:12px;"><span style="font-weight:800;">💳 ቀሪ ክፍያ (Total Balance):</span><b style="color:${stats.remainingBalance > 0 ? 'var(--danger)' : 'var(--success)'};">${money(stats.remainingBalance)} ETB</b></div>
      <div style="display:flex; gap:8px; align-items:center;">
        <input type="number" id="staffPayAmountInput" value="${stats.remainingBalance > 0 ? stats.remainingBalance.toFixed(2) : ''}" placeholder="Amount to pay..." step="any" style="margin:0; flex:1;">
        <button class="btn btn-success" onclick="window.payStaffBalance('${st.id}')" style="width:auto; margin:0; padding:10px 14px; white-space:nowrap;">💸 Pay & Add Expense</button>
      </div>
    </div>
  ` : '';

  const bodyEl = document.getElementById('staffProfileBody');
  if (bodyEl) {
    bodyEl.innerHTML = `
      <div class="profile-header">
        <div class="profile-avatar">👨‍🎨</div>
        <div class="profile-name">${esc(st.name)}</div>
        <div class="profile-phone">${esc(st.role || 'Staff')}${st.phone ? ` • 📞 ${esc(st.phone)}` : ''}</div>
        <div style="margin-top:6px; font-size:12px; font-weight:700; color:var(--warning);">💵 ደመወዝ: ${money(st.baseSalary || 0)} ETB | ${st.hasCommission ? `ውል: ዋና ስራ ${st.serviceCommissionPct || 0}% / እጥበት ${st.washCommissionPct || 0}%` : 'ኮሚሽን የለውም'}</div>
      </div>
      <div style="display:flex; gap:6px; justify-content:center; margin-bottom:14px;">
        <button class="date-chip ${staffProfilePeriod === 'today' ? 'active' : ''}" onclick="window.setStaffProfilePeriod('today')">ዛሬ (Today)</button>
        <button class="date-chip ${staffProfilePeriod === 'month' ? 'active' : ''}" onclick="window.setStaffProfilePeriod('month')">ወርሃዊ (Month)</button>
        <button class="date-chip ${staffProfilePeriod === 'all' ? 'active' : ''}" onclick="window.setStaffProfilePeriod('all')">ሁሉም (All)</button>
      </div>
      ${payrollBoxHtml}
      <div class="profile-stats">
        <div class="profile-stat"><div class="label">Jobs (✂️/🧴)</div><div class="value">${stats.mainJobs} / ${stats.washJobs}</div></div>
        <div class="profile-stat paid"><div class="label">Work Value</div><div class="value">${money(stats.totalGenerated)}</div></div>
        <div class="profile-stat" style="border-color:var(--warning);"><div class="label">Commission</div><div class="value" style="color:var(--warning);">${money(stats.totalCommission)}</div></div>
      </div>
      <div class="history-section"><h4>📜 የስራ ዝርዝር (Work Log)</h4>${logsHtml}</div>
      <div style="display:flex; gap:8px; margin-top:16px;">
        <button class="btn btn-outline" onclick="window.closeStaffProfile(); window.openStaffModal('${st.id}')" style="margin-top:0;">✏️ Edit Contract</button>
        <button class="btn btn-danger" onclick="window.deleteStaffMember('${st.id}', '${escJs(st.name)}')" style="margin-top:0;">🗑️ Delete</button>
      </div>
    `;
  }
  document.getElementById(STAFF_PROFILE_MODAL_ID)?.classList.add('open');
}

function closeStaffProfile() { document.getElementById(STAFF_PROFILE_MODAL_ID)?.classList.remove('open'); currentStaffId = null; }

// ═══════════════════════════════════════════
// 💸 EXPENSES & 📊 REPORTS & ⚙️ SETTINGS
// ═══════════════════════════════════════════
async function addExpense() {
  const category = document.getElementById('expCategory').value.trim();
  const amount = parseFloat(document.getElementById('expAmount').value);
  const date = document.getElementById('expDate').value;
  const note = document.getElementById('expNote').value.trim();
  const branch = state.plan === 'pro' ? (document.getElementById('expBranch')?.value || 'Main') : 'Main';
  if (!category) return showToast('Category ያስፈልጋል', 'error');
  if (isNaN(amount) || amount <= 0) return showToast('ትክክል ያለው ዋጋ ያስፈልጋል', 'error');
  if (!date) return showToast('ቀን ያስፈልጋል', 'error');
  try {
    await addDoc(collection(db, 'expenses'), { tenantId: state.tenantId, category, amount, date, note, branch, createdAt: serverTimestamp() });
    document.getElementById('expCategory').value = '';
    document.getElementById('expAmount').value = '';
    document.getElementById('expNote').value = '';
    document.getElementById('expDate').value = todayStr();
    showToast('✅ ወጪ ተመዝግቧል');
  } catch (e) { showToast('❌ ስህተት: ' + e.message, 'error'); }
}

function setExpenseDateFilter(filter, btn) {
  expenseDateFilter = filter;
  document.querySelectorAll('#panel4 .date-chip').forEach(c => c.classList.remove('active'));
  btn.classList.add('active');
  const picker = document.getElementById('expenseDatePicker');
  const dateInput = document.getElementById('expenseFilterDate');
  const monthInput = document.getElementById('expenseFilterMonth');
  if (filter === 'date') { picker.style.display = 'block'; dateInput.style.display = 'block'; monthInput.style.display = 'none'; }
  else if (filter === 'month') { picker.style.display = 'block'; dateInput.style.display = 'none'; monthInput.style.display = 'block'; }
  else { picker.style.display = 'none'; }
  expensesPage = 1;
  renderExpenses();
}

function openEditExpenseModal(id) {
  const exp = allExpenses.find(e => e.id === id);
  if (!exp) return;
  editingExpenseId = id;
  document.getElementById('editExpCategory').value = exp.category || '';
  document.getElementById('editExpAmount').value = Number(exp.amount) || 0;
  document.getElementById('editExpDate').value = exp.date || todayStr();
  document.getElementById('editExpNote').value = exp.note || '';
  document.getElementById(EDIT_EXPENSE_MODAL_ID)?.classList.add('open');
}

function closeEditExpenseModal() {
  document.getElementById(EDIT_EXPENSE_MODAL_ID)?.classList.remove('open');
  editingExpenseId = null;
}

async function saveEditedExpense() {
  if (!editingExpenseId) return;
  const category = document.getElementById('editExpCategory').value.trim();
  const amount = parseFloat(document.getElementById('editExpAmount').value);
  const date = document.getElementById('editExpDate').value;
  const note = document.getElementById('editExpNote').value.trim();
  if (!category) return showToast('Category ያስፈልጋል', 'error');
  if (isNaN(amount) || amount <= 0) return showToast('ትክክል ያለው ዋጋ ያስፈልጋል', 'error');
  if (!date) return showToast('ቀን ያስፈልጋል', 'error');
  try {
    await updateDoc(doc(db, 'expenses', editingExpenseId), { category, amount, date, note });
    showToast('✅ ወጪ ተሻሽሏል');
    closeEditExpenseModal();
  } catch (e) { showToast('❌ ስህተት: ' + e.message, 'error'); }
}

async function deleteExpense(id) {
  if (!confirm('ወጪውን ማጥፋት?')) return;
  try { await deleteDoc(doc(db, 'expenses', id)); showToast('✅ ተጠፍቷል'); } catch (e) { showToast('❌ ስህተት', 'error'); }
}

function renderExpenses() {
  const el = document.getElementById('expenseList');
  if (!el) return;
  const search = (document.getElementById('searchExpense')?.value || '').toLowerCase();
  let filtered = [...allExpenses];
  if (expenseDateFilter === 'recent') {
    const today = todayStr();
    filtered = filtered.filter(e => e.date === today);
  } else if (expenseDateFilter === 'date') {
    const d = document.getElementById('expenseFilterDate').value;
    if (d) filtered = filtered.filter(e => e.date === d);
  } else if (expenseDateFilter === 'month') {
    const m = document.getElementById('expenseFilterMonth').value;
    if (m) filtered = filtered.filter(e => (e.date || '').startsWith(m));
  }
  if (search) filtered = filtered.filter(e => (e.category || '').toLowerCase().includes(search) || (e.note || '').toLowerCase().includes(search));
  filtered.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

  const filteredTotal = filtered.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const allTotal = allExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  if (document.getElementById('expMonthTotal')) document.getElementById('expMonthTotal').textContent = money(filteredTotal);
  if (document.getElementById('expAllTotal')) document.getElementById('expAllTotal').textContent = money(allTotal);

  if (filtered.length === 0) {
    el.innerHTML = '<div style="text-align:center; padding:30px; color:var(--text-muted);">💸 ምንም ወጪ የለም</div>';
    renderPagination('expensesPagination', 0, expensesPage, expensesPerPage, (p) => { expensesPage = p; renderExpenses(); }, (pp) => { expensesPerPage = pp; expensesPage = 1; renderExpenses(); });
    return;
  }

  const totalPages = Math.ceil(filtered.length / expensesPerPage);
  if (expensesPage > totalPages) expensesPage = totalPages;
  const start = (expensesPage - 1) * expensesPerPage;
  const paginated = filtered.slice(start, start + expensesPerPage);

  el.innerHTML = paginated.map(e => `<div style="display:flex; justify-content:space-between; align-items:center; padding:12px; border-bottom:1px solid var(--border); gap:12px;"><div style="flex:1; min-width:0;"><div style="font-weight:600; font-size:13px; color:var(--text-main);">${esc(e.category)}</div><div style="font-size:11.5px; color:var(--text-muted); margin-top:2px;">📅 ${esc(e.date)}${e.note ? ' • 📝 ' + esc(e.note) : ''}${e.branch && state.plan === 'pro' ? ` • 🏢 ${esc(e.branch)}` : ''}</div></div><div style="font-weight:800; font-size:14px; color:var(--danger); white-space:nowrap;">${money(e.amount)} ETB</div><div style="display:flex; gap:4px;"><button onclick="window.openEditExpenseModal('${e.id}')" title="Edit Expense" style="background:rgba(59,130,246,0.1); color:var(--info); padding:4px 8px; border-radius:6px; border:none; cursor:pointer;">✏️</button><button onclick="window.deleteExpense('${e.id}')" title="Delete Expense" style="background:rgba(239,68,68,0.1); color:var(--danger); padding:4px 8px; border-radius:6px; border:none; cursor:pointer;">🗑️</button></div></div>`).join('');

  renderPagination('expensesPagination', filtered.length, expensesPage, expensesPerPage, (p) => { expensesPage = p; renderExpenses(); }, (pp) => { expensesPerPage = pp; expensesPage = 1; renderExpenses(); });
}

function setReportType(type, btn) {
  reportType = type;
  document.querySelectorAll('.report-type-tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
  const dateInput = document.getElementById('reportDate');
  const monthInput = document.getElementById('reportMonth');
  const yearInput = document.getElementById('reportYear');
  if (type === 'daily') { dateInput.style.display = 'block'; monthInput.style.display = 'none'; yearInput.style.display = 'none'; }
  else if (type === 'monthly') { dateInput.style.display = 'none'; monthInput.style.display = 'block'; yearInput.style.display = 'none'; }
  else { dateInput.style.display = 'none'; monthInput.style.display = 'none'; yearInput.style.display = 'block'; }
  renderReports();
}

function renderReports() {
  if (!document.getElementById('repRevenue')) return;
  let prefix = todayStr(); let label = 'Daily';
  if (reportType === 'daily') { prefix = document.getElementById('reportDate').value || todayStr(); label = `Daily (${prefix})`; }
  else if (reportType === 'monthly') { prefix = document.getElementById('reportMonth').value || thisMonthStr(); label = `Monthly (${prefix})`; }
  else { prefix = document.getElementById('reportYear').value || thisYearStr(); label = `Yearly (${prefix})`; }

  const branchFilter = state.plan === 'pro' ? (document.getElementById('reportBranch')?.value || 'all') : 'all';
  let periodSales = allSales.filter(o => (o.date || '').startsWith(prefix));
  let periodExpenses = allExpenses.filter(e => (e.date || '').startsWith(prefix));
  if (branchFilter !== 'all') { periodSales = periodSales.filter(o => o.branch === branchFilter); periodExpenses = periodExpenses.filter(e => e.branch === branchFilter); }

  const revenue = periodSales.reduce((s, o) => s + (Number(o.paidAmount) || 0), 0);
  const expenses = periodExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const commissions = periodSales.reduce((s, o) => s + (Number(o.totalCommission) || 0), 0);
  const profit = revenue - expenses;
  const cashTotal = periodSales.filter(o => (o.paymentType || 'cash') === 'cash').reduce((s, o) => s + (Number(o.paidAmount) || 0), 0);
  const transferTotal = periodSales.filter(o => o.paymentType === 'transfer').reduce((s, o) => s + (Number(o.paidAmount) || 0), 0);

  document.getElementById('repRevenue').textContent = money(revenue);
  document.getElementById('repExpenses').textContent = money(expenses);
  document.getElementById('repProfit').textContent = money(profit);
  if (document.getElementById('repCommissions')) document.getElementById('repCommissions').textContent = money(commissions);
  document.getElementById('repCash').textContent = money(cashTotal) + ' ETB';
  document.getElementById('repTransfer').textContent = money(transferTotal) + ' ETB';
  document.getElementById('reportHeader').textContent = label;
}

async function saveSettings() {
  const name = document.getElementById('settingBizName').value.trim();
  const phone = document.getElementById('settingBizPhone').value.trim();
  try {
    await updateDoc(doc(db, 'tenants', state.tenantId), { name, phone });
    const hdr = document.getElementById('hdrBusinessName');
    if (hdr && name) hdr.textContent = name;
    showToast('✅ ተቀምጧል');
  } catch (e) { showToast('❌ ስህተት: ' + e.message, 'error'); }
}

// ═══════════════════════════════════════════
// 🔢 PAGINATION
// ═══════════════════════════════════════════
function renderPagination(containerId, totalItems, currentPage, perPage, onPageChange, onPerPageChange) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const totalPages = Math.max(1, Math.ceil(totalItems / perPage));
  el.innerHTML = `<div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; justify-content:center; margin-top:12px;"><span style="font-size:12px; color:var(--text-muted);">Show</span><select onchange="(${onPerPageChange.toString()})(parseInt(this.value))" style="width:auto; padding:4px 8px; font-size:12px; border-radius:6px;">${[10, 25, 50].map(n => `<option value="${n}" ${n === perPage ? 'selected' : ''}>${n}</option>`).join('')}</select><span style="font-size:12px; color:var(--text-muted);">| ${totalItems} total | Page ${currentPage} of ${totalPages}</span><button onclick="(${onPageChange.toString()})(${currentPage - 1})" ${currentPage <= 1 ? 'disabled' : ''} style="padding:4px 10px; font-size:12px; border-radius:6px; border:1px solid var(--border); background:var(--card-bg); color:var(--text-main); cursor:pointer;">← Prev</button><button onclick="(${onPageChange.toString()})(${currentPage + 1})" ${currentPage >= totalPages ? 'disabled' : ''} style="padding:4px 10px; font-size:12px; border-radius:6px; border:1px solid var(--border); background:var(--card-bg); color:var(--text-main); cursor:pointer;">Next →</button></div>`;
}
