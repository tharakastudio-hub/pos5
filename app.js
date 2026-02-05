/**
 * Tharaka Rupasinghe Studio - POS Logic
 */

const db = new Dexie('TharakaStudioDB');

// Define Database Schema
// Version 3: Ensure latest schema changes (Operational Expenses, Staff, etc.) are applied
db.version(3).stores({
    settings: 'id, name, address, phone',
    products: '++id, name, type, buyPrice, sellPrice',
    vendors: '++id, name, contact',
    orders: '++id, invoiceNo, customerName, customerPhone, eventDate, location, items, totalAmount, discount, status, createdDate, [status+createdDate]',
    payments: '++id, invoiceNo, amount, date, stage',
    expenses: '++id, category, amount, date, description',
    staff: '++id, name, salary',
    salaryLog: '++id, staffId, amount, date',
    users: '++id, username, password'
});

// Seed Initial Data
db.on('populate', () => {
    db.users.add({ username: 'tharaka', password: '0021' });
});

const app = {
    state: {
        currentView: 'home',
        cart: [],
    },

    init: async () => {
        console.log('App Initializing...');

        try {
            // Check for IndexedDB Support
            if (!window.indexedDB) {
                const msg = "Your browser doesn't support a local database. Please use a modern browser (Chrome/Safari) and ensure you are not in Private/Incognito mode.";
                alert(msg);
                app.showToast(msg, 'error');
                return;
            }

            // Auth Check
            if (!app.auth.check()) return;

            app.updateDate();

            // Wait for DB to be ready
            await db.open();

            // Check if user exists (for existing DBs where populate didn't run)
            const userCount = await db.users.count();
            if (userCount === 0) {
                await db.users.add({ username: 'tharaka', password: '0021' });
            }

            console.log('Database Opened');
            app.navigate('home');
        } catch (e) {
            console.error('Initialization Error', e);
            const msg = (e.name === 'SecurityError' || e.name === 'QuotaExceededError') ?
                'Database blocked by browser (Private Mode or Storage Full). Please use normal mode.' :
                'System Error during load: ' + e.message;
            app.showToast(msg, 'error');
            alert(msg);
        }
    },

    auth: {
        check: () => {
            const session = sessionStorage.getItem('trs_auth');
            if (!session) {
                document.getElementById('login-screen').classList.remove('hidden');
                return false;
            }
            document.getElementById('login-screen').classList.add('hidden');
            return true;
        },

        login: async (e) => {
            e.preventDefault();
            const u = document.getElementById('login-username').value;
            const p = document.getElementById('login-password').value;
            const err = document.getElementById('login-error');

            try {
                // Ensure legacy DBs get the table
                if (!db.isOpen()) await db.open();

                // SELF-HEALING: If no users exist, create the default one immediately
                // This fixes the issue where init() doesn't run because auth checks fail first
                const userCount = await db.users.count();
                if (userCount === 0) {
                    await db.users.add({ username: 'tharaka', password: '0021' });
                    console.log('Default user created during login attempt');
                }

                const user = await db.users.where({ username: u }).first();

                if (user && user.password === p) {
                    sessionStorage.setItem('trs_auth', 'true');
                    document.getElementById('login-screen').classList.add('opacity-0');
                    setTimeout(() => {
                        document.getElementById('login-screen').classList.add('hidden');
                        app.init();
                    }, 300);
                } else {
                    err.classList.remove('hidden');
                    // Shake animation
                    const form = document.querySelector('form');
                    form.classList.add('animate-shake');
                    setTimeout(() => form.classList.remove('animate-shake'), 500);
                }
            } catch (error) {
                console.error('Login Error', error);
                app.showToast('Login Failed: ' + error.message, 'error');
            }
        },

        logout: () => {
            sessionStorage.removeItem('trs_auth');
            location.reload();
        }
    },

    formatDate: (dateStr) => {
        if (!dateStr) return 'N/A';
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-US', {
            day: '2-digit',
            month: 'long',
            year: 'numeric'
        });
    },

    ui: {
        toggleSidebar: () => {
            const sidebar = document.getElementById('sidebar');
            const overlay = document.getElementById('sidebar-overlay');
            sidebar.classList.toggle('active');

            // Toggle overlay with Tailwind classes
            if (sidebar.classList.contains('active')) {
                overlay.classList.remove('hidden', 'pointer-events-none', 'opacity-0');
                overlay.classList.add('opacity-100');
                document.body.style.overflow = 'hidden';
            } else {
                overlay.classList.add('opacity-0');
                setTimeout(() => {
                    if (!sidebar.classList.contains('active')) {
                        overlay.classList.add('hidden', 'pointer-events-none');
                    }
                }, 300);
                document.body.style.overflow = '';
            }
        },
        closeSidebar: () => {
            const sidebar = document.getElementById('sidebar');
            const overlay = document.getElementById('sidebar-overlay');
            sidebar.classList.remove('active');
            overlay.classList.add('opacity-0');
            setTimeout(() => {
                overlay.classList.add('hidden', 'pointer-events-none');
            }, 300);
            document.body.style.overflow = '';
        }
    },

    navigate: (view) => {
        app.state.currentView = view;

        // Close sidebar on mobile after navigation
        app.ui.closeSidebar();

        // Update Sidebar UI
        document.querySelectorAll('.nav-item').forEach(el => {
            el.classList.remove('active-nav', 'bg-slate-800', 'text-white');
            el.classList.add('text-slate-300');
            if (el.getAttribute('onclick').includes(view)) {
                el.classList.add('active-nav', 'bg-slate-800', 'text-white');
                el.classList.remove('text-slate-300');
            }
        });

        const content = document.getElementById('content-area');
        const title = document.getElementById('page-title');

        switch (view) {
            case 'home':
                title.innerText = 'New Booking & Sales';
                app.modules.renderHome(content);
                break;
            case 'orders':
                title.innerText = 'Orders & Payments';
                app.modules.renderOrders(content);
                break;
            case 'expenses':
                title.innerText = 'Expenses & Staff Management';
                app.modules.renderExpenses(content);
                break;
            case 'vendors':
                title.innerText = 'Vendor Management';
                app.modules.renderVendors(content);
                break;
            case 'inventory':
                title.innerText = 'Inventory & Packages';
                app.modules.renderInventory(content);
                break;
            case 'dashboard':
                title.innerText = 'Profit Dashboard';
                app.modules.renderDashboard(content);
                break;
            case 'settings':
                title.innerText = 'Settings & Backup';
                app.modules.renderSettings(content);
                break;
            default:
                title.innerText = 'Home';
                app.modules.renderHome(content);
        }
    },

    updateDate: () => {
        const dateEl = document.getElementById('current-date');
        if (dateEl) {
            const now = new Date();
            dateEl.innerText = now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        }
    },

    showToast: (message, type = 'success') => {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');

        const colors = type === 'error' ? 'bg-red-500' : 'bg-green-600';
        const icon = type === 'error' ? 'fa-circle-exclamation' : 'fa-circle-check';

        toast.className = `${colors} text-white px-6 py-3 rounded-lg shadow-lg flex items-center space-x-3 transform transition-all duration-300 translate-y-2 opacity-0`;
        toast.innerHTML = `
            <i class="fa-solid ${icon}"></i>
            <span class="font-medium">${message}</span>
        `;

        container.appendChild(toast);

        // Animate in
        requestAnimationFrame(() => {
            toast.classList.remove('translate-y-2', 'opacity-0');
        });

        // Remove after 3s
        setTimeout(() => {
            toast.classList.add('opacity-0', 'translate-y-2');
            setTimeout(() => {
                toast.remove();
            }, 300);
        }, 3000);
    },

    // Data Module for Backup/Restore
    data: {
        backup: async () => {
            try {
                const tables = db.tables.map(table => table.name);
                const data = {};

                for (const tableName of tables) {
                    data[tableName] = await db.table(tableName).toArray();
                }

                const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `TharakaStudio_Backup_${new Date().toISOString().slice(0, 10)}.json`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                app.showToast('Backup downloaded successfully!');
            } catch (error) {
                console.error('Backup Failed', error);
                app.showToast('Backup Failed: ' + error.message, 'error');
            }
        },

        restore: async (input) => {
            const file = input.files[0];
            if (!file) return;

            if (!confirm('WARNING: This will replace ALL existing data with the backup file. Are you sure?')) {
                input.value = '';
                return;
            }

            const reader = new FileReader();
            reader.onload = async (e) => {
                try {
                    const data = JSON.parse(e.target.result);
                    const tables = Object.keys(data);

                    await db.transaction('rw', db.tables, async () => {
                        for (const tableName of tables) {
                            if (db[tableName]) {
                                await db.table(tableName).clear();
                                await db.table(tableName).bulkAdd(data[tableName]);
                            }
                        }
                    });

                    app.showToast('Restore Successful! Reloading...', 'success');
                    setTimeout(() => location.reload(), 2000);
                } catch (error) {
                    console.error('Restore Failed', error);
                    app.showToast('Restore Failed: ' + error.message, 'error');
                }
            };
            reader.readAsText(file);
        }
    },

    // Module container
    modules: {
        renderHome: async (container) => {
            // Fetch products for dropdown
            const products = await db.products.toArray();
            const isEditing = app.state.editingOrderId;

            container.innerHTML = `
                <div class="grid grid-cols-1 md:grid-cols-12 gap-6 h-auto md:h-[calc(100vh-180px)]">
                    <!-- Left: Form -->
                    <div class="col-span-1 md:col-span-7 lg:col-span-8 overflow-y-auto pr-2">
                        <div class="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
                            <h3 class="text-lg font-semibold mb-4 text-gray-700 flex items-center">
                                <i class="fa-solid fa-user-circle mr-2 text-blue-500"></i> Customer Details
                            </h3>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label class="block text-sm font-medium text-gray-600 mb-1">Full Name</label>
                                    <input type="text" id="custName" class="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none" placeholder="Enter customer name">
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-600 mb-1">Phone Number</label>
                                    <input type="tel" id="custPhone" class="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none" placeholder="077...">
                                </div>
                            </div>
                        </div>

                        <div class="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                            <div class="flex space-x-4 mb-6 border-b border-gray-100 pb-2">
                                <button onclick="app.handlers.setSaleType('booking')" id="btn-type-booking" class="sale-type-btn active pb-2 border-b-2 border-blue-500 text-blue-600 font-medium">Event Booking</button>
                                <button onclick="app.handlers.setSaleType('sales')" id="btn-type-sales" class="sale-type-btn pb-2 border-b-2 border-transparent text-gray-500 hover:text-gray-700 font-medium transition-colors">Quick Sale</button>
                            </div>

                            <!-- Booking Fields -->
                            <div id="booking-fields" class="space-y-4">
                                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label class="block text-sm font-medium text-gray-600 mb-1">Event Date</label>
                                        <input type="date" id="eventDate" class="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none">
                                    </div>
                                    <div>
                                        <label class="block text-sm font-medium text-gray-600 mb-1">Location</label>
                                        <input type="text" id="eventLocation" class="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none" placeholder="e.g. Hotel Kandy">
                                    </div>
                                </div>
                            </div>
                            
                            <!-- Product Selection (Dynamic) -->
                             <div class="mt-6">
                                <h3 class="text-lg font-semibold mb-3 text-gray-700">Add Items</h3>
                                <div class="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-2 mb-4">
                                     <div class="flex-1">
                                        <input list="product-list" type="text" id="itemDesc" class="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none" placeholder="Scan Item / Select from List" onchange="app.handlers.onProductSelect(this)">
                                        <datalist id="product-list">
                                            ${products.map(p => `<option value="${p.name}" data-price="${p.sellPrice}">Rs. ${p.sellPrice} (${p.type})</option>`).join('')}
                                        </datalist>
                                        <div class="mt-1 flex flex-wrap gap-2 md:hidden" id="mobile-package-helper">
                                            ${products.slice(0, 4).map(p => `
                                                <button onclick="document.getElementById('itemDesc').value='${p.name}'; app.handlers.onProductSelect(document.getElementById('itemDesc'))" class="text-[10px] bg-blue-50 text-blue-600 px-2 py-1 rounded-full border border-blue-100">${p.name}</button>
                                            `).join('')}
                                        </div>
                                     </div>
                                     <div class="flex space-x-2">
                                        <input type="number" id="itemPrice" class="flex-1 sm:w-32 px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none" placeholder="Price">
                                        <button onclick="app.handlers.addToCart()" class="bg-blue-600 text-white px-4 sm:px-6 py-2 rounded-lg hover:bg-blue-700 transition flex items-center justify-center"><i class="fa-solid fa-plus sm:mr-2"></i> <span class="hidden sm:inline">Add</span></button>
                                     </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Right: Summary -->
                    <div class="col-span-1 md:col-span-5 lg:col-span-4 h-full flex flex-col">
                        <div class="bg-white rounded-xl shadow-lg border border-gray-100 flex-1 flex flex-col overflow-hidden">
                            <div class="p-4 bg-gray-50 border-b border-gray-100 flex justify-between items-center">
                                <h3 class="font-bold text-gray-700">Order Summary</h3>
                                <span class="bg-blue-100 text-blue-700 text-xs px-2 py-1 rounded-full font-bold" id="invoice-preview-id">${isEditing ? 'EDITING' : 'NEW'}</span>
                            </div>
                            
                            <!-- Cart Items -->
                            <div class="flex-1 overflow-y-auto p-4 content-start" id="cart-container">
                                <p class="text-gray-400 text-center mt-10 text-sm">No items added yet</p>
                            </div>

                            <!-- Totals -->
                            <div class="p-6 bg-slate-50 border-t border-gray-200 space-y-3">
                                <div class="flex justify-between text-sm text-gray-600">
                                    <span>Subtotal</span>
                                    <span class="font-mono font-medium" id="val-subtotal">Rs. 0.00</span>
                                </div>
                                <div class="flex justify-between text-sm text-gray-600 items-center">
                                    <span>Discount (%)</span>
                                    <div class="relative">
                                        <input type="number" id="val-discount" oninput="app.handlers.calcTotal()" class="w-20 text-right pr-6 py-1 text-sm border border-gray-300 rounded focus:ring-blue-500" placeholder="0">
                                        <span class="absolute right-2 top-1.5 text-xs text-gray-400 font-bold">%</span>
                                    </div>
                                </div>
                                <div class="border-t border-gray-200 my-2 pt-2 flex justify-between text-lg font-bold text-gray-800">
                                    <span>Total</span>
                                    <span class="font-mono text-blue-700" id="val-total">Rs. 0.00</span>
                                </div>
                                
                                ${!isEditing ? `
                                <div class="pt-2">
                                     <label class="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1">Initial Payment / Advance</label>
                                     <input type="number" id="val-advance" class="w-full px-4 py-3 bg-white border border-blue-200 rounded-lg text-lg font-bold text-gray-800 focus:ring-2 focus:ring-blue-500 focus:outline-none" placeholder="0.00">
                                </div>` : '<div class="text-xs text-orange-500 font-bold text-center">Note: Initial payment cannot be changed here. Add extra payments in Order Detail view.</div>'}

                                <button onclick="${isEditing ? 'app.handlers.updateOrder()' : 'app.handlers.processOrder()'}" class="w-full bg-blue-600 text-white font-bold py-4 rounded-xl hover:bg-blue-700 transform hover:scale-[1.02] transition-all shadow-lg shadow-blue-200">
                                    <i class="fa-solid ${isEditing ? 'fa-save' : 'fa-check-circle'} mr-2"></i> ${isEditing ? 'Update Order' : 'Confirm Order'}
                                </button>
                                ${isEditing ? `<button onclick="app.handlers.cancelEdit()" class="w-full text-center text-sm text-red-500 mt-2 hover:underline">Cancel Edit</button>` : ''}
                            </div>
                        </div>
                    </div>
                </div>
            `;
            // Init cart state UI
            app.handlers.renderCart();
        },

        renderOrders: (container) => {
            container.innerHTML = `<div class="bg-white p-8 rounded-xl shadow text-center"><p class="text-gray-500">Orders Module Loading...</p></div>`;
            app.modules.loadOrdersList(container);
        },

        loadOrdersList: async (container) => {
            const orders = await db.orders.orderBy('createdDate').reverse().toArray();

            let html = `
                <div class="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                    <div class="p-6 border-b border-gray-200 flex flex-col md:flex-row justify-between items-center gap-4">
                         <h3 class="font-bold text-gray-700">All Invoices</h3>
                         <div class="flex flex-col md:flex-row items-center gap-3 w-full md:w-auto">
                            <button onclick="app.handlers.exportCustomers()" class="w-full md:w-auto px-4 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 flex items-center justify-center gap-2 transition-colors shadow-sm">
                                <i class="fa-solid fa-file-excel"></i>
                                <span>Download Customer List</span>
                            </button>
                            <div class="relative w-full md:w-64">
                                <input type="text" placeholder="Search Invoice / Name..." class="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" onkeyup="app.handlers.searchOrders(this.value)">
                                <i class="fa-solid fa-search absolute left-3 top-3 text-gray-400 text-sm"></i>
                            </div>
                         </div>
                    </div>
                    <div class="table-responsive">
                    <table class="w-full text-left border-collapse" id="orders-table">
                        <thead>
                            <tr class="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                <th class="p-4 border-b border-gray-100">Invoice</th>
                                <th class="p-4 border-b border-gray-100">Date</th>
                                <th class="p-4 border-b border-gray-100">Customer</th>
                                <th class="p-4 border-b border-gray-100">Balance</th>
                                <th class="p-4 border-b border-gray-100 text-center">Status</th>
                                <th class="p-4 border-b border-gray-100 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody class="text-sm divide-y divide-gray-100">
             `;

            // Helper to calculate balance
            const getBalance = async (order) => {
                const payments = await db.payments.where('invoiceNo').equals(order.invoiceNo).toArray();
                const paid = payments.reduce((sum, p) => sum + p.amount, 0);
                return order.totalAmount - paid;
            };

            for (const order of orders) {
                const balance = await getBalance(order);
                html += `
                    <tr class="hover:bg-blue-50 transition-colors group">
                        <td class="p-4 font-mono font-medium text-blue-600">${order.invoiceNo || 'N/A'}</td>
                        <td class="p-4 text-gray-600">${app.formatDate(order.createdDate)}</td>
                        <td class="p-4">
                            <div class="font-medium text-gray-800">${order.customerName}</div>
                            <div class="text-xs text-gray-500">${order.customerPhone}</div>
                        </td>
                        <td class="p-4 font-medium ${balance > 0 ? 'text-red-500' : 'text-green-600'}">Rs. ${balance.toFixed(2)}</td>
                        <td class="p-4 text-center">
                            <span class="px-2 py-1 rounded text-xs font-bold ${balance <= 0 ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}">
                                ${balance <= 0 ? 'Paid' : 'Due'}
                            </span>
                        </td>
                        <td class="p-4 text-right">
                           <button onclick="app.modules.renderOrderDetails(${order.id})" class="text-blue-500 hover:text-blue-700 p-2" title="View Details"><i class="fa-solid fa-eye"></i></button>
                           <button onclick="app.handlers.deleteOrder(${order.id}, '${order.invoiceNo}')" class="text-red-400 hover:text-red-600 p-2 ml-1" title="Delete Invoice"><i class="fa-solid fa-trash-can"></i></button>
                        </td>
                    </tr>
                 `;
            }

            html += `</tbody></table></div></div>`;

            if (orders.length === 0) {
                html = `<div class="bg-white p-12 rounded-xl shadow-sm text-center border-2 border-dashed border-gray-200">
                    <div class="mb-4 text-gray-300"><i class="fa-solid fa-folder-open text-4xl"></i></div>
                    <p class="text-gray-500 font-medium">No orders found.</p>
                    <p class="text-sm text-gray-400 mb-4">Create a new booking to get started.</p>
                    <button onclick="app.navigate('home')" class="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700">New Booking</button>
                 </div>`;
            }

            container.innerHTML = html;
        },

        renderOrderDetails: async (id) => {
            const order = await db.orders.get(id);
            const payments = await db.payments.where('invoiceNo').equals(order.invoiceNo).toArray();
            const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
            const balance = order.totalAmount - totalPaid;

            const container = document.getElementById('content-area');
            const title = document.getElementById('page-title');
            title.innerText = `Invoice #${order.invoiceNo}`;

            let html = `
                <div class="grid grid-cols-12 gap-6 pb-20">
                    <!-- Invoice Preview / Actions -->
                    <div class="col-span-12 lg:col-span-8 order-2 lg:order-1">
                        <div class="bg-white shadow-lg rounded-none print:shadow-none print:w-full" id="print-area">
                            <!-- Invoice Header -->
                            <div class="p-8 border-b border-gray-200 print:p-4 print:border-b">
                                <div class="flex justify-between items-start">
                                    <div class="mb-4 md:mb-0">
                                        <h1 class="text-2xl md:text-3xl font-bold text-gray-800 tracking-tight print:text-2xl">Tharaka Rupasinghe Studio</h1>
                                        <p class="text-xs md:text-sm text-gray-500 mt-1 print:text-xs">Kandy Road, Nittambuwa</p>
                                        <p class="text-xs md:text-sm text-gray-500 print:text-xs">0773775666 / 0768222228</p>
                                    </div>
                                    <div class="text-right">
                                        <div class="text-lg md:text-xl font-mono text-gray-600 font-bold print:text-lg">INVOICE</div>
                                        <div class="text-blue-600 font-mono font-bold mt-1 print:text-base">#${order.invoiceNo}</div>
                                        <div class="text-xs md:text-sm text-gray-400 mt-1 print:text-xs">${app.formatDate(order.createdDate)}</div>
                                    </div>
                                </div>
                            </div>

                            <!-- Customer & Event Info -->
                            <div class="p-8 border-b border-gray-200 bg-gray-50 print:p-4 print:bg-transparent print:border-b">
                                <div class="grid grid-cols-2 gap-8 print:gap-4">
                                    <div>
                                        <h4 class="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 print:mb-1 print:text-[10px]">Bill To</h4>
                                        <p class="font-bold text-gray-800 text-lg print:text-base">${order.customerName}</p>
                                        <p class="text-gray-600 print:text-sm">${order.customerPhone}</p>
                                    </div>
                                    <div class="text-right">
                                        <h4 class="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 print:mb-1 print:text-[10px]">Event Details</h4>
                                        <p class="font-bold text-gray-800 print:text-base">${app.formatDate(order.eventDate)}</p>
                                    </div>
                                </div>
                            </div>

                            <!-- Items -->
                             <div class="p-4 md:p-8 print:p-4 table-responsive">
                                <table class="w-full text-left min-w-[500px] md:min-w-0">
                                    <thead>
                                        <tr class="text-xs font-bold text-gray-400 uppercase print:text-[10px]">
                                            <th class="pb-4 print:pb-2">Description</th>
                                            <th class="pb-4 text-center print:pb-2">Qty</th>
                                            <th class="pb-4 text-right print:pb-2">Price</th>
                                            <th class="pb-4 text-right print:pb-2">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody class="text-sm text-gray-700 print:text-xs">
                                        ${order.items.map(item => `
                                            <tr class="border-b border-gray-100 last:border-0">
                                                <td class="py-3 print:py-1">${item.product}</td>
                                                <td class="py-3 text-center print:py-1">${item.qty}</td>
                                                <td class="py-3 text-right print:py-1">Rs. ${item.price.toFixed(2)}</td>
                                                <td class="py-3 text-right font-medium print:py-1">Rs. ${(item.price * item.qty).toFixed(2)}</td>
                                            </tr>
                                        `).join('')}
                                    </tbody>
                                </table>
                            </div>

                            <!-- Totals -->
                            <div class="p-8 bg-gray-50 border-t border-gray-200 print:p-4 print:bg-transparent print:border-t">
                                <div class="flex justify-end">
                                    <div class="w-64 space-y-2 print:w-48 print:space-y-1">
                                        <div class="flex justify-between text-sm text-gray-600 print:text-xs">
                                            <span>Subtotal:</span>
                                            <span>Rs. ${(order.totalAmount + order.discount).toFixed(2)}</span>
                                        </div>
                                        <div class="flex justify-between text-sm text-gray-600 print:text-xs">
                                            <span>Discount ${order.discountPercent ? `(${order.discountPercent}%)` : ''}:</span>
                                            <span>- Rs. ${order.discount.toFixed(2)}</span>
                                        </div>
                                        <div class="flex justify-between text-lg font-bold text-gray-800 border-t border-gray-200 pt-2 print:text-sm print:pt-1">
                                            <span>Total:</span>
                                            <span>Rs. ${order.totalAmount.toFixed(2)}</span>
                                        </div>
                                        <div class="flex justify-between text-sm font-medium text-green-600 pt-2 print:text-xs print:pt-1">
                                            <span>Paid:</span>
                                            <span>Rs. ${totalPaid.toFixed(2)}</span>
                                        </div>
                                        <div class="flex justify-between text-base font-bold text-red-500 border-t border-gray-200 pt-2 print:text-sm print:pt-1">
                                            <span>Balance Due:</span>
                                            <span>Rs. ${balance.toFixed(2)}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            
                            <!-- Payment History (Print Only) -->
                            <div class="p-8 border-t border-gray-200 hidden print:block print:p-4 print:border-t">
                                <h4 class="text-sm font-bold text-gray-800 mb-2 print:text-xs print:mb-1">Payment History</h4>
                                <ul class="text-sm text-gray-600 space-y-1 print:text-xs">
                                    ${payments.map(p => `
                                        <li class="flex justify-between">
                                            <span>${new Date(p.date).toLocaleDateString()} - ${p.stage}</span>
                                            <span>Rs. ${p.amount.toFixed(2)}</span>
                                        </li>
                                    `).join('')}
                                </ul>
                            </div>
                        </div>
                    </div>

                    <!-- Sidebar Actions -->
                    <div class="col-span-12 lg:col-span-4 space-y-6 print:hidden order-1 lg:order-2">
                        
                        <!-- Actions -->
                        <div class="bg-white rounded-xl shadow-sm border border-gray-100 p-4 grid grid-cols-2 gap-4">
                            <button onclick="window.print()" class="flex flex-col items-center justify-center p-4 bg-gray-50 rounded-lg hover:bg-gray-100 text-gray-700 transition">
                                <i class="fa-solid fa-print text-xl mb-2"></i>
                                <span class="text-sm font-medium">Print Invoice</span>
                            </button>
                            <button onclick="app.handlers.sendWhatsApp(${order.id})" class="flex flex-col items-center justify-center p-4 bg-green-50 rounded-lg hover:bg-green-100 text-green-700 transition">
                                <i class="fa-brands fa-whatsapp text-xl mb-2"></i>
                                <span class="text-sm font-medium">WhatsApp</span>
                            </button>
                             <button onclick="app.handlers.editOrder(${order.id})" class="col-span-2 flex flex-col items-center justify-center p-4 bg-blue-50 rounded-lg hover:bg-blue-100 text-blue-700 transition">
                                <i class="fa-solid fa-edit text-xl mb-2"></i>
                                <span class="text-sm font-medium">Edit Invoice / Order</span>
                            </button>
                            <button onclick="app.handlers.deleteOrder(${order.id}, '${order.invoiceNo}')" class="col-span-2 flex flex-col items-center justify-center p-4 bg-red-50 rounded-lg hover:bg-red-100 text-red-700 transition">
                                <i class="fa-solid fa-trash-can text-xl mb-2"></i>
                                <span class="text-sm font-medium">Delete This Invoice</span>
                            </button>
                        </div>

                        <!-- Add Payment -->
                        <div class="bg-white rounded-xl shadow-lg border border-gray-100 p-6">
                            <h3 class="font-bold text-gray-800 mb-4">Add Payment</h3>
                            
                            ${balance <= 0 ?
                    `<div class="bg-green-100 text-green-800 p-4 rounded-lg text-center font-bold">
                                    <i class="fa-solid fa-check-circle mr-2"></i> Fully Paid
                                </div>` :
                    `
                                <div class="space-y-4">
                                    <div>
                                        <label class="block text-sm font-medium text-gray-600 mb-1">Amount (Rs)</label>
                                        <input type="number" id="payAmount" value="${balance.toFixed(2)}" max="${balance}" class="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none">
                                    </div>
                                    <div>
                                        <label class="block text-sm font-medium text-gray-600 mb-1">Stage</label>
                                        <select id="payStage" class="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none">
                                            <option value="Stage 1">Stage 1</option>
                                            <option value="Stage 2">Stage 2</option>
                                            <option value="Final">Final/Balance</option>
                                        </select>
                                    </div>
                                    <button onclick="app.handlers.addPayment(${order.id})" class="w-full bg-blue-600 text-white font-bold py-3 rounded-lg hover:bg-blue-700 transition shadow-lg shadow-blue-200">
                                        Record Payment
                                    </button>
                                </div>
                                `
                }
                        </div>

                        <!-- Payment History List -->
                        <div class="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                            <h3 class="font-bold text-gray-700 mb-4 text-sm uppercase">History</h3>
                            <div class="space-y-3">
                                ${payments.map(p => `
                                    <div class="flex justify-between items-center text-sm border-b border-gray-50 pb-2 last:border-0 last:pb-0">
                                        <div class="flex items-center space-x-3">
                                            <div>
                                                <div class="font-medium text-gray-800">${p.stage}</div>
                                                <div class="text-xs text-gray-500">${new Date(p.date).toLocaleDateString()}</div>
                                            </div>
                                            <button onclick="app.handlers.deletePayment(${p.id}, ${order.id})" class="text-red-300 hover:text-red-500 transition-colors" title="Delete Payment">
                                                <i class="fa-solid fa-times-circle"></i>
                                            </button>
                                        </div>
                                        <div class="font-mono font-bold text-gray-600">Rs. ${p.amount.toFixed(2)}</div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                        
                        <button onclick="app.navigate('orders')" class="w-full text-gray-500 hover:text-gray-800 text-sm font-medium">
                            <i class="fa-solid fa-arrow-left mr-1"></i> Back to Orders
                        </button>
                    </div>
                </div>
            `;
            container.innerHTML = html;
        },

        renderExpenses: (container) => {
            container.innerHTML = `
                <div class="flex overflow-x-auto space-x-6 mb-6 px-4 md:px-6 pt-4 border-b border-gray-200 whitespace-nowrap scrollbar-hide">
                    <button onclick="app.modules.loadExpenseTab('expenses')" id="tab-exp" class="pb-3 border-b-2 border-blue-600 font-bold text-blue-600 transition-colors">Operational Expenses</button>
                    <button onclick="app.modules.loadExpenseTab('staff')" id="tab-staff" class="pb-3 border-b-2 border-transparent text-gray-500 hover:text-gray-700 transition-colors">Staff & Salaries</button>
                </div>
                <div id="expense-content" class="px-0 md:px-2"></div>
            `;
            app.modules.loadExpenseTab('expenses');
        },

        loadExpenseTab: async (tab) => {
            const container = document.getElementById('expense-content');
            const t1 = document.getElementById('tab-exp');
            const t2 = document.getElementById('tab-staff');

            if (tab === 'expenses') {
                if (t1) t1.className = 'pb-3 border-b-2 border-blue-600 font-bold text-blue-600 transition-colors';
                if (t2) t2.className = 'pb-3 border-b-2 border-transparent text-gray-500 hover:text-gray-700 transition-colors';

                const expenses = await db.expenses.orderBy('date').reverse().limit(50).toArray();
                container.innerHTML = `
                 <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 pb-20">
                    <div class="col-span-12 lg:col-span-4">
                        <div class="bg-white p-6 rounded-xl shadow-sm border border-gray-100 lg:sticky lg:top-24">
                            <h3 class="font-bold text-gray-800 mb-4">Add Expense</h3>
                            <div class="space-y-4">
                                <div>
                                    <label class="block text-sm font-medium text-gray-600 mb-1">Category</label>
                                    <select id="expCategory" class="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none">
                                        <option value="Electricity">Electricity</option>
                                        <option value="Water">Water</option>
                                        <option value="Internet">Internet</option>
                                        <option value="Rent">Studio Rent</option>
                                        <option value="Staff Not Salary">Staff (Other)</option>
                                        <option value="Transport">Transport</option>
                                        <option value="Maintenance">Maintenance</option>
                                        <option value="Other">Other</option>
                                    </select>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-600 mb-1">Amount</label>
                                    <input type="number" id="expAmount" class="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="0.00">
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-600 mb-1">Description</label>
                                    <input type="text" id="expDesc" class="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Details...">
                                </div>
                                <button onclick="app.handlers.addExpense()" class="w-full bg-red-500 text-white font-bold py-2 rounded-lg hover:bg-red-600 transition">Save Expense</button>
                            </div>
                        </div>
                    </div>
                    <div class="col-span-12 lg:col-span-8">
                        <div class="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden table-responsive">
                             <table class="w-full text-left text-sm">
                                <thead class="bg-gray-50 text-gray-500 font-bold">
                                    <tr>
                                        <th class="p-4">Date</th>
                                        <th class="p-4">Category</th>
                                        <th class="p-4">Description</th>
                                        <th class="p-4 text-right">Amount</th>
                                        <th class="p-4 text-center">Action</th>
                                    </tr>
                                </thead>
                                <tbody class="divide-y divide-gray-100">
                                    ${expenses.map(e => `
                                        <tr class="hover:bg-gray-50">
                                            <td class="p-4 text-gray-500">${new Date(e.date).toLocaleDateString()}</td>
                                            <td class="p-4 font-medium text-gray-700"><span class="bg-gray-100 px-2 py-0.5 rounded text-xs border border-gray-200">${e.category}</span></td>
                                            <td class="p-4 text-gray-600">${e.description || '-'}</td>
                                            <td class="p-4 text-right font-mono font-bold text-red-500">-Rs.${e.amount.toFixed(2)}</td>
                                            <td class="p-4 text-center">
                                                <button onclick="app.handlers.deleteExpense(${e.id}, '${e.category}')" class="text-red-300 hover:text-red-500 transition-colors" title="Delete Expense">
                                                    <i class="fa-solid fa-trash-can"></i>
                                                </button>
                                            </td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                             </table>
                        </div>
                    </div>
                 </div>`;
            } else {
                if (t2) t2.className = 'pb-3 border-b-2 border-blue-600 font-bold text-blue-600 transition-colors';
                if (t1) t1.className = 'pb-3 border-b-2 border-transparent text-gray-500 hover:text-gray-700 transition-colors';

                const staff = await db.staff.toArray();
                container.innerHTML = `
                 <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 pb-20">
                    <div class="col-span-12 lg:col-span-4">
                        <div class="bg-white p-6 rounded-xl shadow-sm border border-gray-100 lg:sticky lg:top-24">
                            <h3 class="font-bold text-gray-800 mb-4">Add Staff Member</h3>
                            <div class="space-y-4">
                                <div>
                                    <label class="block text-sm font-medium text-gray-600 mb-1">Name</label>
                                    <input type="text" id="staffName" class="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none">
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-600 mb-1">Monthly Salary (Rs)</label>
                                    <input type="number" id="staffSalary" class="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="0.00">
                                </div>
                                <button onclick="app.handlers.addStaff()" class="w-full bg-indigo-600 text-white font-bold py-2 rounded-lg hover:bg-indigo-700 transition">Add Staff</button>
                            </div>
                        </div>
                    </div>
                    <div class="col-span-12 lg:col-span-8">
                         <div class="grid grid-cols-1 gap-4">
                            ${staff.map(s => `
                                <div class="bg-white p-6 rounded-xl shadow-sm border border-gray-200 flex flex-col sm:flex-row justify-between items-start sm:items-center space-y-4 sm:space-y-0">
                                    <div class="flex items-center space-x-4">
                                        <div class="w-12 h-12 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold text-lg">
                                            <i class="fa-solid fa-user"></i>
                                        </div>
                                        <div>
                                            <h4 class="font-bold text-gray-800">${s.name}</h4>
                                            <p class="text-sm text-gray-500">Salary: Rs. ${s.salary.toLocaleString()}</p>
                                        </div>
                                    </div>
                                    <div class="flex items-center space-x-2 w-full sm:w-auto">
                                        <button onclick="app.handlers.paySalaryPrompt(${s.id}, '${s.name}', ${s.salary})" class="flex-1 sm:flex-none px-4 py-2 bg-green-50 text-green-600 font-bold text-sm rounded-lg hover:bg-green-100 transition border border-green-200 text-center">
                                            <i class="fa-solid fa-coins mr-1"></i> Pay
                                        </button>
                                        <button onclick="app.handlers.deleteStaff(${s.id}, '${s.name}')" class="p-2 text-red-300 hover:text-red-500 transition-colors" title="Delete Staff">
                                            <i class="fa-solid fa-trash-can"></i>
                                        </button>
                                    </div>
                                </div>
                            `).join('')}
                            ${staff.length === 0 ? '<p class="text-gray-400 text-center py-8">No staff added yet.</p>' : ''}
                        </div>

                        <!-- Salary History Deletion Section -->
                        <div class="mt-8 bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                             <h3 class="font-bold text-gray-800 mb-4">Salary Payment History</h3>
                             <div class="table-responsive">
                                <table class="w-full text-left text-xs">
                                    <thead class="bg-gray-50 text-gray-500 uppercase">
                                        <tr>
                                            <th class="p-3">Date</th>
                                            <th class="p-3">Staff Member</th>
                                            <th class="p-3">Amount</th>
                                            <th class="p-3 text-center">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody id="salary-history-body">
                                        <!-- Loaded dynamically -->
                                    </tbody>
                                </table>
                             </div>
                        </div>
                    </div>
                 </div>`;

                // Load Salary History
                const history = await db.salaryLog.orderBy('date').reverse().limit(20).toArray();
                const historyBody = document.getElementById('salary-history-body');
                if (historyBody) {
                    let hHtml = '';
                    for (const h of history) {
                        const sMember = staff.find(sm => sm.id === h.staffId);
                        hHtml += `
                            <tr class="border-b border-gray-50">
                                <td class="p-3">${new Date(h.date).toLocaleDateString()}</td>
                                <td class="p-3 font-medium">${sMember ? sMember.name : 'Unknown Staff'}</td>
                                <td class="p-3 text-red-500 font-bold">Rs. ${h.amount.toFixed(2)}</td>
                                <td class="p-3 text-center">
                                    <button onclick="app.handlers.deleteSalary(${h.id}, '${sMember ? sMember.name : ''}', ${h.amount})" class="text-red-300 hover:text-red-500">
                                        <i class="fa-solid fa-times-circle"></i>
                                    </button>
                                </td>
                            </tr>
                        `;
                    }
                    historyBody.innerHTML = hHtml || '<tr><td colspan="4" class="p-4 text-center text-gray-400">No salary history.</td></tr>';
                }
            }
        },

        renderVendors: async (container) => {
            const vendors = await db.vendors.toArray();

            container.innerHTML = `
                 <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <!-- Add Vendor Form -->
                    <div class="col-span-12 lg:col-span-4">
                        <div class="bg-white p-6 rounded-xl shadow-sm border border-gray-100 lg:sticky lg:top-24">
                            <h3 class="font-bold text-gray-800 mb-4">Add Vendor</h3>
                            <div class="space-y-4">
                                <div>
                                    <label class="block text-sm font-medium text-gray-600 mb-1">Company / Name</label>
                                    <input type="text" id="vendName" class="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none">
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-600 mb-1">Contact Info</label>
                                    <input type="text" id="vendContact" class="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Phone, Email...">
                                </div>
                                <button onclick="app.handlers.addVendor()" class="w-full bg-purple-600 text-white font-bold py-2 rounded-lg hover:bg-purple-700 transition">Save Vendor</button>
                            </div>
                        </div>
                    </div>

                    <!-- Vendor List -->
                    <div class="col-span-12 lg:col-span-8">
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            ${vendors.map(v => `
                                <div class="bg-white p-6 rounded-xl shadow-sm border border-gray-200 flex items-center space-x-4">
                                    <div class="w-12 h-12 rounded-full bg-purple-100 flex items-center justify-center text-purple-600 font-bold text-lg">
                                        ${v.name.charAt(0).toUpperCase()}
                                    </div>
                                    <div>
                                        <h4 class="font-bold text-gray-800">${v.name}</h4>
                                        <p class="text-sm text-gray-500">${v.contact}</p>
                                    </div>
                                </div>
                            `).join('')}
                            ${vendors.length === 0 ? '<p class="text-gray-400 col-span-2 text-center py-8">No vendors added yet.</p>' : ''}
                        </div>
                    </div>
                 </div>
             `;
        },

        renderInventory: async (container) => {
            const products = await db.products.toArray();

            container.innerHTML = `
                 <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <!-- Add Product Form -->
                    <div class="col-span-12 lg:col-span-4">
                        <div class="bg-white p-6 rounded-xl shadow-sm border border-gray-100 lg:sticky lg:top-24">
                            <h3 class="font-bold text-gray-800 mb-4">Add Item / Package</h3>
                            <div class="space-y-4">
                                <div>
                                    <label class="block text-sm font-medium text-gray-600 mb-1">Item Name</label>
                                    <input type="text" id="prodName" class="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="e.g. Wedding Package A">
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-600 mb-1">Type</label>
                                    <select id="prodType" class="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none">
                                        <option value="Item">Item (Physical/Single)</option>
                                        <option value="Package">Package (Service/Bundle)</option>
                                    </select>
                                </div>
                                <div class="grid grid-cols-2 gap-4">
                                    <div>
                                        <label class="block text-sm font-medium text-gray-600 mb-1">Cost (Opt)</label>
                                        <input type="number" id="prodBuy" class="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="0.00">
                                    </div>
                                    <div>
                                        <label class="block text-sm font-medium text-gray-600 mb-1">Price</label>
                                        <input type="number" id="prodSell" class="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="0.00">
                                    </div>
                                </div>
                                <button onclick="app.handlers.addProduct()" class="w-full bg-blue-600 text-white font-bold py-2 rounded-lg hover:bg-blue-700 transition">Save Item</button>
                            </div>
                        </div>
                    </div>

                    <!-- Product List -->
                    <div class="col-span-12 lg:col-span-8">
                        <div class="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden table-responsive">
                             <table class="w-full text-left text-sm">
                                <thead class="bg-gray-50 text-gray-500 font-bold">
                                    <tr>
                                        <th class="p-4">Name</th>
                                        <th class="p-4">Type</th>
                                        <th class="p-4 text-right">Price</th>
                                        <th class="p-4 text-center">Action</th>
                                    </tr>
                                </thead>
                                <tbody class="divide-y divide-gray-100">
                                    ${products.map(p => `
                                        <tr class="hover:bg-gray-50">
                                            <td class="p-4 font-medium text-gray-800">${p.name}</td>
                                            <td class="p-4">
                                                <span class="px-2 py-1 rounded text-xs font-bold ${p.type === 'Package' ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-600'}">
                                                    ${p.type}
                                                </span>
                                            </td>
                                            <td class="p-4 text-right font-mono font-medium">Rs. ${parseFloat(p.sellPrice).toFixed(2)}</td>
                                            <td class="p-4 text-center">
                                                <button onclick="app.handlers.deleteProduct(${p.id})" class="text-red-400 hover:text-red-600 transition"><i class="fa-solid fa-trash"></i></button>
                                            </td>
                                        </tr>
                                    `).join('')}
                                    ${products.length === 0 ? '<tr><td colspan="4" class="p-8 text-center text-gray-400">No items in inventory. Add one!</td></tr>' : ''}
                                </tbody>
                             </table>
                        </div>
                    </div>
                 </div>
             `;
        },

        renderDashboard: async (container) => {
            container.innerHTML = `
                <div class="flex justify-center items-center h-64">
                    <div class="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                </div>`;

            // 1. Fetch Data
            const orders = await db.orders.toArray();
            const expenses = await db.expenses.toArray();
            const payments = await db.payments.toArray();

            // 2. Process Data for KPI Cards
            const totalRevenue = payments.reduce((sum, p) => sum + p.amount, 0);
            const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
            const netProfit = totalRevenue - totalExpenses;
            const totalReceivables = orders.reduce((sum, o) => sum + o.totalAmount, 0);
            const outstanding = totalReceivables - totalRevenue;

            // 3. Process Data for Charts (Last 6 Months)
            const months = [];
            for (let i = 5; i >= 0; i--) {
                const d = new Date();
                d.setMonth(d.getMonth() - i);
                months.push({
                    key: `${d.getFullYear()}-${d.getMonth()}`, // Unique key for grouping
                    label: d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
                    revenue: 0,
                    expense: 0
                });
            }

            payments.forEach(p => {
                const d = new Date(p.date);
                const key = `${d.getFullYear()}-${d.getMonth()}`;
                const m = months.find(x => x.key === key);
                if (m) m.revenue += p.amount;
            });

            expenses.forEach(e => {
                const d = new Date(e.date);
                const key = `${d.getFullYear()}-${d.getMonth()}`;
                const m = months.find(x => x.key === key);
                if (m) m.expense += e.amount;
            });

            // 4. Top Selling Products
            const productCounts = {};
            orders.forEach(o => {
                if (o.items) {
                    o.items.forEach(i => {
                        productCounts[i.product] = (productCounts[i.product] || 0) + i.qty;
                    });
                }
            });

            const topProducts = Object.entries(productCounts)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 5);

            container.innerHTML = `
                <div class="space-y-6 pb-20">
                    <!-- KPI Cards -->
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
                        <div class="bg-white p-6 rounded-xl shadow-sm border border-gray-100 transform hover:scale-105 transition-transform">
                            <div class="flex items-center justify-between mb-4">
                                <div class="text-xs font-bold text-gray-400 uppercase tracking-wider">Total Revenue</div>
                                <div class="bg-green-100 text-green-600 p-2 rounded-lg"><i class="fa-solid fa-sack-dollar"></i></div>
                            </div>
                            <div class="text-2xl font-bold text-gray-800">Rs. ${totalRevenue.toLocaleString()}</div>
                            <div class="text-xs text-green-600 mt-1 font-medium"><i class="fa-solid fa-arrow-up"></i> Cash In</div>
                        </div>
                        <div class="bg-white p-6 rounded-xl shadow-sm border border-gray-100 transform hover:scale-105 transition-transform">
                            <div class="flex items-center justify-between mb-4">
                                <div class="text-xs font-bold text-gray-400 uppercase tracking-wider">Total Expenses</div>
                                <div class="bg-red-100 text-red-500 p-2 rounded-lg"><i class="fa-solid fa-file-invoice-dollar"></i></div>
                            </div>
                            <div class="text-2xl font-bold text-gray-800">Rs. ${totalExpenses.toLocaleString()}</div>
                            <div class="text-xs text-red-500 mt-1 font-medium"><i class="fa-solid fa-arrow-down"></i> Operational Costs</div>
                        </div>
                        <div class="bg-white p-6 rounded-xl shadow-sm border border-gray-100 transform hover:scale-105 transition-transform">
                            <div class="flex items-center justify-between mb-4">
                                <div class="text-xs font-bold text-gray-400 uppercase tracking-wider">Net Profit</div>
                                <div class="bg-blue-100 text-blue-600 p-2 rounded-lg"><i class="fa-solid fa-chart-line"></i></div>
                            </div>
                            <div class="text-2xl font-bold text-${netProfit >= 0 ? 'blue-600' : 'red-600'}">Rs. ${netProfit.toLocaleString()}</div>
                            <div class="text-xs text-gray-500 mt-1">Real-time Cash Flow</div>
                        </div>
                        <div class="bg-white p-6 rounded-xl shadow-sm border border-gray-100 transform hover:scale-105 transition-transform">
                            <div class="flex items-center justify-between mb-4">
                                <div class="text-xs font-bold text-gray-400 uppercase tracking-wider">Outstanding</div>
                                <div class="bg-orange-100 text-orange-500 p-2 rounded-lg"><i class="fa-solid fa-clock"></i></div>
                            </div>
                            <div class="text-2xl font-bold text-gray-800">Rs. ${outstanding.toLocaleString()}</div>
                            <div class="text-xs text-orange-500 mt-1 font-medium">To be collected</div>
                        </div>
                    </div>

                    <!-- Charts Section -->
                    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <!-- Revenue vs Expense Chart -->
                        <div class="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                            <h3 class="font-bold text-gray-700 mb-6">Financial Performance (6 Months)</h3>
                            <div class="relative h-64 w-full">
                                <canvas id="chart-finance"></canvas>
                            </div>
                        </div>

                        <!-- Top Products -->
                        <div class="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                            <h3 class="font-bold text-gray-700 mb-6">Top Selling Items</h3>
                            <div class="space-y-4">
                                ${topProducts.length > 0 ? topProducts.map(([name, count], index) => `
                                    <div class="flex items-center">
                                        <div class="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-sm mr-4">${index + 1}</div>
                                        <div class="flex-1">
                                            <div class="h-2 bg-gray-100 rounded-full overflow-hidden relative">
                                                <div class="absolute top-0 left-0 h-full bg-blue-500 rounded-full" style="width: ${(count / topProducts[0][1]) * 100}%"></div>
                                            </div>
                                            <div class="flex justify-between mt-1">
                                                <span class="text-sm font-medium text-gray-700">${name}</span>
                                                <span class="text-xs text-gray-500 font-bold">${count} sold</span>
                                            </div>
                                        </div>
                                    </div>
                                `).join('') : '<p class="text-gray-400 text-center py-10">No sales data available yet.</p>'}
                            </div>
                        </div>
                    </div>

                    <!-- Monthly Summary Table -->
                     <div class="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                        <div class="p-6 border-b border-gray-100">
                            <h3 class="font-bold text-gray-700">Monthly Breakdown</h3>
                        </div>
                        <div class="overflow-x-auto">
                            <table class="w-full text-left text-sm whitespace-nowrap">
                                <thead class="bg-gray-50 text-gray-500 font-bold uppercase text-xs">
                                    <tr>
                                        <th class="p-4">Month</th>
                                        <th class="p-4 text-right text-green-600">Revenue</th>
                                        <th class="p-4 text-right text-red-500">Expenses</th>
                                        <th class="p-4 text-right text-blue-600">Net Profit</th>
                                        <th class="p-4 text-right">Margin</th>
                                    </tr>
                                </thead>
                                <tbody class="divide-y divide-gray-100">
                                    ${months.slice().reverse().map(m => {
                const profit = m.revenue - m.expense;
                const margin = m.revenue > 0 ? ((profit / m.revenue) * 100).toFixed(1) : 0;
                return `
                                        <tr class="hover:bg-gray-50 transition-colors">
                                            <td class="p-4 font-bold text-gray-700">${m.label}</td>
                                            <td class="p-4 text-right font-mono font-medium">Rs. ${m.revenue.toLocaleString()}</td>
                                            <td class="p-4 text-right font-mono font-medium text-red-400">Rs. ${m.expense.toLocaleString()}</td>
                                            <td class="p-4 text-right font-mono font-bold text-${profit >= 0 ? 'blue-600' : 'red-500'}">Rs. ${profit.toLocaleString()}</td>
                                            <td class="p-4 text-right">
                                                <span class="px-2 py-1 rounded text-xs font-bold ${margin >= 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}">
                                                    ${margin}%
                                                </span>
                                            </td>
                                        </tr>
                                    `}).join('')}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            `;

            // 6. Initialize Chart.js
            setTimeout(() => {
                const ctx = document.getElementById('chart-finance');
                if (ctx) {
                    new Chart(ctx, {
                        type: 'bar',
                        data: {
                            labels: months.map(m => m.label),
                            datasets: [
                                {
                                    label: 'Revenue',
                                    data: months.map(m => m.revenue),
                                    backgroundColor: '#3b82f6',
                                    borderRadius: 4
                                },
                                {
                                    label: 'Expenses',
                                    data: months.map(m => m.expense),
                                    backgroundColor: '#ef4444',
                                    borderRadius: 4
                                }
                            ]
                        },
                        options: {
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: {
                                legend: { position: 'top' },
                            },
                            scales: {
                                y: { beginAtZero: true, grid: { borderDash: [2, 2] } },
                                x: { grid: { display: false } }
                            }
                        }
                    });
                }
            }, 100);
        },

        renderSettings: (container) => {
            container.innerHTML = `
                <div class="max-w-2xl mx-auto py-8">
                    <div class="bg-white p-8 rounded-xl shadow-sm border border-gray-100 mb-6 transition-all hover:shadow-md">
                        <div class="flex items-center space-x-4 mb-6">
                            <div class="w-12 h-12 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xl shadow-inner">
                                <i class="fa-solid fa-cloud-download"></i>
                            </div>
                            <div>
                                <h3 class="text-lg font-bold text-gray-800">Backup Data</h3>
                                <p class="text-sm text-gray-500">Export your entire database to a secure JSON file.</p>
                            </div>
                        </div>
                        <button onclick="app.data.backup()" class="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-lg transition-all shadow-lg shadow-blue-100 flex items-center justify-center space-x-2 active:scale-95">
                             <i class="fa-solid fa-download"></i>
                             <span>Download Backup File</span>
                        </button>
                    </div>

                    <div class="bg-white p-8 rounded-xl shadow-sm border border-gray-100 transition-all hover:shadow-md">
                        <div class="flex items-center space-x-4 mb-6">
                            <div class="w-12 h-12 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center text-xl shadow-inner">
                                <i class="fa-solid fa-cloud-upload"></i>
                            </div>
                            <div>
                                <h3 class="text-lg font-bold text-gray-800">Restore Data</h3>
                                <p class="text-sm text-gray-500">Import a previously saved backup file. <span class="text-red-500 font-bold italic">Warning: This will replace current data.</span></p>
                            </div>
                        </div>
                        
                        <div class="relative">
                            <input type="file" id="restoreInput" accept=".json" class="hidden" onchange="app.data.restore(this)">
                            <button onclick="document.getElementById('restoreInput').click()" class="w-full bg-slate-50 border-2 border-dashed border-slate-200 hover:border-orange-500 hover:bg-orange-50 text-slate-500 hover:text-orange-600 font-bold py-8 rounded-lg transition-all flex flex-col items-center justify-center group active:scale-95">
                                <i class="fa-solid fa-file-import text-3xl mb-3 group-hover:scale-110 transition-transform"></i>
                                <span>Click to Upload Backup File</span>
                            </button>
                        </div>
                    </div>

                    <div class="mt-8 pt-8 border-t border-gray-200 text-center">
                        <p class="text-slate-400 text-xs">Tharaka Studio POS v2.1.0 - Local Storage Mode</p>
                    </div>
                </div>
            `;
        }
    },

    handlers: {
        currentSaleType: 'booking',
        cart: [],

        addPayment: async (orderId) => {
            const amount = parseFloat(document.getElementById('payAmount').value);
            const stage = document.getElementById('payStage').value;

            if (isNaN(amount) || amount <= 0) {
                app.showToast('Invalid Amount', 'error');
                return;
            }

            try {
                const order = await db.orders.get(orderId);
                const payments = await db.payments.where('invoiceNo').equals(order.invoiceNo).toArray();
                const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
                const balance = order.totalAmount - totalPaid;

                if (amount > balance) {
                    app.showToast('Amount exceeds balance due!', 'error');
                    return;
                }

                await db.payments.add({
                    invoiceNo: order.invoiceNo,
                    amount: amount,
                    date: new Date().toISOString(),
                    stage: stage
                });

                // Check if fully paid
                if (amount >= balance) { // Using >= to be safe against float precision
                    await db.orders.update(orderId, { status: 'Paid' });
                }

                app.showToast('Payment Recorded!', 'success');
                app.modules.renderOrderDetails(orderId); // Refresh view

            } catch (e) {
                console.error(e);
                app.showToast('Error recording payment', 'error');
            }
        },

        deletePayment: async (paymentId, orderId) => {
            if (!confirm('Are you sure you want to delete this payment?')) return;

            try {
                await db.payments.delete(paymentId);

                // Recalculate Order Status
                const order = await db.orders.get(orderId);
                const payments = await db.payments.where('invoiceNo').equals(order.invoiceNo).toArray();
                const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);

                // Update status (if it was Paid, it might become Partial or Due now)
                // Also check if any payment exists.
                let status = 'Due';
                if (totalPaid >= order.totalAmount) status = 'Paid';
                else if (totalPaid > 0) status = 'Partial';

                await db.orders.update(orderId, { status });

                app.showToast('Payment Deleted');
                app.modules.renderOrderDetails(orderId);
            } catch (e) {
                console.error(e);
                app.showToast('Error deleting payment', 'error');
            }
        },

        addExpense: async () => {
            const cat = document.getElementById('expCategory').value;
            const amt = parseFloat(document.getElementById('expAmount').value);
            const desc = document.getElementById('expDesc').value;

            if (!cat || isNaN(amt) || amt <= 0) {
                app.showToast('Check amount and category', 'error');
                return;
            }

            await db.expenses.add({
                category: cat,
                amount: amt,
                description: desc,
                date: new Date().toISOString()
            });

            app.showToast('Expense Added');
            // Refresh list
            const content = document.getElementById('content-area');
            app.modules.renderExpenses(content);
        },

        searchOrders: (query) => {
            // Simple client-side search refilter if needed, 
            // but for now the loadOrdersList does just basic load.
            // We can re-call loadOrdersList with filter in future.
            // For prototype, let's just leave it or implement basic filtering.
            const rows = document.querySelectorAll('#orders-table tbody tr');
            rows.forEach(row => {
                const txt = row.innerText.toLowerCase();
                row.style.display = txt.includes(query.toLowerCase()) ? '' : 'none';
            });
        },

        sendWhatsApp: async (orderId) => {
            const order = await db.orders.get(orderId);
            if (!order) return;

            const payments = await db.payments.where('invoiceNo').equals(order.invoiceNo).toArray();
            const paid = payments.reduce((sum, p) => sum + p.amount, 0);
            const balance = order.totalAmount - paid;

            let msg = `*Tharaka Studio Invoice* %0A`;
            msg += `Invoice: ${order.invoiceNo} %0A`;
            msg += `Date: ${new Date(order.createdDate).toLocaleDateString()} %0A`;
            msg += `-------------------- %0A`;
            order.items.forEach(item => {
                msg += `${item.product} x ${item.qty} = ${item.price * item.qty} %0A`;
            });
            msg += `-------------------- %0A`;
            msg += `Total: Rs. ${order.totalAmount} %0A`;
            msg += `Paid: Rs. ${paid} %0A`;
            msg += `*Balance: Rs. ${balance}* %0A`;
            msg += `-------------------- %0A`;
            msg += `Thank you!`;

            window.open(`https://wa.me/?text=${msg}`, '_blank');
        },

        addVendor: async () => {
            const name = document.getElementById('vendName').value;
            const contact = document.getElementById('vendContact').value;

            if (!name) {
                app.showToast('Vendor Name is required', 'error');
                return;
            }

            await db.vendors.add({
                name,
                contact
            });

            app.showToast('Vendor Added');
            app.modules.renderVendors(document.getElementById('content-area'));
        },

        exportCustomers: async () => {
            try {
                const orders = await db.orders.toArray();

                // Get unique customers by Name + Phone
                const customerMap = new Map();
                orders.forEach(o => {
                    const key = `${o.customerName}|${o.customerPhone}`;
                    if (!customerMap.has(key)) {
                        customerMap.set(key, { name: o.customerName, phone: o.customerPhone });
                    }
                });

                const customers = Array.from(customerMap.values());

                if (customers.length === 0) {
                    app.showToast('No customers found to export', 'error');
                    return;
                }

                // CSV Construction
                let csv = 'Customer Name,Phone Number\n';
                customers.forEach(c => {
                    csv += `"${c.name}","${c.phone}"\n`;
                });

                // Trigger Download
                const blob = new Blob([csv], { type: 'text/csv' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `Tharaka_Studio_Customers_${new Date().toISOString().split('T')[0]}.csv`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);

                app.showToast('Customer list downloaded!', 'success');
            } catch (e) {
                console.error(e);
                app.showToast('Failed to export customers', 'error');
            }
        },

        deleteOrder: async (id, invoiceNo) => {
            const userInput = prompt(`CRITICAL ACTION: To delete Invoice #${invoiceNo} and ALL its payments, please type the invoice number "${invoiceNo}" to confirm:`);

            if (userInput === invoiceNo) {
                try {
                    // Delete associated payments
                    await db.payments.where('invoiceNo').equals(invoiceNo).delete();
                    // Delete the order
                    await db.orders.delete(id);

                    app.showToast('Invoice Deleted Successfully', 'success');
                    app.navigate('orders');
                } catch (e) {
                    console.error(e);
                    app.showToast('Error deleting invoice', 'error');
                }
            } else if (userInput !== null) {
                app.showToast('Incorrect confirmation. Invoice NOT deleted.', 'error');
            }
        },

        deleteExpense: async (id, category) => {
            const userInput = prompt(`To delete this ${category} expense, please type "DELETE" to confirm:`);

            if (userInput === 'DELETE') {
                try {
                    await db.expenses.delete(id);
                    app.showToast('Expense Deleted', 'success');
                    app.modules.loadExpenseTab('expenses'); // Refresh list
                } catch (e) {
                    console.error(e);
                    app.showToast('Error deleting expense', 'error');
                }
            } else if (userInput !== null) {
                app.showToast('Incorrect confirmation. Expense NOT deleted.', 'error');
            }
        },

        addProduct: async () => {
            const name = document.getElementById('prodName').value;
            const type = document.getElementById('prodType').value;
            const buyPrice = parseFloat(document.getElementById('prodBuy').value) || 0;
            const sellPrice = parseFloat(document.getElementById('prodSell').value);

            if (!name || isNaN(sellPrice)) {
                app.showToast('Name and Selling Price required', 'error');
                return;
            }

            await db.products.add({
                name,
                type,
                buyPrice,
                sellPrice
            });

            app.showToast('Item Added');
            app.modules.renderInventory(document.getElementById('content-area'));
        },

        deleteProduct: async (id) => {
            if (confirm('Delete this item?')) {
                await db.products.delete(id);
                app.showToast('Item Deleted');
                app.modules.renderInventory(document.getElementById('content-area'));
            }
        },

        addStaff: async () => {
            const name = document.getElementById('staffName').value;
            const salary = parseFloat(document.getElementById('staffSalary').value);

            if (!name || isNaN(salary)) {
                app.showToast('Name and Salary are required', 'error');
                return;
            }

            try {
                await db.staff.add({ name, salary });
                app.showToast('Staff Added Successfully');
                app.modules.loadExpenseTab('staff');
            } catch (e) {
                console.error(e);
                app.showToast('Error adding staff', 'error');
            }
        },

        deleteStaff: async (id, name) => {
            const userInput = prompt(`To delete staff member "${name}", please type "DELETE" to confirm:`);
            if (userInput === 'DELETE') {
                try {
                    await db.staff.delete(id);
                    // Also cleanup salary logs for this staff member (optional but cleaner)
                    await db.salaryLog.where('staffId').equals(id).delete();
                    app.showToast('Staff Member Deleted', 'success');
                    app.modules.loadExpenseTab('staff');
                } catch (e) {
                    console.error(e);
                    app.showToast('Error deleting staff', 'error');
                }
            } else if (userInput !== null) {
                app.showToast('Incorrect confirmation. Staff NOT deleted.', 'error');
            }
        },

        deleteSalary: async (logId, staffName, amount) => {
            if (confirm(`Are you sure you want to delete the Rs.${amount.toFixed(2)} salary payment for ${staffName}?`)) {
                try {
                    // 1. Remove from salaryLog
                    await db.salaryLog.delete(logId);

                    // 2. Remove from expenses (Salaries are usually recorded as expenses too)
                    // We look for an expense with the same description/date if we have it.
                    // For now, if we don't have a direct link, we might just warn.
                    // Optimization: We could search expenses by amount and category 'Staff Not Salary' or similar if they were linked.

                    app.showToast('Salary record deleted', 'success');
                    app.modules.loadExpenseTab('staff');
                } catch (e) {
                    console.error(e);
                    app.showToast('Error deleting salary record', 'error');
                }
            }
        },
        paySalaryPrompt: async (id, name, salary) => {
            const confirm = window.confirm(`Record salary payment of Rs. ${salary} for ${name}?`);
            if (confirm) {
                // Add to expenses
                await db.expenses.add({
                    category: 'Salary',
                    amount: salary,
                    description: `Salary for ${name}`,
                    date: new Date().toISOString()
                });
                // Add to log (optional, but good for history)
                await db.salaryLog.add({
                    staffId: id,
                    amount: salary,
                    date: new Date().toISOString()
                });

                app.showToast('Salary Recorded');
            }
        },


        setSaleType: (type) => {
            app.handlers.currentSaleType = type;
            const btnBooking = document.getElementById('btn-type-booking');
            const btnSales = document.getElementById('btn-type-sales');
            const bookingFields = document.getElementById('booking-fields');

            if (type === 'booking') {
                btnBooking.className = 'sale-type-btn active pb-2 border-b-2 border-blue-500 text-blue-600 font-medium';
                btnSales.className = 'sale-type-btn pb-2 border-b-2 border-transparent text-gray-500 hover:text-gray-700 font-medium transition-colors';
                bookingFields.classList.remove('hidden');
            } else {
                btnSales.className = 'sale-type-btn active pb-2 border-b-2 border-blue-500 text-blue-600 font-medium';
                btnBooking.className = 'sale-type-btn pb-2 border-b-2 border-transparent text-gray-500 hover:text-gray-700 font-medium transition-colors';
                bookingFields.classList.add('hidden');
            }
        },

        addToCart: () => {
            const desc = document.getElementById('itemDesc').value;
            const price = parseFloat(document.getElementById('itemPrice').value);

            if (!desc || isNaN(price) || price <= 0) {
                app.showToast('Please enter valid item details', 'error');
                return;
            }

            app.handlers.cart.push({
                product: desc,
                price: price,
                qty: 1
            });

            // Clear inputs
            document.getElementById('itemDesc').value = '';
            document.getElementById('itemPrice').value = '';
            document.getElementById('itemDesc').focus();

            app.handlers.renderCart();
        },

        renderCart: () => {
            const container = document.getElementById('cart-container');
            if (!container) return;

            if (app.handlers.cart.length === 0) {
                container.innerHTML = `<p class="text-gray-400 text-center mt-10 text-sm">No items added yet</p>`;
            } else {
                let html = '<ul class="space-y-3">';
                app.handlers.cart.forEach((item, index) => {
                    html += `
                        <li class="flex justify-between items-center group">
                            <div class="flex-1">
                                <div class="text-sm font-medium text-gray-800">${item.product}</div>
                            </div>
                            <div class="flex items-center space-x-3">
                                <span class="text-sm font-mono text-gray-600">Rs.${item.price.toFixed(2)}</span>
                                <button onclick="app.handlers.removeFromCart(${index})" class="text-red-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all">
                                    <i class="fa-solid fa-times-circle"></i>
                                </button>
                            </div>
                        </li>
                    `;
                });
                html += '</ul>';
                container.innerHTML = html;
            }
            app.handlers.calcTotal();
        },

        removeFromCart: (index) => {
            app.handlers.cart.splice(index, 1);
            app.handlers.renderCart();
        },

        calcTotal: () => {
            const subtotal = app.handlers.cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
            const discountInput = document.getElementById('val-discount');
            const discountPercent = discountInput ? (parseFloat(discountInput.value) || 0) : 0;
            const discountValue = (subtotal * discountPercent) / 100;
            const total = Math.max(0, subtotal - discountValue);

            const elSub = document.getElementById('val-subtotal');
            const elTot = document.getElementById('val-total');

            if (elSub) elSub.innerText = `Rs. ${subtotal.toFixed(2)}`;
            if (elTot) elTot.innerText = `Rs. ${total.toFixed(2)}`;
        },

        processOrder: async () => {
            const custName = document.getElementById('custName').value;
            const custPhone = document.getElementById('custPhone').value;

            if (!custName || !custPhone) {
                app.showToast('Customer Name and Phone are required', 'error');
                return;
            }

            if (app.handlers.cart.length === 0) {
                app.showToast('Cart is empty', 'error');
                return;
            }

            const eventDate = document.getElementById('eventDate')?.value || null;
            const location = document.getElementById('eventLocation')?.value || null;
            const advance = parseFloat(document.getElementById('val-advance').value) || 0;
            const discountPercent = parseFloat(document.getElementById('val-discount').value) || 0;

            const subtotal = app.handlers.cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
            const discountValue = (subtotal * discountPercent) / 100;
            const total = Math.max(0, subtotal - discountValue);

            // Generate Invoice ID (Simple logic for now)
            const invoiceNo = 'TRS-' + Math.floor(1000 + Math.random() * 9000);

            const order = {
                invoiceNo,
                customerName: custName,
                customerPhone: custPhone,
                eventDate: eventDate,
                location: location,
                items: app.handlers.cart,
                totalAmount: total,
                discount: discountValue,
                discountPercent: discountPercent,
                status: total <= advance ? 'Paid' : 'Partial',
                createdDate: new Date().toISOString()
            };

            try {
                const orderId = await db.orders.add(order);

                // Record Payment
                if (advance > 0) {
                    await db.payments.add({
                        invoiceNo,
                        amount: advance,
                        date: new Date().toISOString(),
                        stage: 'Advance'
                    });
                }

                app.showToast('Order saved successfully!', 'success');

                // Reset Form
                app.handlers.cart = [];
                app.navigate('orders');
            } catch (e) {
                console.error(e);
                app.showToast('Failed to save order', 'error');
            }
        },

        onProductSelect: (input) => {
            const val = input.value;
            const opts = document.getElementById('product-list').options;
            for (let i = 0; i < opts.length; i++) {
                if (opts[i].value === val) {
                    const price = opts[i].getAttribute('data-price');
                    if (price) document.getElementById('itemPrice').value = price;
                    break;
                }
            }
        },

        editOrder: async (id) => {
            const order = await db.orders.get(id);
            if (!order) return;

            app.state.editingOrderId = id;
            app.handlers.cart = order.items || [];
            app.navigate('home');

            // Wait a tick for render
            setTimeout(() => {
                document.getElementById('custName').value = order.customerName;
                document.getElementById('custPhone').value = order.customerPhone;
                if (order.eventDate) {
                    app.handlers.setSaleType('booking');
                    document.getElementById('eventDate').value = order.eventDate;
                    document.getElementById('eventLocation').value = order.location;
                } else {
                    app.handlers.setSaleType('sales');
                }

                document.getElementById('val-discount').value = order.discountPercent || 0;
                app.handlers.renderCart();
            }, 100);
        },

        cancelEdit: () => {
            app.state.editingOrderId = null;
            app.handlers.cart = [];
            app.navigate('home');
        },

        updateOrder: async () => {
            if (!app.state.editingOrderId) return;
            const id = app.state.editingOrderId;

            const custName = document.getElementById('custName').value;
            const custPhone = document.getElementById('custPhone').value;
            const eventDate = document.getElementById('eventDate')?.value || null;
            const location = document.getElementById('eventLocation')?.value || null;
            const discountPercent = parseFloat(document.getElementById('val-discount').value) || 0;

            if (!custName || !custPhone) {
                app.showToast('Customer Name/Phone required', 'error');
                return;
            }

            const subtotal = app.handlers.cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
            const discountValue = (subtotal * discountPercent) / 100;
            const total = Math.max(0, subtotal - discountValue);

            try {
                // Get existing payments to calc status
                const oldOrder = await db.orders.get(id);
                const payments = await db.payments.where('invoiceNo').equals(oldOrder.invoiceNo).toArray();
                const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);

                await db.orders.update(id, {
                    customerName: custName,
                    customerPhone: custPhone,
                    eventDate: eventDate,
                    location: location,
                    items: app.handlers.cart,
                    discount: discountValue,
                    discountPercent: discountPercent,
                    totalAmount: total,
                    status: total <= totalPaid ? 'Paid' : 'Partial'
                });

                app.showToast('Order Updated');
                app.state.editingOrderId = null;
                app.handlers.cart = [];
                app.navigate('orders');

            } catch (e) {
                console.error(e);
                app.showToast('Update Failed', 'error');
            }
        }
    }
};

// Initialize App
document.addEventListener('DOMContentLoaded', app.init);
