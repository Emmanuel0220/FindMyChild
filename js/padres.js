document.addEventListener('DOMContentLoaded', async () => {
  const sb = window.fmcSupabase;
  if (!sb) {
    window.location.href = 'login.html';
    return;
  }

  // Referencias del DOM
  const offlineBanner = document.getElementById('offlineBanner');
  const statusBanner = document.getElementById('statusBanner');
  const pageTitle = document.getElementById('pageTitle');
  const pageSubtitle = document.getElementById('pageSubtitle');
  const studentChip = document.getElementById('studentChip');
  const userNameEl = document.getElementById('userName');
  const userAvatarEl = document.getElementById('userAvatar');
  const mapRouteTitle = document.getElementById('mapRouteTitle');
  const busNumberLabel = document.getElementById('busNumberLabel');
  const busStatusBadge = document.getElementById('busStatusBadge');
  const busEtaText = document.getElementById('busEtaText');
  const myStopHighlight = document.getElementById('myStopHighlight');
  const busDriver = document.getElementById('busDriver');
  const busPlates = document.getElementById('busPlates');
  const busSpeed = document.getElementById('busSpeed');
  const busUpdatedAt = document.getElementById('busUpdatedAt');
  const routeShiftLabel = document.getElementById('routeShiftLabel');
  const stopsTimeline = document.getElementById('stopsTimeline');
  const alertsList = document.getElementById('alertsList');
  const alertCountBadge = document.getElementById('alertCountBadge');
  const historyStudentLabel = document.getElementById('historyStudentLabel');
  const historyTableBody = document.getElementById('historyTableBody');
  const realtimeToast = document.getElementById('realtimeToast');
  const centerBusBtn = document.getElementById('centerBusBtn');

  // Configuración de detección de pérdida de señal GPS (2 minutos)
  const SIGNAL_TIMEOUT_MS = 2 * 60 * 1000;
  const SIGNAL_CHECK_INTERVAL_MS = 15000;

  let map = null;
  let busMarker = null;
  let stopMarkers = new Map();
  let currentBus = null;
  let currentRouteId = null;
  let currentRouteName = 'Ruta asignada';
  let currentParadas = [];
  let currentMyStopId = null;
  let allAlerts = [];
  let signalCheckTimer = null;
  let showingSignalWarning = false;

  // 1. Conectividad
  function updateOnlineStatus() {
    offlineBanner.classList.toggle('is-visible', !navigator.onLine);
  }
  window.addEventListener('online', updateOnlineStatus);
  window.addEventListener('offline', updateOnlineStatus);
  updateOnlineStatus();

  // 2. Navegación entre pestañas (Mapa / Historial / Notificaciones)
  const tabMeta = {
    mapa: { title: 'Mapa en vivo', sub: 'Seguimiento escolar en tiempo real' },
    historial: { title: 'Historial de abordaje', sub: 'Registro diario de subida y descenso' },
    notificaciones: { title: 'Notificaciones', sub: 'Avisos oficiales de la administración escolar' }
  };

  document.querySelectorAll('.js-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      document.querySelectorAll('.js-tab').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.tab === target);
      });
      document.querySelectorAll('.app-section').forEach((sec) => {
        sec.classList.toggle('is-active', sec.id === `tab-${target}`);
      });
      pageTitle.textContent = tabMeta[target].title;
      pageSubtitle.textContent = tabMeta[target].sub;
      if (target === 'mapa' && map) {
        setTimeout(() => map.invalidateSize(), 120);
      }
    });
  });

  // 3. Cerrar sesión
  async function handleLogout() {
    if (signalCheckTimer) clearInterval(signalCheckTimer);
    await sb.auth.signOut();
    window.location.href = 'login.html';
  }
  document.getElementById('logoutBtn').addEventListener('click', handleLogout);
  document.getElementById('logoutBtnMobile').addEventListener('click', handleLogout);

  // 4. Validar sesión y rol
  const { data: { session } } = await sb.auth.getSession();
  if (!session || !session.user) {
    window.location.href = 'login.html?expired=1';
    return;
  }

  const { data: perfil, error: perfilError } = await sb
    .from('usuarios')
    .select('nombre_completo, rol, activo')
    .eq('id', session.user.id)
    .single();

  if (perfilError || !perfil || !perfil.activo) {
    await sb.auth.signOut();
    window.location.href = 'login.html?expired=1';
    return;
  }

  if (perfil.rol === 'admin') {
    window.location.href = 'admin.html';
    return;
  }

  if (perfil.rol === 'operador') {
    window.location.href = 'operador.html';
    return;
  }

  userNameEl.textContent = perfil.nombre_completo;
  userAvatarEl.textContent = getInitials(perfil.nombre_completo);

  // 5. Cargar alumno vinculado, ruta, paradas, autobús y alertas
  try {
    const { data: alumnos, error: alumError } = await sb
      .from('alumnos')
      .select('id, nombre_completo, grado, ruta_id, parada_id')
      .eq('tutor_id', session.user.id);

    if (alumError || !alumnos || alumnos.length === 0) {
      showStatus('Tu cuenta aún no tiene un alumno vinculado. Contacta a la administración escolar.', 'notice');
      studentChip.textContent = 'Sin alumno vinculado';
      return;
    }

    const alumno = alumnos[0];
    currentRouteId = alumno.ruta_id;
    currentMyStopId = alumno.parada_id;
    studentChip.textContent = `${alumno.nombre_completo} · ${alumno.grado}`;
    historyStudentLabel.textContent = `${alumno.nombre_completo} (${alumno.grado})`;

    const [rutaRes, paradasRes, busRes, alertasRes] = await Promise.all([
      sb.from('rutas').select('*').eq('id', alumno.ruta_id).single(),
      sb.from('paradas').select('*').eq('ruta_id', alumno.ruta_id).order('orden', { ascending: true }),
      sb.from('autobuses').select('*').eq('ruta_id', alumno.ruta_id).single(),
      sb.from('alertas_masivas').select('*').order('creada_en', { ascending: false })
    ]);

    const ruta = rutaRes.data;
    currentRouteName = ruta ? ruta.nombre : 'Ruta asignada';
    currentParadas = paradasRes.data || [];
    const bus = busRes.data;
    allAlerts = alertasRes.data || [];

    if (ruta) {
      routeShiftLabel.textContent = `Recorrido ${ruta.recorrido} · Salida ${formatTime(ruta.hora_salida)}`;
    }

    const miParada = currentParadas.find((p) => p.id === currentMyStopId);
    if (miParada) {
      myStopHighlight.textContent = `Tu parada: ${miParada.nombre} (${formatTime(miParada.hora_programada)})`;
    }

    renderTimeline(currentParadas, currentMyStopId);
    renderHistory(bus ? bus.numero : 'Autobús 03', miParada ? miParada.nombre : 'Tu parada');
    renderAlerts(allAlerts);

    if (bus) {
      currentBus = bus;
      updateBusUI(bus, currentRouteName);
      initMap(bus, currentParadas, currentMyStopId);
      subscribeRealtime(bus.id, alumno.ruta_id, currentRouteName);
      startSignalMonitor();
    } else {
      showStatus('El autobús asignado no tiene un recorrido activo en este momento.', 'notice');
    }
  } catch (err) {
    console.error(err);
    showStatus('No pudimos cargar los datos del recorrido. Intenta recargar la página.', 'error');
  }

  // 6. Inicializar mapa Leaflet
  function initMap(bus, paradas, myStopId) {
    map = L.map('parentMap', { zoomControl: true }).setView([bus.lat, bus.lng], 13);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    if (paradas.length > 0) {
      const coords = paradas.map((p) => [p.lat, p.lng]);
      L.polyline(coords, {
        color: '#0033A0',
        weight: 5,
        opacity: 0.85,
        dashArray: '8, 8'
      }).addTo(map);

      paradas.forEach((p) => {
        const isMine = p.id === myStopId;
        const icon = L.divIcon({
          className: '',
          html: `<div class="stop-marker-pin ${isMine ? 'stop-marker-pin--mine' : ''}"></div>`,
          iconSize: isMine ? [22, 22] : [16, 16],
          iconAnchor: isMine ? [11, 11] : [8, 8]
        });

        const marker = L.marker([p.lat, p.lng], { icon })
          .addTo(map)
          .bindPopup(buildStopPopup(p, isMine));

        stopMarkers.set(p.id, marker);
      });
    }

    const busIcon = L.divIcon({
      className: '',
      html: `
        <div class="bus-marker-pin" title="${escapeHtml(bus.numero)}">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0033A0" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="6" width="18" height="11" rx="2"/>
            <path d="M3 12h18"/>
            <circle cx="7.5" cy="18.5" r="1.5"/>
            <circle cx="16.5" cy="18.5" r="1.5"/>
          </svg>
        </div>`,
      iconSize: [40, 40],
      iconAnchor: [20, 20]
    });

    busMarker = L.marker([bus.lat, bus.lng], { icon: busIcon, zIndexOffset: 500 })
      .addTo(map)
      .bindPopup(buildBusPopup(bus));

    centerBusBtn.addEventListener('click', () => {
      if (currentBus && map) {
        map.flyTo([currentBus.lat, currentBus.lng], 15, { duration: 0.7 });
        busMarker.openPopup();
      }
    });
  }

  function buildStopPopup(p, isMine) {
    return `<strong>${escapeHtml(p.nombre)}</strong><br>${isMine ? 'Tu parada · ' : ''}${formatTime(p.hora_programada)} (${escapeHtml(p.estado)})`;
  }

  function buildBusPopup(bus) {
    const stale = isSignalStale(bus.actualizado_en);
    const subtitle = stale
      ? `Sin señal reciente · Último reporte ${formatRelativeTime(bus.actualizado_en)}`
      : (bus.proxima_parada_texto || bus.estado);
    return `<strong>${escapeHtml(bus.numero)}</strong><br>${escapeHtml(subtitle)}`;
  }

  // 7. Actualizar panel del autobús y estado de señal GPS
  function isSignalStale(iso) {
    if (!iso) return true;
    const elapsed = Date.now() - new Date(iso).getTime();
    return Number.isNaN(elapsed) || elapsed > SIGNAL_TIMEOUT_MS;
  }

  function startSignalMonitor() {
    if (signalCheckTimer) clearInterval(signalCheckTimer);
    signalCheckTimer = setInterval(() => {
      if (!currentBus) return;
      updateBusUI(currentBus, currentRouteName);
      if (busMarker) {
        busMarker.setPopupContent(buildBusPopup(currentBus));
      }
    }, SIGNAL_CHECK_INTERVAL_MS);
  }

  function updateBusUI(bus, routeName) {
    const stale = isSignalStale(bus.actualizado_en);
    const lastTime = formatRelativeTime(bus.actualizado_en);

    mapRouteTitle.textContent = `${bus.numero} · ${routeName}`;
    busNumberLabel.textContent = `${bus.numero} · ${routeName}`;
    busDriver.textContent = bus.chofer;
    busPlates.textContent = bus.placas;
    busSpeed.textContent = stale ? '0 km/h' : `${Number(bus.velocidad_kmh).toFixed(0)} km/h`;

    if (stale || bus.estado === 'Sin señal') {
      busStatusBadge.textContent = 'Sin señal reciente';
      busStatusBadge.className = 'status-badge status-badge--offline';
      busEtaText.textContent = 'Esperando señal GPS del operador…';
      busUpdatedAt.textContent = `Última señal: ${lastTime} (sin reporte reciente)`;
      showStatus(
        `${bus.numero} lleva más de 2 minutos sin enviar señal GPS (último reporte: ${lastTime}). Se actualizará automáticamente al reconectar.`,
        'notice'
      );
      showingSignalWarning = true;
    } else {
      busStatusBadge.textContent = bus.estado;
      busStatusBadge.className = 'status-badge ' + getStatusClass(bus.estado);
      busEtaText.textContent = bus.proxima_parada_texto || bus.estado;
      busUpdatedAt.textContent = `Última señal: ${lastTime}`;

      if (showingSignalWarning) {
        hideStatus();
        showingSignalWarning = false;
      }
    }
  }

  // 8. Suscripción en tiempo real (Supabase Realtime: autobuses, paradas y alertas)
  function subscribeRealtime(busId, routeId, routeName) {
    sb.channel('padres-realtime')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'autobuses', filter: `id=eq.${busId}` },
        (payload) => {
          const updated = payload.new;
          currentBus = updated;
          updateBusUI(updated, routeName);
          if (busMarker) {
            busMarker.setLatLng([updated.lat, updated.lng]);
            busMarker.setPopupContent(buildBusPopup(updated));
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'paradas', filter: `ruta_id=eq.${routeId}` },
        (payload) => {
          const updatedStop = payload.new;
          const idx = currentParadas.findIndex((p) => p.id === updatedStop.id);
          const prevStatus = idx >= 0 ? currentParadas[idx].estado : null;

          if (idx >= 0) {
            currentParadas[idx] = updatedStop;
          } else {
            currentParadas.push(updatedStop);
            currentParadas.sort((a, b) => a.orden - b.orden);
          }

          renderTimeline(currentParadas, currentMyStopId);

          const marker = stopMarkers.get(updatedStop.id);
          if (marker) {
            marker.setPopupContent(buildStopPopup(updatedStop, updatedStop.id === currentMyStopId));
          }

          if (prevStatus !== updatedStop.estado) {
            if (updatedStop.id === currentMyStopId && updatedStop.estado === 'Próxima') {
              showRealtimeToast(`¡Prepárate! El autobús se dirige a tu parada: ${updatedStop.nombre}.`);
            } else if (updatedStop.id === currentMyStopId && updatedStop.estado === 'Completada') {
              showRealtimeToast(`El autobús llegó a tu parada: ${updatedStop.nombre}.`);
            } else if (updatedStop.estado === 'Completada') {
              showRealtimeToast(`Parada completada: ${updatedStop.nombre}.`);
            }
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'alertas_masivas' },
        (payload) => {
          const nueva = payload.new;
          const aplica = nueva.todas_las_rutas || (Array.isArray(nueva.rutas_ids) && nueva.rutas_ids.includes(routeId));
          if (aplica) {
            allAlerts.unshift(nueva);
            renderAlerts(allAlerts);
            showRealtimeToast(`Nuevo aviso (${nueva.tipo}): ${nueva.titulo}`);
          }
        }
      )
      .subscribe();
  }

  // 9. Renderizadores auxiliares
  function renderTimeline(paradas, myStopId) {
    if (!paradas.length) {
      stopsTimeline.innerHTML = '<li class="timeline-item">No hay paradas registradas para esta ruta.</li>';
      return;
    }
    stopsTimeline.innerHTML = paradas.map((p) => {
      const isMine = p.id === myStopId;
      let cls = '';
      if (p.estado === 'Completada') cls = 'timeline-item--done';
      else if (p.estado === 'Próxima') cls = 'timeline-item--next';

      return `
        <li class="timeline-item ${cls}">
          <span class="timeline-dot"></span>
          <div class="timeline-row">
            <span class="timeline-name">${escapeHtml(p.nombre)}</span>
            <span class="timeline-time">${formatTime(p.hora_programada)}</span>
          </div>
          <div class="timeline-meta">
            <span>${escapeHtml(p.estado)}</span>
            ${isMine ? '<span class="tag-my-stop">Tu parada</span>' : ''}
          </div>
        </li>`;
    }).join('');
  }

  function renderAlerts(alerts) {
    alertCountBadge.textContent = alerts.length;
    if (!alerts.length) {
      alertsList.innerHTML = '<p style="color:var(--text-secondary);">No hay avisos recientes para tu ruta.</p>';
      return;
    }

    alertsList.innerHTML = alerts.map((a) => {
      let mod = '';
      if (a.tipo === 'Retraso') mod = 'alert-card--retraso';
      else if (a.tipo === 'Incidente vial') mod = 'alert-card--incidente';
      else if (a.tipo === 'Cambio de ruta') mod = 'alert-card--cambio';

      return `
        <article class="alert-card ${mod}">
          <div class="alert-card__top">
            <span class="alert-card__type">${escapeHtml(a.tipo)}</span>
            <span class="alert-card__date">${formatDateTime(a.creada_en)}</span>
          </div>
          <h3 class="alert-card__title">${escapeHtml(a.titulo)}</h3>
          <p class="alert-card__body">${escapeHtml(a.mensaje)}</p>
        </article>`;
    }).join('');
  }

  function renderHistory(busNum, stopName) {
    const rows = [
      { fecha: 'Hoy', turno: 'Mañana', bus: busNum, subida: `07:42 · ${stopName}`, bajada: 'En trayecto', estado: 'En ruta', cls: 'status-badge--route' },
      { fecha: 'Ayer', turno: 'Tarde', bus: busNum, subida: '14:35 · Escuela', bajada: `15:18 · ${stopName}`, estado: 'Completado', cls: 'status-badge--route' },
      { fecha: 'Ayer', turno: 'Mañana', bus: busNum, subida: `07:41 · ${stopName}`, bajada: '08:09 · Escuela', estado: 'Completado', cls: 'status-badge--route' },
      { fecha: 'Hace 2 días', turno: 'Mañana', bus: busNum, subida: `07:44 · ${stopName}`, bajada: '08:11 · Escuela', estado: 'Completado', cls: 'status-badge--route' }
    ];

    historyTableBody.innerHTML = rows.map((r) => `
      <tr>
        <td><strong>${r.fecha}</strong></td>
        <td>${r.turno}</td>
        <td>${escapeHtml(r.bus)}</td>
        <td>${escapeHtml(r.subida)}</td>
        <td>${escapeHtml(r.bajada)}</td>
        <td><span class="status-badge ${r.cls}">${r.estado}</span></td>
      </tr>`).join('');
  }

  function showStatus(msg, type = 'notice') {
    statusBanner.textContent = msg;
    statusBanner.className = `alert-banner alert-banner--${type} is-visible`;
  }

  function hideStatus() {
    statusBanner.className = 'alert-banner';
    statusBanner.textContent = '';
  }

  function showRealtimeToast(msg) {
    realtimeToast.textContent = msg;
    realtimeToast.classList.add('is-visible');
    setTimeout(() => realtimeToast.classList.remove('is-visible'), 6000);
  }

  function getStatusClass(estado) {
    if (estado === 'En ruta') return 'status-badge--route';
    if (estado === 'Retrasado') return 'status-badge--delayed';
    if (estado === 'Incidente') return 'status-badge--incident';
    return 'status-badge--offline';
  }

  function getInitials(name) {
    return name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  }

  function formatTime(t) {
    return t ? String(t).slice(0, 5) : '--:--';
  }

  function formatDateTime(iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleString('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  function formatRelativeTime(iso) {
    if (!iso) return 'reciente';
    return new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
});