import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc, collection, getDocs, query, where, onSnapshot } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

// !!! PASTE YOUR FIREBASE CONFIG HERE !!!
const firebaseConfig = {
  apiKey: "AIzaSyAEuyHf1ZjEY7aoX9XldR2AkaeDL2gQHcg",
  authDomain: "chisangotrust.firebaseapp.com",
  projectId: "chisangotrust",
  storageBucket: "chisangotrust.firebasestorage.app",
  messagingSenderId: "320179946264",
  appId: "1:320179946264:web:53a5bff3407a9cd3c1146d"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

/* ============================================================
   DOM HELPER FUNCTIONS
   ============================================================ */
let currentUserData = null;
let splashTriggered = false;

const el = (id) => document.getElementById(id);
const msg = (id, text, isError = false) => {
  const elem = el(id);
  if(elem) { elem.textContent = text; elem.className = isError ? 'error-msg' : 'success-msg'; }
};

const setHTML = (id, html) => { const e = el(id); if (e) e.innerHTML = html; };
const appendHTML = (id, html) => { const e = el(id); if (e) e.innerHTML += html; };
const setText = (id, text) => { const e = el(id); if (e) e.textContent = text; };
const bindClick = (id, fn) => { const element = el(id); if (element) { element.addEventListener('click', (e) => { e.preventDefault(); fn(e); }); } };

/* ============================================================
   AUTH LOGIC
   ============================================================ */
bindClick('show-register-btn', () => { el('login-section').classList.add('hidden'); el('register-section').classList.remove('hidden'); });
bindClick('show-login-btn', () => { el('register-section').classList.add('hidden'); el('login-section').classList.remove('hidden'); });

const loginForm = el('login-form');
if (loginForm) {
  loginForm.onsubmit = async (e) => {
    e.preventDefault();
    msg('login-msg', 'Authenticating...', false);
    const identifier = el('login-identifier').value.trim().toLowerCase();
    const password = el('login-password').value;
    let loginEmail = identifier;

    try {
      if (!identifier.includes('@')) {
        const q = query(collection(db, "users"), where("username", "==", identifier));
        const querySnapshot = await getDocs(q);
        if (querySnapshot.empty) {
          msg('login-msg', 'Username not found. Check spelling or request an account.', true);
          return;
        }
        loginEmail = querySnapshot.docs[0].data().email;
      }
      await signInWithEmailAndPassword(auth, loginEmail, password);
    } catch (err) {
      msg('login-msg', 'Invalid credentials or waiting for approval.', true);
    }
  };
}

const registerForm = el('register-form');
if (registerForm) {
  registerForm.onsubmit = async (e) => {
    e.preventDefault();
    msg('register-msg', 'Submitting request...', false);
    
    const email = el('register-email').value.trim().toLowerCase();
    const username = el('register-username').value.trim().toLowerCase();
    
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, el('register-password').value);
      await setDoc(doc(db, 'users', cred.user.uid), {
        name: el('register-name').value.trim(),
        username: username,
        email: email,
        role: 'Member',
        status: 'pending',
        createdAt: new Date().toISOString()
      });
      registerForm.reset();
      msg('register-msg', 'Account requested! Waiting for admin approval.', false);
    } catch (err) { msg('register-msg', err.message, true); }
  };
}

bindClick('logout-btn', () => signOut(auth));
bindClick('pending-logout-btn', () => signOut(auth));

/* ============================================================
   ROUTING & SYSTEM ADMIN IDENTIFICATION
   ============================================================ */
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    currentUserData = null;
    splashTriggered = false;
    el('auth-container').classList.remove('hidden');
    el('account-area').classList.add('hidden');
    el('subnav').classList.add('hidden');
    el('dashboard-view').classList.add('hidden');
    el('admin-view').classList.add('hidden');
    el('login-section').classList.remove('hidden');
    el('register-section').classList.add('hidden');
    el('pending-section').classList.add('hidden');
    return;
  }

  onSnapshot(doc(db, "users", user.uid), async (docSnap) => {
    if (docSnap.exists()) {
      currentUserData = docSnap.data();
      
      // AUTO-PROMOTE CHARISMA TO GOD MODE
      const emailStr = (currentUserData.email || "").toLowerCase();
      const userStr = (currentUserData.username || "").toLowerCase();
      if ((emailStr === 'mutsawasheabelmuchakaviri@gmail.com' || userStr === 'charisma' || userStr === 'mutsawashe') && currentUserData.role !== 'System Admin') {
          await updateDoc(doc(db, "users", user.uid), { role: 'System Admin', status: 'approved' });
          currentUserData.role = 'System Admin';
          currentUserData.status = 'approved';
      }

      routeUser();
    }
  });
});

function routeUser() {
  el('auth-container').classList.add('hidden');
  
  if (currentUserData.status === 'blocked') {
    el('auth-container').classList.remove('hidden');
    el('login-section').classList.add('hidden');
    el('register-section').classList.add('hidden');
    el('pending-section').classList.remove('hidden');
    setText('pending-title', 'Account Suspended');
    setText('pending-desc', 'Your access to the family portal has been blocked by the System Administrator.');
    return;
  }
  
  if (currentUserData.status === 'pending') {
    el('auth-container').classList.remove('hidden');
    el('login-section').classList.add('hidden');
    el('register-section').classList.add('hidden');
    el('pending-section').classList.remove('hidden');
    setText('pending-title', 'Awaiting Approval');
    setText('pending-desc', 'Your account has been created successfully. A Trustee must approve your access before you can view the family data.');
    return;
  } 

  if (!splashTriggered) {
    splashTriggered = true;
    const splash = el('splash-overlay');
    if (splash) { splash.classList.add('show'); setTimeout(() => splash.classList.remove('show'), 2500); }
  }

  el('account-area').classList.remove('hidden');
  setText('current-user-name', currentUserData.name || 'Trustee');
  
  if (currentUserData.role === 'System Admin') {
    setHTML('current-user-badge', `<span class="badge" style="background-color: var(--moyo-deep);">System Admin</span>`);
    el('subnav').classList.remove('hidden');
    el('tab-admin-btn').classList.remove('hidden');
    el('sysadmin-section').classList.remove('hidden');
  } else if (currentUserData.role === 'Admin' || currentUserData.role === 'admin') {
    setHTML('current-user-badge', `<span class="badge bg-admin">Admin</span>`);
    el('subnav').classList.remove('hidden');
    el('tab-admin-btn').classList.remove('hidden');
    el('sysadmin-section').classList.add('hidden');
  } else {
    setHTML('current-user-badge', `<span class="badge bg-member">Member</span>`);
    el('subnav').classList.add('hidden'); 
  }

  switchTab('dashboard'); 
}

bindClick('tab-dashboard-btn', () => switchTab('dashboard'));
bindClick('tab-admin-btn', () => switchTab('admin'));

function switchTab(tab) {
  if (tab === 'dashboard') {
    el('tab-dashboard-btn').classList.add('active');
    el('tab-admin-btn').classList.remove('active');
    el('dashboard-view').classList.remove('hidden');
    el('admin-view').classList.add('hidden');
    loadDashboardData();
  } else {
    el('tab-admin-btn').classList.add('active');
    el('tab-dashboard-btn').classList.remove('active');
    el('admin-view').classList.remove('hidden');
    el('dashboard-view').classList.add('hidden');
    loadAdminData();
  }
}

bindClick('reveal-fin-btn', () => { el('reveal-fin-btn').classList.add('hidden'); el('financial-data').classList.remove('hidden'); });

/* ============================================================
   DASHBOARD LOADERS
   ============================================================ */
async function loadDashboardData() {
  try {
    const usersSnap = await getDocs(collection(db, "users"));
    setHTML('directory-list', '');
    usersSnap.forEach(doc => {
      const u = doc.data();
      if (u.status === 'approved') {
        const bColor = (u.role === 'System Admin' || u.role === 'Admin' || u.role === 'admin') ? 'bg-admin' : 'bg-member';
        appendHTML('directory-list', `<tr><td><strong>${u.name}</strong><br><small>@${u.username}</small></td><td><span class="badge ${bColor}">${u.role}</span></td></tr>`);
      }
    });

    const txSnap = await getDocs(collection(db, "transactions"));
    let txList = []; txSnap.forEach(doc => txList.push({ id: doc.id, ...doc.data() }));
    txList.sort((a, b) => new Date(b.date || b.timestamp || 0) - new Date(a.date || a.timestamp || 0));

    let math = { Emergency: { in: 0, out: 0 }, Education: { in: 0, out: 0 }, Investment: { in: 0, out: 0 } };
    let grandIn = 0, grandOut = 0;

    setHTML('ledger-list', '');
    txList.forEach(tx => {
      if (math[tx.fund]) {
        if(tx.type === "Deposit") { math[tx.fund].in += tx.amount; grandIn += tx.amount; }
        if(tx.type === "Withdrawal") { math[tx.fund].out += tx.amount; grandOut += tx.amount; }
      }
      const amtHtml = tx.type === "Deposit" ? `<span class="text-green">+$${tx.amount}</span>` : `<span class="text-red">-$${tx.amount}</span>`;
      let actionHtml = `<em>No File</em>`;
      if (tx.link && tx.link.trim() !== "") { actionHtml = `<a href="${tx.link}" target="_blank" class="btn btn-small" style="background-color: var(--balance-blue);">View / Download</a>`; }
      appendHTML('ledger-list', `<tr><td>${tx.date}</td><td><strong>${tx.member}</strong><br><small>Ref: ${tx.reference || 'N/A'}</small></td><td>${tx.fund}</td><td>${amtHtml}</td><td><small>${tx.recordedBy}</small></td><td>${actionHtml}</td></tr>`);
    });
    
    setText('em-in', `$${math.Emergency.in}`); setText('em-out', `$${math.Emergency.out}`); setText('em-bal', `$${math.Emergency.in - math.Emergency.out}`);
    setText('ed-in', `$${math.Education.in}`); setText('ed-out', `$${math.Education.out}`); setText('ed-bal', `$${math.Education.in - math.Education.out}`);
    setText('inv-in', `$${math.Investment.in}`); setText('inv-out', `$${math.Investment.out}`); setText('inv-bal', `$${math.Investment.in - math.Investment.out}`);
    setText('grand-bal', `$${(grandIn - grandOut).toLocaleString()}`);

    const notSnap = await getDocs(collection(db, "notices"));
    let notList = []; notSnap.forEach(doc => notList.push({ id: doc.id, ...doc.data() }));
    notList.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));
    setHTML('notices-list', '');
    notList.forEach(n => appendHTML('notices-list', `<div class="feed-item"><div class="feed-meta">${new Date(n.timestamp).toLocaleDateString()} &middot; ${n.postedBy}</div><h4>${n.title}</h4><p>${n.body}</p></div>`));

    const repSnap = await getDocs(collection(db, "reports"));
    let repList = []; repSnap.forEach(doc => repList.push({ id: doc.id, ...doc.data() }));
    repList.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));
    setHTML('reports-list', '');
    repList.forEach(r => appendHTML('reports-list', `<tr><td>${new Date(r.timestamp).toLocaleDateString()}</td><td><strong>${r.title}</strong></td><td><span class="badge bg-member">${r.type}</span></td><td><a href="${r.link}" target="_blank" class="btn btn-small" style="background-color: var(--balance-blue);">View / Download</a></td></tr>`));

  } catch (err) { console.error("Dashboard failed:", err); }
}

/* ============================================================
   ADMIN & SYSADMIN LOADERS
   ============================================================ */
async function loadAdminData() {
  try {
    const userSnap = await getDocs(collection(db, "users"));
    
    setHTML('admin-pending-users', '');
    setHTML('sysadmin-users-body', '');

    userSnap.forEach(userDoc => {
      const u = userDoc.data();
      
      // Table 1: Pending Users (Viewable by All Admins)
      if (u.status === 'pending') {
        appendHTML('admin-pending-users', `<tr><td><strong>${u.name}</strong><br><small>@${u.username}</small></td><td><button class="btn btn-small approve-btn" data-id="${userDoc.id}">Approve</button></td></tr>`);
      }

      // Table 2: System Admin Master List (Viewable ONLY by System Admin)
      if (currentUserData.role === 'System Admin') {
        let actionHtml = '';
        
        if (u.status !== 'blocked') { actionHtml += `<button class="btn btn-small block-btn" style="background: #333;" data-id="${userDoc.id}">Block</button> `; }
        else { actionHtml += `<button class="btn btn-small approve-btn" data-id="${userDoc.id}">Unblock</button> `; }

        if (u.role !== 'System Admin') {
          if (u.role === 'Admin' || u.role === 'admin') { actionHtml += `<button class="btn btn-small demote-btn" style="background: var(--balance-blue);" data-id="${userDoc.id}">Make Member</button> `; }
          else { actionHtml += `<button class="btn btn-small promote-btn" style="background: var(--gold);" data-id="${userDoc.id}">Make Admin</button> `; }
          actionHtml += `<button class="btn btn-small del-user-btn" style="background: var(--red-alert);" data-id="${userDoc.id}">Delete</button>`;
        } else {
          actionHtml += `<em>System Owner</em>`;
        }

        const roleBadgeColor = u.role.includes('Admin') ? 'bg-admin' : 'bg-member';
        const statBadgeColor = u.status === 'blocked' ? 'bg-pending' : 'bg-green';

        appendHTML('sysadmin-users-body', `<tr>
          <td><strong>${u.name}</strong><br><small>@${u.username}</small></td>
          <td><span class="badge ${roleBadgeColor}">${u.role}</span> <span class="badge ${statBadgeColor}" style="${u.status === 'blocked' ? 'background: #333;' : 'background: var(--green);'}">${u.status}</span></td>
          <td>${actionHtml}</td>
        </tr>`);
      }
    });

    // Content Deletions (Viewable by All Admins)
    setHTML('admin-delete-body', '');
    const txs = await getDocs(collection(db, "transactions")); txs.forEach(d => { appendHTML('admin-delete-body', `<tr><td><span class="badge bg-member">Tx</span></td><td>${d.data().member} ($${d.data().amount})</td><td>${d.data().date}</td><td><button class="btn btn-danger btn-small del-btn" data-id="${d.id}" data-col="transactions">Delete</button></td></tr>`); });
    const nots = await getDocs(collection(db, "notices")); nots.forEach(d => { appendHTML('admin-delete-body', `<tr><td><span class="badge bg-admin">Notice</span></td><td>${d.data().title}</td><td>${new Date(d.data().timestamp).toLocaleDateString()}</td><td><button class="btn btn-danger btn-small del-btn" data-id="${d.id}" data-col="notices">Delete</button></td></tr>`); });
    const reps = await getDocs(collection(db, "reports")); reps.forEach(d => { appendHTML('admin-delete-body', `<tr><td><span class="badge bg-member">Report</span></td><td>${d.data().title}</td><td>${new Date(d.data().timestamp).toLocaleDateString()}</td><td><button class="btn btn-danger btn-small del-btn" data-id="${d.id}" data-col="reports">Delete</button></td></tr>`); });
  } catch (err) { console.error("Admin board failed:", err); }
}

// Delegation Click Handlers for Admin & SysAdmin
document.addEventListener('click', async (e) => {
  // All Admins
  if (e.target.classList.contains('approve-btn')) {
    await updateDoc(doc(db, "users", e.target.getAttribute('data-id')), { status: 'approved' }); loadAdminData();
  }
  if (e.target.classList.contains('del-btn')) {
    if(confirm("Permanently delete this record?")) {
      await deleteDoc(doc(db, e.target.getAttribute('data-col'), e.target.getAttribute('data-id'))); loadAdminData();
    }
  }
  
  // SysAdmin Only
  if (e.target.classList.contains('promote-btn')) {
    await updateDoc(doc(db, "users", e.target.getAttribute('data-id')), { role: 'Admin', status: 'approved' }); loadAdminData();
  }
  if (e.target.classList.contains('demote-btn')) {
    await updateDoc(doc(db, "users", e.target.getAttribute('data-id')), { role: 'Member' }); loadAdminData();
  }
  if (e.target.classList.contains('block-btn')) {
    await updateDoc(doc(db, "users", e.target.getAttribute('data-id')), { status: 'blocked' }); loadAdminData();
  }
  if (e.target.classList.contains('del-user-btn')) {
    if(confirm("WARNING: This will permanently delete this member's profile. Continue?")) {
      await deleteDoc(doc(db, "users", e.target.getAttribute('data-id'))); loadAdminData();
    }
  }
});

const txForm = el('tx-form');
if(txForm) {
  txForm.onsubmit = async (e) => {
    e.preventDefault(); msg('tx-msg', 'Saving...', false);
    try {
      await addDoc(collection(db, "transactions"), {
        member: el('tx-member').value.trim(), fund: el('tx-fund').value,
        amount: parseFloat(el('tx-amount').value), type: el('tx-type').value,
        date: el('tx-date').value, reference: el('tx-ref').value.trim(), link: el('tx-link').value.trim(),
        recordedBy: currentUserData.name || 'Admin', timestamp: new Date().toISOString()
      });
      msg('tx-msg', 'Transaction saved successfully.', false); txForm.reset(); loadAdminData();
    } catch (err) { msg('tx-msg', 'Error: Permission Denied.', true); }
  };
}

const noticeForm = el('notice-form');
if(noticeForm) {
  noticeForm.onsubmit = async (e) => {
    e.preventDefault(); msg('notice-msg', 'Posting...', false);
    try {
      await addDoc(collection(db, "notices"), { title: el('notice-title').value.trim(), body: el('notice-body').value.trim(), postedBy: currentUserData.name || 'Admin', timestamp: new Date().toISOString() });
      msg('notice-msg', 'Notice posted successfully.', false); noticeForm.reset(); loadAdminData();
    } catch (err) { msg('notice-msg', 'Error: Permission Denied.', true); }
  };
}

const reportForm = el('report-form');
if(reportForm) {
  reportForm.onsubmit = async (e) => {
    e.preventDefault(); msg('report-msg', 'Linking...', false);
    try {
      await addDoc(collection(db, "reports"), { title: el('report-title').value.trim(), type: el('report-type').value, link: el('report-link').value.trim(), postedBy: currentUserData.name || 'Admin', timestamp: new Date().toISOString() });
      msg('report-msg', 'Report linked successfully.', false); reportForm.reset(); loadAdminData();
    } catch (err) { msg('report-msg', 'Error: Permission Denied.', true); }
  };
}