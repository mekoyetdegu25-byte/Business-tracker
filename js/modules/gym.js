// js/modules/gym.js
import { db } from '../firebase.js';
import { collection, addDoc, query, where, serverTimestamp, doc, updateDoc, deleteDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.14.0/firebase-firestore.js";
import { state, esc, escJs, money, todayStr, thisMonthStr, thisYearStr, showToast } from '../core.js';

// ═══════════════════════════════════════════
// 🌐 LOCAL STATE (የዚህ ሞጁል ብቻ)
// ═══════════════════════════════════════════
let allBranches = [];
let allPlans = [];
let allMembers = [];
let allSales = [];
let allExpenses = [];
let allTrainers = [];

let editingPlanId = null;
let editingMemberId = null;
let payingMemberId = null;
let editingTrainerId = null;
let currentTrainerId = null;
let trainerProfileMonth = thisMonthStr();

let plansPage = 1, membersPage = 1, trainersPage = 1, salesPage = 1, expensesPage = 1;
let plansPerPage = 10, membersPerPage = 10, trainersPerPage = 10, salesPerPage = 10, expensesPerPage = 10;

let memberStatusFilter = 'all';
let saleDateFilter = 'recent';
let expenseDateFilter = 'recent';
let reportType = 'daily';

let unsubBranches = null, unsubPlans = null, unsubMembers = null, unsubSales = null, unsubExpenses = null, unsubTrainers = null;

const PLAN_MODAL_ID = 'gymPlanModal';
const MEMBER_MODAL_ID = 'gymMemberModal';
const MEMBER_PAY_MODAL_ID = 'gymMemberPayModal';
const TRAINER_MODAL_ID = 'gymTrainerModal';
const TRAINER_PROFILE_MODAL_ID = 'gymTrainerProfileModal';

const GYM_MODALS_HTML = `
<div class="modal-overlay" id="${PLAN_MODAL_ID}">
  <div class="modal-content">
    <div class="modal-header">
      <h3 id="gymPlanModalTitle">➕ Add Membership Plan</h3>
      <button class="modal-close" onclick="window.closeGymPlanModal()">×</button>
    </div>
    <div class="modal-body">
      <div id="gymPlanBranchSection" style="display:none;">
        <label class="field-label" style="margin-top:0;">🏢 Branch *</label>
        <select id="gymPlanBranch"></select>
      </div>
      <label class="field-label" style="margin-top:0;">🏋️ Plan Name *</label>
      <input list="gymPlanPresetList" id="gymPlanName" placeholder="e.g. Monthly, Day Pass, 3 Months">
      <datalist id="gymPlanPresetList">
        <option value="Day Pass (ዕለታዊ)">
        <option value="Monthly (ወርሃዊ)">
        <option value="Quarterly - 3 Months (የ3 ወር)">
        <option value="Half-Year - 6 Months (የ6 ወር)">
        <option value="Yearly - 12 Months (ዓመታዊ)">
      </datalist>
      <label class="field-label">⏱️ Duration (Days / የቀን ብዛት) *</label>
      <input type="number" id="gymPlanDays" placeholder="e.g. 1, 30, 90, 180, 365" min="1" step="1">
      <label class="field-label">💰 Price (ETB) *</label>
      <input type="number" id="gymPlanPrice" placeholder="0.00" min="0" step="any">
      <button class="btn btn-success" onclick="window.saveGymPlan()" id="saveGymPlanBtn" style="margin-top:14px;">💾 Save Plan</button>
    </div>
  </div>
</div>

<div class="modal-overlay" id="${MEMBER_MODAL_ID}">
  <div class="modal-content">
    <div class="modal-header">
      <h3 id="gymMemberModalTitle">➕ Register Member</h3>
      <button class="modal-close" onclick="window.closeGymMemberModal()">×</button>
    </div>
    <div class="modal-body">
      <div id="gymMemberBranchSection" style="display:none;">
        <label class="field-label" style="margin-top:0;">🏢 Branch *</label>
        <select id="gymMemberBranch"></select>
      </div>
      <label class="field-label" style="margin-top:0;">👤 Member Full Name *</label>
      <input type="text" id="gymMemberName" placeholder="e.g. Abebe Bikila">
      <label class="field-label">📞 Phone</label>
      <input type="text" id="gymMemberPhone" placeholder="+251...">
      <label class="field-label">🎟️ Membership Plan *</label>
      <select id="gymMemberPlan" onchange="window.onGymMemberPlanChange()"></select>
      <label class="field-label">🏋️ Personal Trainer (Optional)</label>
      <select id="gymMemberTrainer"></select>
      <label class="field-label">📅 Start Date *</label>
      <input type="date" id="gymMemberStartDate" onchange="window.updateMemberExpiryPreview()">
      <label class="field-label">⏳ Expiry Date (የሚያበቃበት ቀን) *</label>
      <input type="date" id="gymMemberExpiryDate">
      <label class="field-label">💵 Plan Price (ETB) *</label>
      <input type="number" id="gymMemberPrice" placeholder="0.00" min="0" step="any" oninput="window.updateMemberUnpaidPreview()">
      <label class="field-label">💰 Paid Amount (ETB)</label>
      <input type="number" id="gymMemberPaid" placeholder="Leave empty for full payment" min="0" step="any" oninput="window.updateMemberUnpaidPreview()">
      <div id="gymMemberUnpaidHint" style="font-size:12.5px; font-weight:700; color:var(--danger); margin-top:6px;">📝 Unpaid: 0.00 ETB</div>
      <label class="field-label">💳 Payment Type</label>
      <select id="gymMemberPaymentType">
        <option value="cash">💵 Cash</option>
        <option value="transfer">🏦 Transfer</option>
      </select>
      <button class="btn btn-success" onclick="window.saveGymMember()" id="saveGymMemberBtn" style="margin-top:14px;">💾 Save Member</button>
    </div>
  </div>
</div>

<div class="modal-overlay" id="${MEMBER_PAY_MODAL_ID}">
  <div class="modal-content">
    <div class="modal-header">
      <h3>💵 Pay Remaining Balance</h3>
      <button class="modal-close" onclick="window.closeGymMemberPayModal()">×</button>
    </div>
    <div class="modal-body">
      <div style="background:var(--bg); border:1px solid var(--border); border-radius:10px; padding:12px; margin-bottom:14px;">
        <div style="font-weight:800; font-size:15px;" id="payModalMemberName">-</div>
        <div style="font-size:12px; color:var(--text-muted); margin-top:4px;" id="payModalPlanInfo">-</div>
        <div style="display:flex; justify-content:space-between; font-size:13px; margin-top:8px; padding-top:8px; border-top:1px dashed var(--border);">
          <span>የቀረ ሂሳብ (Unpaid Balance):</span>
          <b style="color:var(--danger); font-size:15px;" id="payModalUnpaidAmt">0.00 ETB</b>
        </div>
      </div>
      <label class="field-label" style="margin-top:0;">💰 የሚከፈል መጠን (Amount to Pay - ETB) *</label>
      <input type="number" id="payModalInputAmt" placeholder="0.00" min="0" step="any">
      <label class="field-label">📅 የክፍያ ቀን (Payment Date) *</label>
      <input type="date" id="payModalDate">
      <label class="field-label">💳 Payment Type</label>
      <select id="payModalMethod">
        <option value="cash">💵 Cash</option>
        <option value="transfer">🏦 Transfer</option>
      </select>
      <button class="btn btn-success" onclick="window.submitGymMemberBalancePay()" style="margin-top:14px;">✅ Confirm Payment</button>
    </div>
  </div>
</div>

<div class="modal-overlay" id="${TRAINER_MODAL_ID}">
  <div class="modal-content">
    <div class="modal-header">
      <h3 id="gymTrainerModalTitle">➕ Add Trainer / Coach</h3>
      <button class="modal-close" onclick="window.closeGymTrainerModal()">×</button>
    </div>
    <div class="modal-body">
      <div id="gymTrainerBranchSection" style="display:none;">
        <label class="field-label" style="margin-top:0;">🏢 Branch *</label>
        <select id="gymTrainerBranch"></select>
      </div>
      <label class="field-label" style="margin-top:0;">👤 Trainer Name *</label>
      <input type="text" id="gymTrainerName" placeholder="e.g. Samuel / Sara">
      <label class="field-label">📞 Phone</label>
      <input type="text" id="gymTrainerPhone" placeholder="+251...">
      <label class="field-label">🏋️ Specialty</label>
      <input list="gymTrainerRoleList" id="gymTrainerRole" placeholder="e.g. Personal Trainer, Cardio, Strength">
      <datalist id="gymTrainerRoleList">
        <option value="Personal Trainer">
        <option value="Strength & Conditioning">
        <option value="Fitness Coach">
        <option value="Aerobics / Zumba">
      </datalist>
      <label class="field-label">💵 Monthly Base Salary (ወርሃዊ ዋና ደመወዝ - ETB)</label>
      <input type="number" id="gymTrainerSalary" placeholder="0.00" min="0" step="any" value="0">
      <label class="field-label">🤝 Commission % (ከአባልነት / PT ክፍያ %)</label>
      <input type="number" id="gymTrainerCommPct" placeholder="0 to 100" min="0" max="100" step="any" value="0">
      <button class="btn btn-success" onclick="window.saveGymTrainer()" id="saveGymTrainerBtn" style="margin-top:14px;">💾 Save Trainer</button>
    </div>
  </div>
</div>

<div class="modal-overlay" id="${TRAINER_PROFILE_MODAL_ID}">
  <div class="modal-content">
    <div class="modal-header">
      <h3>🏋️ Trainer Salary & Commission</h3>
      <button class="modal-close" onclick="window.closeGymTrainerProfile()">×</button>
    </div>
    <div class="modal-body" id="gymTrainerProfileBody"></div>
  </div>
</div>
`;

// ═══════════════════════════════════════════
// 🧩 MODULE DEFINITION
// ═══════════════════════════════════════════
export const GymModule = {
  name: 'Gym & Fitness',
  icon: '🏋️',
  navItems: [
    { id: 'panelMobileHome', label: 'Home', icon: '🏠', default: true },
    { id: 'panelMembers', label: 'Members', icon: '👥' },
    { id: 'panelPlans', label: 'Plans', icon: '🎟️' },
    { id: 'panelTrainers', label: 'Trainers', icon: '🏋️' },
    { id: 'panel8', label: 'More', icon: '⚙️' },
    { id: 'panelSales', label: 'Revenue', icon: '📜' },
    { id: 'panel4', label: 'Expenses', icon: '💸' },
    { id: 'panel6', label: 'Reports', icon: '📊' }
  ],
  panels: [
    { id: 'panelMobileHome', html: `
      <div class="mobile-summary-card">
        <div style="font-size: 13px; font-weight: 700; margin-bottom: 16px; opacity: 0.9;">📅 Today's Gym Summary</div>
        <div class="mobile-summary-row">
          <div class="mobile-summary-item"><div class="lbl">Revenue</div><div class="val green" id="mobTodaySales">0.00</div></div>
          <div class="mobile-summary-item"><div class="lbl">Expenses</div><div class="val red" id="mobTodayExpenses">0.00</div></div>
          <div class="mobile-summary-item"><div class="lbl">Active</div><div class="val blue" id="mobActiveMembers">0</div></div>
        </div>
      </div>
      <h3 style="font-size: 16px; font-weight: 800; color: var(--text-main); margin-bottom: 16px;">⚡ Quick Actions</h3>
      <div class="qa-grid">
        <div class="qa-card" onclick="window.openGymMemberModal()"><div class="qa-icon" style="background:rgba(16,185,129,0.1); color:var(--success);">➕</div><div class="qa-title">Register Member</div></div>
        <div class="qa-card" onclick="switchPage('panelMembers', null)"><div class="qa-icon" style="background:rgba(59,130,246,0.1); color:var(--info);">👥</div><div class="qa-title">Members & Check-in</div></div>
        <div class="qa-card" onclick="switchPage('panelPlans', null)"><div class="qa-icon" style="background:rgba(245,158,11,0.1); color:var(--warning);">🎟️</div><div class="qa-title">Membership Plans</div></div>
        <div class="qa-card" onclick="switchPage('panelTrainers', null)"><div class="qa-icon" style="background:rgba(139,92,246,0.1); color:#8b5cf6;">🏋️</div><div class="qa-title">Trainers & Pay</div></div>
        <div class="qa-card" onclick="switchPage('panel4', null)"><div class="qa-icon" style="background:rgba(239,68,68,0.1); color:var(--danger);">💸</div><div class="qa-title">Expenses</div></div>
        <div class="qa-card" onclick="switchPage('panel6', null)"><div class="qa-icon" style="background:rgba(59,130,246,0.1); color:var(--info);">📊</div><div class="qa-title">Reports</div></div>
      </div>
    `},
    { id: 'panelMembers', html: `
      <div class="card">
        <div class="card-title">
          <span>👥 Gym Members & Check-in</span>
          <button class="btn btn-primary btn-sm" onclick="window.openGymMemberModal()">➕ Add Member</button>
        </div>
        <div class="filter-bar">
          <input type="text" id="searchGymMember" placeholder="🔍 Search member name, phone, plan..." oninput="window.gymMemberSearch()">
          <select id="gymMemberBranchFilter" onchange="window.gymMemberSearch()" style="display:none; width:auto;"><option value="all">📊 All Branches</option></select>
        </div>
        <div class="date-filter-chips" id="gymMemberStatusChips">
          <button class="date-chip active" onclick="window.setMemberStatusFilter('all', this)">All</button>
          <button class="date-chip" onclick="window.setMemberStatusFilter('active', this)">🟢 Active</button>
          <button class="date-chip" onclick="window.setMemberStatusFilter('expiring', this)">🟡 Expiring (≤5d)</button>
          <button class="date-chip" onclick="window.setMemberStatusFilter('expired', this)">🔴 Expired</button>
          <button class="date-chip" onclick="window.setMemberStatusFilter('unpaid', this)">⚠️ Unpaid</button>
        </div>
        <div id="gymMemberListContainer"></div>
        <div class="pagination-controls" id="gymMemberPagination"></div>
      </div>
    `},
    { id: 'panelPlans', html: `
      <div class="card">
        <div class="card-title">
          <span>🎟️ Membership Plans</span>
          <button class="btn btn-primary btn-sm" onclick="window.openGymPlanModal()">➕ Add Plan</button>
        </div>
        <div class="filter-bar">
          <input type="text" id="searchGymPlan" placeholder="🔍 Search plan..." oninput="window.gymPlanSearch()">
        </div>
        <div id="gymPlanListContainer"></div>
        <div class="pagination-controls" id="gymPlanPagination"></div>
      </div>
    `},
    { id: 'panelTrainers', html: `
      <div class="card">
        <div class="card-title">
          <span>🏋️ Trainers Salary & Commission</span>
          <button class="btn btn-primary btn-sm" onclick="window.openGymTrainerModal()">➕ Add Trainer</button>
        </div>
        <div class="filter-bar">
          <input type="text" id="searchGymTrainer" placeholder="🔍 Search trainer name or specialty..." oninput="window.gymTrainerSearch()">
          <input type="month" id="gymTrainerMonthFilter" onchange="window.renderGymTrainers()" style="width:auto;">
          <select id="gymTrainerBranchFilter" onchange="window.gymTrainerSearch()" style="display:none; width:auto;"><option value="all">📊 All Branches</option></select>
        </div>
        <div id="gymTrainerListContainer"></div>
        <div class="pagination-controls" id="gymTrainerPagination"></div>
      </div>
    `},
    { id: 'panelSales', html: `
      <div class="card">
        <div class="card-title"><span>📜 Membership & Gym Revenue Log</span></div>
        <div class="filter-bar">
          <input type="text" id="searchGymSale" placeholder="🔍 Search member, plan, trainer..." oninput="window.gymSaleSearch()">
          <select id="gymSaleBranchFilter" onchange="window.gymSaleSearch()" style="display:none; width:auto;"><option value="all">📊 All Branches</option></select>
        </div>
        <div class="date-filter-chips" id="gymSaleDateChips">
          <button class="date-chip active" onclick="window.setGymSaleDateFilter('recent', this)">Recent</button>
          <button class="date-chip" onclick="window.setGymSaleDateFilter('date', this)">Date</button>
          <button class="date-chip" onclick="window.setGymSaleDateFilter('month', this)">Month</button>
          <button class="date-chip" onclick="window.setGymSaleDateFilter('all', this)">All</button>
        </div>
        <div id="gymSaleDatePicker" style="display:none; margin-bottom:12px;"><input type="date" id="gymSaleFilterDate" onchange="window.gymSaleSearch()"><input type="month" id="gymSaleFilterMonth" onchange="window.gymSaleSearch()" style="display:none;"></div>
        <div id="gymSalesListContainer"></div>
        <div class="pagination-controls" id="gymSalesPagination"></div>
      </div>
    `},
    { id: 'panel4', html: `
      <div class="card">
        <div class="card-title"><span>💸 Expenses</span></div>
        <div style="background:var(--bg); padding:16px; border-radius:8px; margin-bottom:20px; border:1px solid var(--border);">
          <h4 style="font-size:14px; font-weight:700; margin-bottom:12px;">➕ Add Expense</h4>
          <div id="expBranchSection" style="display:none; margin-bottom:12px;"><label class="field-label" style="margin-top:0;">🏢 Branch *</label><select id="expBranch"></select></div>
          <label class="field-label" style="margin-top:0;">📁 Category *</label>
          <input list="gymExpenseCategoryList" id="expCategory" placeholder="e.g. 🏠 Rent, 🏋️ Equipment Maintenance, 👥 Trainer Salary">
          <datalist id="gymExpenseCategoryList"><option value="🏠 Rent"><option value="⚡ Electricity"><option value="💧 Water"><option value="🏋️ Equipment Maintenance"><option value="👥 Trainer Salary / Commission"><option value="🧹 Cleaning & Supplies"></datalist>
          <label class="field-label">💰 Amount (ETB) *</label><input type="number" id="expAmount" placeholder="0.00" step="any">
          <label class="field-label">📅 Date *</label><input type="date" id="expDate">
          <label class="field-label">📝 Note</label><input type="text" id="expNote" placeholder="Additional details...">
          <button class="btn btn-danger" onclick="window.addExpense()" style="margin-top:16px;">💾 Save Expense</button>
        </div>
        <h4 style="font-size:14px; font-weight:700; margin-bottom:12px;">📋 Recent Expenses</h4>
        <div class="filter-bar"><input type="text" id="searchExpense" placeholder="🔍 Search..." oninput="window.gymExpenseSearch()"></div>
        <div class="date-filter-chips">
          <button class="date-chip active" onclick="window.setExpenseDateFilter('recent', this)">Recent</button>
          <button class="date-chip" onclick="window.setExpenseDateFilter('date', this)">Date</button>
          <button class="date-chip" onclick="window.setExpenseDateFilter('month', this)">Month</button>
          <button class="date-chip" onclick="window.setExpenseDateFilter('all', this)">All</button>
        </div>
        <div id="expenseDatePicker" style="display:none; margin-bottom:12px;"><input type="date" id="expenseFilterDate" oninput="window.gymExpenseSearch()"><input type="month" id="expenseFilterMonth" oninput="window.gymExpenseSearch()" style="display:none;"></div>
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
          <div class="summary-box orange" style="margin-bottom:0;"><div class="label">Trainer Commissions</div><div class="value" id="repCommissions" style="font-size:20px;">0.00</div></div>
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
        <label class="field-label" style="margin-top:0;">🏢 Gym Name</label><input type="text" id="settingBizName" placeholder="Gym name">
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
        !document.getElementById(PLAN_MODAL_ID) ||
        !document.getElementById(MEMBER_MODAL_ID) ||
        !document.getElementById(MEMBER_PAY_MODAL_ID) ||
        !document.getElementById(TRAINER_MODAL_ID) ||
        !document.getElementById(TRAINER_PROFILE_MODAL_ID)
      ) {
        modalHost.insertAdjacentHTML('beforeend', GYM_MODALS_HTML);
      }
    }

    window.openGymPlanModal = openGymPlanModal;
    window.closeGymPlanModal = closeGymPlanModal;
    window.saveGymPlan = saveGymPlan;
    window.deleteGymPlan = deleteGymPlan;
    window.renderGymPlans = renderGymPlans;

    window.openGymMemberModal = openGymMemberModal;
    window.closeGymMemberModal = closeGymMemberModal;
    window.openGymMemberPayModal = openGymMemberPayModal;
    window.closeGymMemberPayModal = closeGymMemberPayModal;
    window.submitGymMemberBalancePay = submitGymMemberBalancePay;
    window.onGymMemberPlanChange = onGymMemberPlanChange;
    window.updateMemberExpiryPreview = updateMemberExpiryPreview;
    window.updateMemberUnpaidPreview = updateMemberUnpaidPreview;
    window.saveGymMember = saveGymMember;
    window.deleteGymMember = deleteGymMember;
    window.checkInGymMember = checkInGymMember;
    window.renewGymMember = renewGymMember;
    window.setMemberStatusFilter = setMemberStatusFilter;
    window.renderGymMembers = renderGymMembers;

    window.openGymTrainerModal = openGymTrainerModal;
    window.closeGymTrainerModal = closeGymTrainerModal;
    window.saveGymTrainer = saveGymTrainer;
    window.deleteGymTrainer = deleteGymTrainer;
    window.renderGymTrainers = renderGymTrainers;
    window.showGymTrainerProfile = showGymTrainerProfile;
    window.closeGymTrainerProfile = closeGymTrainerProfile;
    window.changeGymTrainerMonth = changeGymTrainerMonth;
    window.payGymTrainerBalance = payGymTrainerBalance;

    window.setGymSaleDateFilter = setGymSaleDateFilter;
    window.renderGymSales = renderGymSales;

    window.addExpense = addExpense;
    window.setExpenseDateFilter = setExpenseDateFilter;
    window.renderExpenses = renderExpenses;
    window.deleteExpense = deleteExpense;

    window.setReportType = setReportType;
    window.renderReports = renderReports;
    window.saveSettings = saveSettings;
    window.addBranch = addBranch;
    window.deleteBranch = deleteBranch;

    window.gymPlanSearch = () => { plansPage = 1; renderGymPlans(); };
    window.gymMemberSearch = () => { membersPage = 1; renderGymMembers(); };
    window.gymTrainerSearch = () => { trainersPage = 1; renderGymTrainers(); };
    window.gymSaleSearch = () => { salesPage = 1; renderGymSales(); };
    window.gymExpenseSearch = () => { expensesPage = 1; renderExpenses(); };

    const today = todayStr();
    const curMonth = thisMonthStr();
    trainerProfileMonth = curMonth;
    if (document.getElementById('expDate')) document.getElementById('expDate').value = today;
    if (document.getElementById('reportDate')) document.getElementById('reportDate').value = today;
    if (document.getElementById('reportMonth')) document.getElementById('reportMonth').value = curMonth;
    if (document.getElementById('reportYear')) document.getElementById('reportYear').value = thisYearStr();
    if (document.getElementById('gymSaleFilterDate')) document.getElementById('gymSaleFilterDate').value = today;
    if (document.getElementById('gymSaleFilterMonth')) document.getElementById('gymSaleFilterMonth').value = curMonth;
    if (document.getElementById('expenseFilterDate')) document.getElementById('expenseFilterDate').value = today;
    if (document.getElementById('expenseFilterMonth')) document.getElementById('expenseFilterMonth').value = curMonth;
    if (document.getElementById('gymTrainerMonthFilter')) document.getElementById('gymTrainerMonthFilter').value = curMonth;

    await loadAllData(appState);
  },

  onPageChange: (panelId) => {
    if (panelId === 'panelMembers') renderGymMembers();
    if (panelId === 'panelPlans') renderGymPlans();
    if (panelId === 'panelTrainers') renderGymTrainers();
    if (panelId === 'panelSales') renderGymSales();
    if (panelId === 'panel4') renderExpenses();
    if (panelId === 'panel6') renderReports();
    if (panelId === 'panelMobileHome') updateMobileHome();
  },

  cleanup: () => {
    if (unsubBranches) unsubBranches();
    if (unsubPlans) unsubPlans();
    if (unsubMembers) unsubMembers();
    if (unsubSales) unsubSales();
    if (unsubExpenses) unsubExpenses();
    if (unsubTrainers) unsubTrainers();
    unsubBranches = unsubPlans = unsubMembers = unsubSales = unsubExpenses = unsubTrainers = null;

    document.getElementById(PLAN_MODAL_ID)?.remove();
    document.getElementById(MEMBER_MODAL_ID)?.remove();
    document.getElementById(MEMBER_PAY_MODAL_ID)?.remove();
    document.getElementById(TRAINER_MODAL_ID)?.remove();
    document.getElementById(TRAINER_PROFILE_MODAL_ID)?.remove();

    allBranches = []; allPlans = []; allMembers = []; allSales = []; allExpenses = []; allTrainers = [];
    editingPlanId = null; editingMemberId = null; payingMemberId = null; editingTrainerId = null; currentTrainerId = null;
    plansPage = 1; membersPage = 1; trainersPage = 1; salesPage = 1; expensesPage = 1;
    memberStatusFilter = 'all'; saleDateFilter = 'recent'; expenseDateFilter = 'recent'; reportType = 'daily';

    const fnNames = [
      'openGymPlanModal', 'closeGymPlanModal', 'saveGymPlan', 'deleteGymPlan', 'renderGymPlans',
      'openGymMemberModal', 'closeGymMemberModal', 'openGymMemberPayModal', 'closeGymMemberPayModal',
      'submitGymMemberBalancePay', 'onGymMemberPlanChange', 'updateMemberExpiryPreview',
      'updateMemberUnpaidPreview', 'saveGymMember', 'deleteGymMember', 'checkInGymMember',
      'renewGymMember', 'setMemberStatusFilter', 'renderGymMembers',
      'openGymTrainerModal', 'closeGymTrainerModal', 'saveGymTrainer', 'deleteGymTrainer',
      'renderGymTrainers', 'showGymTrainerProfile', 'closeGymTrainerProfile',
      'changeGymTrainerMonth', 'payGymTrainerBalance', 'setGymSaleDateFilter', 'renderGymSales',
      'addExpense', 'setExpenseDateFilter', 'renderExpenses', 'deleteExpense',
      'setReportType', 'renderReports', 'saveSettings', 'addBranch', 'deleteBranch',
      'gymPlanSearch', 'gymMemberSearch', 'gymTrainerSearch', 'gymSaleSearch', 'gymExpenseSearch'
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
  unsubPlans = onSnapshot(query(collection(db, 'products'), where('tenantId', '==', tenantId)), snap => {
    allPlans = []; snap.forEach(d => allPlans.push({ id: d.id, ...d.data() }));
    allPlans.sort((a, b) => (Number(a.days) || 0) - (Number(b.days) || 0));
    populateMemberDropdowns();
    renderGymPlans();
  });
  unsubTrainers = onSnapshot(query(collection(db, 'staff'), where('tenantId', '==', tenantId)), snap => {
    allTrainers = []; snap.forEach(d => allTrainers.push({ id: d.id, ...d.data() }));
    allTrainers.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    populateMemberDropdowns();
    renderGymTrainers();
    if (currentTrainerId) showGymTrainerProfile(currentTrainerId);
    renderReports();
  });
  unsubMembers = onSnapshot(query(collection(db, 'customers'), where('tenantId', '==', tenantId)), snap => {
    allMembers = []; snap.forEach(d => allMembers.push({ id: d.id, ...d.data() }));
    allMembers.sort((a, b) => (a.expiryDate || '').localeCompare(b.expiryDate || ''));
    renderGymMembers();
    updateMobileHome();
  });
  unsubSales = onSnapshot(query(collection(db, 'sales'), where('tenantId', '==', tenantId)), snap => {
    allSales = []; snap.forEach(d => allSales.push({ id: d.id, ...d.data() }));
    allSales.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    renderGymSales();
    renderGymTrainers();
    if (currentTrainerId) showGymTrainerProfile(currentTrainerId);
    renderReports();
    updateMobileHome();
  });
  unsubExpenses = onSnapshot(query(collection(db, 'expenses'), where('tenantId', '==', tenantId)), snap => {
    allExpenses = []; snap.forEach(d => allExpenses.push({ id: d.id, ...d.data() }));
    renderExpenses();
    renderGymTrainers();
    if (currentTrainerId) showGymTrainerProfile(currentTrainerId);
    renderReports();
    updateMobileHome();
  });
}

// ═══════════════════════════════════════════
// 🧠 HELPERS & BRANCHES
// ═══════════════════════════════════════════
function addDaysToDateStr(dateStr, days) {
  const base = dateStr ? new Date(dateStr + 'T00:00:00') : new Date();
  const d = Math.max(1, parseInt(days, 10) || 1);
  base.setDate(base.getDate() + (d - 1));
  return base.toISOString().split('T')[0];
}

function getDaysRemaining(expiryDateStr) {
  if (!expiryDateStr) return -999;
  const today = new Date(todayStr() + 'T00:00:00');
  const exp = new Date(expiryDateStr + 'T00:00:00');
  return Math.round((exp - today) / (1000 * 60 * 60 * 24));
}

function getMemberStatus(member) {
  const diff = getDaysRemaining(member.expiryDate);
  if (diff < 0) return { key: 'expired', label: '🔴 Expired', color: 'var(--danger)', bg: 'rgba(239,68,68,0.12)', diff };
  if (diff <= 5) return { key: 'expiring', label: `🟡 ${diff === 0 ? 'Today' : diff + 'd left'}`, color: 'var(--warning)', bg: 'rgba(245,158,11,0.14)', diff };
  return { key: 'active', label: `🟢 Active (${diff}d)`, color: 'var(--success)', bg: 'rgba(16,185,129,0.14)', diff };
}

function updateMobileHome() {
  const today = todayStr();
  const todaySales = allSales.filter(s => s.date === today).reduce((s, o) => s + (o.paidAmount || 0), 0);
  const todayExpenses = allExpenses.filter(e => e.date === today).reduce((s, e) => s + (e.amount || 0), 0);
  const activeCount = allMembers.filter(m => getMemberStatus(m).key !== 'expired').length;
  const el1 = document.getElementById('mobTodaySales'); if (el1) el1.textContent = money(todaySales);
  const el2 = document.getElementById('mobTodayExpenses'); if (el2) el2.textContent = money(todayExpenses);
  const el3 = document.getElementById('mobActiveMembers'); if (el3) el3.textContent = String(activeCount);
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
  const sections = ['gymPlanBranchSection', 'gymMemberBranchSection', 'gymTrainerBranchSection', 'expBranchSection', 'reportBranchSection', 'gymMemberBranchFilter', 'gymTrainerBranchFilter', 'gymSaleBranchFilter'];
  sections.forEach(id => { const el = document.getElementById(id); if (el) el.style.display = hasBranches ? 'block' : 'none'; });
  const selects = ['gymPlanBranch', 'gymMemberBranch', 'gymTrainerBranch', 'expBranch', 'reportBranch', 'gymMemberBranchFilter', 'gymTrainerBranchFilter', 'gymSaleBranchFilter'];
  selects.forEach(id => {
    const el = document.getElementById(id);
    if (el && hasBranches) {
      const currentVal = el.value;
      const isAllOption = ['reportBranch', 'gymMemberBranchFilter', 'gymTrainerBranchFilter', 'gymSaleBranchFilter'].includes(id);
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
// 🎟️ 1. MEMBERSHIP PLANS
// ═══════════════════════════════════════════
function openGymPlanModal(id = null) {
  editingPlanId = id;
  if (id) {
    const p = allPlans.find(x => x.id === id);
    if (!p) return;
    document.getElementById('gymPlanModalTitle').textContent = '✏️ Edit Membership Plan';
    document.getElementById('gymPlanName').value = p.name || '';
    document.getElementById('gymPlanDays').value = p.days || 30;
    document.getElementById('gymPlanPrice').value = p.price || '';
    if (state.plan === 'pro' && p.branch && document.getElementById('gymPlanBranch')) {
      document.getElementById('gymPlanBranch').value = p.branch;
    }
    document.getElementById('saveGymPlanBtn').textContent = '💾 Update Plan';
  } else {
    document.getElementById('gymPlanModalTitle').textContent = '➕ Add Membership Plan';
    document.getElementById('gymPlanName').value = '';
    document.getElementById('gymPlanDays').value = '30';
    document.getElementById('gymPlanPrice').value = '';
    document.getElementById('saveGymPlanBtn').textContent = '💾 Save Plan';
  }
  document.getElementById(PLAN_MODAL_ID)?.classList.add('open');
}

function closeGymPlanModal() {
  document.getElementById(PLAN_MODAL_ID)?.classList.remove('open');
  editingPlanId = null;
}

async function saveGymPlan() {
  const name = document.getElementById('gymPlanName').value.trim();
  const days = parseInt(document.getElementById('gymPlanDays').value, 10);
  const price = parseFloat(document.getElementById('gymPlanPrice').value);
  const branch = state.plan === 'pro' ? (document.getElementById('gymPlanBranch')?.value || 'Main') : 'Main';

  if (!name) return showToast('የፓኬጅ ስም ያስፈልጋል', 'error');
  if (isNaN(days) || days < 1) return showToast('የቀን ብዛት ከ 1 በላይ መሆን አለበት', 'error');
  if (isNaN(price) || price < 0) return showToast('ትክክል ያለው ዋጋ ያስፈልጋል', 'error');

  try {
    const payload = { tenantId: state.tenantId, name, days, price, branch, serviceType: 'gym_plan' };
    if (editingPlanId) {
      await updateDoc(doc(db, 'products', editingPlanId), payload);
      showToast('✅ ፓኬጅ ተሻሽሏል');
    } else {
      await addDoc(collection(db, 'products'), { ...payload, createdAt: serverTimestamp() });
      showToast('✅ ፓኬጅ ተጨምሯል');
    }
    closeGymPlanModal();
  } catch (e) { showToast('❌ ስህተት: ' + e.message, 'error'); }
}

async function deleteGymPlan(id) {
  const p = allPlans.find(x => x.id === id);
  if (!confirm(`"${p?.name}" ፓኬጅን ማጥፋት?`)) return;
  try { await deleteDoc(doc(db, 'products', id)); showToast('✅ ተጠፍቷል'); } catch (e) { showToast('❌ ስህተት', 'error'); }
}

function renderGymPlans() {
  const el = document.getElementById('gymPlanListContainer');
  if (!el) return;
  const search = (document.getElementById('searchGymPlan')?.value || '').toLowerCase();
  let filtered = allPlans;
  if (search) filtered = filtered.filter(p => (p.name || '').toLowerCase().includes(search));

  if (filtered.length === 0) {
    el.innerHTML = `<div style="text-align:center; padding:40px; color:var(--text-muted);"><div style="font-size:44px; margin-bottom:10px;">🎟️</div><div style="font-weight:700;">ምንም የአባልነት ፓኬጅ የለም</div></div>`;
    renderPagination('gymPlanPagination', 0, plansPage, plansPerPage, (p) => { plansPage = p; renderGymPlans(); }, (pp) => { plansPerPage = pp; plansPage = 1; renderGymPlans(); });
    return;
  }

  const totalPages = Math.ceil(filtered.length / plansPerPage);
  if (plansPage > totalPages) plansPage = totalPages;
  const start = (plansPage - 1) * plansPerPage;
  const paginated = filtered.slice(start, start + plansPerPage);

  el.innerHTML = paginated.map(p => `
    <div class="item-row">
      <div class="item-row-name">🎟️ ${esc(p.name)} <small style="font-size:11px; color:var(--text-muted);">• ⏱️ ${p.days || 30} days</small></div>
      <div class="item-row-price">${money(p.price)} ETB</div>
      <div style="display:flex; gap:4px;">
        <button onclick="window.openGymPlanModal('${p.id}')" style="background:rgba(59,130,246,0.1); color:var(--info); padding:4px 8px; border-radius:6px; border:none; cursor:pointer;">✏️</button>
        <button onclick="window.deleteGymPlan('${p.id}')" style="background:rgba(239,68,68,0.1); color:var(--danger); padding:4px 8px; border-radius:6px; border:none; cursor:pointer;">🗑️</button>
      </div>
    </div>
  `).join('');

  renderPagination('gymPlanPagination', filtered.length, plansPage, plansPerPage, (p) => { plansPage = p; renderGymPlans(); }, (pp) => { plansPerPage = pp; plansPage = 1; renderGymPlans(); });
}

// ═══════════════════════════════════════════
// 👥 2 & 3. MEMBERS, EXPIRY, RENEW, PAY UNPAID & CHECK-IN
// ═══════════════════════════════════════════
function populateMemberDropdowns() {
  const planSel = document.getElementById('gymMemberPlan');
  if (planSel) {
    const cur = planSel.value;
    planSel.innerHTML = `<option value="">-- ፓኬጅ ይምረጡ --</option>` +
      allPlans.map(p => `<option value="${esc(p.id)}">${esc(p.name)} (${p.days}d - ${money(p.price)} ETB)</option>`).join('');
    if (cur) planSel.value = cur;
  }
  const trSel = document.getElementById('gymMemberTrainer');
  if (trSel) {
    const cur = trSel.value;
    trSel.innerHTML = `<option value="">-- አሰልጣኝ የለውም (General Gym) --</option>` +
      allTrainers.map(t => `<option value="${esc(t.id)}">${esc(t.name)}${t.role ? ` (${esc(t.role)})` : ''}</option>`).join('');
    if (cur) trSel.value = cur;
  }
}

function openGymMemberModal(id = null) {
  editingMemberId = id;
  populateMemberDropdowns();
  const today = todayStr();

  if (id) {
    const m = allMembers.find(x => x.id === id);
    if (!m) return;
    document.getElementById('gymMemberModalTitle').textContent = '✏️ Edit Member';
    document.getElementById('gymMemberName').value = m.name || '';
    document.getElementById('gymMemberPhone').value = m.phone || '';
    document.getElementById('gymMemberPlan').value = m.planId || '';
    document.getElementById('gymMemberTrainer').value = m.trainerId || '';
    document.getElementById('gymMemberStartDate').value = m.startDate || today;
    document.getElementById('gymMemberExpiryDate').value = m.expiryDate || today;
    document.getElementById('gymMemberPrice').value = m.planPrice ?? 0;
    document.getElementById('gymMemberPaid').value = m.paidAmount ?? '';
    document.getElementById('gymMemberPaymentType').value = m.paymentType || 'cash';
    if (state.plan === 'pro' && m.branch && document.getElementById('gymMemberBranch')) {
      document.getElementById('gymMemberBranch').value = m.branch;
    }
    document.getElementById('saveGymMemberBtn').textContent = '💾 Update Member';
  } else {
    document.getElementById('gymMemberModalTitle').textContent = '➕ Register Member';
    document.getElementById('gymMemberName').value = '';
    document.getElementById('gymMemberPhone').value = '';
    document.getElementById('gymMemberPlan').value = allPlans[0]?.id || '';
    document.getElementById('gymMemberTrainer').value = '';
    document.getElementById('gymMemberStartDate').value = today;
    const firstPlan = allPlans[0];
    document.getElementById('gymMemberExpiryDate').value = firstPlan ? addDaysToDateStr(today, firstPlan.days) : today;
    document.getElementById('gymMemberPrice').value = firstPlan ? (firstPlan.price || 0) : '';
    document.getElementById('gymMemberPaid').value = '';
    document.getElementById('gymMemberPaymentType').value = 'cash';
    document.getElementById('saveGymMemberBtn').textContent = '💾 Save Member';
  }
  updateMemberUnpaidPreview();
  document.getElementById(MEMBER_MODAL_ID)?.classList.add('open');
}

function closeGymMemberModal() {
  document.getElementById(MEMBER_MODAL_ID)?.classList.remove('open');
  editingMemberId = null;
}

function openGymMemberPayModal(memberId) {
  const m = allMembers.find(x => x.id === memberId);
  if (!m) return;
  const unpaid = Math.max(0, Number(m.unpaidAmount) || 0);
  if (unpaid <= 0.01) return showToast('ይህ አባል ቀሪ ክፍያ የለበትም', 'info');

  payingMemberId = memberId;
  document.getElementById('payModalMemberName').textContent = `👤 ${m.name}`;
  document.getElementById('payModalPlanInfo').textContent = `🎟️ ${m.planName || 'Plan'} • ጠቅላላ: ${money(m.planPrice || 0)} ETB • የተከፈለ: ${money(m.paidAmount || 0)} ETB`;
  document.getElementById('payModalUnpaidAmt').textContent = `${money(unpaid)} ETB`;
  document.getElementById('payModalInputAmt').value = unpaid.toFixed(2);
  document.getElementById('payModalDate').value = todayStr();
  document.getElementById('payModalMethod').value = m.paymentType || 'cash';
  document.getElementById(MEMBER_PAY_MODAL_ID)?.classList.add('open');
}

function closeGymMemberPayModal() {
  document.getElementById(MEMBER_PAY_MODAL_ID)?.classList.remove('open');
  payingMemberId = null;
}

async function submitGymMemberBalancePay() {
  if (!payingMemberId) return;
  const m = allMembers.find(x => x.id === payingMemberId);
  if (!m) return;

  const unpaid = Math.max(0, Number(m.unpaidAmount) || 0);
  const payAmt = parseFloat(document.getElementById('payModalInputAmt').value);
  const payDate = document.getElementById('payModalDate').value || todayStr();
  const method = document.getElementById('payModalMethod').value || 'cash';

  if (isNaN(payAmt) || payAmt <= 0) return showToast('ትክክለኛ የሚከፈል መጠን ያስገቡ', 'error');
  if (payAmt > unpaid + 0.01) return showToast(`ከቀሪው ሂሳብ (${money(unpaid)} ETB) መብለጥ አይችልም`, 'error');

  const newPaid = Math.round(((Number(m.paidAmount) || 0) + payAmt) * 100) / 100;
  const newUnpaid = Math.max(0, Math.round((unpaid - payAmt) * 100) / 100);

  try {
    // 1. የአባሉን ቀሪ ሂሳብ ማዘመን
    await updateDoc(doc(db, 'customers', m.id), {
      paidAmount: newPaid,
      unpaidAmount: newUnpaid
    });

    // 2. የተከፈለውን ገቢ በ Revenue / Sales ውስጥ መመዝገብ (ያለፈው ሽያጭ total ሳይደገም paidAmount ብቻ እንዲጨምር)
    const trainerObj = allTrainers.find(t => t.id === m.trainerId || t.name === m.trainerName);
    await addDoc(collection(db, 'sales'), {
      tenantId: state.tenantId,
      memberId: m.id,
      customer: m.name,
      customerPhone: m.phone || '',
      stylist: trainerObj ? trainerObj.name : '',
      date: payDate,
      items: [{
        id: m.planId || '',
        name: `${m.planName || 'Membership'} (ቀሪ ክፍያ / Balance Paid)`,
        basePrice: payAmt,
        washPrice: 0,
        hasWash: false,
        price: payAmt,
        qty: 1,
        baseTotal: payAmt,
        washTotal: 0,
        total: payAmt,
        stylistId: trainerObj ? trainerObj.id : '',
        stylistName: trainerObj ? trainerObj.name : '',
        stylistCommissionPct: 0,
        stylistCommission: 0,
        washerId: '',
        washerName: '',
        washerCommissionPct: 0,
        washerCommission: 0
      }],
      total: payAmt,
      paidAmount: payAmt,
      unpaidAmount: 0,
      totalCommission: 0,
      paymentType: method,
      branch: m.branch || 'Main',
      status: 'completed',
      isBalancePayment: true,
      createdAt: serverTimestamp()
    });

    showToast(`✅ ${money(payAmt)} ETB ክፍያ ተመዝግቧል! ቀሪ: ${money(newUnpaid)} ETB`);
    closeGymMemberPayModal();
  } catch (e) {
    showToast('❌ ስህተት: ' + e.message, 'error');
  }
}

function onGymMemberPlanChange() {
  const planId = document.getElementById('gymMemberPlan')?.value;
  const plan = allPlans.find(p => p.id === planId);
  if (plan) {
    document.getElementById('gymMemberPrice').value = plan.price || 0;
    updateMemberExpiryPreview();
  }
  updateMemberUnpaidPreview();
}

function updateMemberExpiryPreview() {
  const planId = document.getElementById('gymMemberPlan')?.value;
  const startDate = document.getElementById('gymMemberStartDate')?.value || todayStr();
  const plan = allPlans.find(p => p.id === planId);
  if (plan && startDate) {
    document.getElementById('gymMemberExpiryDate').value = addDaysToDateStr(startDate, plan.days || 30);
  }
}

function updateMemberUnpaidPreview() {
  const price = parseFloat(document.getElementById('gymMemberPrice')?.value) || 0;
  const paidRaw = document.getElementById('gymMemberPaid')?.value;
  const paid = (paidRaw === '' || paidRaw === null || paidRaw === undefined) ? price : (parseFloat(paidRaw) || 0);
  const unpaid = Math.max(0, price - paid);
  const el = document.getElementById('gymMemberUnpaidHint');
  if (el) el.textContent = `📝 Unpaid: ${money(unpaid)} ETB`;
}

async function recordGymRevenueSale({ memberId, memberName, phone, planName, planId, trainer, amount, paidAmount, paymentType, branch, dateStr, note }) {
  const trPct = (trainer && trainer.commissionPct) ? (parseFloat(trainer.commissionPct) || 0) : 0;
  const trainerCommission = trainer ? (Math.round(amount * (trPct / 100) * 100) / 100) : 0;

  await addDoc(collection(db, 'sales'), {
    tenantId: state.tenantId,
    memberId: memberId || '',
    customer: memberName,
    customerPhone: phone || '',
    stylist: trainer ? trainer.name : '',
    date: dateStr || todayStr(),
    items: [{
      id: planId || '',
      name: `${planName} (${note || 'Membership'})`,
      basePrice: amount,
      washPrice: 0,
      hasWash: false,
      price: amount,
      qty: 1,
      baseTotal: amount,
      washTotal: 0,
      total: amount,
      stylistId: trainer ? trainer.id : '',
      stylistName: trainer ? trainer.name : '',
      stylistCommissionPct: trPct,
      stylistCommission: trainerCommission,
      washerId: '',
      washerName: '',
      washerCommissionPct: 0,
      washerCommission: 0
    }],
    total: amount,
    paidAmount,
    unpaidAmount: Math.max(0, amount - paidAmount),
    totalCommission: trainerCommission,
    paymentType: paymentType || 'cash',
    branch: branch || 'Main',
    status: 'completed',
    createdAt: serverTimestamp()
  });
}

async function saveGymMember() {
  const name = document.getElementById('gymMemberName').value.trim();
  const phone = document.getElementById('gymMemberPhone').value.trim();
  const planId = document.getElementById('gymMemberPlan').value;
  const trainerId = document.getElementById('gymMemberTrainer').value;
  const startDate = document.getElementById('gymMemberStartDate').value;
  const expiryDate = document.getElementById('gymMemberExpiryDate').value;
  const planPrice = parseFloat(document.getElementById('gymMemberPrice').value) || 0;
  const paidRaw = document.getElementById('gymMemberPaid').value;
  const paidAmount = (paidRaw === '' || paidRaw === null) ? planPrice : (parseFloat(paidRaw) || 0);
  const paymentType = document.getElementById('gymMemberPaymentType').value;
  const branch = state.plan === 'pro' ? (document.getElementById('gymMemberBranch')?.value || 'Main') : 'Main';

  if (!name) return showToast('የአባሉ ስም ያስፈልጋል', 'error');
  if (!startDate || !expiryDate) return showToast('የመጀመሪያና የማብቂያ ቀን ያስፈልጋል', 'error');
  if (paidAmount > planPrice) return showToast('የተከፈለው ከዋጋው መብለጥ አይችልም', 'error');

  const planObj = allPlans.find(p => p.id === planId);
  const trainerObj = allTrainers.find(t => t.id === trainerId);
  const planName = planObj ? planObj.name : 'Membership';

  try {
    const memberPayload = {
      tenantId: state.tenantId,
      name,
      phone,
      planId: planObj ? planObj.id : '',
      planName,
      planDays: planObj ? (planObj.days || 30) : 30,
      trainerId: trainerObj ? trainerObj.id : '',
      trainerName: trainerObj ? trainerObj.name : '',
      startDate,
      expiryDate,
      planPrice,
      paidAmount,
      unpaidAmount: Math.max(0, planPrice - paidAmount),
      paymentType,
      branch
    };

    if (editingMemberId) {
      await updateDoc(doc(db, 'customers', editingMemberId), memberPayload);
      showToast('✅ የአባል መረጃ ተሻሽሏል');
    } else {
      const docRef = await addDoc(collection(db, 'customers'), {
        ...memberPayload,
        checkInCount: 0,
        lastCheckIn: '',
        createdAt: serverTimestamp()
      });
      if (planPrice > 0) {
        await recordGymRevenueSale({
          memberId: docRef.id,
          memberName: name,
          phone,
          planName,
          planId: planObj?.id || '',
          trainer: trainerObj,
          amount: planPrice,
          paidAmount,
          paymentType,
          branch,
          dateStr: startDate,
          note: 'New Member'
        });
      }
      showToast('✅ አባል ተመዝግቦ ገቢው ተመዝግቧል');
    }
    closeGymMemberModal();
  } catch (e) { showToast('❌ ስህተት: ' + e.message, 'error'); }
}

async function renewGymMember(memberId) {
  const m = allMembers.find(x => x.id === memberId);
  if (!m) return;
  const plan = allPlans.find(p => p.id === m.planId);
  const days = plan ? (plan.days || 30) : (m.planDays || 30);
  const price = plan ? (plan.price || m.planPrice || 0) : (m.planPrice || 0);
  const planName = plan ? plan.name : (m.planName || 'Membership');

  const curStatus = getMemberStatus(m);
  const baseStart = curStatus.key === 'expired' ? todayStr() : addDaysToDateStr(m.expiryDate, 1);
  const newExpiry = addDaysToDateStr(baseStart, days);

  if (!confirm(`"${m.name}"ን ለ ${days} ቀናት (${money(price)} ETB) ማደስ?\nአዲስ ማብቂያ: ${newExpiry}`)) return;

  try {
    const trainerObj = allTrainers.find(t => t.id === m.trainerId || t.name === m.trainerName);
    await updateDoc(doc(db, 'customers', memberId), {
      planName,
      planDays: days,
      startDate: baseStart,
      expiryDate: newExpiry,
      planPrice: price,
      paidAmount: price,
      unpaidAmount: 0
    });
    if (price > 0) {
      await recordGymRevenueSale({
        memberId: m.id,
        memberName: m.name,
        phone: m.phone,
        planName,
        planId: plan?.id || m.planId || '',
        trainer: trainerObj,
        amount: price,
        paidAmount: price,
        paymentType: m.paymentType || 'cash',
        branch: m.branch || 'Main',
        dateStr: todayStr(),
        note: 'Renewal'
      });
    }
    showToast(`✅ ታድሷል! አዲስ ማብቂያ: ${newExpiry}`);
  } catch (e) { showToast('❌ ስህተት: ' + e.message, 'error'); }
}

async function checkInGymMember(memberId) {
  const m = allMembers.find(x => x.id === memberId);
  if (!m) return;
  const st = getMemberStatus(m);
  if (st.key === 'expired') {
    showToast(`⚠️ "${m.name}" አባልነት ጊዜው አልፏል (${m.expiryDate})! እባክዎ ያድሱ።`, 'error');
    return;
  }
  try {
    const newCount = (m.checkInCount || 0) + 1;
    await updateDoc(doc(db, 'customers', memberId), {
      lastCheckIn: todayStr(),
      checkInCount: newCount
    });
    showToast(`🏋️ "${m.name}" Check-in ተደርጓል (${st.label})`);
  } catch (e) { showToast('❌ ስህተት: ' + e.message, 'error'); }
}

async function deleteGymMember(id, name) {
  if (!confirm(`"${name}"ን ከአባላት ማጥፋት?`)) return;
  try { await deleteDoc(doc(db, 'customers', id)); showToast('✅ ተጠፍቷል'); } catch (e) { showToast('❌ ስህተት', 'error'); }
}

function setMemberStatusFilter(filter, btn) {
  memberStatusFilter = filter;
  document.querySelectorAll('#gymMemberStatusChips .date-chip').forEach(c => c.classList.remove('active'));
  btn.classList.add('active');
  membersPage = 1;
  renderGymMembers();
}

function renderGymMembers() {
  const el = document.getElementById('gymMemberListContainer');
  if (!el) return;
  const search = (document.getElementById('searchGymMember')?.value || '').toLowerCase();
  const branchFilter = state.plan === 'pro' ? (document.getElementById('gymMemberBranchFilter')?.value || 'all') : 'all';

  let list = [...allMembers];
  if (branchFilter !== 'all') list = list.filter(m => (m.branch || 'Main') === branchFilter);
  if (memberStatusFilter === 'unpaid') {
    list = list.filter(m => (Number(m.unpaidAmount) || 0) > 0.01);
  } else if (memberStatusFilter !== 'all') {
    list = list.filter(m => getMemberStatus(m).key === memberStatusFilter);
  }
  if (search) {
    list = list.filter(m =>
      (m.name || '').toLowerCase().includes(search) ||
      (m.phone || '').toLowerCase().includes(search) ||
      (m.planName || '').toLowerCase().includes(search) ||
      (m.trainerName || '').toLowerCase().includes(search)
    );
  }

  if (list.length === 0) {
    el.innerHTML = `<div style="text-align:center; padding:40px; color:var(--text-muted);"><div style="font-size:44px; margin-bottom:10px;">👥</div><div style="font-weight:700;">ምንም አባል አልተገኘም</div></div>`;
    renderPagination('gymMemberPagination', 0, membersPage, membersPerPage, (p) => { membersPage = p; renderGymMembers(); }, (pp) => { membersPerPage = pp; membersPage = 1; renderGymMembers(); });
    return;
  }

  const totalPages = Math.ceil(list.length / membersPerPage);
  if (membersPage > totalPages) membersPage = totalPages;
  const start = (membersPage - 1) * membersPerPage;
  const paginated = list.slice(start, start + membersPerPage);

  el.innerHTML = paginated.map(m => {
    const st = getMemberStatus(m);
    const unpaid = Math.max(0, Number(m.unpaidAmount) || 0);
    return `
      <div class="customer-card" style="border-left: 4px solid ${st.color};">
        <div class="customer-row">
          <div class="customer-info">
            <div class="customer-name">👤 ${esc(m.name)} <span style="font-size:11px; background:${st.bg}; color:${st.color}; padding:2px 8px; border-radius:8px; font-weight:700; margin-left:4px;">${st.label}</span></div>
            <div class="customer-meta" style="margin-top:4px;">
              🎟️ ${esc(m.planName || 'Plan')} • 📅 Exp: <b>${esc(m.expiryDate || '-')}</b>${m.trainerName ? ` • 🏋️ ${esc(m.trainerName)}` : ''}
            </div>
            <div style="font-size:11px; color:var(--text-muted); margin-top:3px;">
              ${m.phone ? `📞 ${esc(m.phone)} • ` : ''}Check-ins: <b>${m.checkInCount || 0}</b>${m.lastCheckIn ? ` (Last: ${esc(m.lastCheckIn)})` : ''}${unpaid > 0.01 ? ` • <span style="color:var(--danger); font-weight:700;">⚠️ Unpaid: ${money(unpaid)} ETB</span>` : ''}
            </div>
          </div>
          <div style="display:flex; flex-direction:column; gap:5px; align-items:flex-end;">
            <div style="display:flex; gap:5px; flex-wrap:wrap; justify-content:flex-end;">
              <button onclick="window.checkInGymMember('${m.id}')" style="background:rgba(16,185,129,0.14); color:var(--success); border:none; border-radius:6px; padding:5px 9px; font-size:11.5px; font-weight:700; cursor:pointer;">✅ Check-in</button>
              <button onclick="window.renewGymMember('${m.id}')" style="background:rgba(59,130,246,0.14); color:var(--info); border:none; border-radius:6px; padding:5px 9px; font-size:11.5px; font-weight:700; cursor:pointer;">🔄 Renew</button>
            </div>
            <div style="display:flex; gap:5px; align-items:center;">
              ${unpaid > 0.01 ? `<button onclick="window.openGymMemberPayModal('${m.id}')" style="background:rgba(245,158,11,0.18); color:var(--warning); border:none; border-radius:6px; padding:4px 9px; font-size:11.5px; font-weight:800; cursor:pointer;">💵 Pay</button>` : ''}
              <button onclick="window.openGymMemberModal('${m.id}')" style="background:rgba(148,163,184,0.15); color:var(--text-main); border:none; border-radius:6px; padding:4px 8px; font-size:11px; cursor:pointer;">✏️</button>
              <button onclick="window.deleteGymMember('${m.id}', '${escJs(m.name)}')" style="background:rgba(239,68,68,0.12); color:var(--danger); border:none; border-radius:6px; padding:4px 8px; font-size:11px; cursor:pointer;">🗑️</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');

  renderPagination('gymMemberPagination', list.length, membersPage, membersPerPage, (p) => { membersPage = p; renderGymMembers(); }, (pp) => { membersPerPage = pp; membersPage = 1; renderGymMembers(); });
}

// ═══════════════════════════════════════════
// 🏋️ 4. TRAINERS SALARY, COMMISSION & PAYOUT
// ═══════════════════════════════════════════
function openGymTrainerModal(id = null) {
  editingTrainerId = id;
  if (id) {
    const t = allTrainers.find(x => x.id === id);
    if (!t) return;
    document.getElementById('gymTrainerModalTitle').textContent = '✏️ Edit Trainer';
    document.getElementById('gymTrainerName').value = t.name || '';
    document.getElementById('gymTrainerPhone').value = t.phone || '';
    document.getElementById('gymTrainerRole').value = t.role || '';
    document.getElementById('gymTrainerSalary').value = t.baseSalary ?? 0;
    document.getElementById('gymTrainerCommPct').value = t.commissionPct ?? 0;
    if (state.plan === 'pro' && t.branch && document.getElementById('gymTrainerBranch')) {
      document.getElementById('gymTrainerBranch').value = t.branch;
    }
    document.getElementById('saveGymTrainerBtn').textContent = '💾 Update Trainer';
  } else {
    document.getElementById('gymTrainerModalTitle').textContent = '➕ Add Trainer / Coach';
    document.getElementById('gymTrainerName').value = '';
    document.getElementById('gymTrainerPhone').value = '';
    document.getElementById('gymTrainerRole').value = '';
    document.getElementById('gymTrainerSalary').value = '0';
    document.getElementById('gymTrainerCommPct').value = '0';
    document.getElementById('saveGymTrainerBtn').textContent = '💾 Save Trainer';
  }
  document.getElementById(TRAINER_MODAL_ID)?.classList.add('open');
}

function closeGymTrainerModal() {
  document.getElementById(TRAINER_MODAL_ID)?.classList.remove('open');
  editingTrainerId = null;
}

async function saveGymTrainer() {
  const name = document.getElementById('gymTrainerName').value.trim();
  const phone = document.getElementById('gymTrainerPhone').value.trim();
  const role = document.getElementById('gymTrainerRole').value.trim() || 'Personal Trainer';
  const baseSalary = parseFloat(document.getElementById('gymTrainerSalary').value) || 0;
  const commissionPct = parseFloat(document.getElementById('gymTrainerCommPct').value) || 0;
  const branch = state.plan === 'pro' ? (document.getElementById('gymTrainerBranch')?.value || 'Main') : 'Main';

  if (!name) return showToast('የአሰልጣኝ ስም ያስፈልጋል', 'error');
  if (baseSalary < 0 || commissionPct < 0 || commissionPct > 100) return showToast('ትክክል ያልሆነ ቁጥር', 'error');

  try {
    const payload = { tenantId: state.tenantId, name, phone, role, baseSalary, commissionPct, branch };
    if (editingTrainerId) {
      await updateDoc(doc(db, 'staff', editingTrainerId), payload);
      showToast('✅ የአሰልጣኝ መረጃ ተሻሽሏል');
    } else {
      await addDoc(collection(db, 'staff'), { ...payload, createdAt: serverTimestamp() });
      showToast('✅ አሰልጣኝ ተጨምሯል');
    }
    closeGymTrainerModal();
  } catch (e) { showToast('❌ ስህተት: ' + e.message, 'error'); }
}

async function deleteGymTrainer(id, name) {
  if (!confirm(`"${name}"ን ማጥፋት?`)) return;
  try { await deleteDoc(doc(db, 'staff', id)); showToast('✅ ተጠፍቷል'); closeGymTrainerProfile(); } catch (e) { showToast('❌ ስህተት', 'error'); }
}

function getTrainerStats(trainerObj, monthVal = thisMonthStr()) {
  const monthSales = allSales.filter(s => (s.date || '').startsWith(monthVal));
  let salesCount = 0;
  let generatedRevenue = 0;
  let totalCommission = 0;
  const logs = [];

  monthSales.forEach(sale => {
    if (sale.isBalancePayment) return;
    (sale.items || []).forEach(item => {
      const matched = (item.stylistId && item.stylistId === trainerObj.id) ||
        (!item.stylistId && item.stylistName && item.stylistName.toLowerCase() === trainerObj.name.toLowerCase());
      if (matched) {
        const amt = Number(item.total) || 0;
        const comm = item.stylistCommission !== undefined
          ? Number(item.stylistCommission)
          : (Math.round(amt * ((trainerObj.commissionPct || 0) / 100) * 100) / 100);
        salesCount += 1;
        generatedRevenue += amt;
        totalCommission += comm;
        logs.push({
          date: sale.date,
          memberName: sale.customer || 'Member',
          desc: item.name,
          amount: amt,
          commission: comm
        });
      }
    });
  });

  const baseSalary = parseFloat(trainerObj.baseSalary) || 0;
  const grossPay = baseSalary + totalCommission;
  const paidExpenses = allExpenses.filter(e =>
    e.staffId === trainerObj.id && (e.payrollMonth === monthVal || (!e.payrollMonth && (e.date || '').startsWith(monthVal)))
  );
  const paidOut = paidExpenses.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);
  const remainingBalance = Math.max(0, grossPay - paidOut);

  return { salesCount, generatedRevenue, baseSalary, totalCommission, grossPay, paidOut, remainingBalance, logs };
}

function renderGymTrainers() {
  const el = document.getElementById('gymTrainerListContainer');
  if (!el) return;
  const search = (document.getElementById('searchGymTrainer')?.value || '').toLowerCase();
  const selectedMonth = document.getElementById('gymTrainerMonthFilter')?.value || thisMonthStr();
  trainerProfileMonth = selectedMonth;
  const branchFilter = state.plan === 'pro' ? (document.getElementById('gymTrainerBranchFilter')?.value || 'all') : 'all';

  let list = [...allTrainers];
  if (branchFilter !== 'all') list = list.filter(t => (t.branch || 'Main') === branchFilter);
  if (search) list = list.filter(t => (t.name || '').toLowerCase().includes(search) || (t.role || '').toLowerCase().includes(search));

  if (list.length === 0) {
    el.innerHTML = `<div style="text-align:center; padding:40px; color:var(--text-muted);"><div style="font-size:44px; margin-bottom:10px;">🏋️</div><div style="font-weight:700;">ምንም አሰልጣኝ አልተመዘገበም</div></div>`;
    renderPagination('gymTrainerPagination', 0, trainersPage, trainersPerPage, (p) => { trainersPage = p; renderGymTrainers(); }, (pp) => { trainersPerPage = pp; trainersPage = 1; renderGymTrainers(); });
    return;
  }

  const totalPages = Math.ceil(list.length / trainersPerPage);
  if (trainersPage > totalPages) trainersPage = totalPages;
  const start = (trainersPage - 1) * trainersPerPage;
  const paginated = list.slice(start, start + trainersPerPage);

  el.innerHTML = paginated.map(t => {
    const st = getTrainerStats(t, selectedMonth);
    const isPaid = st.grossPay > 0 && st.remainingBalance <= 0.01;
    return `
      <div class="customer-card" onclick="window.showGymTrainerProfile('${t.id}')" style="cursor:pointer;">
        <div class="customer-row">
          <div class="customer-info">
            <div class="customer-name">🏋️ ${esc(t.name)} <small style="font-size:11px; color:var(--text-muted);">(${esc(t.role || 'Trainer')})</small></div>
            <div class="customer-meta" style="margin-top:4px;">
              💵 ደመወዝ: <b>${money(st.baseSalary)}</b> • 🤝 ኮሚሽን (${t.commissionPct || 0}%): <b>${money(st.totalCommission)}</b>
            </div>
            ${isPaid ? `<div style="margin-top:4px;"><span style="font-size:11px; background:rgba(16,185,129,0.15); color:var(--success); padding:2px 8px; border-radius:8px; font-weight:700;">✅ Paid</span></div>` : ''}
          </div>
          <div style="text-align:right;">
            <div style="font-size:10.5px; color:var(--text-muted); font-weight:700;">TOTAL BALANCE</div>
            <div style="font-size:15px; font-weight:800; color:${isPaid ? 'var(--success)' : 'var(--primary)'};">${money(st.remainingBalance)} ETB</div>
            <div style="font-size:10.5px; color:var(--text-muted);">ጠቅላላ: ${money(st.grossPay)}</div>
          </div>
        </div>
      </div>
    `;
  }).join('');

  renderPagination('gymTrainerPagination', list.length, trainersPage, trainersPerPage, (p) => { trainersPage = p; renderGymTrainers(); }, (pp) => { trainersPerPage = pp; trainersPage = 1; renderGymTrainers(); });
}

function changeGymTrainerMonth(monthVal) {
  if (!monthVal) return;
  trainerProfileMonth = monthVal;
  if (document.getElementById('gymTrainerMonthFilter')) document.getElementById('gymTrainerMonthFilter').value = monthVal;
  if (currentTrainerId) showGymTrainerProfile(currentTrainerId);
}

async function payGymTrainerBalance(trainerId) {
  const t = allTrainers.find(x => x.id === trainerId);
  if (!t) return;
  const st = getTrainerStats(t, trainerProfileMonth);
  const rawAmt = document.getElementById('gymTrainerPayInput')?.value;
  const payAmt = rawAmt !== '' && rawAmt !== undefined ? parseFloat(rawAmt) : st.remainingBalance;

  if (isNaN(payAmt) || payAmt <= 0) return showToast('የሚከፈል ትክክለኛ መጠን ያስገቡ', 'error');

  const branch = state.plan === 'pro' ? (t.branch || 'Main') : 'Main';
  try {
    await addDoc(collection(db, 'expenses'), {
      tenantId: state.tenantId,
      category: '👥 Trainer Salary / Commission',
      amount: payAmt,
      date: todayStr(),
      note: `${t.name} (${trainerProfileMonth}) - ደመወዝ: ${money(st.baseSalary)} + ኮሚሽን: ${money(st.totalCommission)}`,
      branch,
      staffId: t.id,
      staffName: t.name,
      payrollMonth: trainerProfileMonth,
      createdAt: serverTimestamp()
    });
    showToast(`✅ ${money(payAmt)} ETB ተከፍሎ ወደ Expenses ተመዝግቧል`);
  } catch (e) { showToast('❌ ስህተት: ' + e.message, 'error'); }
}

function showGymTrainerProfile(trainerId) {
  currentTrainerId = trainerId;
  const t = allTrainers.find(x => x.id === trainerId);
  if (!t) return;
  const st = getTrainerStats(t, trainerProfileMonth);

  const logsHtml = st.logs.length === 0
    ? '<p style="text-align:center; color:var(--text-muted); padding:16px;">በዚህ ወር የተመዘገበ ክፍያ የለም</p>'
    : st.logs.map(l => `
      <div class="history-item">
        <div class="history-row">
          <span class="history-date">📅 ${esc(l.date)} • 👤 ${esc(l.memberName)}</span>
          <span class="history-amount" style="color:var(--primary);">${money(l.amount)} ETB</span>
        </div>
        <div class="history-items">${esc(l.desc)}</div>
        <div class="history-badge"><span style="color:var(--success); font-weight:700;">🤝 Commission: ${money(l.commission)} ETB</span></div>
      </div>
    `).join('');

  const bodyEl = document.getElementById('gymTrainerProfileBody');
  if (bodyEl) {
    bodyEl.innerHTML = `
      <div class="profile-header">
        <div class="profile-avatar">🏋️</div>
        <div class="profile-name">${esc(t.name)}</div>
        <div class="profile-phone">${esc(t.role || 'Trainer')}${t.phone ? ` • 📞 ${esc(t.phone)}` : ''}</div>
      </div>

      <div style="background:var(--bg); border:1px solid var(--border); border-radius:12px; padding:14px; margin-bottom:14px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <span style="font-size:13px; font-weight:800;">💰 የወሩ ሂሳብ (${esc(trainerProfileMonth)})</span>
          <input type="month" value="${esc(trainerProfileMonth)}" onchange="window.changeGymTrainerMonth(this.value)" style="width:auto; padding:4px 8px; font-size:12px; margin:0;">
        </div>
        <div style="display:flex; justify-content:space-between; font-size:13px; margin-bottom:6px;">
          <span style="color:var(--text-muted);">💵 ዋና ደመወዝ:</span><b>${money(st.baseSalary)} ETB</b>
        </div>
        <div style="display:flex; justify-content:space-between; font-size:13px; margin-bottom:6px;">
          <span style="color:var(--text-muted);">🤝 ኮሚሽን (${t.commissionPct || 0}%):</span><b>${money(st.totalCommission)} ETB</b>
        </div>
        <div style="display:flex; justify-content:space-between; font-size:14px; padding-top:6px; border-top:1px dashed var(--border); margin-bottom:6px;">
          <span style="font-weight:700;">📊 ጠቅላላ:</span><b style="color:var(--primary);">${money(st.grossPay)} ETB</b>
        </div>
        <div style="display:flex; justify-content:space-between; font-size:13px; margin-bottom:6px;">
          <span style="color:var(--success);">✅ የተከፈለ:</span><b style="color:var(--success);">${money(st.paidOut)} ETB</b>
        </div>
        <div style="display:flex; justify-content:space-between; font-size:15px; padding-top:6px; border-top:1px solid var(--border); margin-bottom:12px;">
          <span style="font-weight:800;">💳 Total Balance:</span>
          <b style="color:${st.remainingBalance > 0 ? 'var(--danger)' : 'var(--success)'};">${money(st.remainingBalance)} ETB</b>
        </div>
        <div style="display:flex; gap:8px;">
          <input type="number" id="gymTrainerPayInput" value="${st.remainingBalance > 0 ? st.remainingBalance.toFixed(2) : ''}" placeholder="Amount to pay..." step="any" style="margin:0; flex:1;">
          <button class="btn btn-success" onclick="window.payGymTrainerBalance('${t.id}')" style="width:auto; margin:0; padding:10px 14px; white-space:nowrap;">💸 Pay & Add Expense</button>
        </div>
      </div>

      <div class="history-section"><h4>📜 የአባላት/ኮሚሽን ዝርዝር</h4>${logsHtml}</div>

      <div style="display:flex; gap:8px; margin-top:16px;">
        <button class="btn btn-outline" onclick="window.closeGymTrainerProfile(); window.openGymTrainerModal('${t.id}')" style="margin-top:0;">✏️ Edit</button>
        <button class="btn btn-danger" onclick="window.deleteGymTrainer('${t.id}', '${escJs(t.name)}')" style="margin-top:0;">🗑️ Delete</button>
      </div>
    `;
  }
  document.getElementById(TRAINER_PROFILE_MODAL_ID)?.classList.add('open');
}

function closeGymTrainerProfile() {
  document.getElementById(TRAINER_PROFILE_MODAL_ID)?.classList.remove('open');
  currentTrainerId = null;
}

// ═══════════════════════════════════════════
// 📜 SALES LOG, EXPENSES & REPORTS
// ═══════════════════════════════════════════
function setGymSaleDateFilter(filter, btn) {
  saleDateFilter = filter;
  document.querySelectorAll('#gymSaleDateChips .date-chip').forEach(c => c.classList.remove('active'));
  btn.classList.add('active');
  const picker = document.getElementById('gymSaleDatePicker');
  const dateInput = document.getElementById('gymSaleFilterDate');
  const monthInput = document.getElementById('gymSaleFilterMonth');
  if (filter === 'date') { picker.style.display = 'block'; dateInput.style.display = 'block'; monthInput.style.display = 'none'; }
  else if (filter === 'month') { picker.style.display = 'block'; dateInput.style.display = 'none'; monthInput.style.display = 'block'; }
  else { picker.style.display = 'none'; }
  salesPage = 1;
  renderGymSales();
}

function renderGymSales() {
  const el = document.getElementById('gymSalesListContainer');
  if (!el) return;
  const search = (document.getElementById('searchGymSale')?.value || '').toLowerCase();
  const branchFilter = state.plan === 'pro' ? (document.getElementById('gymSaleBranchFilter')?.value || 'all') : 'all';

  let filtered = [...allSales];
  if (branchFilter !== 'all') filtered = filtered.filter(o => o.branch === branchFilter);
  if (saleDateFilter === 'recent') {
    const today = todayStr();
    const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split('T')[0];
    filtered = filtered.filter(o => o.date === today || o.date === yesterdayStr);
  } else if (saleDateFilter === 'date') {
    const d = document.getElementById('gymSaleFilterDate')?.value;
    if (d) filtered = filtered.filter(o => o.date === d);
  } else if (saleDateFilter === 'month') {
    const m = document.getElementById('gymSaleFilterMonth')?.value;
    if (m) filtered = filtered.filter(o => (o.date || '').startsWith(m));
  }
  if (search) {
    filtered = filtered.filter(o => {
      const itemsText = (o.items || []).map(i => i.name).join(' ');
      return `${o.customer || ''} ${o.stylist || ''} ${itemsText}`.toLowerCase().includes(search);
    });
  }

  if (filtered.length === 0) {
    el.innerHTML = '<div style="text-align:center; padding:40px; color:var(--text-muted);">📜 ምንም የገቢ መዝገብ የለም</div>';
    renderPagination('gymSalesPagination', 0, salesPage, salesPerPage, (p) => { salesPage = p; renderGymSales(); }, (pp) => { salesPerPage = pp; salesPage = 1; renderGymSales(); });
    return;
  }

  const totalPages = Math.ceil(filtered.length / salesPerPage);
  if (salesPage > totalPages) salesPage = totalPages;
  const start = (salesPage - 1) * salesPerPage;
  const paginated = filtered.slice(start, start + salesPerPage);

  el.innerHTML = paginated.map(o => {
    const desc = (o.items || []).map(i => `${esc(i.name)} = ${money(i.total)} ETB`).join('<br>');
    const unpaid = o.unpaidAmount || 0;
    return `
      <div class="order-card" style="border-left:4px solid var(--success);">
        <div class="order-card-header">
          <div>
            <div class="order-card-customer">👤 ${esc(o.customer || 'Member')}</div>
            <div class="order-card-phone">${o.customerPhone ? `📞 ${esc(o.customerPhone)} • ` : ''}${o.stylist ? `🏋️ ${esc(o.stylist)}` : ''}</div>
          </div>
          <div class="order-card-pickup">📅 ${esc(o.date || '-')}</div>
        </div>
        <div class="order-card-items">${desc}</div>
        <div class="order-card-footer">
          <div>
            <span class="order-card-total">Total: ${money(o.total)} ETB</span>
            <div style="margin-top:4px;">
              <span class="order-card-paid">✅ Paid: ${money(o.paidAmount || 0)}</span>
              <span style="font-size:11px; color:var(--text-muted); margin-left:8px;">${o.paymentType === 'transfer' ? '🏦 Transfer' : '💵 Cash'}</span>
              ${unpaid > 0.01 ? `<span class="order-card-unpaid" style="margin-left:8px;">⚠️ Unpaid: ${money(unpaid)}</span>` : ''}
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');

  renderPagination('gymSalesPagination', filtered.length, salesPage, salesPerPage, (p) => { salesPage = p; renderGymSales(); }, (pp) => { salesPerPage = pp; salesPage = 1; renderGymSales(); });
}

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
    const d = document.getElementById('expenseFilterDate')?.value;
    if (d) filtered = filtered.filter(e => e.date === d);
  } else if (expenseDateFilter === 'month') {
    const m = document.getElementById('expenseFilterMonth')?.value;
    if (m) filtered = filtered.filter(e => (e.date || '').startsWith(m));
  }
  if (search) filtered = filtered.filter(e => (e.category || '').toLowerCase().includes(search) || (e.note || '').toLowerCase().includes(search));
  filtered.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

  const filteredTotal = filtered.reduce((s, e) => s + (e.amount || 0), 0);
  const allTotal = allExpenses.reduce((s, e) => s + (e.amount || 0), 0);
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

  el.innerHTML = paginated.map(e => `<div style="display:flex; justify-content:space-between; align-items:center; padding:12px; border-bottom:1px solid var(--border); gap:12px;"><div style="flex:1; min-width:0;"><div style="font-weight:600; font-size:13px; color:var(--text-main);">${esc(e.category)}</div><div style="font-size:11.5px; color:var(--text-muted); margin-top:2px;">📅 ${esc(e.date)}${e.note ? ' • 📝 ' + esc(e.note) : ''}${e.branch && state.plan === 'pro' ? ` • 🏢 ${esc(e.branch)}` : ''}</div></div><div style="font-weight:800; font-size:14px; color:var(--danger); white-space:nowrap;">${money(e.amount)} ETB</div><button onclick="window.deleteExpense('${e.id}')" style="background:rgba(239,68,68,0.1); color:var(--danger); padding:4px 8px; border-radius:6px; border:none; cursor:pointer;">🗑️</button></div>`).join('');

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

  const revenue = periodSales.reduce((s, o) => s + (o.paidAmount || 0), 0);
  const expenses = periodExpenses.reduce((s, e) => s + (e.amount || 0), 0);
  const commissions = periodSales.reduce((s, o) => s + (o.totalCommission || 0), 0);
  const profit = revenue - expenses;
  const cashTotal = periodSales.filter(o => (o.paymentType || 'cash') === 'cash').reduce((s, o) => s + (o.paidAmount || 0), 0);
  const transferTotal = periodSales.filter(o => o.paymentType === 'transfer').reduce((s, o) => s + (o.paidAmount || 0), 0);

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
