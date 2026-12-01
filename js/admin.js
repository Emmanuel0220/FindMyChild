document.addEventListener('DOMContentLoaded', async () => {
  const sb = window.fmcSupabase;
  if (!sb) {
    window.location.href = 'login.html';
    return;
  }

  // Referencias del DOM principales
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

  // Panel de unidad seleccionada / Simulador / Paradas en vivo
  const selBusTitle = document.getElementById('selBusTitle');
  const selBusBadge = document.getElementById('selBusBadge');
  const selBusMeta = document.getElementById('selBusMeta');
  const selBusStatus = document.getElementById('selBusStatus');
  const selBusEta = document.getElementById('selBusEta');
  const saveBusStateBtn = document.getElementById('saveBusStateBtn');
  const stepGpsBtn = document.getElementById('stepGpsBtn');
  const toggleSimBtn = document.getElementById('toggleSimBtn');
  const simStatusHint = document.getElementById('simStatusHint');
  const selBusStopsList = document.getElementById('selBusStopsList');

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

  // Referencias CRUD (Tab 4: Gestión escolar)
  const crudBanner = document.getElementById('crudBanner');

  // CRUD Autobuses
  const busCrudForm = document.getElementById('busCrudForm');
  const busCrudFormTitle = document.getElementById('busCrudFormTitle');
  const busCrudId = document.getElementById('busCrudId');
  const busCrudNumero = document.getElementById('busCrudNumero');
  const busCrudRuta = document.getElementById('busCrudRuta');
  const busCrudOperador = document.getElementById('busCrudOperador');
  const busCrudChofer = document.getElementById('busCrudChofer');
  const busCrudPlacas = document.getElementById('busCrudPlacas');
  const busCrudCapacidad = document.getElementById('busCrudCapacidad');
  const busCrudAlumnos = document.getElementById('busCrudAlumnos');
  const busCrudSubmitBtn = document.getElementById('busCrudSubmitBtn');
  const busCrudCancelBtn = document.getElementById('busCrudCancelBtn');
  const crudBusesTableBody = document.getElementById('crudBusesTableBody');

  // CRUD Rutas
  const routeCrudForm = document.getElementById('routeCrudForm');
  const routeCrudFormTitle = document.getElementById('routeCrudFormTitle');
  const routeCrudId = document.getElementById('routeCrudId');
  const routeCrudNombre = document.getElementById('routeCrudNombre');
  const routeCrudRecorrido = document.getElementById('routeCrudRecorrido');
  const routeCrudHora = document.getElementById('routeCrudHora');
  const routeCrudSubmitBtn = document.getElementById('routeCrudSubmitBtn');
  const routeCrudCancelBtn = document.getElementById('routeCrudCancelBtn');
  const crudRoutesTableBody = document.getElementById('crudRoutesTableBody');

  // CRUD Paradas
  const stopCrudForm = document.getElementById('stopCrudForm');
  const stopCrudFormTitle = document.getElementById('stopCrudFormTitle');
  const stopCrudId = document.getElementById('stopCrudId');
  const stopCrudRuta = document.getElementById('stopCrudRuta');
  const stopCrudOrden = document.getElementById('stopCrudOrden');
  const stopCrudNombre = document.getElementById('stopCrudNombre');
  const stopCrudHora = document.getElementById('stopCrudHora');
  const stopCrudLat = document.getElementById('stopCrudLat');
  const stopCrudLng = document.getElementById('stopCrudLng');
  const stopCrudEstado = document.getElementById('stopCrudEstado');
  const stopCrudSubmitBtn = document.getElementById('stopCrudSubmitBtn');
  const stopCrudCancelBtn = document.getElementById('stopCrudCancelBtn');
  const crudStopRouteFilter = document.getElementById('crudStopRouteFilter');
  const crudStopsTableBody = document.getElementById('crudStopsTableBody');

  // CRUD Alumnos
  const studentCrudForm = document.getElementById('studentCrudForm');
  const studentCrudFormTitle = document.getElementById('studentCrudFormTitle');
  const studentCrudId = document.getElementById('studentCrudId');
  const studentCrudNombre = document.getElementById('studentCrudNombre');
  const studentCrudGrado = document.getElementById('studentCrudGrado');
  const studentCrudTutor = document.getElementById('studentCrudTutor');
  const studentCrudRuta = document.getElementById('studentCrudRuta');
  const studentCrudParada = document.getElementById('studentCrudParada');
  const studentCrudSubmitBtn = document.getElementById('studentCrudSubmitBtn');
  const studentCrudCancelBtn = document.getElementById('studentCrudCancelBtn');
  const crudStudentsTableBody = document.getElementById('crudStudentsTableBody');

  // CRUD Usuarios (Edge Function)
  const userCrudForm = document.getElementById('userCrudForm');
  const userCrudNombre = document.getElementById('userCrudNombre');
  const userCrudCorreo = document.getElementById('userCrudCorreo');
  const userCrudPassword = document.getElementById('userCrudPassword');
  const userCrudRol = document.getElementById('userCrudRol');
  const userCrudSubmitBtn = document.getElementById('userCrudSubmitBtn');
  const crudUsersTableBody = document.getElementById('crudUsersTableBody');

  // Configuración de monitoreo de señal GPS (2 minutos)
  const SIGNAL_TIMEOUT_MS = 2 * 60 * 1000;
  const SIGNAL_CHECK_INTERVAL_MS = 15000;

  // Estado local
  let currentUserId = null;
  let map = null;
  let routePolyline = null;
  let stopMarkersLayer = null;
  let busMarkers = new Map();
  let rutas = [];
  let rutasMap = new Map();
  let autobuses = [];
  let paradasByRuta = new Map();
  let alertas = [];
  let usuarios = [];
  let usuariosMap = new Map();
  let alumnos = [];
  let activeFilter = 'Todos';
  let selectedBusId = null;
  let simInterval = null;
  let signalCheckTimer = null;

  // 1. Conectividad
  function updateOnlineStatus() {
    offlineBanner.classList.toggle('is-visible', !navigator.onLine);
  }
  window.addEventListener('online', updateOnlineStatus);
  window.addEventListener('offline', updateOnlineStatus);
  updateOnlineStatus();

  // 2. Navegación por pestañas principales y sub-pestañas CRUD
  const tabMeta = {
    flota: { title: 'Control de flota', sub: 'Monitoreo en tiempo real de las unidades escolares' },
    alertas: { title: 'Alertas masivas', sub: 'Comunica retrasos, incidentes o avisos a las familias' },
    unidades: { title: 'Unidades y rutas', sub: 'Resumen operativo y telemetría de cada autobús' },
    gestion: { title: 'Gestión escolar', sub: 'Altas, bajas y edición de autobuses, rutas, paradas y alumnos' }
  };

  function switchTab(target) {
    document.querySelectorAll('.js-tab').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.tab === target);
    });
    document.querySelectorAll('.app-section').forEach((sec) => {
      sec.classList.toggle('is-active', sec.id === `tab-${target}`);
    });
    if (tabMeta[target]) {
      pageTitle.textContent = tabMeta[target].title;
      pageSubtitle.textContent = tabMeta[target].sub;
    }
    if (target === 'flota' && map) {
      setTimeout(() => map.invalidateSize(), 120);
    }
  }

  document.querySelectorAll('.js-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  document.querySelectorAll('.js-crud-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.crud;
      document.querySelectorAll('.js-crud-tab').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.crud === target);
      });
      document.querySelectorAll('.js-crud-panel').forEach((panel) => {
        panel.style.display = panel.id === `crud-${target}` ? 'block' : 'none';
      });
      hideCrudBanner();
    });
  });

  // 3. Cerrar sesión
  async function handleLogout() {
    stopSimulation();
    if (signalCheckTimer) clearInterval(signalCheckTimer);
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

  if (perfil.rol === 'operador') {
    window.location.href = 'operador.html';
    return;
  }

  if (perfil.rol !== 'admin') {
    window.location.href = 'padres.html';
    return;
  }

  userNameEl.textContent = perfil.nombre_completo;
  userAvatarEl.textContent = getInitials(perfil.nombre_completo);

  // Listener único para "Todas las rutas" en alertas
  allRoutesCheck.addEventListener('change', () => {
    document.querySelectorAll('.js-route-check').forEach((cb) => {
      cb.checked = allRoutesCheck.checked;
    });
    updateAlertPreview();
  });

  // 5. Carga inicial de datos
  try {
    const [rutasRes, busesRes, paradasRes, alertasRes, usuariosRes, alumnosRes] = await Promise.all([
      sb.from('rutas').select('*').order('id', { ascending: true }),
      sb.from('autobuses').select('*').order('id', { ascending: true }),
      sb.from('paradas').select('*').order('orden', { ascending: true }),
      sb.from('alertas_masivas').select('*').order('creada_en', { ascending: false }),
      sb.from('usuarios').select('id, nombre_completo, correo, rol, activo').order('nombre_completo', { ascending: true }),
      sb.from('alumnos').select('*').order('id', { ascending: true })
    ]);

    rutas = rutasRes.data || [];
    rebuildRutasMap();

    autobuses = busesRes.data || [];
    alertas = alertasRes.data || [];
    usuarios = usuariosRes.data || [];
    usuarios.forEach((u) => usuariosMap.set(u.id, u));
    alumnos = alumnosRes.data || [];

    paradasByRuta.clear();
    (paradasRes.data || []).forEach((p) => {
      if (!paradasByRuta.has(p.ruta_id)) paradasByRuta.set(p.ruta_id, []);
      paradasByRuta.get(p.ruta_id).push(p);
    });

    initMap();
    renderAllFleetViews();
    renderRouteCheckboxes(true);
    renderAlertsHistory();
    updateAlertPreview();
    refreshAllCrudViews();

    // Seleccionar Autobús 03 por defecto si existe
    const busDemo = autobuses.find((b) => b.ruta_id === 3) || autobuses[0];
    if (busDemo) selectBus(busDemo.id, false);

    subscribeRealtime();
    startSignalMonitor();
  } catch (err) {
    console.error(err);
    showStatus('No pudimos cargar los datos de la flota. Recarga la página.', 'error');
  }

  // 6. Detección de pérdida de señal GPS (> 2 min sin reporte)
  function isSignalStale(iso) {
    if (!iso) return true;
    const elapsed = Date.now() - new Date(iso).getTime();
    return Number.isNaN(elapsed) || elapsed > SIGNAL_TIMEOUT_MS;
  }

  function getEffectiveStatus(bus) {
    if (bus.estado === 'Sin señal' || isSignalStale(bus.actualizado_en)) {
      return 'Sin señal';
    }
    return bus.estado;
  }

  function getDisplayStatusLabel(bus) {
    if (bus.estado === 'Sin señal') return 'Sin señal';
    if (isSignalStale(bus.actualizado_en)) return 'Sin señal reciente';
    return bus.estado;
  }

  function startSignalMonitor() {
    if (signalCheckTimer) clearInterval(signalCheckTimer);
    signalCheckTimer = setInterval(() => {
      autobuses.forEach((bus) => upsertBusMarker(bus));
      renderAllFleetViews();
    }, SIGNAL_CHECK_INTERVAL_MS);
  }

  // 7. Mapa Leaflet global (flota + ruta + paradas en vivo)
  function initMap() {
    map = L.map('adminMap', { zoomControl: true }).setView([19.395, -99.155], 12);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    stopMarkersLayer = L.layerGroup().addTo(map);

    autobuses.forEach((bus) => upsertBusMarker(bus));
    fitFleetOnMap();

    fitFleetBtn.addEventListener('click', fitFleetOnMap);
  }

  function createBusIcon(bus) {
    const shortNum = bus.numero.replace(/\D/g, '') || 'B';
    const effective = getEffectiveStatus(bus);
    let mod = '';
    if (effective === 'Retrasado') mod = 'bus-marker-pin--delayed';
    else if (effective === 'Incidente') mod = 'bus-marker-pin--incident';
    else if (effective === 'Sin señal') mod = 'bus-marker-pin--offline';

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
    const statusLabel = getDisplayStatusLabel(bus);
    const popupHtml = `
      <strong>${escapeHtml(bus.numero)} · ${escapeHtml(routeName)}</strong><br>
      Estado: ${escapeHtml(statusLabel)}<br>
      Chofer: ${escapeHtml(bus.chofer)} · ${bus.alumnos_a_bordo}/${bus.capacidad} alumnos<br>
      Últ. señal: ${escapeHtml(formatRelativeTime(bus.actualizado_en))}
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

  function drawSelectedRouteAndStops(rutaId) {
    if (!map) return;
    if (routePolyline) {
      map.removeLayer(routePolyline);
      routePolyline = null;
    }
    if (stopMarkersLayer) {
      stopMarkersLayer.clearLayers();
    }

    const stops = paradasByRuta.get(rutaId) || [];
    if (stops.length > 1) {
      routePolyline = L.polyline(
        stops.map((s) => [s.lat, s.lng]),
        { color: '#0033A0', weight: 4, opacity: 0.75, dashArray: '7, 7' }
      ).addTo(map);
    }

    stops.forEach((s) => {
      let color = '#0033A0';
      if (s.estado === 'Completada') color = '#16A34A';
      else if (s.estado === 'Próxima') color = '#EA580C';

      L.circleMarker([s.lat, s.lng], {
        radius: s.estado === 'Próxima' ? 8 : 6,
        color,
        fillColor: '#FFFFFF',
        fillOpacity: 1,
        weight: 3
      })
        .bindPopup(`<strong>${s.orden}. ${escapeHtml(s.nombre)}</strong><br>${formatTime(s.hora_programada)} · ${escapeHtml(s.estado)}`)
        .addTo(stopMarkersLayer);
    });
  }

  // 8. Renderizado de KPIs, listado de flota y tabla de telemetría
  function renderAllFleetViews() {
    const enRuta = autobuses.filter((b) => getEffectiveStatus(b) === 'En ruta').length;
    const retrasados = autobuses.filter((b) => getEffectiveStatus(b) === 'Retrasado').length;
    const incidentes = autobuses.filter((b) => getEffectiveStatus(b) === 'Incidente').length;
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
      if (current) {
        populateSelectedBusPanel(current);
      }
    }
  }

  function renderFleetList() {
    const filtered = activeFilter === 'Todos'
      ? autobuses
      : autobuses.filter((b) => getEffectiveStatus(b) === activeFilter);

    if (!filtered.length) {
      fleetList.innerHTML = '<p style="color:var(--text-secondary); font-size:14px;">No hay unidades con este estado.</p>';
      return;
    }

    fleetList.innerHTML = filtered.map((b) => {
      const routeName = rutasMap.get(b.ruta_id)?.nombre || 'Sin ruta';
      const effective = getEffectiveStatus(b);
      const displayLabel = getDisplayStatusLabel(b);
      const isSelected = b.id === selectedBusId;
      const speedText = effective === 'Sin señal' ? '0' : Number(b.velocidad_kmh).toFixed(0);
      const subtitle = effective === 'Sin señal'
        ? `Últ. reporte: ${formatRelativeTime(b.actualizado_en)}`
        : (b.proxima_parada_texto || 'Sin reporte');

      return `
        <button type="button" class="fleet-item ${isSelected ? 'is-selected' : ''}" data-bus-id="${b.id}">
          <div class="fleet-item__top">
            <span class="fleet-item__title">${escapeHtml(b.numero)} · ${escapeHtml(routeName)}</span>
            <span class="status-badge ${getStatusClass(effective)}">${escapeHtml(displayLabel)}</span>
          </div>
          <div class="fleet-item__meta">
            <span>${escapeHtml(subtitle)}</span>
            <span>${b.alumnos_a_bordo}/${b.capacidad} alumnos · ${speedText} km/h</span>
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
      const effective = getEffectiveStatus(b);
      const displayLabel = getDisplayStatusLabel(b);
      const speedText = effective === 'Sin señal' ? '0.0' : Number(b.velocidad_kmh).toFixed(1);

      return `
        <tr>
          <td><strong>${escapeHtml(b.numero)}</strong></td>
          <td>${escapeHtml(routeName)}</td>
          <td>${escapeHtml(b.chofer)}<br><span style="font-size:12px; color:var(--text-secondary);">${escapeHtml(b.placas)}</span></td>
          <td>${b.alumnos_a_bordo} / ${b.capacidad}</td>
          <td>${speedText} km/h</td>
          <td>${Number(b.distancia_hoy_km || 0).toFixed(1)} km</td>
          <td>${escapeHtml(formatRelativeTime(b.actualizado_en))}</td>
          <td><span class="status-badge ${getStatusClass(effective)}">${escapeHtml(displayLabel)}</span></td>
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

  // 9. Selección de autobús, paradas en vivo y controles
  function selectBus(busId, flyToMarker = true) {
    if (selectedBusId !== busId && simInterval) {
      stopSimulation();
    }
    selectedBusId = busId;
    const bus = autobuses.find((b) => b.id === busId);
    if (!bus) return;

    populateSelectedBusPanel(bus);
    renderFleetList();
    drawSelectedRouteAndStops(bus.ruta_id);
    renderSelectedBusStops(bus.ruta_id);

    if (flyToMarker && map) {
      map.flyTo([bus.lat, bus.lng], 14, { duration: 0.6 });
      busMarkers.get(bus.id)?.openPopup();
    }
  }

  function populateSelectedBusPanel(bus) {
    const routeName = rutasMap.get(bus.ruta_id)?.nombre || 'Sin ruta';
    const effective = getEffectiveStatus(bus);
    const displayLabel = getDisplayStatusLabel(bus);
    const speedVal = effective === 'Sin señal' ? '0' : Number(bus.velocidad_kmh).toFixed(0);

    selBusTitle.textContent = `${bus.numero} · ${routeName}`;
    selBusBadge.textContent = displayLabel;
    selBusBadge.className = `status-badge ${getStatusClass(effective)}`;
    selBusMeta.textContent = `Operador: ${bus.chofer} · Placas: ${bus.placas} · ${bus.alumnos_a_bordo}/${bus.capacidad} alumnos · ${speedVal} km/h · Últ. señal: ${formatRelativeTime(bus.actualizado_en)}`;
    selBusStatus.value = bus.estado;
    selBusEta.value = bus.proxima_parada_texto || '';
  }

  function renderSelectedBusStops(rutaId) {
    const stops = paradasByRuta.get(rutaId) || [];
    if (!stops.length) {
      selBusStopsList.innerHTML = '<p style="color:var(--text-secondary); font-size:13px;">Esta ruta no tiene paradas registradas.</p>';
      return;
    }

    selBusStopsList.innerHTML = stops.map((s) => {
      let badgeCls = 'status-badge--offline';
      if (s.estado === 'Completada') badgeCls = 'status-badge--route';
      else if (s.estado === 'Próxima') badgeCls = 'status-badge--delayed';

      return `
        <div class="fleet-item" style="cursor:default; padding:8px 10px;">
          <div class="fleet-item__top">
            <span style="font-size:13px; font-weight:700;">${s.orden}. ${escapeHtml(s.nombre)}</span>
            <span class="status-badge ${badgeCls}">${escapeHtml(s.estado)}</span>
          </div>
          <div class="fleet-item__meta" style="font-size:12px;">
            <span>Prog. ${formatTime(s.hora_programada)}</span>
          </div>
        </div>`;
    }).join('');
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

  // Simular avance GPS (+1 paso hacia la siguiente parada)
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
    simStatusHint.innerHTML = 'Modo prueba: selecciona <strong>Autobús 03</strong> y mueve el GPS o usa <strong>Transmisor GPS</strong> desde tu celular.';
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
    renderCrudBusesTable();
    updateAlertPreview();
  }

  function applyBusDelete(busId) {
    autobuses = autobuses.filter((b) => b.id !== busId);
    if (busMarkers.has(busId)) {
      map.removeLayer(busMarkers.get(busId));
      busMarkers.delete(busId);
    }
    if (selectedBusId === busId) {
      stopSimulation();
      selectedBusId = null;
      if (autobuses.length) {
        selectBus(autobuses[0].id, false);
      } else {
        selBusTitle.textContent = 'Sin unidades registradas';
        selBusStopsList.innerHTML = '';
        if (routePolyline) map.removeLayer(routePolyline);
        if (stopMarkersLayer) stopMarkersLayer.clearLayers();
      }
    }
    renderAllFleetViews();
    renderCrudBusesTable();
    updateAlertPreview();
  }

  // 10. Alertas masivas (P-M2-03)
  function renderRouteCheckboxes(isInitial = false) {
    const prevSelected = isInitial
      ? [3]
      : getSelectedRouteIds();

    routeCheckboxes.innerHTML = rutas.map((r) => `
      <label class="route-check-pill">
        <input type="checkbox" class="js-route-check" value="${r.id}" ${prevSelected.includes(r.id) ? 'checked' : ''}>
        <span>${escapeHtml(r.nombre)}</span>
      </label>
    `).join('');

    routeCheckboxes.querySelectorAll('.js-route-check').forEach((cb) => {
      cb.addEventListener('change', () => {
        const allBoxes = Array.from(document.querySelectorAll('.js-route-check'));
        allRoutesCheck.checked = allBoxes.length > 0 && allBoxes.every((b) => b.checked);
        updateAlertPreview();
      });
    });

    const allBoxes = Array.from(document.querySelectorAll('.js-route-check'));
    allRoutesCheck.checked = allBoxes.length > 0 && allBoxes.every((b) => b.checked);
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

    if (allRoutesCheck.checked || (rutas.length > 0 && selectedIds.length === rutas.length)) {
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

  // =========================================================================
  // 11. MÓDULO CRUD ESCOLAR (F-02: Autobuses, Rutas, Paradas y Alumnos)
  // =========================================================================
  function rebuildRutasMap() {
    rutasMap.clear();
    rutas.forEach((r) => rutasMap.set(r.id, r));
  }

  function refreshAllCrudViews() {
    populateCrudDropdowns();
    renderCrudBusesTable();
    renderCrudRoutesTable();
    renderCrudStopsTable();
    renderCrudStudentsTable();
    renderCrudUsersTable();
  }

  function populateCrudDropdowns() {
    const routeOptionsHtml = rutas.length
      ? rutas.map((r) => `<option value="${r.id}">${escapeHtml(r.nombre)} (${escapeHtml(r.recorrido || 'Turno')})</option>`).join('')
      : '<option value="">Sin rutas registradas</option>';

    const prevBusRuta = busCrudRuta.value;
    const prevStopRuta = stopCrudRuta.value;
    const prevStopFilter = crudStopRouteFilter.value;
    const prevStudentRuta = studentCrudRuta.value;

    busCrudRuta.innerHTML = routeOptionsHtml;
    stopCrudRuta.innerHTML = routeOptionsHtml;
    crudStopRouteFilter.innerHTML = routeOptionsHtml;
    studentCrudRuta.innerHTML = routeOptionsHtml;

    if (prevBusRuta && rutasMap.has(Number(prevBusRuta))) busCrudRuta.value = prevBusRuta;
    if (prevStopRuta && rutasMap.has(Number(prevStopRuta))) stopCrudRuta.value = prevStopRuta;
    if (prevStopFilter && rutasMap.has(Number(prevStopFilter))) crudStopRouteFilter.value = prevStopFilter;
    if (prevStudentRuta && rutasMap.has(Number(prevStudentRuta))) studentCrudRuta.value = prevStudentRuta;

    // Operadores para autobuses
    const operadores = usuarios.filter((u) => u.rol === 'operador' && u.activo);
    const prevOperador = busCrudOperador.value;
    busCrudOperador.innerHTML =
      '<option value="">Sin cuenta asignada</option>' +
      operadores.map((u) => `<option value="${u.id}">${escapeHtml(u.nombre_completo)}</option>`).join('');
    if (prevOperador) busCrudOperador.value = prevOperador;

    // Padres / Tutores para alumnos
    const tutores = usuarios.filter((u) => u.rol === 'padre' && u.activo);
    const prevTutor = studentCrudTutor.value;
    studentCrudTutor.innerHTML = tutores.length
      ? tutores.map((u) => `<option value="${u.id}">${escapeHtml(u.nombre_completo)}</option>`).join('')
      : '<option value="">No hay tutores activos</option>';
    if (prevTutor) studentCrudTutor.value = prevTutor;

    populateStudentStopOptions(Number(studentCrudRuta.value), Number(studentCrudParada.value));
  }

  function populateStudentStopOptions(rutaId, selectedParadaId = null) {
    const stops = paradasByRuta.get(Number(rutaId)) || [];
    if (!stops.length) {
      studentCrudParada.innerHTML = '<option value="">Sin paradas en esta ruta</option>';
      return;
    }
    studentCrudParada.innerHTML = stops
      .map((p) => `<option value="${p.id}">${p.orden}. ${escapeHtml(p.nombre)} (${formatTime(p.hora_programada)})</option>`)
      .join('');
    if (selectedParadaId && stops.some((p) => p.id === Number(selectedParadaId))) {
      studentCrudParada.value = String(selectedParadaId);
    }
  }

  // Autocompletar nombre visible del chofer si elige un operador
  busCrudOperador.addEventListener('change', () => {
    const op = usuariosMap.get(busCrudOperador.value);
    if (op && !busCrudChofer.value.trim()) {
      busCrudChofer.value = op.nombre_completo;
    }
  });

  // --- CRUD AUTOBUSES ---
  function renderCrudBusesTable() {
    if (!autobuses.length) {
      crudBusesTableBody.innerHTML = '<tr><td colspan="6" style="color:var(--text-secondary);">No hay autobuses registrados.</td></tr>';
      return;
    }

    crudBusesTableBody.innerHTML = autobuses.map((b) => {
      const routeName = rutasMap.get(b.ruta_id)?.nombre || 'Sin ruta';
      const opName = b.operador_id ? (usuariosMap.get(b.operador_id)?.nombre_completo || 'Asignado') : 'Sin cuenta GPS';
      return `
        <tr>
          <td><strong>${escapeHtml(b.numero)}</strong></td>
          <td>${escapeHtml(routeName)}</td>
          <td>${escapeHtml(b.chofer)}<br><span style="font-size:12px; color:var(--text-secondary);">${escapeHtml(opName)}</span></td>
          <td>${escapeHtml(b.placas)}</td>
          <td>${b.alumnos_a_bordo}/${b.capacidad}</td>
          <td>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <button type="button" class="btn btn-outline-navy btn-sm js-edit-bus" data-id="${b.id}">Editar</button>
              <button type="button" class="btn btn-danger btn-sm js-del-bus" data-id="${b.id}">Eliminar</button>
            </div>
          </td>
        </tr>`;
    }).join('');

    crudBusesTableBody.querySelectorAll('.js-edit-bus').forEach((btn) => {
      btn.addEventListener('click', () => {
        const b = autobuses.find((item) => item.id === Number(btn.dataset.id));
        if (!b) return;
        busCrudId.value = b.id;
        busCrudNumero.value = b.numero;
        busCrudRuta.value = String(b.ruta_id || '');
        busCrudOperador.value = b.operador_id || '';
        busCrudChofer.value = b.chofer || '';
        busCrudPlacas.value = b.placas || '';
        busCrudCapacidad.value = b.capacidad || 30;
        busCrudAlumnos.value = b.alumnos_a_bordo || 0;
        busCrudFormTitle.textContent = `Editando ${b.numero}`;
        busCrudSubmitBtn.textContent = 'Actualizar autobús';
        busCrudCancelBtn.style.display = 'inline-flex';
        busCrudNumero.focus();
      });
    });

    crudBusesTableBody.querySelectorAll('.js-del-bus').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.dataset.id);
        const b = autobuses.find((item) => item.id === id);
        if (!b || !confirm(`¿Eliminar ${b.numero}? Esta acción no se puede deshacer.`)) return;

        const { error } = await sb.from('autobuses').delete().eq('id', id);
        if (error) {
          showCrudBanner('No se pudo eliminar el autobús: ' + error.message, 'error');
          return;
        }
        applyBusDelete(id);
        showCrudBanner(`${b.numero} eliminado correctamente.`, 'success');
      });
    });
  }

  function resetBusCrudForm() {
    busCrudForm.reset();
    busCrudId.value = '';
    busCrudCapacidad.value = 30;
    busCrudAlumnos.value = 0;
    busCrudFormTitle.textContent = 'Registrar nuevo autobús';
    busCrudSubmitBtn.textContent = 'Guardar autobús';
    busCrudCancelBtn.style.display = 'none';
  }

  busCrudCancelBtn.addEventListener('click', resetBusCrudForm);

  busCrudForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideCrudBanner();

    const id = busCrudId.value ? Number(busCrudId.value) : null;
    const rutaId = Number(busCrudRuta.value);
    const payload = {
      numero: busCrudNumero.value.trim(),
      ruta_id: rutaId,
      operador_id: busCrudOperador.value || null,
      chofer: busCrudChofer.value.trim(),
      placas: busCrudPlacas.value.trim(),
      capacidad: Number(busCrudCapacidad.value),
      alumnos_a_bordo: Number(busCrudAlumnos.value)
    };

    busCrudSubmitBtn.disabled = true;

    let res;
    if (id) {
      res = await sb.from('autobuses').update(payload).eq('id', id).select().single();
    } else {
      const firstStop = (paradasByRuta.get(rutaId) || [])[0];
      res = await sb
        .from('autobuses')
        .insert({
          ...payload,
          lat: firstStop ? firstStop.lat : 19.4326,
          lng: firstStop ? firstStop.lng : -99.1332,
          velocidad_kmh: 0,
          distancia_hoy_km: 0,
          estado: 'En ruta',
          proxima_parada_texto: firstStop ? `Próx. parada: ${firstStop.nombre}` : 'En base',
          actualizado_en: new Date().toISOString()
        })
        .select()
        .single();
    }

    busCrudSubmitBtn.disabled = false;

    if (res.error) {
      showCrudBanner('Error al guardar el autobús: ' + res.error.message, 'error');
      return;
    }

    applyBusUpdate(res.data);
    resetBusCrudForm();
    showCrudBanner(id ? 'Autobús actualizado correctamente.' : 'Autobús registrado correctamente.', 'success');
  });

  // --- CRUD RUTAS ---
  function renderCrudRoutesTable() {
    if (!rutas.length) {
      crudRoutesTableBody.innerHTML = '<tr><td colspan="6" style="color:var(--text-secondary);">No hay rutas registradas.</td></tr>';
      return;
    }

    crudRoutesTableBody.innerHTML = rutas.map((r) => {
      const stopCount = (paradasByRuta.get(r.id) || []).length;
      return `
        <tr>
          <td>${r.id}</td>
          <td><strong>${escapeHtml(r.nombre)}</strong></td>
          <td>${escapeHtml(r.recorrido || '--')}</td>
          <td>${formatTime(r.hora_salida)}</td>
          <td>${stopCount}</td>
          <td>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <button type="button" class="btn btn-outline-navy btn-sm js-edit-route" data-id="${r.id}">Editar</button>
              <button type="button" class="btn btn-danger btn-sm js-del-route" data-id="${r.id}">Eliminar</button>
            </div>
          </td>
        </tr>`;
    }).join('');

    crudRoutesTableBody.querySelectorAll('.js-edit-route').forEach((btn) => {
      btn.addEventListener('click', () => {
        const r = rutas.find((item) => item.id === Number(btn.dataset.id));
        if (!r) return;
        routeCrudId.value = r.id;
        routeCrudNombre.value = r.nombre;
        routeCrudRecorrido.value = r.recorrido || '';
        routeCrudHora.value = formatTime(r.hora_salida);
        routeCrudFormTitle.textContent = `Editando ${r.nombre}`;
        routeCrudSubmitBtn.textContent = 'Actualizar ruta';
        routeCrudCancelBtn.style.display = 'inline-flex';
        routeCrudNombre.focus();
      });
    });

    crudRoutesTableBody.querySelectorAll('.js-del-route').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.dataset.id);
        const r = rutas.find((item) => item.id === id);
        if (!r || !confirm(`¿Eliminar "${r.nombre}"? Si tiene autobuses o alumnos asignados, primero reasígnalos.`)) return;

        const { error } = await sb.from('rutas').delete().eq('id', id);
        if (error) {
          showCrudBanner('No se pudo eliminar la ruta: ' + error.message, 'error');
          return;
        }
        rutas = rutas.filter((item) => item.id !== id);
        rebuildRutasMap();
        paradasByRuta.delete(id);
        renderRouteCheckboxes(false);
        updateAlertPreview();
        renderAllFleetViews();
        refreshAllCrudViews();
        showCrudBanner(`Ruta "${r.nombre}" eliminada.`, 'success');
      });
    });
  }

  function resetRouteCrudForm() {
    routeCrudForm.reset();
    routeCrudId.value = '';
    routeCrudHora.value = '07:00';
    routeCrudFormTitle.textContent = 'Registrar nueva ruta';
    routeCrudSubmitBtn.textContent = 'Guardar ruta';
    routeCrudCancelBtn.style.display = 'none';
  }

  routeCrudCancelBtn.addEventListener('click', resetRouteCrudForm);

  routeCrudForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideCrudBanner();

    const id = routeCrudId.value ? Number(routeCrudId.value) : null;
    const payload = {
      nombre: routeCrudNombre.value.trim(),
      recorrido: routeCrudRecorrido.value.trim(),
      hora_salida: routeCrudHora.value
    };

    routeCrudSubmitBtn.disabled = true;
    const res = id
      ? await sb.from('rutas').update(payload).eq('id', id).select().single()
      : await sb.from('rutas').insert(payload).select().single();
    routeCrudSubmitBtn.disabled = false;

    if (res.error) {
      showCrudBanner('Error al guardar la ruta: ' + res.error.message, 'error');
      return;
    }

    const idx = rutas.findIndex((r) => r.id === res.data.id);
    if (idx >= 0) rutas[idx] = res.data;
    else rutas.push(res.data);

    rebuildRutasMap();
    renderRouteCheckboxes(false);
    updateAlertPreview();
    renderAllFleetViews();
    refreshAllCrudViews();
    resetRouteCrudForm();
    showCrudBanner(id ? 'Ruta actualizada.' : 'Ruta registrada correctamente.', 'success');
  });

  // --- CRUD PARADAS ---
  crudStopRouteFilter.addEventListener('change', renderCrudStopsTable);

  function renderCrudStopsTable() {
    const rutaId = Number(crudStopRouteFilter.value);
    const stops = paradasByRuta.get(rutaId) || [];

    if (!stops.length) {
      crudStopsTableBody.innerHTML = '<tr><td colspan="6" style="color:var(--text-secondary);">Esta ruta aún no tiene paradas.</td></tr>';
      return;
    }

    crudStopsTableBody.innerHTML = stops.map((s) => `
      <tr>
        <td><strong>${s.orden}</strong></td>
        <td>${escapeHtml(s.nombre)}</td>
        <td>${formatTime(s.hora_programada)}</td>
        <td>${Number(s.lat).toFixed(5)}, ${Number(s.lng).toFixed(5)}</td>
        <td><span class="status-badge ${s.estado === 'Completada' ? 'status-badge--route' : s.estado === 'Próxima' ? 'status-badge--delayed' : 'status-badge--offline'}">${escapeHtml(s.estado)}</span></td>
        <td>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="button" class="btn btn-outline-navy btn-sm js-edit-stop" data-id="${s.id}" data-ruta="${s.ruta_id}">Editar</button>
            <button type="button" class="btn btn-danger btn-sm js-del-stop" data-id="${s.id}" data-ruta="${s.ruta_id}">Eliminar</button>
          </div>
        </td>
      </tr>`).join('');

    crudStopsTableBody.querySelectorAll('.js-edit-stop').forEach((btn) => {
      btn.addEventListener('click', () => {
        const stopsList = paradasByRuta.get(Number(btn.dataset.ruta)) || [];
        const s = stopsList.find((item) => item.id === Number(btn.dataset.id));
        if (!s) return;
        stopCrudId.value = s.id;
        stopCrudRuta.value = String(s.ruta_id);
        stopCrudOrden.value = s.orden;
        stopCrudNombre.value = s.nombre;
        stopCrudHora.value = formatTime(s.hora_programada);
        stopCrudLat.value = s.lat;
        stopCrudLng.value = s.lng;
        stopCrudEstado.value = s.estado;
        stopCrudFormTitle.textContent = `Editando parada: ${s.nombre}`;
        stopCrudSubmitBtn.textContent = 'Actualizar parada';
        stopCrudCancelBtn.style.display = 'inline-flex';
        stopCrudNombre.focus();
      });
    });

    crudStopsTableBody.querySelectorAll('.js-del-stop').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.dataset.id);
        const rId = Number(btn.dataset.ruta);
        if (!confirm('¿Eliminar esta parada?')) return;

        const { error } = await sb.from('paradas').delete().eq('id', id);
        if (error) {
          showCrudBanner('No se pudo eliminar la parada: ' + error.message, 'error');
          return;
        }
        removeStopLocally(id, rId);
        showCrudBanner('Parada eliminada.', 'success');
      });
    });
  }

  function resetStopCrudForm() {
    const currentRuta = stopCrudRuta.value;
    stopCrudForm.reset();
    stopCrudId.value = '';
    if (currentRuta) stopCrudRuta.value = currentRuta;
    stopCrudOrden.value = ((paradasByRuta.get(Number(stopCrudRuta.value)) || []).length) + 1;
    stopCrudHora.value = '07:15';
    stopCrudEstado.value = 'Pendiente';
    stopCrudFormTitle.textContent = 'Registrar parada en ruta';
    stopCrudSubmitBtn.textContent = 'Guardar parada';
    stopCrudCancelBtn.style.display = 'none';
  }

  stopCrudCancelBtn.addEventListener('click', resetStopCrudForm);

  stopCrudForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideCrudBanner();

    const id = stopCrudId.value ? Number(stopCrudId.value) : null;
    const payload = {
      ruta_id: Number(stopCrudRuta.value),
      orden: Number(stopCrudOrden.value),
      nombre: stopCrudNombre.value.trim(),
      hora_programada: stopCrudHora.value,
      lat: Number(stopCrudLat.value),
      lng: Number(stopCrudLng.value),
      estado: stopCrudEstado.value
    };

    stopCrudSubmitBtn.disabled = true;
    const res = id
      ? await sb.from('paradas').update(payload).eq('id', id).select().single()
      : await sb.from('paradas').insert(payload).select().single();
    stopCrudSubmitBtn.disabled = false;

    if (res.error) {
      showCrudBanner('Error al guardar la parada: ' + res.error.message, 'error');
      return;
    }

    upsertStopLocally(res.data);
    crudStopRouteFilter.value = String(res.data.ruta_id);
    renderCrudStopsTable();
    resetStopCrudForm();
    showCrudBanner(id ? 'Parada actualizada.' : 'Parada registrada correctamente.', 'success');
  });

  function upsertStopLocally(stop) {
    // Quitar si existía en otra ruta
    paradasByRuta.forEach((list, rId) => {
      const filtered = list.filter((p) => p.id !== stop.id);
      paradasByRuta.set(rId, filtered);
    });

    if (!paradasByRuta.has(stop.ruta_id)) paradasByRuta.set(stop.ruta_id, []);
    const targetList = paradasByRuta.get(stop.ruta_id);
    targetList.push(stop);
    targetList.sort((a, b) => a.orden - b.orden);

    syncSelectedBusStopsIfAffected(stop.ruta_id);
    renderCrudRoutesTable();
    renderCrudStopsTable();
    populateStudentStopOptions(Number(studentCrudRuta.value), Number(studentCrudParada.value));
  }

  function removeStopLocally(stopId, rutaId = null) {
    if (rutaId && paradasByRuta.has(rutaId)) {
      paradasByRuta.set(rutaId, paradasByRuta.get(rutaId).filter((p) => p.id !== stopId));
    } else {
      paradasByRuta.forEach((list, rId) => {
        paradasByRuta.set(rId, list.filter((p) => p.id !== stopId));
      });
    }
    if (selectedBusId) {
      const bus = autobuses.find((b) => b.id === selectedBusId);
      if (bus) syncSelectedBusStopsIfAffected(bus.ruta_id);
    }
    renderCrudRoutesTable();
    renderCrudStopsTable();
    populateStudentStopOptions(Number(studentCrudRuta.value), Number(studentCrudParada.value));
  }

  function syncSelectedBusStopsIfAffected(rutaId) {
    const bus = autobuses.find((b) => b.id === selectedBusId);
    if (bus && bus.ruta_id === rutaId) {
      drawSelectedRouteAndStops(rutaId);
      renderSelectedBusStops(rutaId);
    }
  }

  // --- CRUD ALUMNOS ---
  studentCrudRuta.addEventListener('change', () => {
    populateStudentStopOptions(Number(studentCrudRuta.value));
  });

  function renderCrudStudentsTable() {
    if (!alumnos.length) {
      crudStudentsTableBody.innerHTML = '<tr><td colspan="6" style="color:var(--text-secondary);">No hay alumnos registrados.</td></tr>';
      return;
    }

    crudStudentsTableBody.innerHTML = alumnos.map((al) => {
      const tutorName = usuariosMap.get(al.tutor_id)?.nombre_completo || 'Sin tutor';
      const routeName = rutasMap.get(al.ruta_id)?.nombre || 'Sin ruta';
      const stopName = (paradasByRuta.get(al.ruta_id) || []).find((p) => p.id === al.parada_id)?.nombre || 'Sin parada';
      return `
        <tr>
          <td><strong>${escapeHtml(al.nombre_completo)}</strong></td>
          <td>${escapeHtml(al.grado)}</td>
          <td>${escapeHtml(tutorName)}</td>
          <td>${escapeHtml(routeName)}</td>
          <td>${escapeHtml(stopName)}</td>
          <td>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <button type="button" class="btn btn-outline-navy btn-sm js-edit-student" data-id="${al.id}">Editar</button>
              <button type="button" class="btn btn-danger btn-sm js-del-student" data-id="${al.id}">Eliminar</button>
            </div>
          </td>
        </tr>`;
    }).join('');

    crudStudentsTableBody.querySelectorAll('.js-edit-student').forEach((btn) => {
      btn.addEventListener('click', () => {
        const al = alumnos.find((item) => item.id === Number(btn.dataset.id));
        if (!al) return;
        studentCrudId.value = al.id;
        studentCrudNombre.value = al.nombre_completo;
        studentCrudGrado.value = al.grado;
        studentCrudTutor.value = al.tutor_id || '';
        studentCrudRuta.value = String(al.ruta_id || '');
        populateStudentStopOptions(al.ruta_id, al.parada_id);
        studentCrudFormTitle.textContent = `Editando alumno: ${al.nombre_completo}`;
        studentCrudSubmitBtn.textContent = 'Actualizar alumno';
        studentCrudCancelBtn.style.display = 'inline-flex';
        studentCrudNombre.focus();
      });
    });

    crudStudentsTableBody.querySelectorAll('.js-del-student').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.dataset.id);
        const al = alumnos.find((item) => item.id === id);
        if (!al || !confirm(`¿Eliminar a ${al.nombre_completo}?`)) return;

        const { error } = await sb.from('alumnos').delete().eq('id', id);
        if (error) {
          showCrudBanner('No se pudo eliminar el alumno: ' + error.message, 'error');
          return;
        }
        alumnos = alumnos.filter((item) => item.id !== id);
        renderCrudStudentsTable();
        showCrudBanner(`Alumno "${al.nombre_completo}" eliminado.`, 'success');
      });
    });
  }

  function resetStudentCrudForm() {
    studentCrudForm.reset();
    studentCrudId.value = '';
    populateStudentStopOptions(Number(studentCrudRuta.value));
    studentCrudFormTitle.textContent = 'Registrar alumno';
    studentCrudSubmitBtn.textContent = 'Guardar alumno';
    studentCrudCancelBtn.style.display = 'none';
  }

  studentCrudCancelBtn.addEventListener('click', resetStudentCrudForm);

  studentCrudForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideCrudBanner();

    const id = studentCrudId.value ? Number(studentCrudId.value) : null;
    const payload = {
      nombre_completo: studentCrudNombre.value.trim(),
      grado: studentCrudGrado.value.trim(),
      tutor_id: studentCrudTutor.value,
      ruta_id: Number(studentCrudRuta.value),
      parada_id: studentCrudParada.value ? Number(studentCrudParada.value) : null
    };

    studentCrudSubmitBtn.disabled = true;
    const res = id
      ? await sb.from('alumnos').update(payload).eq('id', id).select().single()
      : await sb.from('alumnos').insert(payload).select().single();
    studentCrudSubmitBtn.disabled = false;

    if (res.error) {
      showCrudBanner('Error al guardar el alumno: ' + res.error.message, 'error');
      return;
    }

    const idx = alumnos.findIndex((a) => a.id === res.data.id);
    if (idx >= 0) alumnos[idx] = res.data;
    else alumnos.push(res.data);

    renderCrudStudentsTable();
    resetStudentCrudForm();
    showCrudBanner(id ? 'Alumno actualizado.' : 'Alumno registrado correctamente.', 'success');
  });

  // --- CRUD USUARIOS / OPERADORES (Supabase Edge Function) ---
  function renderCrudUsersTable() {
    if (!crudUsersTableBody) return;
    if (!usuarios.length) {
      crudUsersTableBody.innerHTML = '<tr><td colspan="5" style="color:var(--text-secondary);">No hay usuarios registrados.</td></tr>';
      return;
    }

    const roleLabels = {
      admin: 'Administrador',
      operador: 'Operador GPS',
      padre: 'Padre / Tutor'
    };

    crudUsersTableBody.innerHTML = usuarios.map((u) => {
      const isSelf = u.id === currentUserId;
      const badgeCls = u.activo ? 'status-badge--route' : 'status-badge--offline';
      const badgeTxt = u.activo ? 'Activo' : 'Inactivo';
      const toggleBtn = isSelf
        ? '<span style="font-size:12px; color:var(--text-secondary);">Tu cuenta</span>'
        : `<button type="button" class="btn btn-outline-navy btn-sm js-toggle-user" data-id="${u.id}">
             ${u.activo ? 'Desactivar' : 'Reactivar'}
           </button>`;

      return `
        <tr>
          <td><strong>${escapeHtml(u.nombre_completo)}</strong></td>
          <td>${escapeHtml(u.correo || '--')}</td>
          <td>${escapeHtml(roleLabels[u.rol] || u.rol)}</td>
          <td><span class="status-badge ${badgeCls}">${badgeTxt}</span></td>
          <td>${toggleBtn}</td>
        </tr>`;
    }).join('');

    crudUsersTableBody.querySelectorAll('.js-toggle-user').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const userId = btn.dataset.id;
        const target = usuarios.find((u) => u.id === userId);
        if (!target) return;

        const nuevoEstado = !target.activo;
        const { data, error } = await sb
          .from('usuarios')
          .update({ activo: nuevoEstado })
          .eq('id', userId)
          .select('id, nombre_completo, correo, rol, activo')
          .single();

        if (error) {
          showCrudBanner('No se pudo actualizar el estado del usuario: ' + error.message, 'error');
          return;
        }

        const idx = usuarios.findIndex((u) => u.id === userId);
        if (idx >= 0) usuarios[idx] = data;
        usuariosMap.set(data.id, data);
        refreshAllCrudViews();
        showCrudBanner(
          `Cuenta de ${data.nombre_completo} ${nuevoEstado ? 'reactivada' : 'desactivada'}.`,
          'success'
        );
      });
    });
  }

  userCrudForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideCrudBanner();

    const nombre = userCrudNombre.value.trim();
    const correo = userCrudCorreo.value.trim().toLowerCase();
    const password = userCrudPassword.value;
    const rol = userCrudRol.value;

    if (!nombre || !correo || password.length < 6) {
      showCrudBanner('Completa todos los campos (la contraseña debe tener al menos 6 caracteres).', 'error');
      return;
    }

    userCrudSubmitBtn.disabled = true;
    userCrudSubmitBtn.textContent = 'Creando cuenta…';

    try {
      const { data, error } = await sb.functions.invoke('crear-usuario', {
        body: {
          nombre_completo: nombre,
          correo,
          password,
          rol
        }
      });

      if (error) {
        let serverMsg = error.message;
        try {
          const errBody = await error.context.json();
          if (errBody?.error) serverMsg = errBody.error;
        } catch (_) {}
        showCrudBanner('No se pudo crear la cuenta: ' + serverMsg, 'error');
        return;
      }

      if (data?.user) {
        usuarios.push(data.user);
        usuarios.sort((a, b) => a.nombre_completo.localeCompare(b.nombre_completo));
        usuariosMap.set(data.user.id, data.user);
        refreshAllCrudViews();
        userCrudForm.reset();
        showCrudBanner(
          `Cuenta creada con éxito: ${data.user.nombre_completo} (${data.user.correo}) ya puede iniciar sesión.`,
          'success'
        );
        showToast(`Usuario ${data.user.nombre_completo} registrado.`);
      }
    } catch (err) {
      console.error(err);
      showCrudBanner('Error al conectar con la Edge Function: ' + err.message, 'error');
    } finally {
      userCrudSubmitBtn.disabled = false;
      userCrudSubmitBtn.textContent = 'Crear cuenta';
    }
  });

  // 12. Suscripción Realtime (autobuses, paradas y alertas)
  function subscribeRealtime() {
    sb.channel('admin-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'autobuses' },
        (payload) => applyBusUpdate(payload.new)
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'autobuses' },
        (payload) => applyBusUpdate(payload.new)
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'autobuses' },
        (payload) => {
          if (payload.old?.id) applyBusDelete(payload.old.id);
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'paradas' },
        (payload) => upsertStopLocally(payload.new)
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'paradas' },
        (payload) => {
          const updatedStop = payload.new;
          const prevStop = (paradasByRuta.get(updatedStop.ruta_id) || []).find((p) => p.id === updatedStop.id);
          upsertStopLocally(updatedStop);
          if (prevStop && prevStop.estado !== updatedStop.estado && updatedStop.estado === 'Completada') {
            const routeName = rutasMap.get(updatedStop.ruta_id)?.nombre || 'Ruta';
            showToast(`${routeName}: parada "${updatedStop.nombre}" completada.`);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'paradas' },
        (payload) => {
          if (payload.old?.id) removeStopLocally(payload.old.id, payload.old.ruta_id);
        }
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

  function showCrudBanner(msg, type = 'notice') {
    crudBanner.textContent = msg;
    crudBanner.className = `alert-banner alert-banner--${type} is-visible`;
  }

  function hideCrudBanner() {
    crudBanner.className = 'alert-banner';
    crudBanner.textContent = '';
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

  function formatTime(t) {
    return t ? String(t).slice(0, 5) : '--:--';
  }

  function formatDateTime(iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleString('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  function formatRelativeTime(iso) {
    if (!iso) return 'Sin registro';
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