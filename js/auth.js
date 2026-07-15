/* ==========================================================================
   AUTHENTICATION & ACCOUNT REGISTRATION MODULE
   Fly High Institute Management System
   ========================================================================== */

const AUTH_KEY = 'FHI_AUTH_SESSION';
const REMEMBER_KEY = 'FHI_REMEMBERED_CREDS';
const REGISTERED_USERS_KEY = 'FHI_REGISTERED_USERS';

const auth = {
  currentUser: null,
  pendingRegistration: null,

  init() {
    // Check if user session exists in localStorage or sessionStorage
    const session = localStorage.getItem(AUTH_KEY) || sessionStorage.getItem(AUTH_KEY);
    if (session) {
      try {
        this.currentUser = JSON.parse(session);
      } catch (e) {
        this.currentUser = null;
      }
    }

    // Auto-populate remembered credentials if available
    const remembered = localStorage.getItem(REMEMBER_KEY);
    if (remembered) {
      try {
        const creds = JSON.parse(remembered);
        const usernameInput = document.getElementById('login-username');
        const passwordInput = document.getElementById('login-password');
        const rememberCheckbox = document.getElementById('login-remember');
        if (usernameInput && passwordInput) {
          usernameInput.value = creds.username || '';
          passwordInput.value = creds.password || '';
          if (rememberCheckbox) rememberCheckbox.checked = true;
        }
      } catch (e) { /* ignore */ }
    }
  },

  getRegisteredUsers() {
    try {
      const data = localStorage.getItem(REGISTERED_USERS_KEY);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      return [];
    }
  },

  saveRegisteredUser(userObj) {
    const users = this.getRegisteredUsers();
    users.push(userObj);
    localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(users));
  },

  isLoggedIn() {
    return this.currentUser !== null && this.currentUser.role === 'Admin';
  },

  login(usernameOrEmail, password, rememberMe = false) {
    const cleanInput = String(usernameOrEmail).trim().toLowerCase();
    const cleanPass = String(password).trim();

    if (!cleanInput || !cleanPass) {
      utils.showToast('Please enter both email/username and password.', 'error');
      return false;
    }

    const users = this.getRegisteredUsers();
    const foundUser = users.find(u => 
      (u.username.toLowerCase() === cleanInput || u.email.toLowerCase() === cleanInput) && 
      u.password === cleanPass
    );

    if (foundUser) {
      this.currentUser = foundUser;

      if (rememberMe) {
        localStorage.setItem(AUTH_KEY, JSON.stringify(foundUser));
        localStorage.setItem(REMEMBER_KEY, JSON.stringify({ username: cleanInput, password: cleanPass }));
      } else {
        sessionStorage.setItem(AUTH_KEY, JSON.stringify(foundUser));
        localStorage.removeItem(REMEMBER_KEY);
      }

      utils.showToast(`Welcome back, ${foundUser.fullName || foundUser.username}!`, 'success');
      this.closeLoginModal();
      if (typeof app !== 'undefined' && app.refreshCurrentView) {
        app.refreshCurrentView();
      }
      return true;
    } else {
      if (users.length === 0) {
        utils.showToast('No account registered yet. Please click "Create Account" above.', 'error');
      } else {
        utils.showToast('Invalid email/username or password.', 'error');
      }
      return false;
    }
  },

  showLoginForm() {
    const loginBox = document.getElementById('login-form-container');
    const regBox = document.getElementById('register-form-container');
    const tabLogin = document.getElementById('auth-tab-login');
    const tabReg = document.getElementById('auth-tab-register');

    if (loginBox && regBox) {
      loginBox.style.display = 'block';
      regBox.style.display = 'none';
    }
    if (tabLogin && tabReg) {
      tabLogin.classList.add('btn-primary');
      tabLogin.classList.remove('btn-outline');
      tabReg.classList.add('btn-outline');
      tabReg.classList.remove('btn-primary');
    }
  },

  showRegisterForm() {
    const loginBox = document.getElementById('login-form-container');
    const regBox = document.getElementById('register-form-container');
    const tabLogin = document.getElementById('auth-tab-login');
    const tabReg = document.getElementById('auth-tab-register');

    if (loginBox && regBox) {
      loginBox.style.display = 'none';
      regBox.style.display = 'block';
    }
    if (tabLogin && tabReg) {
      tabLogin.classList.remove('btn-primary');
      tabLogin.classList.add('btn-outline');
      tabReg.classList.remove('btn-outline');
      tabReg.classList.add('btn-primary');
    }
  },

  createAccount(event) {
    if (event) event.preventDefault();

    const fullName = document.getElementById('reg-fullname').value.trim();
    const email = document.getElementById('reg-email').value.trim().toLowerCase();
    const username = document.getElementById('reg-username').value.trim().toLowerCase();
    const pass = document.getElementById('reg-pass').value;
    const passConfirm = document.getElementById('reg-pass-confirm').value;

    if (!fullName || !email || !username || !pass || !passConfirm) {
      return utils.showToast('Please fill in all account details.', 'error');
    }

    if (pass.length < 6) {
      return utils.showToast('Password must be at least 6 characters long.', 'error');
    }
    if (pass !== passConfirm) {
      return utils.showToast('Passwords do not match.', 'error');
    }

    // Check if user already exists
    const users = this.getRegisteredUsers();
    if (users.some(u => u.email.toLowerCase() === email)) {
      return utils.showToast('An account with this email address already exists.', 'error');
    }
    if (users.some(u => u.username.toLowerCase() === username)) {
      return utils.showToast('Username is already taken. Choose another.', 'error');
    }

    // Create and save new account
    const newUser = {
      id: `usr_${Date.now()}`,
      fullName,
      email,
      username,
      password: pass,
      role: 'Admin',
      createdAt: new Date().toISOString()
    };

    this.saveRegisteredUser(newUser);

    // Auto-login new user
    this.currentUser = newUser;
    sessionStorage.setItem(AUTH_KEY, JSON.stringify(newUser));

    utils.showToast(`🎉 Account created successfully! Welcome, ${newUser.fullName}!`, 'success');
    this.closeLoginModal();

    if (typeof app !== 'undefined' && app.refreshCurrentView) {
      app.refreshCurrentView();
    }
  },

  logout() {
    utils.confirmDialog(
      'Log Out of System',
      'Are you sure you want to log out of your session?',
      () => {
        this.currentUser = null;
        localStorage.removeItem(AUTH_KEY);
        sessionStorage.removeItem(AUTH_KEY);
        utils.showToast('You have been logged out securely.', 'info');
        this.requireLogin();
      }
    );
  },

  requireLogin() {
    if (!this.isLoggedIn()) {
      const modal = document.getElementById('login-modal');
      if (modal) {
        modal.classList.add('active');
        this.showLoginForm();
      }
    }
  },

  closeLoginModal() {
    const modal = document.getElementById('login-modal');
    if (modal && this.isLoggedIn()) {
      modal.classList.remove('active');
    }
  },

  showForgotPassword() {
    utils.confirmDialog(
      'Password Recovery Simulation',
      'To reset your password, an OTP verification link will be sent to your registered email address.\n\nSimulated Email Delivery! You can also click "Create Account" above to register a new account if needed.',
      () => {},
      'Got It'
    );
  }
};
