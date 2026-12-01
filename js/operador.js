document.addEventListener('DOMContentLoaded', async () => {
  const sb = window.fmcSupabase;
  if (!sb) {
    window.location.href = 'login.html';
    return;
  }

  // Referencias del DOM
  const offlineBanner = document.getElementById('offlineBanner');
  const statusBanner = document.getElementById('statusBanner');
  const userNameEl = document.getElementById('userName');
  const userAvatarEl = document.getElementById('userAvatar');
  const userRoleLabel = document.getElementById('userRoleLabel');
  const activeBusTitle = document.getElementById('activeBusTitle');
  const activeBusSub = document.getElementById('activeBusSub');
  const busSelectorGroup = document.getElementById('busSelectorGroup');
  const busSelector = document.getElementById('busSelector');
  const toggleGpsBtn = document.getElementById('toggleGpsBtn');
  const sendOnceBtn = document.getElementById('sendOnceBtn');
  const gpsStatusPill = document.getElementById('gpsStatusPill');
  const gpsStatusText = document.getElementById('gpsStatusText');
  const currentStateBadge = document.getElementById('currentStateBadge');
  const lastSyncLabel = document.getElementById('lastSyncLabel');
  const telSpeed = document.getElementById('telSpeed');
  const telAccuracy = document.getElementById('telAccuracy');
  const telCoords = document.getElementById('telCoords');
  const telNextStop = document.getElementById('telNextStop');
  const operatorStopsList = document.getElementById('operatorStopsList');
  const advanceStopBtn = document.getElementById('advanceStopBtn');
  const resetStopsBtn = document.getElementById('resetStopsBtn');
  const realtimeToast = document.getElementById('realtimeToast');

  // Configuración de telemetría y geocerca
  const SEND_INTERVAL_MS = 3000;      // Envío máximo cada 3 segundos
  const STOP_ARRIVAL_RADIUS_KM = 0.1; // 100 metros para completar parada automáticamente

  // Estado interno
  let currentUserId = null;
  let currentUserRole = null;
  let autobuses = [];
  let rutasMap = new Map();
  let paradasByRuta = new Map();
  let selectedBus = null;
  let currentOperationalState = 'En ruta';

  let watchId = null;
  let wakeLock = null;
  let isTransmitting = false;
  let isUpdatingStops = false;
  let lastSentAt = 0;
  let lastCoords = null;

  let map = null;
  let busMarker = null;
  let accuracyCircle = null;
  let routePolyline = null;
  let stopMarkersLayer = null;

  // 1. Conectividad
  function updateOnlineStatus() {
    offlineBanner.classList.toggle('is-visible', !navigator.onLine);
  }
  window.addEventListener('online', updateOnlineStatus);
  window.addEventListener('offline', updateOnlineStatus);
  updateOnlineStatus();

  // 2. Cerrar sesión
  document.getElementById('logoutBtn').addEventListener('click', async () => {
    await stopTransmission();
    await sb.auth.signOut();
    window.location.href = 'login.html';
  });

  // 3. Validar sesión y rol ('operador' o 'admin')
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

  if (perfil.rol !== 'operador' && perfil.rol !== 'admin') {
    window.location.href = 'padres.html';
    return;
  }

  currentUserRole = perfil.rol;
  userNameEl.textContent = perfil.nombre_completo;
  userAvatarEl.textContent = getInitials(perfil.nombre_completo);
  userRoleLabel.textContent = currentUserRole === 'admin' ? 'Admin · Modo operador' : 'Operador de ruta';

  // 4. Cargar autobuses (filtrado por operador_id si es operador), rutas y paradas
  try {
    let busesQuery = sb.from('autobuses').select('*').order('id', { ascending: true });
    if (currentUserRole === 'operador') {
      busesQuery = busesQuery.eq('operador_id', currentUserId);
    }

    const [rutasRes, busesRes, paradasRes] = await Promise.all([
      sb.from('rutas').select('*').order('id', { ascending: true }),
      busesQuery,
      sb.from('paradas').select('*').order('orden', { ascending: true })
    ]);

    if (busesRes.error) throw busesRes.error;

    (rutasRes.data || []).forEach((r) => rutasMap.set(r.id, r));
    autobuses = busesRes.data || [];

    (paradasRes.data || []).forEach((p) => {
      if (!paradasByRuta.has(p.ruta_id)) paradasByRuta.set(p.ruta_id, []);
      paradasByRuta.get(p.ruta_id).push(p);
    });

    if (!autobuses.length) {
      activeBusTitle.textContent = 'Sin unidad asignada';
      busSelectorGroup.style.display = 'none';
      toggleGpsBtn.disabled = true;
      sendOnceBtn.disabled = true;
      advanceStopBtn.disabled = true;
      resetStopsBtn.disabled = true;
      showStatus(
        'Tu cuenta aún no tiene un autobús asignado. Pide al administrador vincular tu operador_id en Supabase.',
        'error'
      );
      return;
    }

    // Mostrar selector solo para admin o si un operador tiene más de una unidad
    if (currentUserRole === 'operador' && autobuses.length === 1) {
      busSelectorGroup.style.display = 'none';
    } else {
      busSelector.innerHTML = autobuses.map((b) => {
        const routeName = rutasMap.get(b.ruta_id)?.nombre || 'Sin ruta';
        return `<option value="${b.id}">${escapeHtml(b.numero)} · ${escapeHtml(routeName)} (${escapeHtml(b.chofer)})</option>`;
      }).join('');
    }

    const defaultBus =
      currentUserRole === 'admin'
        ? (autobuses.find((b) => b.ruta_id === 3) || autobuses[0])
        : autobuses[0];

    if (busSelector.options.length) {
      busSelector.value = String(defaultBus.id);
    }

    initMap(defaultBus);
    setSelectedBus(defaultBus.id);
    subscribeStopsRealtime();
  } catch (err) {
    console.error(err);
    showStatus('No pudimos cargar tu unidad desde Supabase: ' + err.message, 'error');
  }

  // Cambio de unidad en selector (solo admin / múltiples unidades)
  busSelector.addEventListener('change', async () => {
    if (isTransmitting) {
      await stopTransmission();
    }
    setSelectedBus(Number(busSelector.value));
  });

  // Botones de estado rápido (En ruta / Retrasado / Incidente)
  document.querySelectorAll('.js-state-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      currentOperationalState = btn.dataset.state;
      updateStateButtonsUI(currentOperationalState);

      if (!selectedBus) return;
      const { error } = await sb
        .from('autobuses')
        .update({
          estado: currentOperationalState,
          actualizado_en: new Date().toISOString()
        })
        .eq('id', selectedBus.id);

      if (error) {
        showStatus('No se pudo actualizar el estado: ' + error.message, 'error');
      } else {
        selectedBus.estado = currentOperationalState;
        showToast(`Estado actualizado a "${currentOperationalState}".`);
      }
    });
  });

  // Botón principal Iniciar / Detener transmisión continua
  toggleGpsBtn.addEventListener('click', async () => {
    if (isTransmitting) {
      await stopTransmission();
    } else {
      await startTransmission();
    }
  });

  // Botón de envío puntual (1 lectura inmediata)
  sendOnceBtn.addEventListener('click', () => {
    if (!navigator.geolocation) {
      showStatus('Tu navegador no soporta geolocalización.', 'error');
      return;
    }
    sendOnceBtn.disabled = true;
    sendOnceBtn.textContent = 'Obteniendo GPS…';

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await handlePosition(pos, true);
        sendOnceBtn.disabled = false;
        sendOnceBtn.textContent = 'Enviar ubicación ahora';
      },
      (err) => {
        handleGeoError(err);
        sendOnceBtn.disabled = false;
        sendOnceBtn.textContent = 'Enviar ubicación ahora';
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  });

  // Botón manual: marcar llegada en parada actual y avanzar a la siguiente
  advanceStopBtn.addEventListener('click', async () => {
    if (!selectedBus || isUpdatingStops) return;
    const stops = paradasByRuta.get(selectedBus.ruta_id) || [];
    const activeStop = getActiveStop(stops);
    if (!activeStop) {
      showToast('Todas las paradas de esta ruta ya están completadas.');
      return;
    }
    await completeStopAndAdvance(activeStop, false);
  });

  // Botón manual: reiniciar estados de paradas para un nuevo turno
  resetStopsBtn.addEventListener('click', async () => {
    if (!selectedBus || isUpdatingStops) return;
    const stops = paradasByRuta.get(selectedBus.ruta_id) || [];
    if (!stops.length) return;

    isUpdatingStops = true;
    resetStopsBtn.disabled = true;
    resetStopsBtn.textContent = 'Reiniciando…';

    try {
      const updates = stops.map((stop, idx) =>
        sb
          .from('paradas')
          .update({ estado: idx === 0 ? 'Próxima' : 'Pendiente' })
          .eq('id', stop.id)
      );

      const results = await Promise.all(updates);
      const failed = results.find((r) => r.error);
      if (failed) throw failed.error;

      stops.forEach((stop, idx) => {
        stop.estado = idx === 0 ? 'Próxima' : 'Pendiente';
      });

      const firstStop = stops[0];
      await sb
        .from('autobuses')
        .update({
          proxima_parada_texto: `Próx. parada: ${firstStop.nombre}`,
          actualizado_en: new Date().toISOString()
        })
        .eq('id', selectedBus.id);

      renderStopsList();
      drawRouteAndStops(selectedBus.ruta_id);
      telNextStop.textContent = firstStop.nombre;
      showToast('Turno reiniciado: todas las paradas listas.');
    } catch (err) {
      console.error(err);
      showStatus('No se pudieron reiniciar las paradas: ' + err.message, 'error');
    } finally {
      isUpdatingStops = false;
      resetStopsBtn.disabled = false;
      resetStopsBtn.textContent = 'Reiniciar turno';
    }
  });

  // 5. Funciones de geolocalización continua
  async function startTransmission() {
    if (!navigator.geolocation) {
      showStatus('Este dispositivo o navegador no soporta GPS web (Geolocation API).', 'error');
      return;
    }
    if (!selectedBus) return;

    statusBanner.className = 'alert-banner';
    isTransmitting = true;
    busSelector.disabled = true;
    toggleGpsBtn.textContent = 'Detener transmisión GPS';
    toggleGpsBtn.classList.remove('btn-primary');
    toggleGpsBtn.classList.add('btn-danger');
    setGpsPill('active', 'Buscando señal GPS…');

    await requestWakeLock();

    watchId = navigator.geolocation.watchPosition(
      (pos) => handlePosition(pos, false),
      (err) => handleGeoError(err),
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0
      }
    );
  }

  async function stopTransmission() {
    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
      watchId = null;
    }
    isTransmitting = false;
    busSelector.disabled = false;
    toggleGpsBtn.textContent = 'Iniciar transmisión GPS';
    toggleGpsBtn.classList.remove('btn-danger');
    toggleGpsBtn.classList.add('btn-primary');
    setGpsPill('idle', 'GPS detenido');
    await releaseWakeLock();
  }

  async function handlePosition(position, forceSend = false) {
    if (!selectedBus) return;

    const { latitude, longitude, accuracy, speed } = position.coords;
    const now = Date.now();

    // Calcular velocidad (m/s -> km/h) o estimar por desplazamiento
    let speedKmh = 0;
    let deltaKm = 0;

    if (lastCoords) {
      deltaKm = haversineKm(lastCoords.lat, lastCoords.lng, latitude, longitude);
      const deltaHours = (now - lastCoords.timestamp) / 3600000;
      if (speed !== null && !Number.isNaN(speed)) {
        speedKmh = Math.max(0, speed * 3.6);
      } else if (deltaHours > 0 && deltaKm > 0.005) {
        speedKmh = Math.min(90, deltaKm / deltaHours);
      }
    } else if (speed !== null && !Number.isNaN(speed)) {
      speedKmh = Math.max(0, speed * 3.6);
    }

    // Actualizar UI local y mapa al instante
    setGpsPill('active', 'Transmitiendo en vivo');
    telSpeed.textContent = `${speedKmh.toFixed(0)} km/h`;
    telAccuracy.textContent = `±${Math.round(accuracy)} m`;
    telCoords.textContent = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
    updateMapMarker(latitude, longitude, accuracy);

    // Verificar llegada automática a la parada activa (< 100 m)
    const stops = paradasByRuta.get(selectedBus.ruta_id) || [];
    const activeStop = getActiveStop(stops);
    if (activeStop && navigator.onLine && !isUpdatingStops) {
      const distToActiveKm = haversineKm(latitude, longitude, activeStop.lat, activeStop.lng);
      if (distToActiveKm <= STOP_ARRIVAL_RADIUS_KM) {
        await completeStopAndAdvance(activeStop, true);
      }
    }

    renderStopsList(latitude, longitude);

    // Respetar intervalo de escritura para no saturar Supabase
    if (!forceSend && now - lastSentAt < SEND_INTERVAL_MS) {
      return;
    }

    // Recalcular texto de próxima parada tras posible avance automático
    const updatedStops = paradasByRuta.get(selectedBus.ruta_id) || [];
    const nextStopInfo = getNextStopSummary(latitude, longitude, updatedStops, speedKmh);
    telNextStop.textContent = nextStopInfo.shortLabel;

    // Sumar distancia si hubo movimiento real mayor a 15 m
    const newDistKm = deltaKm > 0.015
      ? Number(selectedBus.distancia_hoy_km || 0) + deltaKm
      : Number(selectedBus.distancia_hoy_km || 0);

    lastSentAt = now;
    lastCoords = { lat: latitude, lng: longitude, timestamp: now };

    if (!navigator.onLine) return;

    const { data, error } = await sb
      .from('autobuses')
      .update({
        lat: Number(latitude.toFixed(6)),
        lng: Number(longitude.toFixed(6)),
        velocidad_kmh: Number(speedKmh.toFixed(1)),
        distancia_hoy_km: Number(newDistKm.toFixed(2)),
        estado: currentOperationalState,
        proxima_parada_texto: nextStopInfo.etaText,
        actualizado_en: new Date().toISOString()
      })
      .eq('id', selectedBus.id)
      .select()
      .single();

    if (error) {
      console.error('Error enviando GPS:', error);
      setGpsPill('error', 'Error al sincronizar');
      showStatus('Supabase rechazó la actualización GPS: ' + error.message, 'error');
      return;
    }

    selectedBus = data;
    lastSyncLabel.textContent = `Enviado ${new Date().toLocaleTimeString('es-MX')}`;
    if (forceSend) {
      showToast('Ubicación GPS enviada correctamente.');
    }
  }

  // 6. Avance automático o manual de paradas en Supabase
  function getActiveStop(stops) {
    return (
      stops.find((s) => s.estado === 'Próxima') ||
      stops.find((s) => s.estado === 'Pendiente') ||
      null
    );
  }

  async function completeStopAndAdvance(activeStop, isAutomatic = true) {
    if (!selectedBus || !activeStop) return;
    isUpdatingStops = true;
    advanceStopBtn.disabled = true;

    try {
      const stops = paradasByRuta.get(selectedBus.ruta_id) || [];
      const currentIdx = stops.findIndex((s) => s.id === activeStop.id);
      const nextStop = currentIdx >= 0 ? stops[currentIdx + 1] : null;

      // Marcar parada actual como Completada
      const { error: errComplete } = await sb
        .from('paradas')
        .update({ estado: 'Completada' })
        .eq('id', activeStop.id);

      if (errComplete) throw errComplete;
      activeStop.estado = 'Completada';

      // Marcar siguiente parada como Próxima si existe
      let etaSummary = 'Recorrido finalizado';
      if (nextStop) {
        const { error: errNext } = await sb
          .from('paradas')
          .update({ estado: 'Próxima' })
          .eq('id', nextStop.id);

        if (errNext) throw errNext;
        nextStop.estado = 'Próxima';
        etaSummary = `Próx. parada: ${nextStop.nombre}`;
      }

      // Actualizar texto en autobuses para reflejar el cambio de inmediato
      await sb
        .from('autobuses')
        .update({
          proxima_parada_texto: etaSummary,
          actualizado_en: new Date().toISOString()
        })
        .eq('id', selectedBus.id);

      renderStopsList(lastCoords?.lat, lastCoords?.lng);
      drawRouteAndStops(selectedBus.ruta_id);
      telNextStop.textContent = nextStop ? nextStop.nombre : 'Ruta completada';

      showToast(
        isAutomatic
          ? `Llegada GPS detectada (<100 m): ${activeStop.nombre} completada.`
          : `Parada "${activeStop.nombre}" marcada como completada.`
      );
    } catch (err) {
      console.error('Error actualizando parada:', err);
      showStatus('No se pudo actualizar el estado de la parada: ' + err.message, 'error');
    } finally {
      isUpdatingStops = false;
      advanceStopBtn.disabled = false;
    }
  }

  function renderStopsList(currentLat = null, currentLng = null) {
    if (!selectedBus) return;
    const stops = paradasByRuta.get(selectedBus.ruta_id) || [];

    if (!stops.length) {
      operatorStopsList.innerHTML = '<p style="color:var(--text-secondary); font-size:14px;">Esta ruta no tiene paradas registradas.</p>';
      return;
    }

    operatorStopsList.innerHTML = stops.map((s) => {
      let badgeClass = 'status-badge--offline';
      if (s.estado === 'Completada') badgeClass = 'status-badge--route';
      else if (s.estado === 'Próxima') badgeClass = 'status-badge--delayed';

      let distText = s.hora_programada ? `Prog. ${s.hora_programada}` : '';
      if (currentLat !== null && currentLng !== null && s.estado !== 'Completada') {
        const km = haversineKm(currentLat, currentLng, s.lat, s.lng);
        const formatted = km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
        distText = distText ? `${distText} · a ${formatted}` : `a ${formatted}`;
      }

      const highlightStyle = s.estado === 'Próxima'
        ? 'border-color: var(--orange-500); background-color: #FFF7ED;'
        : '';

      return `
        <div class="fleet-item" style="cursor:default; ${highlightStyle}">
          <div class="fleet-item__top">
            <span class="fleet-item__title">${s.orden}. ${escapeHtml(s.nombre)}</span>
            <span class="status-badge ${badgeClass}">${escapeHtml(s.estado)}</span>
          </div>
          <div class="fleet-item__meta">
            <span>${escapeHtml(distText || 'En ruta')}</span>
          </div>
        </div>`;
    }).join('');
  }

  function subscribeStopsRealtime() {
    sb.channel('operador-paradas-realtime')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'paradas' },
        (payload) => {
          const updated = payload.new;
          if (!selectedBus || updated.ruta_id !== selectedBus.ruta_id) return;
          const stops = paradasByRuta.get(updated.ruta_id) || [];
          const idx = stops.findIndex((s) => s.id === updated.id);
          if (idx >= 0) {
            stops[idx] = updated;
            renderStopsList(lastCoords?.lat, lastCoords?.lng);
            drawRouteAndStops(selectedBus.ruta_id);
          }
        }
      )
      .subscribe();
  }

  function handleGeoError(err) {
    setGpsPill('error', 'Error de GPS');
    let msg = 'No se pudo obtener tu ubicación.';
    if (err.code === 1) msg = 'Permiso de ubicación denegado. Activa el GPS para este sitio en tu navegador.';
    else if (err.code === 2) msg = 'Señal GPS no disponible en este momento. Intenta acercarte a una ventana o exterior.';
    else if (err.code === 3) msg = 'Se agotó el tiempo esperando señal GPS.';
    showStatus(msg, 'error');
  }

  // 7. Mapa Leaflet del operador (unidad + ruta + marcadores de paradas)
  function initMap(bus) {
    map = L.map('operatorMap', { zoomControl: true }).setView([bus.lat, bus.lng], 15);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    stopMarkersLayer = L.layerGroup().addTo(map);

    const busIcon = L.divIcon({
      className: '',
      html: `
        <div class="bus-marker-pin">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0033A0" stroke-width="2.2">
            <rect x="3" y="6" width="18" height="11" rx="2"/>
            <path d="M3 12h18"/>
            <circle cx="7.5" cy="18.5" r="1.5"/>
            <circle cx="16.5" cy="18.5" r="1.5"/>
          </svg>
        </div>`,
      iconSize: [40, 40],
      iconAnchor: [20, 20]
    });

    busMarker = L.marker([bus.lat, bus.lng], { icon: busIcon }).addTo(map);
    accuracyCircle = L.circle([bus.lat, bus.lng], {
      radius: 30,
      color: '#0033A0',
      fillColor: '#0033A0',
      fillOpacity: 0.12,
      weight: 1
    }).addTo(map);
  }

  function drawRouteAndStops(rutaId) {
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
        .bindPopup(`<strong>${s.orden}. ${escapeHtml(s.nombre)}</strong><br>Estado: ${escapeHtml(s.estado)}`)
        .addTo(stopMarkersLayer);
    });
  }

  function updateMapMarker(lat, lng, accuracy) {
    if (!map || !busMarker) return;
    busMarker.setLatLng([lat, lng]);
    if (accuracyCircle) {
      accuracyCircle.setLatLng([lat, lng]);
      accuracyCircle.setRadius(Math.min(accuracy || 30, 300));
    }
    map.panTo([lat, lng], { animate: true });
  }

  function setSelectedBus(busId) {
    selectedBus = autobuses.find((b) => b.id === busId);
    if (!selectedBus) return;

    const routeName = rutasMap.get(selectedBus.ruta_id)?.nombre || 'Sin ruta';
    activeBusTitle.textContent = `${selectedBus.numero} · ${routeName}`;
    activeBusSub.textContent = `Operador: ${selectedBus.chofer} · Placas: ${selectedBus.placas}`;

    currentOperationalState = ['En ruta', 'Retrasado', 'Incidente'].includes(selectedBus.estado)
      ? selectedBus.estado
      : 'En ruta';

    updateStateButtonsUI(currentOperationalState);
    telCoords.textContent = `${Number(selectedBus.lat).toFixed(5)}, ${Number(selectedBus.lng).toFixed(5)}`;
    telSpeed.textContent = `${Number(selectedBus.velocidad_kmh || 0).toFixed(0)} km/h`;
    telNextStop.textContent = selectedBus.proxima_parada_texto || '--';

    drawRouteAndStops(selectedBus.ruta_id);
    renderStopsList();
    updateMapMarker(selectedBus.lat, selectedBus.lng, 30);
  }

  // 8. Wake Lock (mantiene la pantalla activa al transmitir)
  async function requestWakeLock() {
    try {
      if ('wakeLock' in navigator) {
        wakeLock = await navigator.wakeLock.request('screen');
      }
    } catch (_) {}
  }

  async function releaseWakeLock() {
    try {
      if (wakeLock) {
        await wakeLock.release();
        wakeLock = null;
      }
    } catch (_) {}
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && isTransmitting) {
      requestWakeLock();
    }
  });

  // 9. Utilidades geográficas y UI
  function haversineKm(lat1, lng1, lat2, lng2) {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
  }

  function getNextStopSummary(lat, lng, stops, speedKmh) {
    if (!stops.length) {
      return { shortLabel: 'En trayecto', etaText: 'En recorrido en vivo' };
    }

    const active = getActiveStop(stops);
    if (!active) {
      return { shortLabel: 'Ruta completada', etaText: 'Recorrido finalizado' };
    }

    const distKm = haversineKm(lat, lng, active.lat, active.lng);
    const avgSpeed = Math.max(speedKmh, 22);
    const etaMin = Math.max(1, Math.round((distKm / avgSpeed) * 60));
    const distLabel = distKm < 1 ? `${Math.round(distKm * 1000)} m` : `${distKm.toFixed(1)} km`;

    return {
      shortLabel: `${active.nombre} (${distLabel})`,
      etaText: distKm < 0.15
        ? `Llegando a ${active.nombre}`
        : `Próx. parada: ${active.nombre} (${etaMin} min)`
    };
  }

  function updateStateButtonsUI(state) {
    document.querySelectorAll('.js-state-btn').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.state === state);
    });
    currentStateBadge.textContent = state;
    currentStateBadge.className = 'status-badge ' + (
      state === 'Retrasado' ? 'status-badge--delayed'
      : state === 'Incidente' ? 'status-badge--incident'
      : 'status-badge--route'
    );
  }

  function setGpsPill(mode, text) {
    gpsStatusText.textContent = text;
    gpsStatusPill.className = 'gps-pill';
    if (mode === 'active') gpsStatusPill.classList.add('gps-pill--active');
    else if (mode === 'error') gpsStatusPill.classList.add('gps-pill--error');
  }

  function showStatus(msg, type = 'notice') {
    statusBanner.textContent = msg;
    statusBanner.className = `alert-banner alert-banner--${type} is-visible`;
  }

  function showToast(msg) {
    realtimeToast.textContent = msg;
    realtimeToast.classList.add('is-visible');
    setTimeout(() => realtimeToast.classList.remove('is-visible'), 4000);
  }

  function getInitials(name) {
    return name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
});