document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.getElementById('loginForm');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');
  const togglePasswordBtn = document.getElementById('togglePassword');
  const submitBtn = document.getElementById('submitBtn');
  const formBanner = document.getElementById('formBanner');
  const emailError = document.getElementById('emailError');
  const passwordError = document.getElementById('passwordError');
  const offlineBanner = document.getElementById('offlineBanner');
  const offlineHint = document.getElementById('offlineHint');
  const forgotLink = document.getElementById('forgotLink');

  const MAX_ATTEMPTS = 5;
  const LOCK_DURATION_MS = 5 * 60 * 1000;
  let lockInterval = null;

  // Mostrar aviso si viene redirigido por sesión expirada (ERR-03-001)
  const params = new URLSearchParams(window.location.search);
  if (params.get('expired') === '1') {
    showBanner('Tu sesión expiró. Inicia sesión para continuar.', 'notice');
  }

  // Mostrar / ocultar contraseña
  togglePasswordBtn.addEventListener('click', () => {
    const isPassword = passwordInput.type === 'password';
    passwordInput.type = isPassword ? 'text' : 'password';
  });

  // Aviso para recuperación (pantalla secundaria en segunda iteración)
  forgotLink.addEventListener('click', () => {
    showBanner(
      'Si olvidaste tu contraseña, solicita un enlace de recuperación a la administración de tu escuela.',
      'notice'
    );
  });

  // Utilidades de mensajes
  function showBanner(message, type = 'error') {
    formBanner.textContent = message;
    formBanner.className = `alert-banner alert-banner--${type} is-visible`;
  }

  function hideBanner() {
    formBanner.className = 'alert-banner';
    formBanner.textContent = '';
  }

  function setFieldError(input, errorEl, message) {
    if (message) {
      input.classList.add('is-error');
      errorEl.textContent = message;
      errorEl.classList.add('is-visible');
    } else {
      input.classList.remove('is-error');
      errorEl.textContent = '';
      errorEl.classList.remove('is-visible');
    }
  }

  function isValidEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
  }

  // Validación al perder el foco (ERR-02-002)
  emailInput.addEventListener('blur', () => {
    if (emailInput.value.trim() && !isValidEmail(emailInput.value)) {
      setFieldError(emailInput, emailError, 'Ingresa un correo válido, por ejemplo nombre@dominio.com');
    } else {
      setFieldError(emailInput, emailError, '');
    }
  });

  emailInput.addEventListener('input', () => setFieldError(emailInput, emailError, ''));
  passwordInput.addEventListener('input', () => setFieldError(passwordInput, passwordError, ''));

  // Control de pausa tras 5 intentos fallidos (RN-0.3 / ERR-02-003)
  function getLockKey(email) {
    return `fmc_lock_${email.trim().toLowerCase()}`;
  }

  function checkLock(email) {
    if (!email) return false;
    const raw = localStorage.getItem(getLockKey(email));
    if (!raw) return false;

    const data = JSON.parse(raw);
    if (data.lockUntil && Date.now() < data.lockUntil) {
      startLockCountdown(data.lockUntil, email);
      return true;
    }
    return false;
  }

  function registerFailedAttempt(email) {
    const key = getLockKey(email);
    const raw = localStorage.getItem(key);
    const data = raw ? JSON.parse(raw) : { attempts: 0, lockUntil: null };

    data.attempts += 1;
    if (data.attempts >= MAX_ATTEMPTS) {
      data.lockUntil = Date.now() + LOCK_DURATION_MS;
      data.attempts = 0;
      localStorage.setItem(key, JSON.stringify(data));
      startLockCountdown(data.lockUntil, email);
      return true;
    }

    localStorage.setItem(key, JSON.stringify(data));
    return false;
  }

  function clearAttempts(email) {
    localStorage.removeItem(getLockKey(email));
  }

  function startLockCountdown(lockUntil, email) {
    clearInterval(lockInterval);
    lockInterval = null;
    submitBtn.disabled = true;

    const updateTimer = () => {
      const remaining = Math.max(0, lockUntil - Date.now());
      if (remaining <= 0) {
        clearInterval(lockInterval);
        lockInterval = null;
        clearAttempts(email);
        hideBanner();
        updateOnlineStatus();
        return;
      }
      const mins = Math.floor(remaining / 60000);
      const secs = String(Math.floor((remaining % 60000) / 1000)).padStart(2, '0');
      showBanner(
        `Por seguridad, pausamos tu acceso 5 minutos. Inténtalo de nuevo en ${mins}:${secs}.`,
        'error'
      );
    };

    updateTimer();
    lockInterval = setInterval(updateTimer, 1000);
  }

  // Control de conectividad (ERR-NET-01)
  function updateOnlineStatus() {
    const isOffline = !navigator.onLine;
    offlineBanner.classList.toggle('is-visible', isOffline);
    offlineHint.style.display = isOffline ? 'block' : 'none';
    if (!lockInterval || isOffline) {
      submitBtn.disabled = isOffline;
    }
  }

  window.addEventListener('online', updateOnlineStatus);
  window.addEventListener('offline', updateOnlineStatus);
  updateOnlineStatus();

  // Envío del formulario (CU-0.2)
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideBanner();

    if (!navigator.onLine) {
      updateOnlineStatus();
      return;
    }

    if (!window.fmcSupabase) {
      showBanner('Ocurrió un problema al conectar. Inténtalo de nuevo.', 'error');
      return;
    }

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!isValidEmail(email)) {
      setFieldError(emailInput, emailError, 'Ingresa un correo válido, por ejemplo nombre@dominio.com');
      emailInput.focus();
      return;
    }

    if (!password) {
      setFieldError(passwordInput, passwordError, 'Ingresa tu contraseña.');
      passwordInput.focus();
      return;
    }

    if (checkLock(email)) return;

    // Estado Cargando
    submitBtn.disabled = true;
    submitBtn.textContent = 'Ingresando…';
    emailInput.readOnly = true;
    passwordInput.readOnly = true;

    try {
      const { data: authData, error: authError } = await window.fmcSupabase.auth.signInWithPassword({
        email,
        password
      });

      if (authError || !authData.user) {
        handleInvalidCredentials(email);
        return;
      }

      // Consultar rol y estado activo en public.usuarios (RN-G.10 y RN-0.1)
      const { data: perfil, error: perfilError } = await window.fmcSupabase
        .from('usuarios')
        .select('rol, activo')
        .eq('id', authData.user.id)
        .single();

      if (perfilError || !perfil || !perfil.activo) {
        await window.fmcSupabase.auth.signOut();
        handleInvalidCredentials(email);
        return;
      }

      clearAttempts(email);

      if (perfil.rol === 'admin') {
        window.location.href = 'admin.html';
      } else if (perfil.rol === 'operador') {
        window.location.href = 'operador.html';
      } else {
        window.location.href = 'padres.html';
      }
    } catch (err) {
      console.error('Error al iniciar sesión:', err);
      showBanner('Ocurrió un problema al conectar. Inténtalo de nuevo.', 'error');
      resetButton();
    }
  });

  function handleInvalidCredentials(email) {
    passwordInput.value = '';
    resetButton();

    const locked = registerFailedAttempt(email);
    if (!locked) {
      showBanner('No pudimos iniciar sesión. Revisa tus datos e inténtalo de nuevo.', 'error');
      setFieldError(passwordInput, passwordError, 'Correo o contraseña incorrectos');
    }
  }

  function resetButton() {
    emailInput.readOnly = false;
    passwordInput.readOnly = false;
    submitBtn.textContent = 'Iniciar sesión';
    submitBtn.disabled = !navigator.onLine;
  }
});