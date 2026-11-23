document.addEventListener('DOMContentLoaded', async () => {
  const offlineBanner = document.getElementById('offlineBanner');
  const netButtons = document.querySelectorAll('.js-requires-net');

  // 1. Control de conectividad (ERR-NET-01)
  function updateOnlineStatus() {
    const isOffline = !navigator.onLine;
    offlineBanner.classList.toggle('is-visible', isOffline);

    netButtons.forEach((btn) => {
      if (isOffline) {
        btn.setAttribute('aria-disabled', 'true');
        btn.style.pointerEvents = 'none';
        btn.style.opacity = '0.55';
      } else {
        btn.removeAttribute('aria-disabled');
        btn.style.pointerEvents = '';
        btn.style.opacity = '';
      }
    });
  }

  window.addEventListener('online', updateOnlineStatus);
  window.addEventListener('offline', updateOnlineStatus);
  updateOnlineStatus();

  // 2. Si el usuario ya tiene sesión activa en Supabase, redirigir según su rol (RN-0.1)
  if (window.fmcSupabase && navigator.onLine) {
    try {
      const { data: { session } } = await window.fmcSupabase.auth.getSession();
      if (session && session.user) {
        const { data: perfil } = await window.fmcSupabase
          .from('usuarios')
          .select('rol')
          .eq('id', session.user.id)
          .single();

        if (perfil?.rol === 'admin') {
          window.location.href = 'admin.html';
        } else if (perfil?.rol === 'padre') {
          window.location.href = 'padres.html';
        }
      }
    } catch (err) {
      console.warn('Verificación de sesión omitida:', err.message);
    }
  }
});