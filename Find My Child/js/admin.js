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
  const userNameEl = document.getElementById('userName');
  const userAvatarEl = document.getElementById('userAvatar');
  const kpiEnRuta = document.getElementById('kpiEnRuta');
  const kpiRetrasados = document.getElementById('kpiRetrasados');
  const kpiIncidentes = document.getElementById('kpiIncidentes');
  const kpiAlumnos = document.getElementById('kpiAlumnos');
  const fleetCountLabel = document.getElementById('fleetCountLabel');
  const fleetList = document.getElementById('fleetList');
  const fitFleetBtn = document.getElementById('fitFleetBtn');

  // Panel de unidad seleccionada / Simulador
  const selBusTitle = document.getElementById('selBusTitle');
  const selBusBadge = document.getElementById('selBusBadge');
  const selBusMeta = document.getElementById('selBusMeta');
  const selBusStatus = document.getElementById('selBusStatus');
  const selBusEta = document.getElementById('selBusEta');
  const saveBusStateBtn = document.getElementById('saveBusStateBtn');
  const stepGpsBtn = document.getElementById('stepGpsBtn');
  const toggleSimBtn = document.getElementById('toggleSimBtn');
  const simStatusHint = document.getElementById('simStatusHint');

  // Alertas masivas
  const alertForm = document.getElementById('alertForm');
  const alertFormBanner = document.getElementById('alertFormBanner');
  const alertType = document.getElementById('alertType');
  const allRoutesCheck = document.getElementById('allRoutesCheck');
  const routeCheckboxes = document.getElementById('routeCheckboxes');
  const alertTitle = document.getElementById('alertTitle');
  const alertMessage = document.getElementById('alertMessage');
  const charCounter = document.getElementById('charCounter');
  const reachCountLabel = document.getElementById('reachCountLabel');
  const sendAlertBtn = document.getElementById('sendAlertBtn');
  const previewCardBox = document.getElementById('previewCardBox');
  const previewType = document.getElementById('previewType');
  const previewTitle = document.getElementById('previewTitle');
  const previewBody = document.getElementById('previewBody');
  const previewRoutes = document.getElementById('previewRoutes');
  const adminAlertsList = document.getElementById('adminAlertsList');
  const alertHistoryCount = document.getElementById('alertHistoryCount');

  // Tabla unidades y toast
  const unitsTableBody = document.getElementById('unitsTableBody');
  const realtimeToast = document.getElementById('realtimeToast');

  // Estado local
  let currentUserId = null;
  let map = null;
  let routePolyline = null;
  let busMarkers = new Map();
  let rutas = [];
  let rutasMap = new Map();
  let autobuses = [];
  let paradasByRuta = new Map();
  let alertas = [];
  let activeFilter = 'Todos';
  let selectedBusId = null;
  let simInterval = null;

  // 1. Conectividad
  function updateOnlineStatus() {
    offlineBanner.classList.toggle('is-visible', !navigator.onLine);
  }
  window.addEventListener('online', updateOnlineStatus);
  window.addEventListener('offline', updateOnlineStatus);
  updateOnlineStatus();

  // 2. Navegación por pestañas
  const tabMeta = {
    flota: { title: 'Control de flota', sub: 'Monitoreo en tiempo real de las unidades escolares' },
    alertas: { title: 'Alertas masivas', sub: 'Comunica retrasos, incidentes o avisos a las familias' },
    unidades: { title: 'Unidades y rutas', sub: 'Resumen operativo y telemetría de cada autobús' }
  };

  function switchTab(target) {
    document.querySelectorAll('.js-tab').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.tab === target);
    });
    document.querySelectorAll('.app-section').forEach((sec) => {
      sec.classList.toggle('is-active', sec.id === `tab-${target}`);
    });
    pageTitle.textContent = tabMeta[target].title;
    pageSubtitle.textContent = tabMeta[target].sub;
    if (target === 'flota' && map) {
      setTimeout(() => map.invalidateSize(), 120);
    }
  }

  document.querySelectorAll('.js-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // 3. Cerrar sesión
  async function handleLogout() {
    stopSimulation();
    await sb.auth.signOut();
    window.location.href = 'login.html';
  }
  document.getElementById('logoutBtn').addEventListener('click', handleLogout);
  document.getElementById('logoutBtnMobile').addEventListener('click', handleLogout);

  // 4. Validar sesión y rol admin
  const { data: { session } } = await sb.auth.getSession();
  if (!session || !session.user) {
    window.location.href = 'login.html?expired=1';
    return;
  }
  currentUserId = session.user.id;

  const { data: perfil, error: perfilError } = await sb
    .from('usuarios')
    .select('nombre_completo, rol, activo')
    .eq('id', currentUserId)
    .single();

  if (perfilError || !perfil || !perfil.activo) {
    await sb.auth.signOut();
    window.location.href = 'login.html?expired=1';
    return;
  }

  if (perfil.rol !== 'admin') {
    window.location.href = 'padres.html';
    return;
  }

  userNameEl.textContent = perfil.nombre_completo;
  userAvatarEl.textContent = getInitials(perfil.nombre_completo);

  // 5. Carga inicial de datos
  try {
    const [rutasRes, busesRes, paradasRes, alertasRes] = await Promise.all([
      sb.from('rutas').select('*').order('id', { ascending: true }),
      sb.from('autobuses').select('*').order('id', { ascending: true }),
      sb.from('paradas').select('*').order('orden', { ascending: true }),
      sb.from('alertas_masivas').select('*').order('creada_en', { ascending: false })
    ]);

    rutas = rutasRes.data || [];
    rutas.forEach((r) => rutasMap.set(r.id, r));
    autobuses = busesRes.data || [];
    alertas = alertasRes.data || [];

    (paradasRes.data || []).forEach((p) => {
      if (!paradasByRuta.has(p.ruta_id)) paradasByRuta.set(p.ruta_id, []);
      paradasByRuta.get(p.ruta_id).push(p);
    });

    initMap();
    renderAllFleetViews();
    renderRouteCheckboxes();
    renderAlertsHistory();
    updateAlertPreview();

    // Seleccionar Autobús 03 por defecto (el de María López) si existe
    const busDemo = autobuses.find((b) => b.ruta_id === 3) || autobuses[0];
    if (busDemo) selectBus(busDemo.id, false);

    subscribeRealtime();
  } catch (err) {
    console.error(err);
    showStatus('No pudimos cargar los datos de la flota. Recarga la página.', 'error');
  }

  // 6. Mapa Leaflet global
  function initMap() {
    map = L.map('adminMap', { zoomControl: true }).setView([19.395, -99.155], 12);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    autobuses.forEach((bus) => upsertBusMarker(bus));
    fitFleetOnMap();

    fitFleetBtn.addEventListener('click', fitFleetOnMap);
  }

  function createBusIcon(bus) {
    const shortNum = bus.numero.replace(/\D/g, '') || 'B';
    let mod = '';
    if (bus.estado === 'Retrasado') mod = 'bus-marker-pin--delayed';
    else if (bus.estado === 'Incidente') mod = 'bus-marker-pin--incident';
    else if (bus.estado === 'Sin señal') mod = 'bus-marker-pin--offline';

    return L.divIcon({
      className: '',
      html: `<div class="bus-marker-pin ${mod}"><span class="bus-marker-label">${escapeHtml(shortNum)}</span></div>`,
      iconSize: [40, 40],
      iconAnchor: [20, 20]
    });
  }

  function upsertBusMarker(bus) {
    if (!map) return;
    const routeName = rutasMap.get(bus.ruta_id)?.nombre || 'Sin ruta';
    const popupHtml = `
      <strong>${escapeHtml(bus.numero)} · ${escapeHtml(routeName)}</strong><br>
      Estado: ${escapeHtml(bus.estado)}<br>
      Chofer: ${escapeHtml(bus.chofer)} · ${bus.alumnos_a_bordo}/${bus.capacidad} alumnos
    `;

    if (busMarkers.has(bus.id)) {
      const marker = busMarkers.get(bus.id);
      marker.setLatLng([bus.lat, bus.lng]);
      marker.setIcon(createBusIcon(bus));
      marker.setPopupContent(popupHtml);
    } else {
      const marker = L.marker([bus.lat, bus.lng], { icon: createBusIcon(bus) })
        .addTo(map)
        .bindPopup(popupHtml);

      marker.on('click', () => selectBus(bus.id, false));
      busMarkers.set(bus.id, marker);
    }
  }

  function fitFleetOnMap() {
    if (!map || !autobuses.length) return;
    const bounds = L.latLngBounds(autobuses.map((b) => [b.lat, b.lng]));
    map.fitBounds(bounds, { padding: [45, 45] });
  }

  function drawSelectedRoutePolyline(rutaId) {
    if (!map) return;
    if (routePolyline) {
      map.removeLayer(routePolyline);
      routePolyline = null;
    }
    const stops = paradasByRuta.get(rutaId) || [];
    if (stops.length > 1) {
      routePolyline = L.polyline(
        stops.map((s) => [s.lat, s.lng]),
        { color: '#0033A0', weight: 4, opacity: 0.75, dashArray: '7, 7' }
      ).addTo(map);
    }
  }

  // 7. Renderizado de KPIs, listado de flota y tabla de telemetría
  function renderAllFleetViews() {
    const enRuta = autobuses.filter((b) => b.estado === 'En ruta').length;
    const retrasados = autobuses.filter((b) => b.estado === 'Retrasado').length;
    const incidentes = autobuses.filter((b) => b.estado === 'Incidente').length;
    const totalAlumnos = autobuses.reduce((acc, b) => acc + Number(b.alumnos_a_bordo || 0), 0);

    kpiEnRuta.textContent = enRuta;
    kpiRetrasados.textContent = retrasados;
    kpiIncidentes.textContent = incidentes;
    kpiAlumnos.textContent = totalAlumnos;
    fleetCountLabel.textContent = `${autobuses.length} unidades`;

    renderFleetList();
    renderUnitsTable();

    if (selectedBusId) {
      const current = autobuses.find((b) => b.id === selectedBusId);
      if (current) populateSelectedBusPanel(current);
    }
  }

  function renderFleetList() {
    const filtered = activeFilter === 'Todos'
      ? autobuses
      : autobuses.filter((b) => b.estado === activeFilter);

    if (!filtered.length) {
      fleetList.innerHTML = '<p style="color:var(--text-secondary); font-size:14px;">No hay unidades con este estado.</p>';
      return;
    }

    fleetList.innerHTML = filtered.map((b) => {
      const routeName = rutasMap.get(b.ruta_id)?.nombre || 'Sin ruta';
      const isSelected = b.id === selectedBusId;
      return `
        <button type="button" class="fleet-item ${isSelected ? 'is-selected' : ''}" data-bus-id="${b.id}">
          <div class="fleet-item__top">
            <span class="fleet-item__title">${escapeHtml(b.numero)} · ${escapeHtml(routeName)}</span>
            <span class="status-badge ${getStatusClass(b.estado)}">${escapeHtml(b.estado)}</span>
          </div>
          <div class="fleet-item__meta">
            <span>${escapeHtml(b.proxima_parada_texto || 'Sin reporte')}</span>
            <span>${b.alumnos_a_bordo}/${b.capacidad} alumnos · ${Number(b.velocidad_kmh).toFixed(0)} km/h</span>
          </div>
        </button>`;
    }).join('');

    fleetList.querySelectorAll('.fleet-item').forEach((item) => {
      item.addEventListener('click', () => selectBus(Number(item.dataset.busId), true));
    });
  }

  function renderUnitsTable() {
    unitsTableBody.innerHTML = autobuses.map((b) => {
      const routeName = rutasMap.get(b.ruta_id)?.nombre || 'Sin ruta';
      return `
        <tr>
          <td><strong>${escapeHtml(b.numero)}</strong></td>
          <td>${escapeHtml(routeName)}</td>
          <td>${escapeHtml(b.chofer)}<br><span style="font-size:12px; color:var(--text-secondary);">${escapeHtml(b.placas)}</span></td>
          <td>${b.alumnos_a_bordo} / ${b.capacidad}</td>
          <td>${Number(b.velocidad_kmh).toFixed(1)} km/h</td>
          <td>${Number(b.distancia_hoy_km).toFixed(1)} km</td>
          <td><span class="status-badge ${getStatusClass(b.estado)}">${escapeHtml(b.estado)}</span></td>
          <td>
            <button type="button" class="btn btn-outline-navy btn-sm js-locate-bus" data-bus-id="${b.id}">
              Ver en mapa
            </button>
          </td>
        </tr>`;
    }).join('');

    unitsTableBody.querySelectorAll('.js-locate-bus').forEach((btn) => {
      btn.addEventListener('click', () => {
        switchTab('flota');
        selectBus(Number(btn.dataset.busId), true);
      });
    });
  }

  // Filtros de estado
  document.querySelectorAll('#fleetFilterBar .filter-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      activeFilter = pill.dataset.filter;
      document.querySelectorAll('#fleetFilterBar .filter-pill').forEach((p) => {
        p.classList.toggle('is-active', p === pill);
      });
      renderFleetList();
    });
  });

  // 8. Selección de autobús y controles en tiempo real
  function selectBus(busId, flyToMarker = true) {
    if (selectedBusId !== busId && simInterval) {
      stopSimulation();
    }
    selectedBusId = busId;
    const bus = autobuses.find((b) => b.id === busId);
    if (!bus) return;

    populateSelectedBusPanel(bus);
    renderFleetList();
    drawSelectedRoutePolyline(bus.ruta_id);

    if (flyToMarker && map) {
      map.flyTo([bus.lat, bus.lng], 14, { duration: 0.6 });
      busMarkers.get(bus.id)?.openPopup();
    }
  }

  function populateSelectedBusPanel(bus) {
    const routeName = rutasMap.get(bus.ruta_id)?.nombre || 'Sin ruta';
    selBusTitle.textContent = `${bus.numero} · ${routeName}`;
    selBusBadge.textContent = bus.estado;
    selBusBadge.className = `status-badge ${getStatusClass(bus.estado)}`;
    selBusMeta.textContent = `Operador: ${bus.chofer} · Placas: ${bus.placas} · ${bus.alumnos_a_bordo}/${bus.capacidad} alumnos · Velocidad: ${Number(bus.velocidad_kmh).toFixed(0)} km/h`;
    selBusStatus.value = bus.estado;
    selBusEta.value = bus.proxima_parada_texto || '';
  }

  // Guardar cambio manual de estado
  saveBusStateBtn.addEventListener('click', async () => {
    const bus = autobuses.find((b) => b.id === selectedBusId);
    if (!bus) return;

    const nuevoEstado = selBusStatus.value;
    const nuevoTexto = selBusEta.value.trim() || nuevoEstado;
    const velocidad = nuevoEstado === 'Incidente' || nuevoEstado === 'Sin señal' ? 0 : (nuevoEstado === 'Retrasado' ? 16 : 30);

    saveBusStateBtn.disabled = true;
    saveBusStateBtn.textContent = 'Guardando…';

    const { data, error } = await sb
      .from('autobuses')
      .update({
        estado: nuevoEstado,
        proxima_parada_texto: nuevoTexto,
        velocidad_kmh: velocidad,
        actualizado_en: new Date().toISOString()
      })
      .eq('id', bus.id)
      .select()
      .single();

    saveBusStateBtn.disabled = false;
    saveBusStateBtn.textContent = 'Guardar estado';

    if (error) {
      showToast('Error al actualizar la unidad: ' + error.message);
      return;
    }

    applyBusUpdate(data);
    showToast(`${data.numero} actualizado a "${data.estado}".`);
  });

  // Simular avance GPS (+1 paso hacia la siguiente parada o rumbo sur-poniente)
  async function advanceSelectedBusGPS() {
    const bus = autobuses.find((b) => b.id === selectedBusId);
    if (!bus) return;

    const stops = paradasByRuta.get(bus.ruta_id) || [];
    const targetStop = stops.find((s) => s.estado === 'Próxima') || stops[stops.length - 1];

    let nextLat = bus.lat - 0.0022;
    let nextLng = bus.lng + 0.0008;

    if (targetStop) {
      const dLat = targetStop.lat - bus.lat;
      const dLng = targetStop.lng - bus.lng;
      const dist = Math.hypot(dLat, dLng);

      if (dist > 0.0018) {
        const step = 0.0028;
        nextLat = bus.lat + (dLat / dist) * step;
        nextLng = bus.lng + (dLng / dist) * step;
      } else {
        // Si ya llegó al destino de demo, regresa cerca del inicio para repetir la demostración
        const origin = stops[1] || stops[0];
        nextLat = origin.lat;
        nextLng = origin.lng;
      }
    }

    const distKm = Number(bus.distancia_hoy_km || 0) + 0.3;
    const speedKmh = 28 + Math.floor(Math.random() * 8);
    const etaMins = Math.max(1, Math.min(8, Math.round(Math.random() * 4) + 1));

    const { data, error } = await sb
      .from('autobuses')
      .update({
        lat: Number(nextLat.toFixed(6)),
        lng: Number(nextLng.toFixed(6)),
        velocidad_kmh: speedKmh,
        distancia_hoy_km: Number(distKm.toFixed(1)),
        estado: 'En ruta',
        proxima_parada_texto: `Próx. parada en ${etaMins} min`,
        actualizado_en: new Date().toISOString()
      })
      .eq('id', bus.id)
      .select()
      .single();

    if (error) {
      showToast('No se pudo mover el GPS: ' + error.message);
      stopSimulation();
      return;
    }

    applyBusUpdate(data);
  }

  stepGpsBtn.addEventListener('click', async () => {
    stepGpsBtn.disabled = true;
    await advanceSelectedBusGPS();
    stepGpsBtn.disabled = false;
  });

  function stopSimulation() {
    if (simInterval) {
      clearInterval(simInterval);
      simInterval = null;
    }
    toggleSimBtn.textContent = 'Iniciar simulación auto';
    simStatusHint.innerHTML = 'Tip de demo: selecciona <strong>Autobús 03</strong> y mueve el GPS para ver cómo se actualiza en vivo en la pantalla de María López.';
  }

  toggleSimBtn.addEventListener('click', () => {
    if (simInterval) {
      stopSimulation();
      showToast('Simulación GPS detenida.');
      return;
    }
    const bus = autobuses.find((b) => b.id === selectedBusId);
    if (!bus) return;

    toggleSimBtn.textContent = 'Detener simulación';
    simStatusHint.textContent = `Transmitiendo coordenadas simuladas de ${bus.numero} cada 3 segundos hacia Supabase Realtime…`;
    advanceSelectedBusGPS();
    simInterval = setInterval(advanceSelectedBusGPS, 3000);
  });

  function applyBusUpdate(updated) {
    const idx = autobuses.findIndex((b) => b.id === updated.id);
    if (idx >= 0) {
      autobuses[idx] = updated;
    } else {
      autobuses.push(updated);
    }
    upsertBusMarker(updated);
    renderAllFleetViews();
  }

  // 9. Alertas masivas (P-M2-03)
  function renderRouteCheckboxes() {
    routeCheckboxes.innerHTML = rutas.map((r) => `
      <label class="route-check-pill">
        <input type="checkbox" class="js-route-check" value="${r.id}" ${r.id === 3 ? 'checked' : ''}>
        <span>${escapeHtml(r.nombre)}</span>
      </label>
    `).join('');

    allRoutesCheck.addEventListener('change', () => {
      document.querySelectorAll('.js-route-check').forEach((cb) => {
        cb.checked = allRoutesCheck.checked;
      });
      updateAlertPreview();
    });

    routeCheckboxes.querySelectorAll('.js-route-check').forEach((cb) => {
      cb.addEventListener('change', () => {
        const allBoxes = Array.from(document.querySelectorAll('.js-route-check'));
        allRoutesCheck.checked = allBoxes.every((b) => b.checked);
        updateAlertPreview();
      });
    });
  }

  function getSelectedRouteIds() {
    return Array.from(document.querySelectorAll('.js-route-check:checked')).map((cb) => Number(cb.value));
  }

  function calculateReach(routeIds) {
    if (!routeIds.length) return 0;
    return autobuses
      .filter((b) => routeIds.includes(b.ruta_id))
      .reduce((sum, b) => sum + Number(b.alumnos_a_bordo || 0), 0);
  }

  function updateAlertPreview() {
    const typeVal = alertType.value;
    const titleVal = alertTitle.value.trim() || 'Título del aviso';
    const msgVal = alertMessage.value.trim() || 'Aquí aparecerá el mensaje redactado para las familias…';
    const selectedIds = getSelectedRouteIds();
    const reach = calculateReach(selectedIds);

    charCounter.textContent = `${alertMessage.value.length} / 240`;
    reachCountLabel.textContent = `${reach} familias alcanzadas`;

    previewType.textContent = typeVal;
    previewTitle.textContent = titleVal;
    previewBody.textContent = msgVal;

    let borderColor = 'var(--navy-600)';
    if (typeVal === 'Retraso') borderColor = 'var(--orange-500)';
    else if (typeVal === 'Incidente vial') borderColor = 'var(--red-500)';
    else if (typeVal === 'Cambio de ruta') borderColor = 'var(--yellow-600)';
    previewCardBox.style.borderLeftColor = borderColor;

    if (allRoutesCheck.checked || selectedIds.length === rutas.length) {
      previewRoutes.textContent = `Destinatarios: Todas las rutas (${reach} familias).`;
    } else if (selectedIds.length > 0) {
      const names = selectedIds.map((id) => rutasMap.get(id)?.nombre).filter(Boolean).join(', ');
      previewRoutes.textContent = `Destinatarios: ${names} (${reach} familias).`;
    } else {
      previewRoutes.textContent = 'Destinatarios: selecciona al menos una ruta.';
    }
  }

  alertType.addEventListener('change', updateAlertPreview);
  alertTitle.addEventListener('input', updateAlertPreview);
  alertMessage.addEventListener('input', updateAlertPreview);

  alertForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    alertFormBanner.className = 'alert-banner';

    const selectedIds = getSelectedRouteIds();
    const titulo = alertTitle.value.trim();
    const mensaje = alertMessage.value.trim();

    if (!selectedIds.length) {
      showAlertFormMsg('Selecciona al menos una ruta destinataria.', 'error');
      return;
    }
    if (!titulo) {
      showAlertFormMsg('Escribe un título para el aviso.', 'error');
      alertTitle.focus();
      return;
    }
    if (!mensaje || mensaje.length > 240) {
      showAlertFormMsg('El mensaje debe tener entre 1 y 240 caracteres.', 'error');
      alertMessage.focus();
      return;
    }

    const todas = allRoutesCheck.checked || selectedIds.length === rutas.length;
    const familias = calculateReach(selectedIds);

    sendAlertBtn.disabled = true;
    sendAlertBtn.textContent = 'Enviando alerta…';

    const { data, error } = await sb
      .from('alertas_masivas')
      .insert({
        emitida_por: currentUserId,
        tipo: alertType.value,
        titulo,
        mensaje,
        rutas_ids: selectedIds,
        todas_las_rutas: todas,
        familias_alcanzadas: familias
      })
      .select()
      .single();

    sendAlertBtn.disabled = false;
    sendAlertBtn.textContent = 'Enviar alerta ahora';

    if (error) {
      showAlertFormMsg('No se pudo emitir la alerta: ' + error.message, 'error');
      return;
    }

    prependAlertIfNew(data);
    alertTitle.value = '';
    alertMessage.value = '';
    updateAlertPreview();
    showAlertFormMsg(`Alerta enviada con éxito a ${familias} familias.`, 'success');
    showToast(`Alerta "${data.titulo}" publicada en tiempo real.`);
  });

  function prependAlertIfNew(nueva) {
    if (!alertas.some((a) => a.id === nueva.id)) {
      alertas.unshift(nueva);
      renderAlertsHistory();
    }
  }

  function renderAlertsHistory() {
    alertHistoryCount.textContent = alertas.length;
    if (!alertas.length) {
      adminAlertsList.innerHTML = '<p style="color:var(--text-secondary);">Aún no se han emitido alertas.</p>';
      return;
    }

    adminAlertsList.innerHTML = alertas.map((a) => {
      let mod = '';
      if (a.tipo === 'Retraso') mod = 'alert-card--retraso';
      else if (a.tipo === 'Incidente vial') mod = 'alert-card--incidente';
      else if (a.tipo === 'Cambio de ruta') mod = 'alert-card--cambio';

      const alcance = a.todas_las_rutas
        ? 'Todas las rutas'
        : (a.rutas_ids || []).map((id) => rutasMap.get(id)?.nombre).filter(Boolean).join(', ');

      return `
        <article class="alert-card ${mod}">
          <div class="alert-card__top">
            <span class="alert-card__type">${escapeHtml(a.tipo)}</span>
            <span class="alert-card__date">${formatDateTime(a.creada_en)}</span>
          </div>
          <h3 class="alert-card__title">${escapeHtml(a.titulo)}</h3>
          <p class="alert-card__body">${escapeHtml(a.mensaje)}</p>
          <p class="field-hint" style="margin-top:8px;">
            ${escapeHtml(alcance || 'Ruta asignada')} · ${a.familias_alcanzadas} familias alcanzadas
          </p>
        </article>`;
    }).join('');
  }

  // 10. Suscripción Realtime (sincroniza cambios de flota y alertas)
  function subscribeRealtime() {
    sb.channel('admin-realtime')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'autobuses' },
        (payload) => applyBusUpdate(payload.new)
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'alertas_masivas' },
        (payload) => prependAlertIfNew(payload.new)
      )
      .subscribe();
  }

  // Utilidades
  function showStatus(msg, type = 'notice') {
    statusBanner.textContent = msg;
    statusBanner.className = `alert-banner alert-banner--${type} is-visible`;
  }

  function showAlertFormMsg(msg, type = 'notice') {
    alertFormBanner.textContent = msg;
    alertFormBanner.className = `alert-banner alert-banner--${type} is-visible`;
  }

  function showToast(msg) {
    realtimeToast.textContent = msg;
    realtimeToast.classList.add('is-visible');
    setTimeout(() => realtimeToast.classList.remove('is-visible'), 5000);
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

  function formatDateTime(iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleString('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
});